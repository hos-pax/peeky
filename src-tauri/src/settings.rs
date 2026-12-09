// Settings (one small JSON file) and the "Start with Windows" entry.
use std::ffi::c_void;
use std::sync::Mutex;

use serde_json::{json, Map, Value};
use windows::core::HSTRING;
use windows::Win32::Foundation::ERROR_SUCCESS;
use windows::Win32::System::Registry::*;

use crate::sys;

static SETTINGS: Mutex<Option<Map<String, Value>>> = Mutex::new(None);
const THEMES: [&str; 17] = [
    "black", "liquid", "obsidian-gold", "liquid-frost", "gotham-carbon",
    "nebula", "crystal", "ember", "reactor", "venom", "aurora", "neon", "batman", "cloud", "water", "lava", "ice",
];
const BOOLS: [&str; 26] = [
    "autoUpdate", "musicReact", "netAlerts", "sensorDot", "smartCopy", "autoHide", "hideVideo",
    "copyPreview", "clipHistory", "deviceAlerts", "downloadAlerts", "shelf", "visuals",
    "noteHotkey", "vaultSymbols", "dualMonitors", "secondaryAlwaysOpen", "soundFx",
    "gameStealth", "agentPulse", "watchdogAlerts", "chameleonGlass", "persianHotkeys",
    "liquidGlass", "lyrics", "focusDnd",
];
const CALENDARS: [&str; 4] = ["gregorian", "shamsi", "shamsi-fa", "both"];
const PILL_SIZES: [&str; 3] = ["compact", "standard", "wide"];
const GLASS_CLARITIES: [&str; 3] = ["oled", "frosted", "clear"];
const FX_LEVELS: [&str; 3] = ["minimal", "balanced", "cinema"];

fn defaults() -> Map<String, Value> {
    let mut m = json!({
        "autoHide": true, "dndHint": false, "toured": false, "calendar": "gregorian", "hideVideo": true,
        "copyPreview": true, "clipHistory": true, "deviceAlerts": true, "downloadAlerts": true, "shelf": true, "visuals": true,
        "notifSeconds": 4,
        "face": "eyes",
        "noteHotkey": true,
        "vaultLength": 18, "vaultSymbols": true, "lastUser": "", "beamDir": "",
        "skin": "black",
        "musicTheme": "sky",
        "netAlerts": true, "sensorDot": true, "smartCopy": true, "musicReact": true, "autoUpdate": true,
        "dualMonitors": false, "secondaryAlwaysOpen": true, "monitorName": "", "soundFx": true
    })
    .as_object()
    .cloned()
    .unwrap_or_default();
    for (k, v) in [
        ("gameStealth", json!(true)),
        ("agentPulse", json!(true)),
        ("watchdogAlerts", json!(true)),
        ("chameleonGlass", json!(true)),
        ("persianHotkeys", json!(true)),
        ("liquidGlass", json!(true)),
        ("lyrics", json!(true)),
        ("focusDnd", json!(true)),
        ("pillSize", json!("standard")),
        ("glassClarity", json!("frosted")),
        ("fxLevel", json!("cinema")),
        ("pinnedTools", json!(["cmd", "deck", "mixer", "eyedrop", "mirror", "screenshot", "ocr", "clips", "notes", "mon", "beam", "vault", "watchdog", "timer", "inbox", "settings"])),
        ("snippets", json!([])),
    ] {
        m.insert(k.into(), v);
    }
    m
}
fn file() -> std::path::PathBuf {
    sys::data_dir().join("settings.json")
}
fn with<T>(f: impl FnOnce(&mut Map<String, Value>) -> T) -> T {
    let mut g = SETTINGS.lock().unwrap();
    f(g.get_or_insert_with(defaults))
}

