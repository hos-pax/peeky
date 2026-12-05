// Ephemeral smart En <-> Fa mistyped-layout auto-detector, 1-key (F8) in-place rescue, and Persian ZWNJ polisher.
// Privacy contract: typed keystrokes stay strictly in a bounded RAM buffer (max 48 chars), cleared on word completion,
// focus change, navigation, mouse click, shortcut keys, or short idle — never persisted to disk or logged.
use std::collections::HashSet;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{mpsc, Mutex, OnceLock};
use std::time::{Duration, Instant};

use serde_json::json;
use windows::core::w;
use windows::Win32::Foundation::{HWND, LPARAM, WPARAM};
use windows::Win32::UI::Input::KeyboardAndMouse::{
    ActivateKeyboardLayout, GetKeyboardLayout, GetKeyboardLayoutList, LoadKeyboardLayoutW,
    SendInput, ToUnicodeEx, ACTIVATE_KEYBOARD_LAYOUT_FLAGS, HKL, INPUT, INPUT_0, INPUT_KEYBOARD,
    KEYBDINPUT, KEYBD_EVENT_FLAGS, KEYEVENTF_KEYUP, KEYEVENTF_UNICODE, KLF_ACTIVATE, VIRTUAL_KEY,
    VK_BACK, VK_CAPITAL, VK_CONTROL, VK_DELETE, VK_DOWN, VK_END, VK_ESCAPE, VK_HOME, VK_INSERT,
    VK_LCONTROL, VK_LEFT, VK_LMENU, VK_LSHIFT, VK_MENU, VK_NEXT, VK_PRIOR, VK_RCONTROL, VK_RETURN,
    VK_RIGHT, VK_RMENU, VK_RSHIFT, VK_SHIFT, VK_TAB, VK_UP,
};
use windows::Win32::UI::WindowsAndMessaging::{
    GetForegroundWindow, GetGUIThreadInfo, GetWindowThreadProcessId, PostMessageW, GUITHREADINFO,
    WM_INPUTLANGCHANGEREQUEST,
};

use crate::sys;

/// Marker placed on Peeky's synthetic SendInput events so the low-level hook never re-captures its own output.
pub const PEEKY_SYNTH_TAG: usize = 0x5045_4B59;

const MAX_BUF_CHARS: usize = 48;
const RESCUE_WINDOW_MS: u64 = 5200;

const PAIRS: &[(char, char)] = &[
    ('q', 'ض'), ('w', 'ص'), ('e', 'ث'), ('r', 'ق'), ('t', 'ف'), ('y', 'غ'), ('u', 'ع'), ('i', 'ه'), ('o', 'خ'), ('p', 'ح'), ('[', 'ج'), (']', 'چ'),
    ('a', 'ش'), ('s', 'س'), ('d', 'ی'), ('f', 'ب'), ('g', 'ل'), ('h', 'ا'), ('j', 'ت'), ('k', 'ن'), ('l', 'م'), (';', 'ک'), ('\'', 'گ'),
    ('z', 'ظ'), ('x', 'ط'), ('c', 'ز'), ('v', 'ر'), ('b', 'ذ'), ('n', 'د'), ('m', 'پ'), (',', 'و'),
    ('Q', 'ْ'), ('W', 'ٌ'), ('E', 'ٍ'), ('R', 'ً'), ('T', 'ُ'), ('Y', 'ِ'), ('U', 'َ'), ('I', 'ّ'), ('O', ']'), ('P', '['), ('{', '}'), ('}', '{'),
    ('A', 'ؤ'), ('S', 'ئ'), ('D', 'ي'), ('F', 'إ'), ('G', 'أ'), ('H', 'آ'), ('J', 'ة'), ('K', '»'), ('L', '«'), (':', ':'), ('"', '؛'),
    ('Z', 'ك'), ('X', 'ٓ'), ('C', 'ژ'), ('V', 'ٰ'), ('B', '\u{200C}'), ('N', 'ٔ'), ('M', 'ء'), ('?', '؟'), ('<', '>'), ('>', '<'),
];

const SUFFIXES: &[&str] = &[
    "هایشان", "هایمان", "هایتان", "هایم", "هایت", "هایش", "ها", "های", "ترین", "تر", "ام", "ات", "اش", "ایم", "اید", "اند", "ای",
];

