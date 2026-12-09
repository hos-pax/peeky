// Pillar 2 & 4 Backend: DDC/CI monitor brightness, Global Mic Mute, Per-App Audio Mixer, Caffeine, Clean Desktop, and Wireless BT Battery HUD.
use std::collections::HashMap;
use std::ffi::c_void;
use std::path::Path;
use std::sync::mpsc::{self, Sender};
use std::sync::{Arc, Condvar, Mutex, OnceLock};
use std::time::{Duration, Instant};

use serde_json::{json, Value};
use windows::core::{s, w, BOOL, GUID, Interface, PCWSTR};
use windows::Win32::Devices::FunctionDiscovery::PKEY_Device_FriendlyName;
use windows::Win32::Foundation::*;
use windows::Win32::Graphics::Gdi::{
    EnumDisplayMonitors, GetMonitorInfoW, HDC, HMONITOR, MONITORINFO, MONITORINFOEXW, MONITOR_DEFAULTTONEAREST,
    MonitorFromPoint,
};
use windows::Win32::Media::Audio::Endpoints::IAudioEndpointVolume;
use windows::Win32::Media::Audio::*;
use windows::Win32::Storage::FileSystem::{
    CreateFileW, FILE_FLAGS_AND_ATTRIBUTES, FILE_SHARE_READ, FILE_SHARE_WRITE, OPEN_EXISTING,
};
use windows::Win32::System::Com::StructuredStorage::PropVariantClear;
use windows::Win32::System::Com::{
    CoCreateInstance, CoInitializeEx, CoUninitialize, CLSCTX_ALL, COINIT_MULTITHREADED, STGM_READ,
};
use windows::Win32::System::IO::DeviceIoControl;
use windows::Win32::System::LibraryLoader::{GetProcAddress, LoadLibraryW};
use windows::Win32::System::Variant::VT_LPWSTR;
use windows::Win32::UI::WindowsAndMessaging::{
    EnumChildWindows, EnumWindows, FindWindowExW, FindWindowW, GetCursorPos, IsWindowVisible, PostMessageW,
    WM_COMMAND,
};

use crate::sys;

// ================================================================ 1. DDC/CI + BACKLIGHT BRIGHTNESS
#[repr(C)]
#[derive(Clone, Copy)]
struct PhysicalMonitor {
    handle: HANDLE,
    description: [u16; 128],
}

#[repr(C)]
#[derive(Clone, Copy, Default)]
struct DisplayBrightness {
    policy: u8,
    ac_level: u8,
    dc_level: u8,
}

const IOCTL_VIDEO_QUERY_DISPLAY_BRIGHTNESS: u32 = 0x0023_0498;
const IOCTL_VIDEO_SET_DISPLAY_BRIGHTNESS: u32 = 0x0023_049C;

struct Dxva2 {
    get_num: unsafe extern "system" fn(HMONITOR, *mut u32) -> BOOL,
    get_mons: unsafe extern "system" fn(HMONITOR, u32, *mut PhysicalMonitor) -> BOOL,
    get_bright: unsafe extern "system" fn(HANDLE, *mut u32, *mut u32, *mut u32) -> BOOL,
    set_bright: unsafe extern "system" fn(HANDLE, u32) -> BOOL,
    destroy: unsafe extern "system" fn(u32, *const PhysicalMonitor) -> BOOL,
}

fn load_dxva2() -> Option<&'static Dxva2> {
    static DX: OnceLock<Option<Dxva2>> = OnceLock::new();
    DX.get_or_init(|| unsafe {
        let h = LoadLibraryW(w!("dxva2.dll")).ok()?;
        let p_num = GetProcAddress(h, s!("GetNumberOfPhysicalMonitorsFromHMONITOR"))?;
        let p_mons = GetProcAddress(h, s!("GetPhysicalMonitorsFromHMONITOR"))?;
        let p_get = GetProcAddress(h, s!("GetMonitorBrightness"))?;
        let p_set = GetProcAddress(h, s!("SetMonitorBrightness"))?;
        let p_des = GetProcAddress(h, s!("DestroyPhysicalMonitors"))?;
        Some(Dxva2 {
            get_num: std::mem::transmute(p_num),
            get_mons: std::mem::transmute(p_mons),
            get_bright: std::mem::transmute(p_get),
            set_bright: std::mem::transmute(p_set),
            destroy: std::mem::transmute(p_des),
        })
    })
    .as_ref()
}