pub fn load() {
    let mut map = defaults();
    if let Ok(Value::Object(saved)) = std::fs::read_to_string(file()).map_err(|_| ()).and_then(|t| serde_json::from_str::<Value>(&t).map_err(|_| ())) {
        for (k, v) in saved {
            map.insert(k, v);
        }
    }
    *SETTINGS.lock().unwrap() = Some(map);
}
fn save() {
    let text = with(|m| serde_json::to_string(m).unwrap_or_default());
    let dst = file();
    let tmp = dst.with_extension("json.tmp");
    if std::fs::write(&tmp, &text).is_ok() {
        if std::fs::rename(&tmp, &dst).is_err() {
            let _ = std::fs::write(&dst, text);
            let _ = std::fs::remove_file(&tmp);
        }
    } else {
        let _ = std::fs::write(dst, text);
    }
}
pub fn get(key: &str) -> Value {
    with(|m| m.get(key).cloned().unwrap_or(Value::Null))
}
pub fn flag(key: &str) -> bool {
    get(key).as_bool().unwrap_or(false)
}
pub fn str_val(key: &str) -> String {
    get(key).as_str().unwrap_or("").to_string()
}
pub fn uses_glass_backdrop() -> bool {
    flag("liquidGlass") && !matches!(str_val("skin").as_str(), "batman" | "neon")
}
pub fn put(key: &str, value: Value) {
    with(|m| m.insert(key.to_string(), value));
    save();
}
pub fn payload() -> Value {
    let mut map = with(|m| m.clone());
    map.insert("autoStartOn".into(), autostart_on().into());
    map.insert("version".into(), env!("CARGO_PKG_VERSION").into());
    map.insert("appName".into(), sys::APP_NAME.into());
    Value::Object(map)
}
pub fn broadcast() {
    sys::emit("settings", payload());
}

/// A change asked for by the page: only known keys with sane values are accepted.
pub fn apply(key: &str, value: &Value) {
    match key {
        "autoStart" => {
            let on = value.as_bool().unwrap_or(false);
            put("autoStart", on.into());
            set_autostart(on);
        }
        "calendar" => {
            if let Some(v) = value.as_str().filter(|v| CALENDARS.contains(v)) {
                put(key, v.into());
            }
        }
        "face" => {
            if let Some(v) = value.as_str().filter(|v| ["eyes", "clock"].contains(v)) {
                put(key, v.into());
            }
        }
        "skin" => {
            if let Some(v) = value.as_str().filter(|v| THEMES.contains(v)) {
                put(key, v.into());
            }
        }
        "musicTheme" => {
            if let Some(v) = value.as_str().filter(|v| *v == "sky" || (THEMES.contains(v) && *v != "black")) {
                put(key, v.into());
            }
        }
        "notifSeconds" => {
            if let Some(n) = value.as_f64().map(|n| n.round() as i64).filter(|n| (2..=15).contains(n)) {
                put(key, n.into());
            }
        }
        "vaultLength" => {
            if let Some(n) = value.as_f64().map(|n| n.round() as i64).filter(|n| (8..=40).contains(n)) {
                put(key, n.into());
            }
        }
        "dndHint" | "toured" => put(key, true.into()),
        "monitorName" => {
            if let Some(v) = value.as_str().filter(|v| v.len() <= 128) {
                put(key, v.into());
            }
        }
        "beamDir" => {
            if let Some(v) = value.as_str().filter(|v| std::path::Path::new(v).is_dir()) {
                put(key, v.into());
            }
        }
        "pillSize" => {
            if let Some(v) = value.as_str().filter(|v| PILL_SIZES.contains(v)) {
                put(key, v.into());
            }
        }
        "glassClarity" => {
            if let Some(v) = value.as_str().filter(|v| GLASS_CLARITIES.contains(v)) {
                put(key, v.into());
            }
        }
        "fxLevel" => {
            if let Some(v) = value.as_str().filter(|v| FX_LEVELS.contains(v)) {
                put(key, v.into());
            }
        }
        "pinnedTools" => {
            if let Some(arr) = value.as_array() {
                let clean: Vec<Value> = arr
                    .iter()
                    .filter_map(|v| v.as_str())
                    .filter(|s| !s.is_empty() && s.len() <= 24)
                    .take(24)
                    .map(|s| Value::String(s.to_string()))
                    .collect();
                put(key, Value::Array(clean));
            }
        }
        "snippets" => {
            if let Some(arr) = value.as_array() {
                let mut clean: Vec<Value> = Vec::new();
                let mut seen: std::collections::HashSet<String> = std::collections::HashSet::new();
                for item in arr {
                    let Some(obj) = item.as_object() else { continue };
                    let k = obj
                        .get("key")
                        .and_then(|v| v.as_str())
                        .unwrap_or("")
                        .trim()
                        .trim_start_matches(';')
                        .to_lowercase();
                    let text = obj.get("text").and_then(|v| v.as_str()).unwrap_or("").trim();
                    if k.is_empty() || k.len() > 32 || k.chars().any(char::is_whitespace) {
                        continue;
                    }
                    if text.is_empty() || text.len() > 2000 || !seen.insert(k.clone()) {
                        continue;
                    }
                    clean.push(json!({ "key": k, "text": text }));
                    if clean.len() >= 50 {
                        break;
                    }
                }
                put(key, Value::Array(clean));
            }
        }
        _ if BOOLS.contains(&key) => put(key, value.as_bool().unwrap_or(false).into()),
        _ => return,
    }
    if sys::debug_dir().is_none() {
        crate::hit::HOTKEY_WANTED.store(flag("noteHotkey"), std::sync::atomic::Ordering::SeqCst);
        crate::hit::PERSIAN_HOTKEY_WANTED.store(flag("persianHotkeys"), std::sync::atomic::Ordering::SeqCst);
        crate::hit::notify_hotkey_thread();
    }
    if matches!(key, "dualMonitors" | "secondaryAlwaysOpen" | "monitorName") {
        crate::hit::on_settings_changed();
    }
    broadcast();
}