// High-frequency everyday & tech Persian words (stored normalized: ی/ک, no ZWNJ).
const FA_WORDS: &[&str] = &[
    "سلام", "خوبی", "خوب", "خوبم", "خوش", "خسته", "چطوری", "چطور", "چرا", "چند", "چقدر", "چیزی", "چیز", "چشم", "چکار",
    "این", "اینا", "اون", "اونا", "اونجا", "اینجا", "کجا", "کدوم", "کی", "چه", "ممنون", "مرسی", "خواهش", "لطفا", "ببخشید",
    "خدافظ", "خداحافظ", "فعلا", "باشه", "باش", "بله", "اره", "آره", "نه", "خیر", "حتما", "شاید", "اصلا", "فقط", "خیلی",
    "زیاد", "کمتر", "بیشتر", "الان", "امروز", "فردا", "دیروز", "امشب", "صبح", "عصر", "ظهر", "شب", "روز", "هفته", "ماه", "سال",
    "ساعت", "دقیقه", "وقت", "وقتی", "همیشه", "هنوز", "بعد", "قبل", "دیگه", "همه", "هیچ", "هیچی", "یکی", "دوتا", "سه",
    "من", "تو", "شما", "ما", "ایشان", "خودم", "خودت", "خودش", "دارم", "داری", "داره", "داریم", "دارن", "ندارم", "نداری", "نداره",
    "هست", "هستم", "هستی", "هستیم", "نیست", "نیستم", "نیستی", "بود", "بودم", "بودی", "بودیم", "نبود", "شد", "شدم", "شدی", "شده", "نشد",
    "میشه", "نمیشه", "بشه", "نبشه", "میخوام", "میخوای", "میخواد", "نمیخوام", "میدونم", "نمیدونم", "میتونم", "نمیتونم",
    "میاد", "نمیاد", "میام", "میرم", "میری", "میره", "میرفت", "میده", "میدم", "میگه", "میگم", "میگی", "میبینم", "میزنم",
    "بیا", "برو", "بگو", "ببین", "بده", "بگیر", "بزن", "بنویس", "بفرست", "بخون", "بذار", "بزار", "بساز", "بکن", "نکن",
    "کرد", "کردم", "کردی", "کرده", "میکنم", "میکنی", "میکنه", "میکنیم", "نکرد", "گفت", "گفتم", "گفتی", "گفته",
    "داشت", "داشتم", "داشتی", "داشته", "نداشت", "برام", "برات", "براش", "برای", "واسه", "درباره", "پیش", "روی", "زیر", "توی",
    "ولی", "اما", "اگر", "اگه", "چون", "که", "تا", "با", "از", "در", "به", "هم", "پس", "یعنی", "البته", "واقعا", "تقریبا",
    "دوست", "عزیز", "رفیق", "داداش", "بچه", "بچه‌ها", "خانم", "آقا", "مردم", "زندگی", "حالت", "حال", "خبر", "چخبر",
    "کار", "کارت", "کارا", "برنامه", "سیستم", "لپتاپ", "کامپیوتر", "موس", "کیبورد", "مانیتور", "گوشی", "موبایل",
    "اینترنت", "سایت", "صفحه", "لینک", "فایل", "پوشه", "عکس", "فیلم", "ویدئو", "ویدیو", "آهنگ", "موزیک", "صدا", "متن",
    "پیام", "جواب", "سوال", "مشکل", "ارور", "باگ", "تست", "کد", "پروژه", "دانلود", "آپلود", "نصب", "آپدیت", "تنظیمات",
    "درست", "غلط", "خراب", "سالم", "جدید", "قدیمی", "بزرگ", "کوچیک", "قشنگ", "زیبا", "خفن", "عالی", "فوق", "بهتر", "بدتر",
    "سخت", "آسون", "سریع", "کند", "روشن", "خاموش", "شروع", "پایان", "تموم", "کامل", "آماده", "صبر", "عجله",
    "فارسی", "انگلیسی", "تایپ", "کپی", "پیست", "سرچ", "گوگل", "یوتیوب", "اینستاگرام", "تلگرام", "دیسکورد", "واتساپ", "اسپاتیفای",
    "بازی", "گیم", "کانتر", "استیم", "تهران", "ایران", "پول", "قیمت", "خرید", "فروش", "سفارش", "ارسال", "غذا", "چای", "قهوه",
    "هستن", "نیستن", "دارن", "میشد", "باشیم", "ببینم", "ببینیم", "بفهمم", "حواست", "حواسم", "دقیقا", "ساده", "راحت",
    "حساب", "شماره", "اسم", "اسمش", "فامیل", "آدرس", "ایمیل", "پسورد", "اکانت", "پروفایل", "سرور", "پینگ",
    "کتاب", "کتب", "چشم", "پسر", "دختر", "دلم", "سرم", "نظرت", "بهم", "بهش", "بهت", "ازم", "ازت", "ازش", "انقدر", "صدا", "ثانیه", "صبح", "خانه", "عشق", "خدا", "شما",
];

const EN_WORDS: &[&str] = &[
    "the", "and", "for", "that", "this", "with", "from", "have", "what", "when", "where", "which", "who", "how", "why",
    "you", "your", "are", "was", "were", "will", "would", "could", "should", "can", "cant", "not", "but", "just", "like",
    "good", "great", "nice", "cool", "best", "better", "bad", "work", "time", "make", "made", "need", "want", "know", "see",
    "look", "here", "there", "now", "then", "more", "most", "some", "many", "much", "only", "also", "very", "well", "back",
    "hello", "hey", "bye", "please", "thanks", "thank", "sorry", "okay", "yes", "nope", "yeah", "sure", "true", "false",
    "world", "home", "page", "name", "phone", "mail", "email", "link", "system", "project", "folder", "music", "video",
    "null", "none", "void", "const", "let", "var", "function", "return", "import", "export", "async", "await", "class",
    "struct", "enum", "impl", "pub", "fn", "match", "print", "console", "log", "error", "warn", "debug", "info", "data",
    "google", "youtube", "github", "gmail", "instagram", "telegram", "discord", "whatsapp", "spotify", "netflix", "steam",
    "peeky", "antigravity", "windows", "python", "node", "react", "rust", "cargo", "tauri", "docker", "vite", "next",
    "server", "client", "localhost", "index", "style", "script", "main", "app", "web", "http", "https", "www", "com",
    "test", "build", "run", "fix", "check", "start", "stop", "open", "close", "save", "load", "read", "write", "edit",
    "search", "find", "download", "upload", "install", "update", "login", "logout", "user", "admin", "config", "settings",
    "window", "screen", "lyrics", "audio", "sound", "file", "path", "text", "copy", "paste",
    "chat", "message", "reply", "send", "help", "code", "game", "play", "player", "team", "ping", "fps", "gpu",
    "cpu", "ram", "vram", "temp", "keyboard", "mouse", "monitor", "batman", "dark", "light", "theme", "glass", "status",
];

// Technical acronyms & short chat abbreviations lacking normal English vowels (must NOT trigger En->Fa).
const EN_TECH_ABBR: &[&str] = &[
    "npm", "npx", "src", "css", "scss", "html", "xml", "yml", "yaml", "json", "sql", "svg", "png", "jpg", "webp", "woff",
    "ttf", "pdf", "exe", "dll", "zip", "rar", "mp3", "mp4", "mkv", "wav", "avi", "mov", "gif", "ico", "md", "txt", "cfg",
    "env", "cmd", "pwd", "dir", "tmp", "pkg", "cls", "ssh", "ssl", "tls", "tcp", "udp", "dns", "vpn", "http", "https",
    "grpc", "smtp", "ctrl", "alt", "esc", "del", "tab", "caps", "rgb", "hsl", "hsv", "lrc", "sfx", "zwnj", "hwnd", "nvml",
    "dxgi", "wstr", "str", "btn", "lbl", "msg", "err", "req", "res", "ctx", "cfg", "std", "fmt", "sync", "llvm", "rustc",
    "wtf", "omg", "brb", "afk", "tbh", "imo", "imho", "idk", "smh", "fyi", "btw", "ggwp", "glhf", "csgo", "rtx", "gtx",
];

