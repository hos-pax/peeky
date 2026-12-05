// Beam: files (and a line of text) between this computer and a phone on the same network, with nothing to
// install on the phone. A small web server is started only while the QR card is open; the address in the QR
// carries a random key, so nobody else on the network can use it. Files from the shelf can be downloaded on
// the phone; files sent from the phone land in Downloads\Peeky and on the shelf.
use std::io::{BufRead, BufReader, Read, Write};
use std::net::{Ipv4Addr, TcpListener, TcpStream, UdpSocket};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, AtomicU64, AtomicUsize, Ordering::SeqCst};
use std::sync::{Arc, Mutex};
use std::time::Duration;

use serde_json::{json, Value};

use crate::{clip, settings, shelf, store, sys};

struct Session {
    stop: Arc<AtomicBool>,
    url: String,
    qr: Value,
}
static RUN: Mutex<Option<Session>> = Mutex::new(None);
static LAST: AtomicU64 = AtomicU64::new(0);
static SESSION: AtomicU64 = AtomicU64::new(0); // which opening of the card an event belongs to
/// Files on their way to the phone: name -> (how far, finished at). The phone's page reads this to fill its rows.
static OUT: Mutex<Vec<(String, f64, u64)>> = Mutex::new(Vec::new());
static ASKING: Mutex<()> = Mutex::new(());
const PAGE: &str = include_str!("beam.html");
const IDLE: u64 = 15 * 60_000; // nobody used it for this long: the server goes away by itself
const GONE: u64 = 180_000; // the card is closed and the phone's page has not asked for anything this long: it left
static SEEN: AtomicU64 = AtomicU64::new(0); // when the phone's page last asked for something
static PEER_ON: AtomicBool = AtomicBool::new(false); // the page was told a phone is here
static LINGER: AtomicBool = AtomicBool::new(false); // the card was closed while a phone was connected
static ACTIVE_CONNS: AtomicUsize = AtomicUsize::new(0);
const MAX_CONNS: usize = 8;
const MAX_UP: u64 = 8 * 1024 * 1024 * 1024;

struct ConnGuard;
impl Drop for ConnGuard {
    fn drop(&mut self) {
        ACTIVE_CONNS.fetch_sub(1, SeqCst);
    }
}

/// The address this computer has on the home / office network (not a VPN's, where that can be told apart).
fn local_ip() -> Option<Ipv4Addr> {
    let mut found: Vec<Ipv4Addr> = Vec::new();
    for target in ["192.168.1.1", "192.168.0.1", "172.16.0.1", "10.0.0.1", "8.8.8.8"] {
        // connecting a UDP socket sends nothing: it only asks Windows which adapter it would use
        let Ok(s) = UdpSocket::bind("0.0.0.0:0") else { continue };
        if s.connect((target, 9)).is_err() {
            continue;
        }
        if let Ok(std::net::SocketAddr::V4(a)) = s.local_addr() {
            let ip = *a.ip();
            if ip.is_private() && !found.contains(&ip) {
                found.push(ip);
            }
        }
    }
    let rank = |ip: &Ipv4Addr| match ip.octets() {
        [192, 168, ..] => 0,
        [172, ..] => 1,
        _ => 2,
    };
    found.sort_by_key(rank);
    found.first().copied()
}
fn qr_of(text: &str) -> Option<Value> {
    let code = qrcode::QrCode::new(text.as_bytes()).ok()?;
    let n = code.width();
    let cells: String = code.to_colors().iter().map(|c| if *c == qrcode::Color::Dark { '1' } else { '0' }).collect();
    Some(json!({ "n": n, "cells": cells }))
}