unsafe extern "system" fn collect_hmon(hmon: HMONITOR, _dc: HDC, _rc: *mut RECT, data: LPARAM) -> BOOL {
    let list = &mut *(data.0 as *mut Vec<(HMONITOR, String)>);
    let mut mi = MONITORINFOEXW::default();
    mi.monitorInfo.cbSize = std::mem::size_of::<MONITORINFOEXW>() as u32;
    let name = if GetMonitorInfoW(hmon, &mut mi as *mut MONITORINFOEXW as *mut MONITORINFO).as_bool() {
        sys::from_wide(&mi.szDevice)
    } else {
        format!("DISPLAY{}", list.len() + 1)
    };
    list.push((hmon, name));
    BOOL(1)
}

fn lcd_read_brightness() -> Option<u32> {
    unsafe {
        let h = CreateFileW(
            w!("\\\\.\\LCD"),
            0xC000_0000, // GENERIC_READ | GENERIC_WRITE
            FILE_SHARE_READ | FILE_SHARE_WRITE,
            None,
            OPEN_EXISTING,
            FILE_FLAGS_AND_ATTRIBUTES(0),
            None,
        )
        .ok()?;
        let mut db = DisplayBrightness::default();
        let mut ret = 0u32;
        let ok = DeviceIoControl(
            h,
            IOCTL_VIDEO_QUERY_DISPLAY_BRIGHTNESS,
            None,
            0,
            Some(&mut db as *mut _ as *mut c_void),
            std::mem::size_of::<DisplayBrightness>() as u32,
            Some(&mut ret),
            None,
        )
        .is_ok();
        let _ = CloseHandle(h);
        if ok {
            Some((db.ac_level.max(db.dc_level) as u32).min(100))
        } else {
            None
        }
    }
}

fn lcd_write_brightness(pct: u32) -> bool {
    let level = pct.min(100) as u8;
    unsafe {
        let Ok(h) = CreateFileW(
            w!("\\\\.\\LCD"),
            0xC000_0000,
            FILE_SHARE_READ | FILE_SHARE_WRITE,
            None,
            OPEN_EXISTING,
            FILE_FLAGS_AND_ATTRIBUTES(0),
            None,
        ) else {
            return false;
        };
        let db = DisplayBrightness { policy: 3, ac_level: level, dc_level: level };
        let mut ret = 0u32;
        let ok = DeviceIoControl(
            h,
            IOCTL_VIDEO_SET_DISPLAY_BRIGHTNESS,
            Some(&db as *const _ as *const c_void),
            std::mem::size_of::<DisplayBrightness>() as u32,
            None,
            0,
            Some(&mut ret),
            None,
        )
        .is_ok();
        let _ = CloseHandle(h);
        ok
    }
}

#[derive(Clone)]
struct DisplayChan {
    key: String,
    name: String,
    value: u32,
    is_lcd: bool,
    hmon_raw: isize,
    min: u32,
    max: u32,
}

fn scan_displays_sync() -> Vec<DisplayChan> {
    let mut out = Vec::new();
    let mut hmons: Vec<(HMONITOR, String)> = Vec::new();
    unsafe {
        let _ = EnumDisplayMonitors(None, None, Some(collect_hmon), LPARAM(&mut hmons as *mut _ as isize));
    }
    if let Some(dx) = load_dxva2() {
        for (idx, (hmon, dev_name)) in hmons.iter().enumerate() {
            unsafe {
                let mut count = 0u32;
                if !(dx.get_num)(*hmon, &mut count).as_bool() || count == 0 {
                    continue;
                }
                let mut arr = vec![PhysicalMonitor { handle: HANDLE::default(), description: [0; 128] }; count as usize];
                if !(dx.get_mons)(*hmon, count, arr.as_mut_ptr()).as_bool() {
                    continue;
                }
                for (pidx, pm) in arr.iter().enumerate() {
                    let mut min = 0u32;
                    let mut cur = 0u32;
                    let mut max = 0u32;
                    let ok = (dx.get_bright)(pm.handle, &mut min, &mut cur, &mut max).as_bool();
                    if ok && max > min {
                        let desc = sys::from_wide(&pm.description);
                        let clean = if desc.trim().is_empty() || desc.contains("Generic") {
                            dev_name.trim_start_matches("\\\\.\\").to_string()
                        } else {
                            desc
                        };
                        let pct = (((cur.saturating_sub(min)) as f64 / (max - min) as f64) * 100.0).round() as u32;
                        out.push(DisplayChan {
                            key: format!("ddc:{idx}:{pidx}"),
                            name: clean,
                            value: pct.min(100),
                            is_lcd: false,
                            hmon_raw: hmon.0 as isize,
                            min,
                            max,
                        });
                    }
                }
                let _ = (dx.destroy)(count, arr.as_ptr());
            }
        }
    }
    // Always probe built-in laptop LCD panel even when external DDC/CI monitors exist
    if let Some(pct) = lcd_read_brightness() {
        let hmon_raw = hmons
            .iter()
            .find(|(h, _)| !out.iter().any(|c| c.hmon_raw == h.0 as isize))
            .or_else(|| hmons.first())
            .map(|(h, _)| h.0 as isize)
            .unwrap_or(0);
        out.push(DisplayChan {
            key: "lcd:0".into(),
            name: "Built-in Display".into(),
            value: pct,
            is_lcd: true,
            hmon_raw,
            min: 0,
            max: 100,
        });
    }
    out
}

