// System monitor: processor, memory and network speed, measured once a second and only while the page shows them.
use std::sync::atomic::{AtomicBool, Ordering::SeqCst};
use std::sync::{Condvar, Mutex, OnceLock};
use std::time::{Duration, Instant};

use serde_json::{json, Value};
use windows::core::{s, w, HSTRING};
use windows::Win32::Storage::FileSystem::GetDiskFreeSpaceExW;
use windows::Win32::System::LibraryLoader::{GetProcAddress, LoadLibraryW};
use windows::Win32::Foundation::{FreeLibrary, FILETIME};
use windows::Win32::NetworkManagement::IpHelper::{FreeMibTable, GetIfTable2, MIB_IF_TABLE2};
use windows::Win32::System::SystemInformation::{GlobalMemoryStatusEx, MEMORYSTATUSEX};
use windows::Win32::System::Threading::GetSystemTimes;

use crate::sys;

pub static ON: AtomicBool = AtomicBool::new(false);
static MON_WAKE: OnceLock<(Mutex<bool>, Condvar)> = OnceLock::new();
fn wake_pair() -> &'static (Mutex<bool>, Condvar) {
    MON_WAKE.get_or_init(|| (Mutex::new(false), Condvar::new()))
}
pub fn set_on(on: bool) {
    ON.store(on, SeqCst);
    let (m, cv) = wake_pair();
    let mut g = m.lock().unwrap_or_else(|e| e.into_inner());
    *g = on;
    cv.notify_all();
}

fn ticks(f: FILETIME) -> u64 {
    ((f.dwHighDateTime as u64) << 32) | f.dwLowDateTime as u64
}
/// (idle, busy + idle) processor time since boot.
unsafe fn cpu_times() -> Option<(u64, u64)> {
    let (mut idle, mut kernel, mut user) = (FILETIME::default(), FILETIME::default(), FILETIME::default());
    GetSystemTimes(Some(&mut idle), Some(&mut kernel), Some(&mut user)).ok()?;
    Some((ticks(idle), ticks(kernel) + ticks(user))) // kernel time already includes idle time
}
/// Bytes received and sent so far by the real network cards (wired and Wi-Fi) that are up.
unsafe fn net_bytes() -> (u64, u64) {
    let mut table: *mut MIB_IF_TABLE2 = std::ptr::null_mut();
    if GetIfTable2(&mut table).is_err() || table.is_null() {
        return (0, 0);
    }
    let rows = std::slice::from_raw_parts((*table).Table.as_ptr(), (*table).NumEntries as usize);
    let (mut down, mut up) = (0u64, 0u64);
    for r in rows {
        let hardware = r.InterfaceAndOperStatusFlags._bitfield & 1 != 0;
        if hardware && (r.Type == 6 || r.Type == 71) && r.OperStatus.0 == 1 {
            down += r.InOctets;
            up += r.OutOctets;
        }
    }
    FreeMibTable(table as *const _);
    (down, up)
}