pub fn start() -> Value {
    let mut run = RUN.lock().unwrap();
    LINGER.store(false, SeqCst);
    if let Some(s) = run.as_ref() {
        LAST.store(sys::now_ms(), SeqCst);
        return json!({ "ok": true, "url": s.url, "qr": s.qr, "kept": true, "peer": peer_here(), "id": SESSION.load(SeqCst) });
    }
    SEEN.store(0, SeqCst);
    let Some(ip) = crate::net::lan_ip().or_else(local_ip) else {
        sys::log("beam: no local network address found");
        return json!({ "ok": false, "why": "No Wi-Fi or network connection" });
    };
    let listener = match TcpListener::bind(("0.0.0.0", 0)) {
        Ok(l) => l,
        Err(e) => {
            sys::log(&format!("beam: could not open a port ({e})"));
            return json!({ "ok": false, "why": "Could not open a port" });
        }
    };
    let port = listener.local_addr().map(|a| a.port()).unwrap_or(0);
    let token = store::generate(22, false);
    let url = format!("http://{ip}:{port}/{token}/");
    let Some(qr) = qr_of(&url) else {
        sys::log("beam: could not make the code");
        return json!({ "ok": false, "why": "Could not draw the code" });
    };
    let id = SESSION.fetch_add(1, SeqCst) + 1;
    let stop = Arc::new(AtomicBool::new(false));
    LAST.store(sys::now_ms(), SeqCst);
    let (flag, key) = (stop.clone(), token.clone());
    std::thread::spawn(move || {
        let _ = listener.set_nonblocking(true);
        while !flag.load(SeqCst) {
            match listener.accept() {
                Ok((mut s, _)) => {
                    LAST.store(sys::now_ms(), SeqCst);
                    let cur = ACTIVE_CONNS.fetch_add(1, SeqCst);
                    if cur >= MAX_CONNS {
                        ACTIVE_CONNS.fetch_sub(1, SeqCst);
                        let _ = s.set_nonblocking(false);
                        reply(&mut s, "503 Service Unavailable", "text/plain", b"busy");
                        continue;
                    }
                    let key = key.clone();
                    let req_stop = flag.clone();
                    std::thread::spawn(move || {
                        let _guard = ConnGuard;
                        let _ = s.set_nonblocking(false);
                        handle(s, &key, &req_stop);
                    });
                }
                Err(_) => std::thread::sleep(Duration::from_millis(80)),
            }
            let now = sys::now_ms();
            let silent = now.saturating_sub(SEEN.load(SeqCst).max(LAST.load(SeqCst))) > GONE;
            if silent && PEER_ON.swap(false, SeqCst) && !LINGER.load(SeqCst) {
                sys::emit("beam", json!({ "t": "left" }));
            }
            let left = LINGER.load(SeqCst) && silent;
            if left || now.saturating_sub(LAST.load(SeqCst)) > IDLE {
                *RUN.lock().unwrap() = None;
                sys::emit("beam", json!({ "t": "closed", "id": id }));
                return;
            }
        }
    });
    *run = Some(Session { stop, url: url.clone(), qr: qr.clone() });
    json!({ "ok": true, "url": url, "qr": qr, "id": id })
}
fn peer_here() -> bool {
    PEER_ON.load(SeqCst) && sys::now_ms().saturating_sub(SEEN.load(SeqCst)) < GONE
}
/// The card was closed. With a phone connected the link stays (files keep travelling, the phone's page keeps
/// working) until the phone leaves; with none, the server stops right away. Returns whether it stays.
pub fn release() -> bool {
    if peer_here() && RUN.lock().unwrap().is_some() {
        LINGER.store(true, SeqCst);
        return true;
    }
    stop();
    false
}
pub fn stop() {
    LINGER.store(false, SeqCst);
    PEER_ON.store(false, SeqCst);
    if let Some(s) = RUN.lock().unwrap().take() {
        s.stop.store(true, SeqCst);
        sys::emit("beam", json!({ "t": "closed", "id": SESSION.load(SeqCst) }));
    }
}

