// Pillar 3 & 5 Backend: Offline unit/math/base/timestamp evaluator (fend-inspired), En<->Fa translator, and 2FA OTP hunter.
use std::sync::atomic::{AtomicU64, Ordering};

use serde_json::{json, Value};
use windows::core::HSTRING;
use windows::Win32::System::Com::Urlmon::URLDownloadToFileW;

use crate::sys;

static TR_SEQ: AtomicU64 = AtomicU64::new(1);

// ================================================================ 1. 2FA / OTP CODE HUNTER
fn norm_digits(s: &str) -> String {
    s.chars()
        .map(|c| match c {
            '۰'..='۹' => char::from_u32('0' as u32 + (c as u32 - '۰' as u32)).unwrap_or(c),
            '٠'..='٩' => char::from_u32('0' as u32 + (c as u32 - '٠' as u32)).unwrap_or(c),
            _ => c,
        })
        .collect()
}

pub fn extract_otp(title: &str, body: &str, app: &str) -> Option<String> {
    let combined = format!("{title} {body} {app}");
    let low = combined.to_lowercase();
    const KEYWORDS: &[&str] = &[
        "otp", "code", "verify", "verification", "passcode", "security code", "login code",
        "2fa", "two-factor", "auth", "pin", "confirm", "token", "one-time",
        "کد", "تایید", "تأیید", "رمز", "ورود", "یکبار", "احراز",
    ];
    if !KEYWORDS.iter().any(|k| low.contains(k)) {
        return None;
    }

    let text = norm_digits(&format!("{title} {body}"));
    let chars: Vec<char> = text.chars().collect();
    let n = chars.len();
    let mut i = 0;

    while i < n {
        if !chars[i].is_ascii_digit() {
            i += 1;
            continue;
        }
        // Check left boundary: cannot immediately follow a letter, dot, +, or digit (phone/price)
        let prev = if i > 0 { Some(chars[i - 1]) } else { None };
        if prev.is_some_and(|c| c.is_alphabetic() || c == '+' || c == '.') {
            while i < n && (chars[i].is_ascii_digit() || chars[i] == '-') {
                i += 1;
            }
            continue;
        }

        let start = i;
        let mut raw = String::new();
        let mut j = i;
        let mut sep: Option<char> = None;
        while j < n {
            if chars[j].is_ascii_digit() {
                raw.push(chars[j]);
                j += 1;
            } else if chars[j] == '-'
                && sep.is_none()
                && j + 1 < n
                && chars[j + 1].is_ascii_digit()
                && (2..=4).contains(&raw.len())
            {
                sep = Some('-');
                j += 1;
            } else if chars[j] == ' '
                && sep.is_none()
                && raw.len() == 3
                && j + 1 < n
                && chars[j + 1].is_ascii_digit()
                && (j + 4 >= n || !chars[j + 4].is_ascii_digit())
                && (j + 2 < n && chars[j + 2].is_ascii_digit() && j + 3 < n && chars[j + 3].is_ascii_digit())
            {
                sep = Some(' ');
                j += 1;
            } else {
                break;
            }
        }
        // Reject multi-segment hyphenated values like dates (2026-12-09) or phone numbers (0912-345-6789)
        if sep == Some('-') && j < n && chars[j] == '-' && j + 1 < n && chars[j + 1].is_ascii_digit() {
            while j < n && (chars[j].is_ascii_digit() || chars[j] == '-') {
                j += 1;
            }
            i = j.max(start + 1);
            continue;
        }
        let next = if j < n { Some(chars[j]) } else { None };
        let after_slice: String = chars[j..n.min(j + 16)].iter().collect();
        let after_low = after_slice.trim_start().to_ascii_lowercase();
        let is_currency = after_low.starts_with("تومان")
            || after_low.starts_with("ریال")
            || after_low.starts_with("rial")
            || after_low.starts_with("usd")
            || after_low.starts_with("eur")
            || after_low.starts_with('$')
            || after_low.starts_with('%');

        let bad_right = next.is_some_and(|c| c.is_alphabetic() || c == '.');
        let bad_phone = raw.starts_with("09") && raw.len() >= 10;

        if !bad_right && !is_currency && !bad_phone && (4..=8).contains(&raw.len()) {
            let num: u32 = raw.parse().unwrap_or(0);
            let looks_year = raw.len() == 4 && ((1990..=2035).contains(&num) || (1390..=1415).contains(&num));
            let before_slice: String = chars[start.saturating_sub(14)..start].iter().collect();
            let before_low = before_slice.to_lowercase();
            let explicitly_coded = before_low.contains("code") || before_low.contains("کد") || before_low.contains("رمز") || before_low.contains("pin");
            if !looks_year || explicitly_coded {
                return Some(raw);
            }
        }
        i = j.max(start + 1);
    }
    None
}