fn write_ddc_for_hmon(hmon_raw: isize, sub_idx: usize, min: u32, max: u32, pct: u32) -> bool {
    let Some(dx) = load_dxva2() else { return false };
    let hmon = HMONITOR(hmon_raw as *mut c_void);
    unsafe {
        let mut count = 0u32;
        if !(dx.get_num)(hmon, &mut count).as_bool() || count == 0 {
            return false;
        }
        let mut arr = vec![PhysicalMonitor { handle: HANDLE::default(), description: [0; 128] }; count as usize];
        if !(dx.get_mons)(hmon, count, arr.as_mut_ptr()).as_bool() {
            return false;
        }
        let mut written = false;
        if let Some(pm) = arr.get(sub_idx) {
            let span = if max > min { max - min } else { 100 };
            let target = min + ((pct.min(100) as f64 / 100.0) * span as f64).round() as u32;
            written = (dx.set_bright)(pm.handle, target).as_bool();
        }
        let _ = (dx.destroy)(count, arr.as_ptr());
        written
    }
}

enum BrightCmd {
    Set { key: String, val: u32 },
    StepCursor { delta: i32 },
    Refresh(Vec<DisplayChan>),
}

fn bright_worker_tx() -> &'static Mutex<Sender<BrightCmd>> {
    static TX: OnceLock<Mutex<Sender<BrightCmd>>> = OnceLock::new();
    TX.get_or_init(|| {
        let (tx, rx) = mpsc::channel::<BrightCmd>();
        std::thread::spawn(move || {
            let mut cached: Vec<DisplayChan> = Vec::new();
            while let Ok(first) = rx.recv() {
                let mut sets: Vec<(String, u32)> = Vec::new();
                let mut cursor_delta: i32 = 0;
                let mut push = |cmd: BrightCmd| match cmd {
                    BrightCmd::Set { key, val } => {
                        if let Some(slot) = sets.iter_mut().find(|(k, _)| *k == key) {
                            slot.1 = val;
                        } else {
                            sets.push((key, val));
                        }
                    }
                    BrightCmd::StepCursor { delta } => cursor_delta += delta,
                    BrightCmd::Refresh(list) => cached = list,
                };
                push(first);
                while let Ok(more) = rx.try_recv() {
                    push(more);
                }
                if cached.is_empty() && (!sets.is_empty() || cursor_delta != 0) {
                    cached = scan_displays_sync();
                }
                if cursor_delta != 0 {
                    if cached.is_empty() {
                        sys::emit("brightness", json!({ "ok": false, "name": "No DDC/CI Display", "value": 0 }));
                    } else {
                        let mut pt = POINT::default();
                        let target_h = unsafe {
                            if GetCursorPos(&mut pt).is_ok() {
                                MonitorFromPoint(pt, MONITOR_DEFAULTTONEAREST).0 as isize
                            } else {
                                0
                            }
                        };
                        let idx = cached.iter().position(|c| c.hmon_raw == target_h).unwrap_or(0);
                        let key = cached[idx].key.clone();
                        let next = (cached[idx].value as i32 + cursor_delta).clamp(0, 100) as u32;
                        sets.push((key, next));
                    }
                }
                for (key, val) in sets {
                    let v = val.min(100);
                    let mut entry_pos = cached.iter().position(|c| c.key == key);
                    let mut ok = false;
                    if let Some(i) = entry_pos {
                        let c = &cached[i];
                        ok = if c.is_lcd {
                            lcd_write_brightness(v)
                        } else {
                            let sub = key.split(':').nth(2).and_then(|s| s.parse().ok()).unwrap_or(0);
                            write_ddc_for_hmon(c.hmon_raw, sub, c.min, c.max, v)
                        };
                        // Re-enumerate once if HMONITOR went stale after hotplug/sleep
                        if !ok && !c.is_lcd {
                            cached = scan_displays_sync();
                            entry_pos = cached.iter().position(|x| x.key == key);
                            if let Some(ni) = entry_pos {
                                let nc = &cached[ni];
                                ok = if nc.is_lcd {
                                    lcd_write_brightness(v)
                                } else {
                                    let sub = key.split(':').nth(2).and_then(|s| s.parse().ok()).unwrap_or(0);
                                    write_ddc_for_hmon(nc.hmon_raw, sub, nc.min, nc.max, v)
                                };
                            }
                        }
                    }
                    if let Some(i) = entry_pos {
                        if ok {
                            cached[i].value = v;
                        }
                        let entry = &cached[i];
                        sys::emit("brightness", json!({ "ok": ok, "key": entry.key, "name": entry.name, "value": entry.value }));
                    }
                }
            }
        });
        Mutex::new(tx)
    })
}

