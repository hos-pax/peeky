// Pillar 5 Backend: Live Screen Eyedropper + 11x11 magnified pixel capture & HEX/RGB/OKLCH conversion.
use std::ffi::c_void;

use serde_json::{json, Value};
use windows::Win32::Foundation::POINT;
use windows::Win32::Graphics::Gdi::*;
use windows::Win32::UI::WindowsAndMessaging::GetCursorPos;

fn srgb_to_linear(c: f64) -> f64 {
    if c <= 0.04045 { c / 12.92 } else { ((c + 0.055) / 1.055).powf(2.4) }
}

fn rgb_to_oklch(r8: u8, g8: u8, b8: u8) -> String {
    let r = srgb_to_linear(r8 as f64 / 255.0);
    let g = srgb_to_linear(g8 as f64 / 255.0);
    let b = srgb_to_linear(b8 as f64 / 255.0);

    let l = (0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b).cbrt();
    let m = (0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b).cbrt();
    let s = (0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b).cbrt();

    let ok_l = 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s;
    let ok_a = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s;
    let ok_b = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s;

    let c = (ok_a * ok_a + ok_b * ok_b).sqrt();
    let mut h = ok_b.atan2(ok_a).to_degrees();
    if h < 0.0 {
        h += 360.0;
    }
    if c < 0.0005 {
        format!("oklch({:.1}% 0 0)", ok_l * 100.0)
    } else {
        format!("oklch({:.1}% {:.3} {:.1})", ok_l * 100.0, c, h)
    }
}

pub fn sample_cursor() -> Value {
    unsafe {
        let mut pt = POINT::default();
        let fallback_pos = GetCursorPos(&mut pt).is_err();
        if fallback_pos {
            pt = POINT { x: 120, y: 120 };
        }
        const N: i32 = 11;
        const HALF: i32 = 5;
        let screen = GetDC(None);
        if screen.0.is_null() {
            return json!({ "ok": false, "why": "GetDC" });
        }
        let mem = CreateCompatibleDC(Some(screen));
        if mem.0.is_null() {
            let _ = ReleaseDC(None, screen);
            return json!({ "ok": false, "why": "CreateCompatibleDC" });
        }
        let bmp = CreateCompatibleBitmap(screen, N, N);
        if bmp.0.is_null() {
            let _ = DeleteDC(mem);
            let _ = ReleaseDC(None, screen);
            return json!({ "ok": false, "why": "CreateCompatibleBitmap" });
        }
        let old = SelectObject(mem, HGDIOBJ(bmp.0));
        let _ = PatBlt(mem, 0, 0, N, N, BLACKNESS);
        let ok = BitBlt(mem, 0, 0, N, N, Some(screen), pt.x - HALF, pt.y - HALF, SRCCOPY).is_ok();
        let mut bi = BITMAPINFO::default();
        bi.bmiHeader = BITMAPINFOHEADER {
            biSize: std::mem::size_of::<BITMAPINFOHEADER>() as u32,
            biWidth: N,
            biHeight: -N,
            biPlanes: 1,
            biBitCount: 32,
            biCompression: BI_RGB.0,
            ..Default::default()
        };
        let mut px = vec![0u8; (N * N * 4) as usize];
        let got = if ok {
            GetDIBits(mem, bmp, 0, N as u32, Some(px.as_mut_ptr() as *mut c_void), &mut bi, DIB_RGB_COLORS)
        } else {
            0
        };
        SelectObject(mem, old);
        let _ = DeleteObject(HGDIOBJ(bmp.0));
        let _ = DeleteDC(mem);
        let _ = ReleaseDC(None, screen);
        if !ok || got <= 0 {
            return json!({ "ok": false, "why": if !ok { "BitBlt" } else { "GetDIBits" } });
        }

        let mut grid = Vec::with_capacity((N * N * 3) as usize);
        for c in px.chunks_exact(4) {
            grid.push(c[2]); // R
            grid.push(c[1]); // G
            grid.push(c[0]); // B
        }
        let center_idx = ((HALF * N + HALF) * 3) as usize;
        let (r, g, b) = (grid[center_idx], grid[center_idx + 1], grid[center_idx + 2]);
        let hex = format!("#{r:02X}{g:02X}{b:02X}");
        let rgb = format!("rgb({r}, {g}, {b})");
        let oklch = rgb_to_oklch(r, g, b);

        json!({
            "ok": true,
            "fallbackPos": fallback_pos,
            "x": pt.x,
            "y": pt.y,
            "r": r,
            "g": g,
            "b": b,
            "hex": hex,
            "rgb": rgb,
            "oklch": oklch,
            "grid": grid,
        })
    }
}