fn unescape(s: &str) -> String {
    let b = s.as_bytes();
    let (mut out, mut i) = (Vec::with_capacity(b.len()), 0);
    while i < b.len() {
        let hex = |c: u8| (c as char).to_digit(16).map(|d| d as u8);
        if b[i] == b'%' && i + 2 < b.len() {
            if let (Some(h), Some(l)) = (hex(b[i + 1]), hex(b[i + 2])) {
                out.push(h * 16 + l);
                i += 3;
                continue;
            }
        }
        out.push(if b[i] == b'+' { b' ' } else { b[i] });
        i += 1;
    }
    String::from_utf8_lossy(&out).to_string()
}
fn escape(s: &str) -> String {
    s.bytes().map(|b| if b.is_ascii_alphanumeric() || b"-_.~".contains(&b) { (b as char).to_string() } else { format!("%{b:02X}") }).collect()
}
fn reply(s: &mut TcpStream, status: &str, kind: &str, body: &[u8]) {
    let head = format!("HTTP/1.1 {status}\r\nContent-Type: {kind}\r\nContent-Length: {}\r\nCache-Control: no-store\r\nConnection: close\r\n\r\n", body.len());
    let _ = s.write_all(head.as_bytes());
    let _ = s.write_all(body);
    let _ = s.flush();
}
/// Where files from the phone are kept: Downloads\Peeky, never over a file that is already there.
fn default_dir() -> PathBuf {
    PathBuf::from(std::env::var_os("USERPROFILE").unwrap_or_default()).join("Downloads").join(sys::APP_NAME)
}
/// The folder files from the phone go to. The first file asks for it (once); Settings can change it later.
pub fn save_dir() -> PathBuf {
    let chosen = || settings::get("beamDir").as_str().map(PathBuf::from).filter(|p| p.is_dir());
    if let Some(p) = chosen() {
        return p;
    }
    let _one = ASKING.lock().unwrap(); // several files arriving together ask only once
    if let Some(p) = chosen() {
        return p;
    }
    let dir = sys::pick_folder("Where should files from your phone be saved?").map(PathBuf::from).unwrap_or_else(default_dir);
    let _ = std::fs::create_dir_all(&dir);
    settings::put("beamDir", dir.to_string_lossy().to_string().into());
    settings::broadcast();
    dir
}
/// Asked for from Settings: choose another folder. Returns the folder now in use.
pub fn choose_dir() -> String {
    if let Some(p) = sys::pick_folder("Where should files from your phone be saved?") {
        settings::put("beamDir", p.into());
        settings::broadcast();
    }
    settings::get("beamDir").as_str().unwrap_or("").to_string()
}
fn landing(name: &str) -> PathBuf {
    let dir = save_dir();
    let _ = std::fs::create_dir_all(&dir);
    let mut base: String = name.chars().map(|c| if "<>:\"/\\|?*".contains(c) || (c as u32) < 32 { '_' } else { c }).collect();
    base = base.trim_start_matches('.').trim().chars().take(120).collect();
    if base.is_empty() {
        base = "from-phone".into();
    }
    let p = Path::new(&base);
    let stem = p.file_stem().map(|s| s.to_string_lossy().to_string()).unwrap_or_default();
    let ext = p.extension().map(|e| format!(".{}", e.to_string_lossy())).unwrap_or_default();
    let mut out = dir.join(&base);
    let mut n = 2;
    while out.exists() {
        out = dir.join(format!("{stem} ({n}){ext}"));
        n += 1;
    }
    out
}
struct Meter {
    name: String,
    dir: &'static str,
    total: u64,
    done: u64,
    said: u64,
}
impl Meter {
    fn add(&mut self, n: usize) {
        self.done += n as u64;
        LAST.store(sys::now_ms(), SeqCst);
        let now = sys::now_ms();
        if now.saturating_sub(self.said) > 120 {
            self.said = now;
            let p = if self.total > 0 { self.done as f64 / self.total as f64 } else { 0.0 };
            sys::emit("beam", json!({ "t": "progress", "dir": self.dir, "name": self.name, "p": p }));
            self.note(p, 0);
        }
    }
    fn note(&self, p: f64, done_at: u64) {
        if self.dir == "out" {
            let mut o = OUT.lock().unwrap();
            let now = sys::now_ms();
            o.retain(|x| x.0 != self.name && (x.2 == 0 || now.saturating_sub(x.2) < 6000));
            o.push((self.name.clone(), p, done_at));
        }
    }
    fn end(&self, ok: bool) {
        self.note(if ok { 1.0 } else { -1.0 }, sys::now_ms());
        sys::emit("beam", json!({ "t": "done", "dir": self.dir, "name": self.name, "ok": ok }));
    }
}