fn fa_dict() -> &'static HashSet<&'static str> {
    static SET: OnceLock<HashSet<&'static str>> = OnceLock::new();
    SET.get_or_init(|| FA_WORDS.iter().copied().collect())
}

fn en_dict() -> &'static HashSet<&'static str> {
    static SET: OnceLock<HashSet<&'static str>> = OnceLock::new();
    SET.get_or_init(|| EN_WORDS.iter().copied().collect())
}

fn en_abbr() -> &'static HashSet<&'static str> {
    static SET: OnceLock<HashSet<&'static str>> = OnceLock::new();
    SET.get_or_init(|| EN_TECH_ABBR.iter().copied().collect())
}

fn is_persian_letter(c: char) -> bool {
    matches!(
        c,
        '\u{0621}'..='\u{063A}' | '\u{0641}'..='\u{064A}' | '\u{067E}' | '\u{0686}' | '\u{0698}' | '\u{06A9}' | '\u{06AF}' | '\u{06CC}'
    )
}

fn is_fa_diacritic_or_rare_shift(c: char) -> bool {
    matches!(
        c,
        '\u{064B}'..='\u{0654}' | '\u{0670}' | '\u{0624}' | '\u{0626}' | '\u{0625}' | '\u{0623}' | '\u{0629}' | '«' | '»' | '؛'
    )
}

fn norm_fa_for_match(s: &str) -> String {
    s.chars()
        .filter(|&c| c != '\u{200C}' && !matches!(c, '\u{064B}'..='\u{0654}' | '\u{0670}'))
        .map(|c| match c {
            'ي' | 'ى' => 'ی',
            'ك' => 'ک',
            'ة' => 'ه',
            'أ' | 'إ' => 'ا',
            _ => c,
        })
        .collect()
}

fn en_to_fa_char(c: char) -> char {
    PAIRS.iter().find(|(en, _)| *en == c).map(|(_, fa)| *fa).unwrap_or(c)
}

fn fa_to_en_char(c: char) -> char {
    let norm = match c {
        'ي' => 'ی',
        'ك' => 'ک',
        other => other,
    };
    PAIRS.iter().find(|(_, fa)| *fa == norm).map(|(en, _)| *en).unwrap_or(c)
}

/// Converts text between English QWERTY and Windows Standard Persian automatically based on character balance.
pub fn fix_layout_auto(input: &str) -> (String, &'static str) {
    let latin = input.chars().filter(|c| c.is_ascii_alphabetic()).count();
    let persian = input.chars().filter(|&c| is_persian_letter(c)).count();
    if latin >= persian {
        (input.chars().map(en_to_fa_char).collect(), "fa")
    } else {
        (input.chars().map(fa_to_en_char).collect(), "en")
    }
}

/// Cleans Arabic Yeh/Kaf and applies automatic ZWNJ (نیم‌فاصله) rules to Persian prefixes/suffixes.
pub fn polish_persian(input: &str) -> String {
    let norm: String = input
        .chars()
        .map(|c| match c {
            '\u{064A}' | '\u{0649}' => '\u{06CC}',
            '\u{0643}' => '\u{06A9}',
            '\u{0629}' => '\u{0647}',
            c => c,
        })
        .collect();

    let mut lines_out = Vec::new();
    for line in norm.split('\n') {
        let tokens: Vec<&str> = line.split_whitespace().collect();
        if tokens.is_empty() {
            lines_out.push(String::new());
            continue;
        }
        let mut rebuilt: Vec<String> = Vec::with_capacity(tokens.len());
        let mut i = 0;
        while i < tokens.len() {
            let cur = tokens[i];
            if (cur == "می" || cur == "نمی") && i + 1 < tokens.len() {
                let next = tokens[i + 1];
                if next.chars().filter(|&c| is_persian_letter(c)).count() >= 2 {
                    rebuilt.push(format!("{cur}\u{200C}{next}"));
                    i += 2;
                    continue;
                }
            }
            if let Some(prev) = rebuilt.last_mut() {
                let prev_persian = prev.chars().filter(|&c| is_persian_letter(c)).count();
                let prev_ends_letter = prev.chars().last().is_some_and(is_persian_letter);
                if prev_persian >= 2 && prev_ends_letter && SUFFIXES.contains(&cur) {
                    let should_join = if cur == "ای" {
                        prev.ends_with('ه') || prev.ends_with('ا') || prev.ends_with('و')
                    } else if matches!(cur, "ام" | "ات" | "اش" | "اید" | "ایم" | "اند") {
                        prev.ends_with('ه')
                    } else {
                        true
                    };
                    if should_join {
                        prev.push('\u{200C}');
                        prev.push_str(cur);
                        i += 1;
                        continue;
                    }
                }
            }
            rebuilt.push(cur.to_string());
            i += 1;
        }
        let joined = rebuilt.join(" ");
        let mut clean = String::with_capacity(joined.len());
        let mut prev_zwnj = false;
        for c in joined.chars() {
            if c == '\u{200C}' {
                if !prev_zwnj {
                    clean.push(c);
                }
                prev_zwnj = true;
            } else {
                prev_zwnj = false;
                clean.push(c);
            }
        }
        lines_out.push(clean);
    }
    lines_out.join("\n")
}

// ---------------------------------------------------------------- Ephemeral mistype scoring engine

fn has_ascii_vowel(s: &str) -> bool {
    s.bytes().any(|b| matches!(b.to_ascii_lowercase(), b'a' | b'e' | b'i' | b'o' | b'u' | b'y'))
}