// ================================================================ 2. OFFLINE MATH / UNIT / BASE / TIMESTAMP EVALUATOR
struct Parser<'a> {
    s: &'a [u8],
    i: usize,
}

impl<'a> Parser<'a> {
    fn new(input: &'a str) -> Self {
        Self { s: input.as_bytes(), i: 0 }
    }
    fn skip(&mut self) {
        while self.i < self.s.len() && self.s[self.i].is_ascii_whitespace() {
            self.i += 1;
        }
    }
    fn peek(&mut self) -> Option<u8> {
        self.skip();
        self.s.get(self.i).copied()
    }
    fn expr(&mut self) -> Option<f64> {
        let mut lhs = self.term()?;
        while let Some(op) = self.peek() {
            if op == b'+' || op == b'-' {
                self.i += 1;
                let rhs_start = self.i;
                let rhs = self.term()?;
                // Handle "200 + 15%"
                let consumed_pct = self.s.get(self.i.saturating_sub(1)) == Some(&b'%') || self.peek() == Some(b'%');
                let _ = rhs_start;
                let rhs_val = if self.peek() == Some(b'%') {
                    self.i += 1;
                    lhs * (rhs / 100.0)
                } else {
                    let _ = consumed_pct;
                    rhs
                };
                lhs = if op == b'+' { lhs + rhs_val } else { lhs - rhs_val };
            } else {
                break;
            }
        }
        Some(lhs)
    }
    fn term(&mut self) -> Option<f64> {
        let mut lhs = self.power()?;
        while let Some(op) = self.peek() {
            if op == b'*' || op == b'/' || op == b'%' {
                self.i += 1;
                let rhs = self.power()?;
                if op == b'*' {
                    lhs *= rhs;
                } else if op == b'/' {
                    if rhs.abs() < 1e-15 { return None; }
                    lhs /= rhs;
                } else {
                    if rhs.abs() < 1e-15 { return None; }
                    lhs %= rhs;
                }
            } else {
                break;
            }
        }
        Some(lhs)
    }
    fn power(&mut self) -> Option<f64> {
        let base = self.unary()?;
        if self.peek() == Some(b'^') {
            self.i += 1;
            let exp = self.power()?;
            return Some(base.powf(exp));
        }
        Some(base)
    }
    fn unary(&mut self) -> Option<f64> {
        match self.peek() {
            Some(b'-') => { self.i += 1; Some(-self.unary()?) }
            Some(b'+') => { self.i += 1; self.unary() }
            _ => self.primary(),
        }
    }
    fn primary(&mut self) -> Option<f64> {
        match self.peek()? {
            b'(' => {
                self.i += 1;
                let v = self.expr()?;
                if self.peek() != Some(b')') { return None; }
                self.i += 1;
                Some(v)
            }
            c if c.is_ascii_alphabetic() => {
                let st = self.i;
                while self.i < self.s.len() && self.s[self.i].is_ascii_alphabetic() {
                    self.i += 1;
                }
                let id = std::str::from_utf8(&self.s[st..self.i]).ok()?.to_ascii_lowercase();
                if self.peek() == Some(b'(') {
                    self.i += 1;
                    let arg = self.expr()?;
                    if self.peek() != Some(b')') { return None; }
                    self.i += 1;
                    match id.as_str() {
                        "sqrt" => if arg >= 0.0 { Some(arg.sqrt()) } else { None },
                        "abs" => Some(arg.abs()),
                        "sin" => Some(arg.sin()),
                        "cos" => Some(arg.cos()),
                        "tan" => Some(arg.tan()),
                        "ln" => if arg > 0.0 { Some(arg.ln()) } else { None },
                        "log" => if arg > 0.0 { Some(arg.log10()) } else { None },
                        "round" => Some(arg.round()),
                        "floor" => Some(arg.floor()),
                        "ceil" => Some(arg.ceil()),
                        _ => None,
                    }
                } else {
                    match id.as_str() {
                        "pi" => Some(std::f64::consts::PI),
                        "e" => Some(std::f64::consts::E),
                        _ => None,
                    }
                }
            }
            c if c.is_ascii_digit() || c == b'.' => {
                let st = self.i;
                if self.s[st..].starts_with(b"0x") || self.s[st..].starts_with(b"0X") {
                    self.i += 2;
                    let hst = self.i;
                    while self.i < self.s.len() && (self.s[self.i].is_ascii_hexdigit() || self.s[self.i] == b'_') {
                        self.i += 1;
                    }
                    let clean: String = std::str::from_utf8(&self.s[hst..self.i]).ok()?.chars().filter(|&x| x != '_').collect();
                    return i64::from_str_radix(&clean, 16).ok().map(|v| v as f64);
                }
                if self.s[st..].starts_with(b"0b") || self.s[st..].starts_with(b"0B") {
                    self.i += 2;
                    let bst = self.i;
                    while self.i < self.s.len() && (self.s[self.i] == b'0' || self.s[self.i] == b'1' || self.s[self.i] == b'_') {
                        self.i += 1;
                    }
                    let clean: String = std::str::from_utf8(&self.s[bst..self.i]).ok()?.chars().filter(|&x| x != '_').collect();
                    return i64::from_str_radix(&clean, 2).ok().map(|v| v as f64);
                }
                while self.i < self.s.len() && (self.s[self.i].is_ascii_digit() || self.s[self.i] == b'.' || self.s[self.i] == b'_') {
                    self.i += 1;
                }
                let clean: String = std::str::from_utf8(&self.s[st..self.i]).ok()?.chars().filter(|&x| x != '_').collect();
                clean.parse::<f64>().ok()
            }
            _ => None,
        }
    }
}