fn handle(mut s: TcpStream, token: &str, stop_flag: &AtomicBool) {
    let _ = s.set_read_timeout(Some(Duration::from_secs(30)));
    let _ = s.set_write_timeout(Some(Duration::from_secs(30)));
    let Ok(clone) = s.try_clone() else { return };
    let mut r = BufReader::with_capacity(64 * 1024, clone);
    let mut line = String::new();
    if r.read_line(&mut line).is_err() {
        return;
    }
    let mut parts = line.split_whitespace();
    let (method, target) = (parts.next().unwrap_or("").to_string(), parts.next().unwrap_or("").to_string());
    let mut length: u64 = 0;
    loop {
        let mut h = String::new();
        if r.read_line(&mut h).unwrap_or(0) == 0 || h.trim().is_empty() {
            break;
        }
        if let Some((k, v)) = h.split_once(':') {
            if k.eq_ignore_ascii_case("content-length") {
                length = v.trim().parse().unwrap_or(0);
            }
        }
    }
    let (path, query) = target.split_once('?').unwrap_or((&target, ""));
    let Some(rest) = path.strip_prefix(&format!("/{token}")) else {
        reply(&mut s, "404 Not Found", "text/plain", b"not found");
        return;
    };
    SEEN.store(sys::now_ms(), SeqCst);
    if !(method == "POST" && rest == "/bye") && !PEER_ON.swap(true, SeqCst) {
        sys::emit("beam", json!({ "t": "peer" }));
    }
    match (method.as_str(), rest) {
        ("POST", "/bye") => {
            reply(&mut s, "200 OK", "text/plain", b"bye");
            if LINGER.load(SeqCst) {
                stop(); // the phone said it is leaving and the card is closed: nothing keeps the server
            } else {
                PEER_ON.store(false, SeqCst);
                sys::emit("beam", json!({ "t": "left" }));
            }
        }
        ("GET", "") => {
            let head = format!("HTTP/1.1 302 Found\r\nLocation: /{token}/\r\nContent-Length: 0\r\nConnection: close\r\n\r\n");
            let _ = s.write_all(head.as_bytes());
        }
        ("GET", "/") => {
            reply(&mut s, "200 OK", "text/html; charset=utf-8", PAGE.as_bytes());
        }
        ("GET", "/list") => {
            let files: Vec<Value> = shelf::files()
                .iter()
                .enumerate()
                .map(|(i, (p, name))| json!({ "i": i, "name": name, "size": std::fs::metadata(p).map(|m| m.len()).unwrap_or(0) }))
                .collect();
            let text = clip::latest_text().map(|t| t.chars().take(20_000).collect::<String>()).unwrap_or_default();
            let now = sys::now_ms();
            let out: Vec<Value> = OUT.lock().unwrap().iter().filter(|x| x.2 == 0 || now.saturating_sub(x.2) < 6000).map(|x| json!({ "name": x.0, "p": x.1, "done": x.2 != 0 })).collect();
            reply(&mut s, "200 OK", "application/json", json!({ "files": files, "out": out, "text": text, "pc": std::env::var("COMPUTERNAME").unwrap_or_default() }).to_string().as_bytes());
        }
        ("GET", f) if f.starts_with("/f/") => {
            let files = shelf::files();
            let Some((p, name)) = f[3..].parse::<usize>().ok().and_then(|i| files.get(i)) else {
                reply(&mut s, "404 Not Found", "text/plain", b"gone");
                return;
            };
            let Ok(mut file) = std::fs::File::open(p) else {
                reply(&mut s, "404 Not Found", "text/plain", b"gone");
                return;
            };
            let total = file.metadata().map(|m| m.len()).unwrap_or(0);
            let head = format!(
                "HTTP/1.1 200 OK\r\nContent-Type: application/octet-stream\r\nContent-Length: {total}\r\nContent-Disposition: attachment; filename*=UTF-8''{}\r\nConnection: close\r\n\r\n",
                escape(name)
            );
            if s.write_all(head.as_bytes()).is_err() {
                return;
            }
            let mut m = Meter { name: name.clone(), dir: "out", total, done: 0, said: 0 };
            m.note(0.0, 0);
            let mut buf = vec![0u8; 256 * 1024];
            loop {
                if stop_flag.load(SeqCst) {
                    m.end(false);
                    return;
                }
                match file.read(&mut buf) {
                    Ok(0) => break,
                    Ok(n) => {
                        if s.write_all(&buf[..n]).is_err() {
                            m.end(false);
                            return;
                        }
                        m.add(n);
                    }
                    Err(_) => {
                        m.end(false);
                        return;
                    }
                }
            }
            let _ = s.flush();
            m.end(m.done == total);
        }
        ("POST", "/up") => {
            let name = query.split('&').find_map(|kv| kv.strip_prefix("n=")).map(unescape).unwrap_or_default();
            if length == 0 || length > MAX_UP {
                reply(&mut s, "413 Payload Too Large", "text/plain", b"too large");
                return;
            }
            let dest = landing(&name);
            let shown = dest.file_name().map(|n| n.to_string_lossy().to_string()).unwrap_or_default();
            let Ok(mut file) = std::fs::File::create(&dest) else {
                reply(&mut s, "500 Internal Server Error", "text/plain", b"cannot save");
                return;
            };
            let mut m = Meter { name: shown, dir: "in", total: length, done: 0, said: 0 };
            let mut buf = vec![0u8; 256 * 1024];
            let mut left = length;
            while left > 0 && !stop_flag.load(SeqCst) {
                let want = left.min(buf.len() as u64) as usize;
                match r.read(&mut buf[..want]) {
                    Ok(0) | Err(_) => break,
                    Ok(n) => {
                        if file.write_all(&buf[..n]).is_err() {
                            break;
                        }
                        left -= n as u64;
                        m.add(n);
                    }
                }
            }
            drop(file);
            if left > 0 {
                let _ = std::fs::remove_file(&dest); // the phone went away halfway: no half files
                m.end(false);
                reply(&mut s, "400 Bad Request", "text/plain", b"incomplete");
                return;
            }
            shelf::take(&dest.to_string_lossy());
            m.end(true);
            reply(&mut s, "200 OK", "text/plain", b"ok");
        }
        ("POST", "/text") => {
            if length == 0 || length > 200_000 {
                reply(&mut s, "413 Payload Too Large", "text/plain", b"too large");
                return;
            }
            let mut body = vec![0u8; length as usize];
            if r.read_exact(&mut body).is_err() {
                return;
            }
            let text = String::from_utf8_lossy(&body).to_string();
            let ok = !text.trim().is_empty() && clip::write_text(&text);
            if ok {
                sys::emit("beam", json!({ "t": "text", "text": text.chars().take(160).collect::<String>() }));
            }
            reply(&mut s, if ok { "200 OK" } else { "400 Bad Request" }, "text/plain", b"ok");
        }
        _ => reply(&mut s, "404 Not Found", "text/plain", b"not found"),
    }
}