pub fn brightness_list() -> Value {
    let list = scan_displays_sync();
    if let Ok(tx) = bright_worker_tx().lock() {
        let _ = tx.send(BrightCmd::Refresh(list.clone()));
    }
    Value::Array(
        list.into_iter()
            .map(|d| json!({ "key": d.key, "name": d.name, "value": d.value, "lcd": d.is_lcd }))
            .collect(),
    )
}

pub fn brightness_set(key: String, value: u32) -> Value {
    if let Ok(tx) = bright_worker_tx().lock() {
        let _ = tx.send(BrightCmd::Set { key: key.clone(), val: value.min(100) });
    }
    json!({ "ok": true, "key": key, "value": value.min(100) })
}

pub fn brightness_step(delta: i32) {
    if let Ok(tx) = bright_worker_tx().lock() {
        let _ = tx.send(BrightCmd::StepCursor { delta });
    }
}

// ================================================================ 2. GLOBAL MIC MUTE (eCapture)
struct ComGuard(bool);
impl ComGuard {
    unsafe fn mta() -> Self {
        let hr = CoInitializeEx(None, COINIT_MULTITHREADED);
        Self(hr.is_ok())
    }
}
impl Drop for ComGuard {
    fn drop(&mut self) {
        if self.0 {
            unsafe { CoUninitialize(); }
        }
    }
}

fn cached_exe_icon(exe_path: &str) -> Option<String> {
    static ICON_CACHE: OnceLock<Mutex<HashMap<String, Option<String>>>> = OnceLock::new();
    let cache = ICON_CACHE.get_or_init(|| Mutex::new(HashMap::new()));
    let key = exe_path.to_ascii_lowercase();
    if let Ok(g) = cache.lock() {
        if let Some(hit) = g.get(&key) {
            return hit.clone();
        }
    }
    let rendered = sys::file_icon_b64(exe_path);
    if let Ok(mut g) = cache.lock() {
        if g.len() > 128 {
            g.clear();
        }
        g.insert(key, rendered.clone());
    }
    rendered
}

unsafe fn capture_endpoint() -> Option<(ComGuard, IAudioEndpointVolume, String)> {
    let guard = ComGuard::mta();
    let enumr: IMMDeviceEnumerator = CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL).ok()?;
    let dev = enumr
        .GetDefaultAudioEndpoint(eCapture, eConsole)
        .or_else(|_| enumr.GetDefaultAudioEndpoint(eCapture, eCommunications))
        .ok()?;
    let name = dev
        .OpenPropertyStore(STGM_READ)
        .ok()
        .and_then(|store| {
            let mut prop = store.GetValue(&PKEY_Device_FriendlyName).ok()?;
            let s = if prop.Anonymous.Anonymous.vt == VT_LPWSTR {
                let p = prop.Anonymous.Anonymous.Anonymous.pwszVal;
                if !p.is_null() { p.to_string().unwrap_or_default() } else { String::new() }
            } else {
                String::new()
            };
            let _ = PropVariantClear(&mut prop);
            Some(s)
        })
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| "Microphone".into());
    let vol: IAudioEndpointVolume = dev.Activate(CLSCTX_ALL, None).ok()?;
    Some((guard, vol, name))
}