fn eval_math(expr: &str) -> Option<f64> {
    let norm = norm_digits(expr).replace('×', "*").replace('÷', "/").replace('،', "").replace(',', "");
    let low = norm.trim().to_ascii_lowercase();
    if let Some((a, b)) = low.split_once("% of ") {
        let p = eval_math(a)?;
        let base = eval_math(b)?;
        return Some(base * p / 100.0);
    }
    let mut p = Parser::new(norm.trim());
    let v = p.expr()?;
    p.skip();
    if p.i != p.s.len() || !v.is_finite() {
        return None;
    }
    Some(v)
}

fn fmt_num(v: f64) -> String {
    if (v - v.round()).abs() < 1e-9 && v.abs() < 1e15 {
        format!("{}", v.round() as i64)
    } else {
        let s = format!("{v:.6}");
        s.trim_end_matches('0').trim_end_matches('.').to_string()
    }
}

fn unit_factor(u: &str) -> Option<(&'static str, f64, &'static str)> {
    let k = u.trim().trim_start_matches('°').to_ascii_lowercase();
    match k.as_str() {
        "mm" | "millimeter" | "millimeters" => Some(("len", 0.001, "mm")),
        "cm" | "centimeter" | "centimeters" => Some(("len", 0.01, "cm")),
        "m" | "meter" | "meters" => Some(("len", 1.0, "m")),
        "km" | "kilometer" | "kilometers" => Some(("len", 1000.0, "km")),
        "in" | "inch" | "inches" => Some(("len", 0.0254, "in")),
        "ft" | "foot" | "feet" => Some(("len", 0.3048, "ft")),
        "yd" | "yard" | "yards" => Some(("len", 0.9144, "yd")),
        "mi" | "mile" | "miles" => Some(("len", 1609.344, "mi")),

        "mg" => Some(("mass", 1e-6, "mg")),
        "g" | "gram" | "grams" => Some(("mass", 0.001, "g")),
        "kg" | "kilogram" | "kilograms" => Some(("mass", 1.0, "kg")),
        "oz" | "ounce" | "ounces" => Some(("mass", 0.028349523125, "oz")),
        "lb" | "lbs" | "pound" | "pounds" => Some(("mass", 0.45359237, "lb")),

        "b" | "byte" | "bytes" => Some(("data", 1.0, "B")),
        "kb" => Some(("data", 1024.0, "KB")),
        "mb" => Some(("data", 1024.0 * 1024.0, "MB")),
        "gb" => Some(("data", 1024.0 * 1024.0 * 1024.0, "GB")),
        "tb" => Some(("data", 1024.0 * 1024.0 * 1024.0 * 1024.0, "TB")),

        "px" => Some(("css", 1.0, "px")),
        "rem" | "em" => Some(("css", 16.0, "rem")),
        "pt" => Some(("css", 96.0 / 72.0, "pt")),

        "ms" => Some(("time", 0.001, "ms")),
        "s" | "sec" | "secs" | "second" | "seconds" => Some(("time", 1.0, "s")),
        "min" | "mins" | "minute" | "minutes" => Some(("time", 60.0, "min")),
        "h" | "hr" | "hrs" | "hour" | "hours" => Some(("time", 3600.0, "hr")),
        "d" | "day" | "days" => Some(("time", 86400.0, "d")),
        _ => None,
    }
}