fn looks_like_valid_english_word(raw: &str) -> bool {
    let lower = raw.to_ascii_lowercase();
    let trimmed = lower.trim_matches(|c: char| matches!(c, ',' | '.' | ';' | '!' | '?' | ':' | '\'' | '"'));
    if trimmed.is_empty() {
        return false;
    }
    if en_dict().contains(trimmed) || en_abbr().contains(trimmed) {
        return true;
    }
    if let Some((base, suf)) = trimmed.split_once('\'') {
        if base.chars().all(|c| c.is_ascii_alphabetic())
            && !base.is_empty()
            && matches!(suf, "s" | "t" | "re" | "ve" | "ll" | "d" | "m")
        {
            return true;
        }
    }
    if !trimmed.chars().all(|c| c.is_ascii_alphabetic()) {
        return false;
    }
    let len = trimmed.len();
    if len < 3 {
        return has_ascii_vowel(trimmed);
    }
    if !has_ascii_vowel(trimmed) {
        return false;
    }
    // Check common English bigrams vs impossible clusters
    const EN_GOOD: &[&str] = &[
        "th", "he", "in", "er", "an", "re", "on", "at", "en", "nd", "ti", "es", "or", "te", "of", "ed", "is", "it",
        "al", "ar", "st", "to", "nt", "ng", "se", "ha", "as", "ou", "io", "le", "ve", "co", "me", "de", "hi", "ri",
        "ro", "ic", "ne", "ea", "ra", "ce", "li", "ch", "ll", "be", "ma", "si", "om", "ur", "sh", "ph", "ck", "oo", "ee",
        "wo", "rl", "ld", "pl", "gr", "tr", "br", "cr", "fr", "pr", "dr", "cl", "fl", "bl", "sl", "sp", "sm", "sn", "sw",
        "wh", "qu", "nk", "mp", "rt", "rn", "rm", "rk", "rd", "rs", "ow", "aw", "ew", "ai", "ay", "ey", "oy", "oa", "ie",
        "ue", "ui", "pe", "ek", "ky", "wa", "gh", "ig", "ot", "un", "uc", "ec", "ac", "ap", "up", "op", "ip",
    ];
    let bytes = trimmed.as_bytes();
    let mut hits = 0usize;
    let mut max_cons = 0usize;
    let mut cur_cons = 0usize;
    for b in bytes {
        if matches!(b, b'a' | b'e' | b'i' | b'o' | b'u' | b'y') {
            cur_cons = 0;
        } else {
            cur_cons += 1;
            max_cons = max_cons.max(cur_cons);
        }
    }
    if max_cons >= 5 {
        return false;
    }
    for w in bytes.windows(2) {
        let bg = std::str::from_utf8(w).unwrap_or("");
        if EN_GOOD.contains(&bg) {
            hits += 1;
        }
    }
    let min_hits = if len <= 4 { 1 } else { 2 };
    hits >= min_hits
}

fn has_embedded_persian_key_punct(tok: &str) -> bool {
    let chars: Vec<char> = tok.chars().collect();
    if chars.len() < 2 {
        return false;
    }
    // Brackets '[' / ']' or ';' / '\'' attached directly to letters are Persian letters ج چ ک گ
    for (i, &c) in chars.iter().enumerate() {
        let prev_alpha = i > 0 && chars[i - 1].is_ascii_alphabetic();
        let next_alpha = i + 1 < chars.len() && chars[i + 1].is_ascii_alphabetic();
        match c {
            '[' | ']' => {
                if prev_alpha || next_alpha {
                    return true;
                }
            }
            ',' | ';' => {
                // In English ',' or ';' NEVER appear before a letter inside a word token (e.g. o,fd or ;jf)
                if next_alpha || (i > 0 && i == chars.len() - 1 && c == ';' && chars.iter().all(|ch| ch.is_ascii_alphabetic() || *ch == ';') && !looks_like_valid_english_word(&tok[..tok.len() - 1])) {
                    return true;
                }
            }
            '\'' => {
                // Allow English contractions ('s, 't, 're, 've, 'll, 'd, 'm)
                if !looks_like_valid_english_word(tok) && (next_alpha || i == 0) {
                    return true;
                }
            }
            _ => {}
        }
    }
    false
}

fn persian_token_plausibility(fa_tok: &str) -> i32 {
    let norm = norm_fa_for_match(fa_tok);
    if norm.chars().count() < 2 {
        return 0;
    }
    if fa_dict().contains(norm.as_str()) {
        return 7;
    }
    let chars: Vec<char> = norm.chars().collect();
    let fa_count = chars.iter().filter(|&&c| is_persian_letter(c)).count();
    if fa_count == 0 || fa_count != chars.len() {
        return -4;
    }
    let vowels = chars.iter().filter(|&&c| matches!(c, 'ا' | 'و' | 'ی' | 'ه')).count();
    let mut score = if vowels >= 1 { 2 } else { -2 };
    // Persian high-frequency structural affixes
    if ["می", "نمی", "بر", "در", "هم", "بی", "نا", "با"].iter().any(|p| norm.starts_with(p)) && chars.len() >= 4 {
        score += 2;
    }
    if ["ام", "یم", "ید", "ند", "ها", "تر", "ون", "ین", "ان", "ست", "ود", "رد", "شد", "کن", "ده", "تم", "تی"].iter().any(|s| norm.ends_with(s)) {
        score += 2;
    }
    // Heavy Arabic-only letters rarely cluster together in casual typed Persian words
    let heavy = chars.iter().filter(|&&c| matches!(c, 'ض' | 'ث' | 'ذ' | 'ظ' | 'ط')).count();
    if heavy >= 2 {
        score -= 4;
    }
    score
}

fn contains_disqualifying_syntax(s: &str) -> bool {
    if s.contains("://") || s.contains("www.") {
        return true;
    }
    let bad = ['/', '\\', '@', '#', '=', '+', '_', '$', '%', '&', '*', '(', ')', '{', '}', '<', '>', '|', '~', '^', ':'];
    if s.chars().any(|c| bad.contains(&c)) {
        return true;
    }
    // Reject mixed numbers + letters (versions/passwords/IDs like cs2, mp3, win11)
    let has_digit = s.chars().any(|c| c.is_ascii_digit());
    let has_alpha = s.chars().any(|c| c.is_alphabetic());
    has_digit && has_alpha
}