pub fn mic_state() -> Value {
    unsafe {
        if let Some((_g, vol, name)) = capture_endpoint() {
            let muted = vol.GetMute().map(|b| b.as_bool()).unwrap_or(false);
            json!({ "available": true, "muted": muted, "name": name })
        } else {
            json!({ "available": false, "muted": false, "name": "No Microphone" })
        }
    }
}

pub fn mic_toggle() -> Value {
    unsafe {
        let payload = if let Some((_g, vol, name)) = capture_endpoint() {
            let cur = vol.GetMute().map(|b| b.as_bool()).unwrap_or(false);
            let next = !cur;
            let ok = vol.SetMute(next, &GUID::zeroed()).is_ok();
            json!({ "available": true, "ok": ok, "muted": if ok { next } else { cur }, "name": name })
        } else {
            json!({ "available": false, "ok": false, "muted": false, "name": "No Microphone" })
        };
        sys::emit("mic", payload.clone());
        payload
    }
}

// ================================================================ 3. PER-APP AUDIO MIXER
pub fn mixer_list() -> Value {
    unsafe {
        let _guard = ComGuard::mta();
        let Ok(e) = CoCreateInstance::<_, IMMDeviceEnumerator>(&MMDeviceEnumerator, None, CLSCTX_ALL) else {
            return json!([]);
        };
        let Ok(dev) = e.GetDefaultAudioEndpoint(eRender, eMultimedia) else { return json!([]) };
        let Ok(mgr) = dev.Activate::<IAudioSessionManager2>(CLSCTX_ALL, None) else { return json!([]) };
        let Ok(enu) = mgr.GetSessionEnumerator() else { return json!([]) };
        let count = enu.GetCount().unwrap_or(0);
        let me = std::process::id();

        let mut raw_entries: Vec<(u32, String, f32, bool, bool, Option<String>)> = Vec::new();
        let mut by_pid: HashMap<u32, usize> = HashMap::new();
        for i in 0..count {
            let Ok(ctrl) = enu.GetSession(i) else { continue };
            let Ok(c2) = ctrl.cast::<IAudioSessionControl2>() else { continue };
            if c2.IsSystemSoundsSession() == S_OK {
                continue;
            }
            let pid = c2.GetProcessId().unwrap_or(0);
            if pid == 0 || pid == me {
                continue;
            }
            let state = ctrl.GetState().unwrap_or(AudioSessionStateInactive);
            if state == AudioSessionStateExpired {
                continue;
            }
            let active = state == AudioSessionStateActive;
            let Ok(vol_if) = ctrl.cast::<ISimpleAudioVolume>() else { continue };
            let vol = vol_if.GetMasterVolume().unwrap_or(1.0);
            let muted = vol_if.GetMute().map(|b| b.as_bool()).unwrap_or(false);

            if let Some(&idx) = by_pid.get(&pid) {
                raw_entries[idx].4 |= active;
                continue;
            }

            let exe = sys::exe_of_pid(pid);
            let stem = exe
                .as_deref()
                .and_then(|p| Path::new(p).file_stem())
                .map(|s| s.to_string_lossy().to_string())
                .unwrap_or_else(|| format!("PID {pid}"));
            by_pid.insert(pid, raw_entries.len());
            raw_entries.push((pid, stem, vol, muted, active, exe));
        }

        let mut items: Vec<_> = raw_entries
            .into_iter()
            .map(|(pid, name, vol, muted, active, exe)| {
                let icon = exe.as_deref().and_then(cached_exe_icon);
                json!({
                    "pid": pid,
                    "name": name,
                    "vol": (vol * 100.0).round() as u32,
                    "muted": muted,
                    "active": active,
                    "icon": icon,
                })
            })
            .collect();
        items.sort_by(|a, b| {
            let aa = b["active"].as_bool().unwrap_or(false);
            let ab = a["active"].as_bool().unwrap_or(false);
            aa.cmp(&ab).then_with(|| a["name"].as_str().unwrap_or("").cmp(b["name"].as_str().unwrap_or("")))
        });
        Value::Array(items)
    }
}