fn convert_temp(val: f64, from: &str, to: &str) -> Option<(f64, &'static str)> {
    let f = from.trim().trim_start_matches('°').to_ascii_lowercase();
    let t = to.trim().trim_start_matches('°').to_ascii_lowercase();
    let c = match f.as_str() {
        "c" | "celsius" => val,
        "f" | "fahrenheit" => (val - 32.0) * 5.0 / 9.0,
        "k" | "kelvin" => val - 273.15,
        _ => return None,
    };
    match t.as_str() {
        "c" | "celsius" => Some((c, "°C")),
        "f" | "fahrenheit" => Some((c * 9.0 / 5.0 + 32.0, "°F")),
        "k" | "kelvin" => Some((c + 273.15, "K")),
        _ => None,
    }
}

fn gregorian_to_jalali(gy: i32, gm: i32, gd: i32) -> (i32, i32, i32) {
    let g_d_m = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
    let gy2 = if gm > 2 { gy + 1 } else { gy };
    let mut days = 355666 + 365 * gy + (gy2 + 3) / 4 - (gy2 + 99) / 100 + (gy2 + 399) / 400 + gd + g_d_m[(gm - 1).clamp(0, 11) as usize];
    let mut jy = -1595 + 33 * (days / 12053);
    days %= 12053;
    jy += 4 * (days / 1461);
    days %= 1461;
    if days > 365 {
        jy += (days - 1) / 365;
        days = (days - 1) % 365;
    }
    let (jm, jd) = if days < 186 {
        (1 + days / 31, 1 + (days % 31))
    } else {
        (7 + (days - 186) / 30, 1 + (days - 186) % 30)
    };
    (jy, jm, jd)
}

fn unix_to_ymd_hms(secs: i64) -> (i32, i32, i32, i64, i64, i64) {
    let mut days = secs.div_euclid(86400);
    let rem = secs.rem_euclid(86400);
    let h = rem / 3600;
    let m = (rem % 3600) / 60;
    let s = rem % 60;
    days += 719468;
    let era = if days >= 0 { days } else { days - 146096 } / 146097;
    let doe = (days - era * 146097) as u64;
    let yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365;
    let y = yoe as i64 + era * 400;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = doy - (153 * mp + 2) / 5 + 1;
    let mo = if mp < 10 { mp + 3 } else { mp - 9 };
    let yr = y + if mo <= 2 { 1 } else { 0 };
    (yr as i32, mo as i32, d as i32, h, m, s)
}