fn detect_en_to_fa(clean_raw: &str, clean_alt: &str, stricter: bool) -> Option<String> {
    let raw_toks: Vec<&str> = clean_raw.split_whitespace().collect();
    let alt_toks: Vec<&str> = clean_alt.split_whitespace().collect();
    if raw_toks.is_empty() || raw_toks.len() != alt_toks.len() {
        return None;
    }
    let char_len = clean_raw.chars().count();
    if char_len < 3 {
        return None;
    }

    let mut total_score = 0i32;
    let mut strong_tokens = 0usize;
    let mut english_valid_tokens = 0usize;

    for (&rt, &at) in raw_toks.iter().zip(alt_toks.iter()) {
        // Reject camelCase code identifiers (e.g. getUserData) unless uppercase is valid Shift-Persian (H=آ, C=ژ, B=ZWNJ)
        let bytes = rt.as_bytes();
        let has_camel = bytes.windows(2).any(|w| {
            w[0].is_ascii_lowercase() && w[1].is_ascii_uppercase() && !matches!(w[1], b'H' | b'C' | b'B')
        });
        if has_camel {
            return None;
        }
        if looks_like_valid_english_word(rt) && !has_embedded_persian_key_punct(rt) {
            english_valid_tokens += 1;
            total_score -= 7;
            continue;
        }

        let mut tok_score = 0i32;
        if has_embedded_persian_key_punct(rt) {
            tok_score += 6;
        }
        let pure_alpha = rt.chars().all(|c| c.is_ascii_alphabetic());
        if pure_alpha && rt.len() >= 4 && !has_ascii_vowel(rt) && !en_abbr().contains(rt.to_ascii_lowercase().as_str()) {
            tok_score += 4;
        }
        let fa_plaus = persian_token_plausibility(at);
        tok_score += fa_plaus;

        if tok_score >= 5 {
            strong_tokens += 1;
        }
        total_score += tok_score;
    }

    if english_valid_tokens > 0 && strong_tokens == 0 {
        return None;
    }
    let need = if stricter {
        7
    } else if char_len == 3 {
        // 3-char tokens must either contain Persian punctuation [, ], ;, ' or hit FA_WORDS cleanly
        if raw_toks[0].chars().any(|c| matches!(c, '[' | ']' | ';' | '\'' | ',')) || fa_dict().contains(norm_fa_for_match(alt_toks[0]).as_str()) {
            6
        } else {
            99
        }
    } else {
        5
    };

    if total_score >= need && strong_tokens >= 1 {
        let out = if clean_alt.contains(' ') || clean_alt.contains("می ") || clean_alt.contains("نمی ") {
            polish_persian(clean_alt)
        } else {
            clean_alt.to_string()
        };
        if out != clean_raw {
            return Some(out);
        }
    }
    None
}

fn detect_fa_to_en(clean_raw: &str, clean_alt: &str, stricter: bool) -> Option<String> {
    let raw_toks: Vec<&str> = clean_raw.split_whitespace().collect();
    let alt_toks: Vec<&str> = clean_alt.split_whitespace().collect();
    if raw_toks.is_empty() || raw_toks.len() != alt_toks.len() {
        return None;
    }
    if clean_raw.chars().count() < 3 {
        return None;
    }

    let mut total_score = 0i32;
    let mut strong_tokens = 0usize;

    for (&rt, &at) in raw_toks.iter().zip(alt_toks.iter()) {
        let fa_norm = norm_fa_for_match(rt);
        if fa_dict().contains(fa_norm.as_str()) {
            return None;
        }
        // Standard Persian suffix check (e.g. برنامه + ها)
        if SUFFIXES.iter().any(|s| fa_norm.ends_with(s) && fa_norm.chars().count() > s.chars().count() + 2) {
            return None;
        }

        let mut tok_score = 0i32;
        if rt.chars().any(is_fa_diacritic_or_rare_shift) {
            tok_score += 5;
        }
        // English common vowels/letters e(ث), w(ص), y(غ), z(ظ), q(ض), b(ذ) rarely cluster in everyday Persian
        if rt.chars().any(|c| matches!(c, 'ث' | 'ض' | 'ص' | 'ذ' | 'ظ' | 'غ')) {
            tok_score += 2;
        }
        let lower_at = at.to_ascii_lowercase();
        if en_dict().contains(lower_at.as_str()) || (lower_at.len() >= 3 && en_abbr().contains(lower_at.as_str())) {
            tok_score += 7;
        } else if looks_like_valid_english_word(at) {
            let fa_p = persian_token_plausibility(rt);
            if at.len() >= 4 && fa_p < 4 {
                tok_score += 5;
            } else {
                tok_score += 3;
                if fa_p >= 4 {
                    tok_score -= 5;
                }
            }
        } else {
            tok_score -= 5;
        }

        if tok_score >= 4 {
            strong_tokens += 1;
        }
        total_score += tok_score;
    }

    let need = if stricter { 6 } else if clean_raw.chars().count() == 3 { 7 } else { 5 };
    if total_score >= need && strong_tokens >= 1 && clean_alt.chars().all(|c| c.is_ascii()) {
        let out = clean_alt.to_string();
        if out != clean_raw {
            return Some(out);
        }
    }
    None
}

/// Pure classifier returning `(target_lang, fixed_text)` if `raw` typed under `src_lang` ("en" or "fa")
/// strongly indicates a wrong keyboard layout. Uses `alt` if provided (computed via live Win32 `ToUnicodeEx`),
/// or falls back to standard layout mapping.
pub fn analyze_mistype(raw: &str, alt: Option<&str>, src_lang: &str, stricter: bool) -> Option<(&'static str, String)> {
    let trimmed = raw.trim_start();
    if trimmed.is_empty() {
        return None;
    }
    let trim_len = trimmed.trim_end().len();
    if trim_len == 0 {
        return None;
    }
    let clean_raw = &trimmed[..trim_len];
    let trailing = &trimmed[trim_len..];
    if contains_disqualifying_syntax(clean_raw) {
        return None;
    }

    let computed_alt: String = match alt {
        Some(a) => a.trim().to_string(),
        None => {
            if src_lang == "en" {
                clean_raw.chars().map(en_to_fa_char).collect()
            } else {
                clean_raw.chars().map(fa_to_en_char).collect()
            }
        }
    };
    if computed_alt.trim().is_empty() {
        return None;
    }

    if src_lang == "en" {
        detect_en_to_fa(clean_raw, &computed_alt, stricter).map(|f| ("fa", format!("{f}{trailing}")))
    } else if src_lang == "fa" {
        detect_fa_to_en(clean_raw, &computed_alt, stricter).map(|f| ("en", format!("{f}{trailing}")))
    } else {
        None
    }
}

// ---------------------------------------------------------------- OS keyboard switching & in-place rescue

