// Now playing: the system media session (title, artist, cover, position) and its transport controls.
use std::time::{Duration, Instant};

use serde_json::json;
use windows::core::Interface;
use windows::Media::Control::*;
use windows::Media::MediaPlaybackType;
use windows::Storage::Streams::{DataReader, IRandomAccessStreamWithContentType};
use windows_future::{AsyncStatus, IAsyncOperation};

use crate::sys;

/// Waits for a WinRT operation, but never forever: a stuck media app must not freeze the polling loop.
pub fn wait<T: windows::core::RuntimeType + 'static>(op: windows::core::Result<IAsyncOperation<T>>, ms: u64) -> Option<T> {
    let op = op.ok()?;
    let t = Instant::now();
    loop {
        match op.Status().ok()? {
            AsyncStatus::Completed => return op.GetResults().ok(),
            AsyncStatus::Started => {}
            _ => return None,
        }
        if t.elapsed() > Duration::from_millis(ms) {
            let _ = op.Cancel();
            return None;
        }
        std::thread::sleep(Duration::from_millis(3));
    }
}

pub fn read_stream(op: windows::core::Result<IAsyncOperation<IRandomAccessStreamWithContentType>>) -> Option<Vec<u8>> {
    let stream = wait(op, 4000)?;
    let size = stream.Size().ok()? as u32;
    if size == 0 || size > 12_000_000 {
        return None;
    }
    let reader = DataReader::CreateDataReader(&stream.GetInputStreamAt(0).ok()?).ok()?;
    let load: IAsyncOperation<u32> = reader.LoadAsync(size).ok()?.cast().ok()?;
    let got = wait(Ok(load), 4000)?;
    let mut buf = vec![0u8; got as usize];
    reader.ReadBytes(&mut buf).ok()?;
    if buf.is_empty() { None } else { Some(buf) }
}

fn filetime_now() -> i64 {
    // 100ns ticks since 1601, like Windows.Foundation.DateTime
    (sys::now_ms() as i64 + 11_644_473_600_000) * 10_000
}
fn kind_name(k: MediaPlaybackType) -> &'static str {
    match k.0 {
        1 => "Music",
        2 => "Video",
        3 => "Image",
        _ => "Unknown",
    }
}

pub struct Media {
    mgr: Option<GlobalSystemMediaTransportControlsSessionManager>,
    last_key: String,
    none_sent: bool,
    last_sig: String,
    last_pos: f64,
    last_rate: f64,
    last_emit: Instant,
    track_changed_at: Instant,
    last_lyrics_dur: u64,
    lyrics_dur_refined: bool,
    force_emit: bool,
}

impl Media {
    pub fn new() -> Self {
        Self {
            mgr: None,
            last_key: String::new(),
            none_sent: false,
            last_sig: String::new(),
            last_pos: -1.0,
            last_rate: 1.0,
            last_emit: Instant::now(),
            track_changed_at: Instant::now(),
            last_lyrics_dur: 0,
            lyrics_dur_refined: false,
            force_emit: true,
        }
    }
    pub fn reset_thumb(&mut self) {
        self.last_key.clear();
        self.none_sent = false;
        self.last_sig.clear();
        self.force_emit = true;
    }

    fn session(&mut self) -> Option<GlobalSystemMediaTransportControlsSession> {
        if self.mgr.is_none() {
            self.mgr = wait(GlobalSystemMediaTransportControlsSessionManager::RequestAsync(), 4000);
        }
        match self.mgr.as_ref()?.GetCurrentSession() {
            Ok(s) => Some(s),
            Err(e) => {
                if e.code().0 != 0 {
                    self.mgr = None; // the manager itself went away: ask for a new one next time
                }
                None
            }
        }
    }