pub fn mixer_set(pid: u32, vol: Option<f32>, muted: Option<bool>) -> bool {
    if let Some(v) = vol {
        if !v.is_finite() {
            return false;
        }
    }
    unsafe {
        let _guard = ComGuard::mta();
        let Ok(e) = CoCreateInstance::<_, IMMDeviceEnumerator>(&MMDeviceEnumerator, None, CLSCTX_ALL) else {
            return false;
        };
        let Ok(dev) = e.GetDefaultAudioEndpoint(eRender, eMultimedia) else { return false };
        let Ok(mgr) = dev.Activate::<IAudioSessionManager2>(CLSCTX_ALL, None) else { return false };
        let Ok(enu) = mgr.GetSessionEnumerator() else { return false };
        let count = enu.GetCount().unwrap_or(0);
        let mut hit = false;
        for i in 0..count {
            let Ok(ctrl) = enu.GetSession(i) else { continue };
            let Ok(c2) = ctrl.cast::<IAudioSessionControl2>() else { continue };
            if c2.GetProcessId().unwrap_or(0) != pid {
                continue;
            }
            if let Ok(sv) = ctrl.cast::<ISimpleAudioVolume>() {
                if let Some(v) = vol {
                    let _ = sv.SetMasterVolume(v.clamp(0.0, 1.0), &GUID::zeroed());
                }
                if let Some(m) = muted {
                    let _ = sv.SetMute(m, &GUID::zeroed());
                }
                hit = true;
            }
        }
        hit
    }
}

// ================================================================ 4. CAFFEINE / KEEP AWAKE
const ES_CONTINUOUS: u32 = 0x8000_0000;
const ES_SYSTEM_REQUIRED: u32 = 0x0000_0001;
const ES_DISPLAY_REQUIRED: u32 = 0x0000_0002;

struct CaffInner {
    active: bool,
    infinite: bool,
    until: Option<Instant>,
    minutes: i32,
}

fn caff_pair() -> &'static Arc<(Mutex<CaffInner>, Condvar)> {
    static CAFF: OnceLock<Arc<(Mutex<CaffInner>, Condvar)>> = OnceLock::new();
    CAFF.get_or_init(|| {
        let pair = Arc::new((
            Mutex::new(CaffInner { active: false, infinite: false, until: None, minutes: 0 }),
            Condvar::new(),
        ));
        let bg = Arc::clone(&pair);
        std::thread::spawn(move || {
            let mut applied_on = false;
            loop {
                let (lock, cv) = &*bg;
                let mut g = lock.lock().unwrap();
                while !g.active {
                    if applied_on {
                        let _ = apply_exec_state(false);
                        applied_on = false;
                    }
                    g = cv.wait(g).unwrap();
                }
                if !g.infinite {
                    if let Some(until) = g.until {
                        let now = Instant::now();
                        if now >= until {
                            g.active = false;
                            g.until = None;
                            g.minutes = 0;
                            let _ = apply_exec_state(false);
                            applied_on = false;
                            let payload = payload_from(&g);
                            drop(g);
                            sys::emit("caffeine", payload);
                            continue;
                        }
                        let _ = apply_exec_state(true);
                        applied_on = true;
                        let wait_for = (until - now).min(Duration::from_secs(15));
                        let (ng, _) = cv.wait_timeout(g, wait_for).unwrap();
                        drop(ng);
                        continue;
                    }
                }
                let _ = apply_exec_state(true);
                applied_on = true;
                let (ng, _) = cv.wait_timeout(g, Duration::from_secs(45)).unwrap();
                drop(ng);
            }
        });
        pair
    })
}

fn apply_exec_state(on: bool) -> bool {
    type SetExecFn = unsafe extern "system" fn(u32) -> u32;
    static FN: OnceLock<Option<SetExecFn>> = OnceLock::new();
    let func = FN.get_or_init(|| unsafe {
        let h = LoadLibraryW(w!("kernel32.dll")).ok()?;
        let p = GetProcAddress(h, s!("SetThreadExecutionState"))?;
        Some(std::mem::transmute(p))
    });
    if let Some(f) = func {
        let flags = if on {
            ES_CONTINUOUS | ES_SYSTEM_REQUIRED | ES_DISPLAY_REQUIRED
        } else {
            ES_CONTINUOUS
        };
        unsafe { f(flags) != 0 }
    } else {
        false
    }
}

fn payload_from(g: &CaffInner) -> Value {
    let rem_sec = if !g.active {
        0
    } else if g.infinite {
        -1
    } else {
        g.until.map(|u| u.saturating_duration_since(Instant::now()).as_secs() as i64).unwrap_or(0)
    };
    let label = if !g.active {
        "Off".to_string()
    } else if g.infinite {
        "∞".to_string()
    } else {
        let m = (rem_sec + 59) / 60;
        format!("{m}m")
    };
    json!({
        "active": g.active,
        "infinite": g.infinite,
        "remainingSec": rem_sec,
        "minutes": g.minutes,
        "label": label,
    })
}