fn key_vk_input(vk: u16, up: bool) -> INPUT {
    INPUT {
        r#type: INPUT_KEYBOARD,
        Anonymous: INPUT_0 {
            ki: KEYBDINPUT {
                wVk: VIRTUAL_KEY(vk),
                wScan: 0,
                dwFlags: if up { KEYEVENTF_KEYUP } else { KEYBD_EVENT_FLAGS(0) },
                time: 0,
                dwExtraInfo: PEEKY_SYNTH_TAG,
            },
        },
    }
}

fn unicode_unit_inputs(unit: u16) -> [INPUT; 2] {
    let down = INPUT {
        r#type: INPUT_KEYBOARD,
        Anonymous: INPUT_0 {
            ki: KEYBDINPUT {
                wVk: VIRTUAL_KEY(0),
                wScan: unit,
                dwFlags: KEYEVENTF_UNICODE,
                time: 0,
                dwExtraInfo: PEEKY_SYNTH_TAG,
            },
        },
    };
    let up = INPUT {
        r#type: INPUT_KEYBOARD,
        Anonymous: INPUT_0 {
            ki: KEYBDINPUT {
                wVk: VIRTUAL_KEY(0),
                wScan: unit,
                dwFlags: KEYEVENTF_UNICODE | KEYEVENTF_KEYUP,
                time: 0,
                dwExtraInfo: PEEKY_SYNTH_TAG,
            },
        },
    };
    [down, up]
}

unsafe fn release_modifiers() {
    let keys = [
        VK_MENU.0, VK_LMENU.0, VK_RMENU.0,
        VK_CONTROL.0, VK_LCONTROL.0, VK_RCONTROL.0,
        VK_SHIFT.0, VK_LSHIFT.0, VK_RSHIFT.0,
    ];
    let ups: Vec<INPUT> = keys.into_iter().map(|k| key_vk_input(k, true)).collect();
    SendInput(&ups, std::mem::size_of::<INPUT>() as i32);
}

unsafe fn switch_fg_keyboard(lang: &str) {
    let fg: HWND = GetForegroundWindow();
    if fg.0.is_null() {
        return;
    }
    let target_primary = if lang == "fa" { 0x29usize } else { 0x09usize };
    let hkl = find_installed_hkl(target_primary).unwrap_or_else(|| {
        let id = if lang == "fa" { w!("00000429") } else { w!("00000409") };
        LoadKeyboardLayoutW(id, KLF_ACTIVATE).unwrap_or_default()
    });
    if !hkl.0.is_null() {
        let _ = ActivateKeyboardLayout(hkl, ACTIVATE_KEYBOARD_LAYOUT_FLAGS(0));
        let _ = PostMessageW(Some(fg), WM_INPUTLANGCHANGEREQUEST, WPARAM(0), LPARAM(hkl.0 as isize));
    }
}

unsafe fn find_installed_hkl(primary_lang: usize) -> Option<HKL> {
    let count = GetKeyboardLayoutList(None);
    if count <= 0 || count > 32 {
        return None;
    }
    let mut list = vec![HKL::default(); count as usize];
    let got = GetKeyboardLayoutList(Some(&mut list));
    for hkl in list.into_iter().take(got.max(0) as usize) {
        let lang_id = (hkl.0 as usize) & 0xFFFF;
        if (lang_id & 0x3FF) == primary_lang {
            return Some(hkl);
        }
    }
    None
}

unsafe fn fg_layout_info(fg: HWND) -> (&'static str, HKL, bool) {
    let mut tid = GetWindowThreadProcessId(fg, None);
    let mut gti = GUITHREADINFO { cbSize: std::mem::size_of::<GUITHREADINFO>() as u32, ..Default::default() };
    if GetGUIThreadInfo(0, &mut gti).is_ok() && !gti.hwndFocus.0.is_null() {
        let focus_tid = GetWindowThreadProcessId(gti.hwndFocus, None);
        if focus_tid != 0 {
            tid = focus_tid;
        }
    }
    let hkl = GetKeyboardLayout(tid);
    let primary = (hkl.0 as usize) & 0x3FF;
    let lang = match primary {
        0x29 | 0x01 => "fa",
        0x09 => "en",
        _ => "other",
    };

    // Slightly stricter scoring in code editors/terminals so variables/CLI commands never false-alarm
    let pid = sys::pid_of(fg);
    let stricter = sys::exe_of_pid(pid).is_some_and(|e| {
        let low = e.to_ascii_lowercase();
        ["code.exe", "antigravity.exe", "devenv.exe", "cursor.exe", "cmd.exe", "powershell.exe", "pwsh.exe", "windowsterminal.exe", "wt.exe"]
            .iter()
            .any(|s| low.ends_with(s))
    });
    (lang, hkl, stricter)
}

unsafe fn translate_vk_with_hkl(vk: u32, scan: u32, shift: bool, caps: bool, hkl: HKL) -> Option<char> {
    let mut ks = [0u8; 256];
    if shift {
        ks[VK_SHIFT.0 as usize] = 0x80;
    }
    if caps {
        ks[VK_CAPITAL.0 as usize] = 0x01;
    }
    let mut buf = [0u16; 8];
    // Flag 0x04 (Win10 1607+) inspects key without modifying dead-key state
    let rc = ToUnicodeEx(vk, scan, &ks, &mut buf, 4, Some(hkl));
    if rc == 1 {
        let u = buf[0];
        if u >= 0x20 {
            return char::from_u32(u as u32);
        }
    }
    None
}

// ---------------------------------------------------------------- Live ephemeral hook worker & F8 rescue state

pub enum KeyMsg {
    Key {
        vk: u32,
        scan: u32,
        shift: bool,
        caps: bool,
        mods: bool,
    },
    Rescue,
    Clear,
}

#[derive(Clone)]
struct TrackedChar {
    raw: char,
    alt: char,
}

#[derive(Clone)]
struct ActiveSuggestion {
    id: u64,
    fg_hwnd: isize,
    typed_utf16_len: usize,
    raw_preview: String,
    fixed: String,
    target_lang: &'static str,
}

pub static RESCUE_UNTIL_MS: AtomicU64 = AtomicU64::new(0);
static INTERRUPT_SEQ: AtomicU64 = AtomicU64::new(0);
static PAUSED: AtomicBool = AtomicBool::new(false);
static WORKER_TX: OnceLock<mpsc::SyncSender<KeyMsg>> = OnceLock::new();
static ACTIVE: OnceLock<Mutex<Option<ActiveSuggestion>>> = OnceLock::new();