/// (used fraction, used GB, total GB) of the drive Windows is on.
unsafe fn system_drive() -> Option<(f64, f64, f64, String)> {
    let letter = std::env::var("SystemDrive").unwrap_or_else(|_| "C:".into());
    let (mut free, mut total) = (0u64, 0u64);
    GetDiskFreeSpaceExW(&HSTRING::from(format!("{letter}\\")), None, Some(&mut total), Some(&mut free)).ok()?;
    if total == 0 {
        return None;
    }
    let gb = 1073741824.0;
    Some((1.0 - free as f64 / total as f64, (total - free) as f64 / gb, total as f64 / gb, letter))
}
/// The graphics card's load and temperature, read from the NVIDIA driver's own library when there is one
/// (Windows itself has no general way to read temperatures without a driver).
struct Nvidia {
    handle: *mut std::ffi::c_void,
    temp: unsafe extern "C" fn(*mut std::ffi::c_void, u32, *mut u32) -> i32,
    rates: unsafe extern "C" fn(*mut std::ffi::c_void, *mut [u32; 2]) -> i32,
}
impl Nvidia {
    unsafe fn open() -> Option<Self> {
        let lib = LoadLibraryW(w!("nvml.dll")).ok()?;
        let Some(init_p) = GetProcAddress(lib, s!("nvmlInit_v2")) else { let _ = FreeLibrary(lib); return None; };
        let Some(by_index_p) = GetProcAddress(lib, s!("nvmlDeviceGetHandleByIndex_v2")) else { let _ = FreeLibrary(lib); return None; };
        let Some(temp_p) = GetProcAddress(lib, s!("nvmlDeviceGetTemperature")) else { let _ = FreeLibrary(lib); return None; };
        let Some(rates_p) = GetProcAddress(lib, s!("nvmlDeviceGetUtilizationRates")) else { let _ = FreeLibrary(lib); return None; };
        let init: unsafe extern "C" fn() -> i32 = std::mem::transmute(init_p);
        let by_index: unsafe extern "C" fn(u32, *mut *mut std::ffi::c_void) -> i32 = std::mem::transmute(by_index_p);
        let temp = std::mem::transmute(temp_p);
        let rates = std::mem::transmute(rates_p);
        if init() != 0 {
            let _ = FreeLibrary(lib);
            return None;
        }
        let mut handle = std::ptr::null_mut();
        if by_index(0, &mut handle) != 0 || handle.is_null() {
            let _ = FreeLibrary(lib);
            return None;
        }
        Some(Self { handle, temp, rates })
    }
    unsafe fn read(&self) -> (Value, Value) {
        let (mut t, mut r) = (0u32, [0u32; 2]);
        let temp = if (self.temp)(self.handle, 0, &mut t) == 0 { json!(t) } else { Value::Null };
        let load = if (self.rates)(self.handle, &mut r) == 0 { json!(r[0] as f64 / 100.0) } else { Value::Null };
        (load, temp)
    }
}

pub fn start() {
    std::thread::spawn(|| unsafe {
        let mut cpu = cpu_times();
        let mut net = net_bytes();
        let mut at = Instant::now();
        let (mut was_on, mut emitted) = (false, false);
        let mut nvidia: Option<Option<Nvidia>> = None; // looked for the first time the monitor is opened
        loop {
            if !ON.load(SeqCst) {
                was_on = false;
                emitted = false;
                let (m, cv) = wake_pair();
                let mut g = m.lock().unwrap_or_else(|e| e.into_inner());
                while !*g && !ON.load(SeqCst) {
                    g = cv.wait(g).unwrap_or_else(|e| e.into_inner());
                }
                continue;
            }
            // the first reading comes quickly after the panel opens, then once a second
            std::thread::sleep(Duration::from_millis(if emitted { 1000 } else { 220 }));
            if !ON.load(SeqCst) {
                continue;
            }
            let (now_cpu, now_net, secs) = (cpu_times(), net_bytes(), at.elapsed().as_secs_f64().max(0.05));
            at = Instant::now();
            if was_on {
                let load = match (cpu, now_cpu) {
                    (Some((i0, t0)), Some((i1, t1))) if t1 > t0 => 1.0 - (i1.saturating_sub(i0)) as f64 / (t1 - t0) as f64,
                    _ => 0.0,
                };
                let mut m = MEMORYSTATUSEX { dwLength: std::mem::size_of::<MEMORYSTATUSEX>() as u32, ..Default::default() };
                let _ = GlobalMemoryStatusEx(&mut m);
                let (total, free) = (m.ullTotalPhys as f64, m.ullAvailPhys as f64);
                let (gpu, gpu_temp) = nvidia.get_or_insert_with(|| Nvidia::open()).as_ref().map(|n| n.read()).unwrap_or((Value::Null, Value::Null));
                let disk = system_drive();
                sys::emit(
                    "mon",
                    json!({
                        "cpu": load.clamp(0.0, 1.0),
                        "mem": if total > 0.0 { 1.0 - free / total } else { 0.0 },
                        "memUsed": (total - free) / 1073741824.0,
                        "memTotal": total / 1073741824.0,
                        "down": now_net.0.saturating_sub(net.0) as f64 / secs,
                        "up": now_net.1.saturating_sub(net.1) as f64 / secs,
                        "disk": disk.as_ref().map(|d| d.0), "diskUsed": disk.as_ref().map(|d| d.1), "diskTotal": disk.as_ref().map(|d| d.2), "diskName": disk.as_ref().map(|d| d.3.clone()),
                        "gpu": gpu, "gpuTemp": gpu_temp,
                    }),
                );
            }
            emitted = was_on;
            cpu = now_cpu;
            net = now_net;
            was_on = true;
        }
    });
}