pub fn caffeine_state() -> Value {
    let (lock, _) = &**caff_pair();
    let g = lock.lock().unwrap();
    payload_from(&g)
}

pub fn caffeine_set(minutes: i32) -> Value {
    let (lock, cv) = &**caff_pair();
    let payload = {
        let mut g = lock.lock().unwrap();
        if minutes == 0 {
            g.active = false;
            g.infinite = false;
            g.until = None;
            g.minutes = 0;
        } else if minutes < 0 {
            g.active = true;
            g.infinite = true;
            g.until = None;
            g.minutes = -1;
        } else {
            let mins = minutes.clamp(1, 720);
            g.active = true;
            g.infinite = false;
            g.minutes = mins;
            g.until = Some(Instant::now() + Duration::from_secs(mins as u64 * 60));
        }
        cv.notify_all();
        payload_from(&g)
    };
    sys::emit("caffeine", payload.clone());
    payload
}

// ================================================================ 5. CLEAN DESKTOP ICONS TOGGLE
unsafe extern "system" fn find_defview_cb(hwnd: HWND, lparam: LPARAM) -> BOOL {
    let out = &mut *(lparam.0 as *mut HWND);
    if let Ok(dv) = FindWindowExW(Some(hwnd), None, w!("SHELLDLL_DefView"), PCWSTR::null()) {
        if !dv.0.is_null() {
            *out = dv;
            return BOOL(0);
        }
    }
    BOOL(1)
}

unsafe fn locate_desktop_defview() -> Option<HWND> {
    if let Ok(progman) = FindWindowW(w!("Progman"), PCWSTR::null()) {
        if !progman.0.is_null() {
            if let Ok(dv) = FindWindowExW(Some(progman), None, w!("SHELLDLL_DefView"), PCWSTR::null()) {
                if !dv.0.is_null() {
                    return Some(dv);
                }
            }
            // Win11 24H2 RaisedDesktop: SHELLDLL_DefView can live inside a child WorkerW under Progman
            let mut nested = HWND::default();
            let _ = EnumChildWindows(Some(progman), Some(find_defview_cb), LPARAM(&mut nested as *mut HWND as isize));
            if !nested.0.is_null() {
                return Some(nested);
            }
        }
    }
    let mut found = HWND::default();
    let _ = EnumWindows(Some(find_defview_cb), LPARAM(&mut found as *mut HWND as isize));
    if !found.0.is_null() { Some(found) } else { None }
}

pub fn desktop_icons_state() -> Value {
    unsafe {
        if let Some(dv) = locate_desktop_defview() {
            let lv = FindWindowExW(Some(dv), None, w!("SysListView32"), PCWSTR::null()).ok();
            let visible = lv.map(|h| IsWindowVisible(h).as_bool()).unwrap_or(true);
            json!({ "ok": true, "hidden": !visible })
        } else {
            json!({ "ok": false, "hidden": false })
        }
    }
}

pub fn desktop_icons_toggle() -> Value {
    unsafe {
        if let Some(dv) = locate_desktop_defview() {
            let _ = PostMessageW(Some(dv), WM_COMMAND, WPARAM(0x7402), LPARAM(0));
            std::thread::sleep(Duration::from_millis(60));
            let lv = FindWindowExW(Some(dv), None, w!("SysListView32"), PCWSTR::null()).ok();
            let visible = lv.map(|h| IsWindowVisible(h).as_bool()).unwrap_or(true);
            json!({ "ok": true, "hidden": !visible })
        } else {
            json!({ "ok": false, "hidden": false })
        }
    }
}

// ================================================================ 6. WIRELESS / BLUETOOTH BATTERY READER (cfgmgr32)
#[repr(C)]
#[derive(Clone, Copy)]
struct DevPropKey {
    fmtid: GUID,
    pid: u32,
}

const PKEY_DEV_BATTERY: DevPropKey = DevPropKey {
    fmtid: GUID::from_u128(0x104EA319_6EE2_4701_BD47_8DDBF425BBE5),
    pid: 2,
};
const PKEY_DEV_NAME: DevPropKey = DevPropKey {
    fmtid: GUID::from_u128(0xB725F130_47EF_101A_A5F1_02608C9EEBAC),
    pid: 10,
};