fn active_slot() -> &'static Mutex<Option<ActiveSuggestion>> {
    ACTIVE.get_or_init(|| Mutex::new(None))
}

pub fn set_paused(paused: bool) {
    let was = PAUSED.swap(paused, Ordering::Relaxed);
    if paused && !was {
        on_caret_interrupt();
    }
}

pub fn is_paused() -> bool {
    PAUSED.load(Ordering::Relaxed)
}

pub fn is_rescue_window_open() -> bool {
    RESCUE_UNTIL_MS.load(Ordering::Relaxed) > sys::now_ms()
}

pub fn claim_rescue_window() -> bool {
    let now = sys::now_ms();
    let until = RESCUE_UNTIL_MS.load(Ordering::SeqCst);
    if until > now && RESCUE_UNTIL_MS.compare_exchange(until, 0, Ordering::SeqCst, Ordering::SeqCst).is_ok() {
        if let Some(tx) = WORKER_TX.get() {
            let _ = tx.try_send(KeyMsg::Rescue);
        }
        return true;
    }
    false
}

pub fn on_caret_interrupt() {
    INTERRUPT_SEQ.fetch_add(1, Ordering::Relaxed);
    RESCUE_UNTIL_MS.store(0, Ordering::Relaxed);
    if let Some(tx) = WORKER_TX.get() {
        let _ = tx.try_send(KeyMsg::Clear);
    }
}

pub fn push_key_event(msg: KeyMsg) {
    if let Some(tx) = WORKER_TX.get() {
        let _ = tx.try_send(msg);
    }
}

/// Replaces the tracked mistyped run in place with `SendInput` Unicode (preserves clipboard) and switches layout.
pub fn trigger_rescue_now() -> bool {
    static RESCUE_LOCK: OnceLock<Mutex<()>> = OnceLock::new();
    let _guard = RESCUE_LOCK.get_or_init(|| Mutex::new(())).lock().unwrap_or_else(|e| e.into_inner());
    let sug = active_slot().lock().unwrap().take();
    RESCUE_UNTIL_MS.store(0, Ordering::SeqCst);
    let Some(sug) = sug else { return false };

    let delete_count = sug.typed_utf16_len.min(64);
    if delete_count == 0 || sug.fixed.is_empty() {
        return false;
    }
    unsafe {
        let mut fg = GetForegroundWindow();
        // If user clicked Peeky's own pill to rescue, refocus the original target window cleanly first
        if fg.0 as isize != sug.fg_hwnd && sys::pid_of(fg) == std::process::id() {
            let target = HWND(sug.fg_hwnd as *mut _);
            sys::force_foreground(target);
            std::thread::sleep(Duration::from_millis(35));
            fg = GetForegroundWindow();
        }
        if fg.0 as isize != sug.fg_hwnd {
            sys::helper(json!({ "t": "mistype-clear" }));
            return false;
        }
        release_modifiers();
        std::thread::sleep(Duration::from_millis(12));

        let mut backs = Vec::with_capacity(delete_count * 2);
        for _ in 0..delete_count {
            backs.push(key_vk_input(VK_BACK.0, false));
            backs.push(key_vk_input(VK_BACK.0, true));
        }
        SendInput(&backs, std::mem::size_of::<INPUT>() as i32);
        std::thread::sleep(Duration::from_millis(18));

        let units: Vec<u16> = sug.fixed.encode_utf16().collect();
        for chunk in units.chunks(24) {
            let mut batch = Vec::with_capacity(chunk.len() * 2);
            for &u in chunk {
                let pair = unicode_unit_inputs(u);
                batch.push(pair[0]);
                batch.push(pair[1]);
            }
            SendInput(&batch, std::mem::size_of::<INPUT>() as i32);
            if units.len() > 24 {
                std::thread::sleep(Duration::from_millis(4));
            }
        }
        std::thread::sleep(Duration::from_millis(14));
        switch_fg_keyboard(sug.target_lang);
    }

    let preview: String = sug.fixed.trim().chars().take(48).collect();
    sys::helper(json!({
        "t": "persian-res",
        "ok": true,
        "mode": "auto",
        "lang": sug.target_lang,
        "from": sug.raw_preview,
        "preview": preview
    }));
    true
}

fn is_caret_reset_vk(vk: u32) -> bool {
    matches!(
        vk as u16,
        v if v == VK_RETURN.0
            || v == VK_TAB.0
            || v == VK_ESCAPE.0
            || v == VK_LEFT.0
            || v == VK_RIGHT.0
            || v == VK_UP.0
            || v == VK_DOWN.0
            || v == VK_HOME.0
            || v == VK_END.0
            || v == VK_PRIOR.0
            || v == VK_NEXT.0
            || v == VK_DELETE.0
            || v == VK_INSERT.0
    )
}

fn clear_tracker(buf: &mut Vec<TrackedChar>, active_id: &mut u64) {
    if !buf.is_empty() {
        buf.clear();
    }
    if RESCUE_UNTIL_MS.swap(0, Ordering::Relaxed) != 0 || active_slot().lock().unwrap().take().is_some() {
        *active_id += 1;
        sys::helper(json!({ "t": "mistype-clear" }));
    }
}