// ---------------------------------------------------------------- start with Windows
// Our own value under the user's Run key, written and read back directly.
const RUN_KEY: &str = "Software\\Microsoft\\Windows\\CurrentVersion\\Run";

fn exe() -> String {
    std::env::current_exe().map(|p| p.to_string_lossy().to_string()).unwrap_or_default()
}
pub fn packaged() -> bool {
    sys::debug_dir().is_none() && !exe().to_ascii_lowercase().contains("\\target\\")
}
pub fn autostart_on() -> bool {
    unsafe {
        let mut buf = [0u16; 600];
        let mut n = (buf.len() * 2) as u32;
        let r = RegGetValueW(HKEY_CURRENT_USER, &HSTRING::from(RUN_KEY), &HSTRING::from(sys::APP_NAME), RRF_RT_REG_SZ, None, Some(buf.as_mut_ptr() as *mut c_void), Some(&mut n));
        r == ERROR_SUCCESS && sys::from_wide(&buf).to_lowercase().contains(&exe().to_lowercase())
    }
}
pub fn set_autostart(on: bool) {
    unsafe {
        if on {
            let cmd: Vec<u16> = format!("\"{}\"", exe()).encode_utf16().chain(std::iter::once(0)).collect();
            let _ = RegSetKeyValueW(HKEY_CURRENT_USER, &HSTRING::from(RUN_KEY), &HSTRING::from(sys::APP_NAME), REG_SZ.0, Some(cmd.as_ptr() as *const c_void), (cmd.len() * 2) as u32);
        } else {
            let _ = RegDeleteKeyValueW(HKEY_CURRENT_USER, &HSTRING::from(RUN_KEY), &HSTRING::from(sys::APP_NAME));
        }
    }
}
/// The installed copy starts with Windows unless the user switched that off. Checked on every launch, so it
/// heals itself if an installer or a cleaner removed the entry (or the app moved to a new folder).
pub fn ensure_autostart() {
    if packaged() {
        unsafe {
            let _ = RegDeleteKeyValueW(HKEY_CURRENT_USER, &HSTRING::from(RUN_KEY), &HSTRING::from(sys::OLD_NAME));
        }
    }
    if packaged() && get("autoStart") != Value::Bool(false) && !autostart_on() {
        set_autostart(true);
        sys::log(&format!("start-with-Windows entry written -> {}", autostart_on()));
    }
}