struct CfgMgr {
    get_size: unsafe extern "system" fn(*mut u32, PCWSTR, u32) -> u32,
    get_list: unsafe extern "system" fn(PCWSTR, *mut u16, u32, u32) -> u32,
    locate: unsafe extern "system" fn(*mut u32, PCWSTR, u32) -> u32,
    get_prop: unsafe extern "system" fn(u32, *const DevPropKey, *mut u32, *mut u8, *mut u32, u32) -> u32,
}

fn load_cfgmgr() -> Option<&'static CfgMgr> {
    static CM: OnceLock<Option<CfgMgr>> = OnceLock::new();
    CM.get_or_init(|| unsafe {
        let h = LoadLibraryW(w!("cfgmgr32.dll")).ok()?;
        let p_sz = GetProcAddress(h, s!("CM_Get_Device_ID_List_SizeW"))?;
        let p_ls = GetProcAddress(h, s!("CM_Get_Device_ID_ListW"))?;
        let p_lo = GetProcAddress(h, s!("CM_Locate_DevNodeW"))?;
        let p_pr = GetProcAddress(h, s!("CM_Get_DevNode_PropertyW"))?;
        Some(CfgMgr {
            get_size: std::mem::transmute(p_sz),
            get_list: std::mem::transmute(p_ls),
            locate: std::mem::transmute(p_lo),
            get_prop: std::mem::transmute(p_pr),
        })
    })
    .as_ref()
}

fn u16_starts_ci(slice: &[u16], prefix: &[u8]) -> bool {
    slice.len() >= prefix.len()
        && slice[..prefix.len()]
            .iter()
            .zip(prefix.iter())
            .all(|(&a, &b)| (a <= 0x7F) && (a as u8).to_ascii_uppercase() == b)
}

pub fn bt_batteries() -> Value {
    let Some(cm) = load_cfgmgr() else { return json!([]) };
    unsafe {
        const CM_GETIDLIST_FILTER_PRESENT: u32 = 0x0000_0100;
        let mut len = 0u32;
        if (cm.get_size)(&mut len, PCWSTR::null(), CM_GETIDLIST_FILTER_PRESENT) != 0 || len < 2 {
            return json!([]);
        }
        let mut buf = vec![0u16; len as usize];
        if (cm.get_list)(PCWSTR::null(), buf.as_mut_ptr(), len, CM_GETIDLIST_FILTER_PRESENT) != 0 {
            return json!([]);
        }

        let mut seen: HashMap<String, (String, u8)> = HashMap::new();
        for slice in buf.split(|&c| c == 0) {
            if slice.is_empty() {
                break;
            }
            if !(u16_starts_ci(slice, b"BTHENUM\\")
                || u16_starts_ci(slice, b"BTHLE\\")
                || u16_starts_ci(slice, b"BTHLEDEVICE\\")
                || u16_starts_ci(slice, b"HID\\"))
            {
                continue;
            }
            let dev_id = String::from_utf16_lossy(slice);
            let mut wide: Vec<u16> = slice.to_vec();
            wide.push(0);
            let mut devnode = 0u32;
            if (cm.locate)(&mut devnode, PCWSTR(wide.as_ptr()), 0) != 0 || devnode == 0 {
                continue;
            }
            let mut ptype = 0u32;
            let mut batt = [0u8; 4];
            let mut bsz = batt.len() as u32;
            if (cm.get_prop)(devnode, &PKEY_DEV_BATTERY, &mut ptype, batt.as_mut_ptr(), &mut bsz, 0) != 0 || bsz == 0 {
                continue;
            }
            let pct = batt[0];
            if pct > 100 {
                continue;
            }

            let mut nbuf = [0u16; 256];
            let mut nsz = (nbuf.len() * 2) as u32;
            let mut ntype = 0u32;
            let name = if (cm.get_prop)(devnode, &PKEY_DEV_NAME, &mut ntype, nbuf.as_mut_ptr() as *mut u8, &mut nsz, 0) == 0 && nsz >= 2 {
                let s = sys::from_wide(&nbuf);
                let s = s.trim();
                if s.is_empty() || s.eq_ignore_ascii_case("Bluetooth LE Generic Attribute Service") {
                    "Wireless Device".to_string()
                } else {
                    s.to_string()
                }
            } else {
                "Wireless Device".to_string()
            };
            seen.insert(dev_id, (name, pct));
        }

        let mut list: Vec<_> = seen
            .into_values()
            .map(|(name, percent)| json!({ "name": name, "percent": percent }))
            .collect();
        list.sort_by(|a, b| a["name"].as_str().unwrap_or("").cmp(b["name"].as_str().unwrap_or("")));
        Value::Array(list)
    }
}