pub fn ensure_watcher_started() {
    if WORKER_TX.get().is_some() {
        return;
    }
    let (tx, rx) = mpsc::sync_channel::<KeyMsg>(128);
    if WORKER_TX.set(tx).is_err() {
        return;
    }
    std::thread::spawn(move || {
        let mut buf: Vec<TrackedChar> = Vec::with_capacity(MAX_BUF_CHARS);
        let mut last_hwnd: isize = 0;
        let mut buf_lang: &'static str = "";
        let mut last_at = Instant::now();
        let mut last_int = INTERRUPT_SEQ.load(Ordering::Relaxed);
        let mut active_id: u64 = 1;
        let mut last_emitted_raw = String::new();
        let mut hkl_cache: (Instant, Option<HKL>, Option<HKL>) = (Instant::now() - Duration::from_secs(10), None, None);

        loop {
            let ev = match rx.recv_timeout(Duration::from_millis(450)) {
                Ok(e) => e,
                Err(mpsc::RecvTimeoutError::Timeout) => {
                    if RESCUE_UNTIL_MS.load(Ordering::Relaxed) > 0 && !is_rescue_window_open() {
                        clear_tracker(&mut buf, &mut active_id);
                        last_emitted_raw.clear();
                    }
                    continue;
                }
                Err(_) => break,
            };

            let int_now = INTERRUPT_SEQ.load(Ordering::Relaxed);
            if int_now != last_int {
                last_int = int_now;
                clear_tracker(&mut buf, &mut active_id);
                last_emitted_raw.clear();
            }

            match ev {
                KeyMsg::Clear => {
                    clear_tracker(&mut buf, &mut active_id);
                    last_emitted_raw.clear();
                    continue;
                }
                KeyMsg::Rescue => {
                    let _ = trigger_rescue_now();
                    buf.clear();
                    last_emitted_raw.clear();
                    active_id += 1;
                    continue;
                }
                KeyMsg::Key { vk, scan, shift, caps, mods } => {
                    if PAUSED.load(Ordering::Relaxed) {
                        clear_tracker(&mut buf, &mut active_id);
                        last_emitted_raw.clear();
                        continue;
                    }
                    if mods || is_caret_reset_vk(vk) {
                        clear_tracker(&mut buf, &mut active_id);
                        last_emitted_raw.clear();
                        continue;
                    }

                    unsafe {
                        let fg = GetForegroundWindow();
                        let fg_id = fg.0 as isize;
                        if fg.0.is_null() {
                            continue;
                        }
                        if fg_id != last_hwnd || last_at.elapsed() > Duration::from_secs(5) {
                            clear_tracker(&mut buf, &mut active_id);
                            last_emitted_raw.clear();
                            last_hwnd = fg_id;
                        }
                        last_at = Instant::now();

                        let (src_lang, cur_hkl, stricter) = fg_layout_info(fg);
                        if vk == VK_BACK.0 as u32 {
                            buf.pop();
                            if buf.is_empty() {
                                clear_tracker(&mut buf, &mut active_id);
                                last_emitted_raw.clear();
                                continue;
                            }
                        } else {
                            if src_lang == "other" {
                                clear_tracker(&mut buf, &mut active_id);
                                last_emitted_raw.clear();
                                continue;
                            }
                            if !buf_lang.is_empty() && buf_lang != src_lang {
                                clear_tracker(&mut buf, &mut active_id);
                                last_emitted_raw.clear();
                            }
                            buf_lang = src_lang;

                            let Some(raw_ch) = translate_vk_with_hkl(vk, scan, shift, caps, cur_hkl) else {
                                continue;
                            };
                            if hkl_cache.0.elapsed() >= Duration::from_secs(5) {
                                hkl_cache = (Instant::now(), find_installed_hkl(0x29), find_installed_hkl(0x09));
                            }
                            let target_hkl = if src_lang == "en" { hkl_cache.1 } else { hkl_cache.2 };
                            let alt_ch = target_hkl
                                .and_then(|ah| translate_vk_with_hkl(vk, scan, shift, caps, ah))
                                .unwrap_or_else(|| if src_lang == "en" { en_to_fa_char(raw_ch) } else { fa_to_en_char(raw_ch) });

                            buf.push(TrackedChar { raw: raw_ch, alt: alt_ch });
                            if buf.len() > MAX_BUF_CHARS {
                                if let Some(sp) = buf.iter().position(|c| c.raw == ' ') {
                                    buf.drain(..=sp);
                                } else {
                                    buf.remove(0);
                                }
                            }
                        }

                        // Build raw & alt strings from tracked RAM buffer
                        let raw_s: String = buf.iter().map(|c| c.raw).collect();
                        let alt_s: String = buf.iter().map(|c| c.alt).collect();

                        // If the latest finished word (just followed by Space) was valid in src_lang and there isn't an active mistype,
                        // reset buffer so subsequent mistyped words never drag valid prior words into replacement.
                        if raw_s.ends_with(' ') && !is_rescue_window_open() {
                            let pre = raw_s.trim_end();
                            let last_tok = pre.split_whitespace().last().unwrap_or("");
                            if !last_tok.is_empty() {
                                let valid_cur = if src_lang == "en" {
                                    looks_like_valid_english_word(last_tok) && !has_embedded_persian_key_punct(last_tok)
                                } else {
                                    fa_dict().contains(norm_fa_for_match(last_tok).as_str()) || persian_token_plausibility(last_tok) >= 4
                                };
                                if valid_cur {
                                    buf.clear();
                                    continue;
                                }
                            }
                        }

                        if let Some((target_lang, fixed)) = analyze_mistype(&raw_s, Some(&alt_s), src_lang, stricter) {
                            let trim_lead = raw_s.len() - raw_s.trim_start().len();
                            let replace_slice = &raw_s[trim_lead..];
                            let typed_utf16_len = replace_slice.encode_utf16().count();
                            let raw_preview: String = replace_slice.trim().chars().take(36).collect();
                            let fixed_preview: String = fixed.trim().chars().take(36).collect();
                            if typed_utf16_len >= 3 && raw_preview != fixed_preview {
                                let until = sys::now_ms() + RESCUE_WINDOW_MS;
                                RESCUE_UNTIL_MS.store(until, Ordering::SeqCst);
                                if last_emitted_raw.is_empty() {
                                    active_id += 1;
                                }
                                let sug = ActiveSuggestion {
                                    id: active_id,
                                    fg_hwnd: fg_id,
                                    typed_utf16_len,
                                    raw_preview: raw_preview.clone(),
                                    fixed: fixed.clone(),
                                    target_lang,
                                };
                                *active_slot().lock().unwrap() = Some(sug);
                                if raw_preview != last_emitted_raw {
                                    last_emitted_raw = raw_preview.clone();
                                    sys::helper(json!({
                                        "t": "mistype-hint",
                                        "id": active_id,
                                        "raw": raw_preview,
                                        "fixed": fixed_preview,
                                        "lang": target_lang,
                                        "ttlMs": RESCUE_WINDOW_MS,
                                    }));
                                }
                            }
                        } else if is_rescue_window_open() && raw_s.trim().is_empty() {
                            clear_tracker(&mut buf, &mut active_id);
                            last_emitted_raw.clear();
                        }
                    }
                }
            }
        }
    });
}