    pub fn poll(&mut self) {
        let Some(s) = self.session() else {
            if !self.none_sent {
                sys::helper(json!({ "t": "media", "active": false }));
                self.none_sent = true;
                self.last_key.clear();
                self.last_sig.clear();
                self.last_pos = -1.0;
            }
            return;
        };
        let Some(props) = wait(s.TryGetMediaPropertiesAsync(), 4000) else { return };
        let Ok(info) = s.GetPlaybackInfo() else { return };
        let playing = info.PlaybackStatus().map(|v| v == GlobalSystemMediaTransportControlsSessionPlaybackStatus::Playing).unwrap_or(false);
        let rate = info
            .PlaybackRate()
            .and_then(|r| r.Value())
            .unwrap_or(1.0);
        let rate = if rate.is_finite() && (0.25..=4.0).contains(&rate) { rate } else { 1.0 };
        let (mut pos, mut dur) = (0f64, 0f64);
        if let Ok(tl) = s.GetTimelineProperties() {
            let ms = |t: windows::core::Result<windows::Foundation::TimeSpan>| t.map(|v| v.Duration as f64 / 10_000.0).unwrap_or(0.0);
            let start_ms = ms(tl.StartTime());
            let end_ms = ms(tl.EndTime());
            pos = (ms(tl.Position()) - start_ms).max(0.0);
            dur = (end_ms - start_ms).max(0.0);
            if playing && dur > 0.0 {
                let upd = tl.LastUpdatedTime().map(|d| d.UniversalTime).unwrap_or(0);
                let since = (filetime_now() - upd) as f64 / 10_000.0;
                if upd > 0 && since > 0.0 && since < 3_600_000.0 {
                    pos += since * rate;
                }
                pos = pos.min(dur);
            }
        }
        let title = props.Title().map(|s| s.to_string()).unwrap_or_default();
        let artist = props.Artist().map(|s| s.to_string()).unwrap_or_default();
        let app = s.SourceAppUserModelId().map(|s| s.to_string()).unwrap_or_default();
        let key = format!("{title}|{artist}|{app}");
        // what the player says it is playing: Music / Video / Image (many apps leave it unset)
        let mut kind = info.PlaybackType().and_then(|r| r.Value()).map(kind_name).unwrap_or("");
        if kind.is_empty() || kind == "Unknown" {
            kind = props.PlaybackType().and_then(|r| r.Value()).map(kind_name).unwrap_or(kind);
        }
        let can_seek = dur > 0.0 && info.Controls().and_then(|c| c.IsPlaybackPositionEnabled()).unwrap_or(false);
        let pos_r = pos.round();
        let dur_r = dur.max(0.0).round();
        let rate_sig = (rate * 100.0).round() as i64;
        let sig = format!("{key}|{playing}|{kind}|{can_seek}|{dur_r}|{rate_sig}");
        let expected = if playing {
            self.last_pos + self.last_emit.elapsed().as_millis() as f64 * self.last_rate
        } else {
            self.last_pos
        };
        let track_changed = key != self.last_key;
        if track_changed {
            self.track_changed_at = Instant::now();
            self.last_lyrics_dur = 0;
            self.lyrics_dur_refined = false;
        }
        let drift_limit = if self.track_changed_at.elapsed() < Duration::from_secs(4) { 240.0 } else { 350.0 };
        let jumped = self.last_pos < 0.0 || (pos_r - expected).abs() > drift_limit;
        let heartbeat = playing && self.last_emit.elapsed() >= Duration::from_millis(1000);
        if self.force_emit || sig != self.last_sig || jumped || heartbeat {
            sys::helper(json!({
                "t": "media", "active": true, "title": title, "artist": artist, "playing": playing, "kind": kind,
                "canSeek": can_seek, "pos": pos_r, "dur": dur_r, "rate": rate, "app": app, "key": key,
            }));
            self.last_sig = sig;
            self.last_pos = pos_r;
            self.last_rate = rate;
            self.last_emit = Instant::now();
            self.force_emit = false;
        }
        self.none_sent = false;
        let app_low = app.to_lowercase();
        let pure_player = app_low.contains("vlc") || app_low.contains("mpc") || app_low.contains("mpv") || app_low.contains("potplayer");
        let dur_ms = dur_r.max(0.0).round() as u64;
        if track_changed {
            self.last_key = key.clone();
            let data = props.Thumbnail().ok().and_then(|t| read_stream(t.OpenReadAsync())).map(|b| sys::b64(&b));
            sys::helper(json!({ "t": "thumb", "key": key, "data": data }));
            if !pure_player {
                self.last_lyrics_dur = dur_ms;
                self.lyrics_dur_refined = dur_ms >= 15_000;
                crate::lyrics::fetch_async(&title, &artist, &key, dur_ms, false);
            }
        } else if !pure_player && !self.lyrics_dur_refined && dur_ms >= 15_000 && self.track_changed_at.elapsed() < Duration::from_secs(12) {
            // Players like Spotify/Chrome often report EndTime 200-700ms after track switch; re-match with true duration!
            if self.last_lyrics_dur < 15_000 || self.last_lyrics_dur.abs_diff(dur_ms) >= 5_000 {
                self.last_lyrics_dur = dur_ms;
                self.lyrics_dur_refined = true;
                crate::lyrics::refresh_with_duration(&title, &artist, &key, dur_ms);
            }
        }
    }

    pub fn toggle(&mut self) {
        if let Some(s) = self.session() {
            let _ = s.TryTogglePlayPauseAsync();
        }
    }
    pub fn next(&mut self) {
        if let Some(s) = self.session() {
            let _ = s.TrySkipNextAsync();
        }
    }
    pub fn prev(&mut self) {
        if let Some(s) = self.session() {
            let _ = s.TrySkipPreviousAsync();
        }
    }
    pub fn seek(&mut self, ms: i64) {
        if let Some(s) = self.session() {
            let _ = s.TryChangePlaybackPositionAsync(ms * 10_000);
        }
    }
}