pub fn eval_query(raw: &str) -> Value {
    let trimmed = norm_digits(raw.trim());
    if trimmed.is_empty() {
        return json!({ "ok": false });
    }

    // 1. Standalone Unix timestamp (10-digit sec or 13-digit ms)
    if trimmed.len() == 10 || trimmed.len() == 13 {
        if let Ok(num) = trimmed.parse::<i64>() {
            let secs = if trimmed.len() == 13 { num / 1000 } else { num };
            if (946_684_800..=4_102_444_800).contains(&secs) {
                let (gy, gm, gd, h, m, s) = unix_to_ymd_hms(secs);
                let (jy, jm, jd) = gregorian_to_jalali(gy, gm, gd);
                let res = format!("{jy}/{jm:02}/{jd:02} · {gy}-{gm:02}-{gd:02} {h:02}:{m:02}:{s:02} UTC");
                return json!({ "ok": true, "kind": "timestamp", "result": res, "detail": "Unix -> Jalali & UTC" });
            }
        }
    }

    // 2. Conversion: "<lhs> to <to>" or "<lhs> in <to>"
    let low = trimmed.to_ascii_lowercase();
    let split = low.rfind(" to ").map(|idx| (idx, 4)).or_else(|| low.rfind(" in ").map(|idx| (idx, 4)));
    if let Some((idx, sep_len)) = split {
        let lhs = trimmed[..idx].trim();
        let to_u = trimmed[idx + sep_len..].trim();

        // Separate trailing unit from LHS expression
        let mut split_at = lhs.len();
        for (ci, ch) in lhs.char_indices().rev() {
            if ch.is_ascii_alphabetic() || ch == '°' {
                split_at = ci;
            } else {
                break;
            }
        }
        let num_part = lhs[..split_at].trim();
        let from_u = lhs[split_at..].trim();

        if from_u.is_empty() {
            if let Some(v) = eval_math(lhs) {
                let iv = v.round() as i64;
                let res = match to_u.to_ascii_lowercase().as_str() {
                    "hex" => Some(format!("0x{iv:X}")),
                    "bin" => Some(format!("0b{iv:b}")),
                    "oct" => Some(format!("0o{iv:o}")),
                    "dec" => Some(format!("{iv}")),
                    _ => None,
                };
                if let Some(r) = res {
                    return json!({ "ok": true, "kind": "base", "result": r, "detail": format!("{iv} -> {to_u}") });
                }
            }
        } else if let Some(val) = eval_math(num_part) {
            if let Some((out, label)) = convert_temp(val, from_u, to_u) {
                return json!({ "ok": true, "kind": "unit", "result": format!("{} {label}", fmt_num(out)), "detail": "Temperature" });
            }
            if let (Some((cat_a, fa, _)), Some((cat_b, fb, lbl_b))) = (unit_factor(from_u), unit_factor(to_u)) {
                if cat_a == cat_b {
                    let out = (val * fa) / fb;
                    return json!({ "ok": true, "kind": "unit", "result": format!("{} {lbl_b}", fmt_num(out)), "detail": format!("{from_u} -> {lbl_b}") });
                }
            }
        }
    }

    // 3. Direct math expression
    if let Some(v) = eval_math(&trimmed) {
        return json!({ "ok": true, "kind": "math", "result": fmt_num(v), "detail": "Calculator" });
    }

    json!({ "ok": false })
}

// ================================================================ 3. INSTANT EN <-> FA TRANSLATOR
fn url_enc(s: &str) -> String {
    let mut out = String::with_capacity(s.len() * 2);
    for b in s.as_bytes() {
        match *b {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => out.push(*b as char),
            b' ' => out.push_str("%20"),
            v => {
                let hi = v >> 4;
                let lo = v & 0xf;
                out.push('%');
                out.push(char::from(if hi < 10 { b'0' + hi } else { b'A' + hi - 10 }));
                out.push(char::from(if lo < 10 { b'0' + lo } else { b'A' + lo - 10 }));
            }
        }
    }
    out
}

pub fn translate(text: &str) -> Value {
    let clean = text.trim();
    if clean.is_empty() {
        return json!({ "ok": false, "error": "Empty text" });
    }
    let has_fa = clean.chars().any(|c| ('\u{0600}'..='\u{06FF}').contains(&c));
    let (sl, tl) = if has_fa { ("fa", "en") } else { ("en", "fa") };
    let url = format!(
        "https://translate.googleapis.com/translate_a/single?client=gtx&sl={sl}&tl={tl}&dt=t&q={}",
        url_enc(clean)
    );
    sys::com_init();
    let seq = TR_SEQ.fetch_add(1, Ordering::Relaxed);
    let _ = std::fs::create_dir_all(sys::temp_dir());
    let tmp = sys::temp_dir().join(format!("peeky_tr_{}_{seq}.json", std::process::id()));
    let _ = std::fs::remove_file(&tmp);
    let ok = unsafe {
        URLDownloadToFileW(None, &HSTRING::from(url), &HSTRING::from(tmp.to_string_lossy().as_ref()), 0, None).is_ok()
    };
    let bytes = if ok { std::fs::read(&tmp).ok() } else { None };
    let _ = std::fs::remove_file(&tmp);

    let Some(bytes) = bytes else {
        return json!({ "ok": false, "from": sl, "to": tl, "error": "Offline or blocked" });
    };
    let Ok(val) = serde_json::from_slice::<Value>(&bytes) else {
        return json!({ "ok": false, "from": sl, "to": tl, "error": "Parse error" });
    };
    let mut out = String::new();
    if let Some(arr) = val.get(0).and_then(|v| v.as_array()) {
        for seg in arr {
            if let Some(t) = seg.get(0).and_then(|v| v.as_str()) {
                out.push_str(t);
            }
        }
    }
    if out.is_empty() {
        json!({ "ok": false, "from": sl, "to": tl, "error": "No translation" })
    } else {
        json!({ "ok": true, "from": sl, "to": tl, "translated": out })
    }
}
