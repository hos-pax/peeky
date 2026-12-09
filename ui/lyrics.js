/* Peeky v11.3 — Media Player, Kinetic Lyrics & Track Scrubber */
(() => {
'use strict';
const Q = window.__qazi;
const _ = Q._;
const { $, views, stackList, st, clamp, pad, svg, setIcon, holdKeys, releaseKeys } = Q;

// Cover palette extractor: illuminates active karaoke lyrics & art halo from the album cover without changing background skin
const lyrCv = document.createElement('canvas'); lyrCv.width = 16; lyrCv.height = 16;
const lyrG = lyrCv.getContext('2d', { willReadFrequently: true });
function setLyricPalette(c1, c2, c3) {
  const r = document.documentElement.style;
  if (!c1) {
    Q.cachedThemeCols.lyr1 = '#6a45ff'; Q.cachedThemeCols.lyr2 = '#9466ff'; Q.cachedThemeCols.lyr3 = '#c08cff';
    r.removeProperty('--lyr1'); r.removeProperty('--lyr2'); r.removeProperty('--lyr3');
  } else {
    Q.cachedThemeCols.lyr1 = c1; Q.cachedThemeCols.lyr2 = c2; Q.cachedThemeCols.lyr3 = c3;
    r.setProperty('--lyr1', c1); r.setProperty('--lyr2', c2); r.setProperty('--lyr3', c3);
  }
}
function extractCoverLyricPalette(img) {
  try {
    lyrG.clearRect(0, 0, 16, 16);
    lyrG.drawImage(img, 0, 0, 16, 16);
    const d = lyrG.getImageData(0, 0, 16, 16).data;
    let bestS = -1, br = 148, bg = 102, bb = 255;
    let secS = -1, sr = 56, sg = 189, sb = 248;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 160) continue;
      const R = d[i], G = d[i + 1], B = d[i + 2];
      const mx = Math.max(R, G, B), mn = Math.min(R, G, B), l = (mx + mn) / 2;
      if (l < 26 || l > 242) continue;
      const sat = (mx - mn) / Math.max(1, 255 - Math.abs(2 * l - 255));
      const score = sat * (1.2 - Math.abs(l - 135) / 140);
      if (score > bestS) {
        if (Math.hypot(R - br, G - bg, B - bb) > 55) { secS = bestS; sr = br; sg = bg; sb = bb; }
        bestS = score; br = R; bg = G; bb = B;
      } else if (score > secS && Math.hypot(R - br, G - bg, B - bb) > 55) {
        secS = score; sr = R; sg = G; sb = B;
      }
    }
    if (bestS < 0.14) { setLyricPalette(null); return; }
    const lift = (v, k, f = 0) => clamp(Math.round(v * k + f), 58, 252);
    const c1 = `rgb(${lift(br, 0.92)}, ${lift(bg, 0.92)}, ${lift(bb, 0.92)})`;
    const c2 = secS > 0.16
      ? `rgb(${lift(sr, 0.96, 36)}, ${lift(sg, 0.96, 36)}, ${lift(sb, 0.96, 36)})`
      : `rgb(${lift(br, 0.72, 72)}, ${lift(bg, 0.72, 72)}, ${lift(bb, 0.72, 72)})`;
    const c3 = `rgb(${lift(br, 0.56, 112)}, ${lift(bg, 0.56, 112)}, ${lift(bb, 0.56, 112)})`;
    setLyricPalette(c1, c2, c3);
  } catch { setLyricPalette(null); }
}
function setArt(b64) {
  const art = $('#art');
  if (!b64) { art.style.backgroundImage = ''; art.innerHTML = svg('note'); setLyricPalette(null); return; }
  const url = `data:image/png;base64,${b64}`;
  const img = new Image();
  img.onload = () => { art.style.backgroundImage = `url(${url})`; art.innerHTML = ''; extractCoverLyricPalette(img); };
  img.onerror = () => setArt(null);
  img.src = url;
}
// ------------------------------------------------------------ synced song lyrics (always-on 2-4 word phrase-chunked kinetic typography)
let lyrWordEls = [], lyrWordBounds = [], lyrLastWord = -2, lyrBeatT = 0, lyrChunkKey = '', lyrChunkCache = { key: '', chunks: [] };
function fmtLyrT(ms) {
  const s = Math.max(0, Math.floor(ms / 1000)), m = Math.floor(s / 60);
  return m + ':' + String(s % 60).padStart(2, '0');
}
function artBeat() {
  const art = $('#art');
  if (!art) return;
  art.classList.remove('lyr-beat'); void art.offsetWidth; art.classList.add('lyr-beat');
  clearTimeout(lyrBeatT);
  lyrBeatT = setTimeout(() => art.classList.remove('lyr-beat'), 260);
}
function buildPhraseChunks(rawLine, lineStart, lineEnd, rawWords, off) {
  const clean = String(rawLine || '').replace(/\s+/g, ' ').trim();
  if (!clean) return [];

  // Enhanced LRC (<mm:ss.xx>word): use exact per-word timestamps directly
  if (Array.isArray(rawWords) && rawWords.length >= 2) {
    const n = rawWords.length;
    const k = clamp(Math.ceil(n / 3), 1, Math.max(1, Math.floor(n / 2) || 1));
    const q = Math.floor(n / k), rem = n % k;
    const out = [];
    let idx = 0;
    for (let i = 0; i < k; i++) {
      const take = q + (i < rem ? 1 : 0);
      const slice = rawWords.slice(idx, idx + take);
      idx += take;
      if (!slice.length) continue;
      const wMs = slice.map((w) => Math.max(0, (Number(w.ms) || 0) + (Number(off) || 0)));
      const sMs = i === 0 ? Math.min(lineStart, wMs[0]) : wMs[0];
      const nextChunkFirst = idx < n ? Math.max(0, (Number(rawWords[idx].ms) || 0) + (Number(off) || 0)) : lineEnd;
      const eMs = i === k - 1 ? Math.max(sMs + 450, lineEnd) : Math.max(sMs + 400, nextChunkFirst);
      out.push({ words: slice.map((w) => w.text), wMs, start: sMs, end: eMs, beamEnd: eMs });
    }
    if (out.length) return out;
  }

  const words = clean.split(' ').filter(Boolean);
  const n = words.length;
  // Cap vocal span when a long instrumental gap separates lines so words finish while sung, not minutes later
  const estVocalSpan = clamp(clean.length * 90 + 1350, 1700, 7200);
  const fullSpan = Math.max(600, lineEnd - lineStart);
  const vocalEnd = fullSpan > estVocalSpan + 2400 ? lineStart + estVocalSpan : lineEnd;
  const span = Math.max(600, vocalEnd - lineStart);

  if (n <= 3 || (n === 4 && clean.length <= 26)) {
    return [{ words, start: lineStart, end: lineEnd, beamEnd: vocalEnd }];
  }
  const byCount = Math.ceil(n / 3);
  const byChars = Math.ceil(clean.length / 26);
  const k = clamp(Math.max(byCount, byChars), 2, Math.max(2, Math.floor(n / 2)));
  const q = Math.floor(n / k), rem = n % k;
  const groups = [];
  let offW = 0;
  for (let i = 0; i < k; i++) {
    const take = q + (i < rem ? 1 : 0);
    groups.push(words.slice(offW, offW + take));
    offW += take;
  }
  const weights = groups.map((cw) => cw.reduce((s, w) => s + Math.max(2, w.length) + 1.8, 0));
  const totalW = Math.max(1, weights.reduce((a, b) => a + b, 0));
  let acc = 0;
  return groups.map((cw, ci) => {
    const sMs = lineStart + (acc / totalW) * span;
    acc += weights[ci];
    const bEnd = lineStart + (acc / totalW) * span;
    const eMs = ci === groups.length - 1 ? lineEnd : bEnd;
    return { words: cw, start: sMs, end: eMs, beamEnd: bEnd };
  });
}
function resetLyrics(key, title, artist) {
  st.lyrics = { key: key || '', status: '', track: title || '', artist: artist || '', synced: [], plain: '', instrumental: false, timedMode: 'none', offsetMs: 0 };
  st.lyricsIdx = -2;
  st.lyricsQueryOpen = false;
  lyrWordEls = []; lyrWordBounds = []; lyrLastWord = -2; lyrChunkKey = ''; lyrChunkCache = { key: '', chunks: [] };
  updateLyricUi();
}
function updateLyricUi() {
  const meta = $('.meta');
  const btn = $('#b-lyr');
  const l = st.lyrics || {};
  const hasSync = !!(st.lyricsMode && st.media.active && !st.media.video && l.key === st.media.key && Array.isArray(l.synced) && l.synced.length);
  const canShow = !!(st.media.active && !st.media.video);
  if (btn) {
    btn.classList.toggle('hidden', !canShow);
    btn.classList.toggle('has-sync', hasSync);
    btn.classList.toggle('active', !!(st.stackOpen && st.stackKind === 'lyrics'));
  }
  if (meta) {
    meta.classList.toggle('has-lyric', hasSync);
    const mt = $('#m-title');
    if (mt && st.media.active && !st.scrubbing) {
      const nextTitle = hasSync && st.media.artist
        ? `${st.media.title || 'Unknown'} · ${st.media.artist}`
        : (st.media.title || 'Unknown title');
      if (mt.textContent !== nextTitle) mt.textContent = nextTitle;
    }
  }
  if (hasSync) syncLyricLine(false);
}
function syncLyricLine(forceUi) {
  const l = st.lyrics;
  if (!st.lyricsMode || !st.media.active || st.media.video || !l || l.key !== st.media.key || !l.synced.length) return;
  const off = Number(l.offsetMs) || 0;
  const pos = mediaPos();
  const arr = l.synced;
  let idx = -1;
  for (let i = 0; i < arr.length; i++) {
    if (arr[i].ms + off <= pos) idx = i;
    else break;
  }
  const curStart = idx >= 0 ? arr[idx].ms + off : 0;
  const nextStart = idx + 1 < arr.length ? arr[idx + 1].ms + off : Math.max(curStart + 4200, st.media.dur || curStart + 4200);
  const curWords = idx >= 0 && Array.isArray(arr[idx].words) ? arr[idx].words : null;
  const lineKey = `${l.key}|${idx}|${off}|${curStart}|${nextStart}|${curWords ? curWords.length : 0}`;
  if (lyrChunkCache.key !== lineKey) {
    const rawLine = idx >= 0 ? (arr[idx].text || '').trim() : '';
    lyrChunkCache = { key: lineKey, chunks: buildPhraseChunks(rawLine, curStart, nextStart, curWords, off) };
  }
  const chunks = lyrChunkCache.chunks;
  let ci = 0;
  if (chunks.length > 1) {
    ci = chunks.findIndex((c) => pos < c.end);
    if (ci < 0) ci = chunks.length - 1;
  }
  const activeChunk = chunks[ci] || null;
  const chunkKey = `${lineKey}#${ci}`;
  const chunkStart = activeChunk ? activeChunk.start : curStart;
  const chunkEnd = activeChunk ? activeChunk.end : nextStart;
  const beamEnd = activeChunk && activeChunk.beamEnd ? activeChunk.beamEnd : chunkEnd;
  const chunkSpan = Math.max(350, beamEnd - chunkStart);

  if (idx !== st.lyricsIdx) {
    st.lyricsIdx = idx;
    if (st.stackOpen && st.stackKind === 'lyrics') {
      const rows = [...stackList.querySelectorAll('.row.lyr')];
      rows.forEach((row, rIdx) => {
        row.classList.toggle('active', rIdx === idx);
        row.classList.toggle('past', rIdx < idx);
      });
      if (idx >= 0 && rows[idx] && Date.now() - st.lyricsUserScrollAt > 3500) {
        const targetTop = Math.max(0, rows[idx].offsetTop - stackList.clientHeight * 0.42);
        stackList.scrollTo({ top: targetTop, behavior: forceUi ? 'auto' : 'smooth' });
      }
    }
  }

  const box = $('#m-lyric'), txt = $('#m-lyric-txt'), meta = $('.meta');
  if (chunkKey !== lyrChunkKey || !txt || !txt.firstChild) {
    const changed = chunkKey !== lyrChunkKey;
    lyrChunkKey = chunkKey;
    lyrLastWord = -2;
    if (meta) meta.classList.add('has-lyric');
    if (box && txt) {
      const isInst = !activeChunk || !activeChunk.words.length;
      box.classList.toggle('inst', isInst);
      txt.textContent = '';
      lyrWordEls = [];
      lyrWordBounds = [];

      if (isInst) {
        box.classList.remove('is-rtl');
        const w = document.createElement('span');
        w.className = 'lyr-inst';
        w.innerHTML = '<i></i><i></i><i></i>';
        txt.appendChild(w);
      } else {
        const chunkText = activeChunk.words.join(' ');
        const isRtl = /[\u0600-\u06FF\u0590-\u05FF]/.test(chunkText);
        box.classList.toggle('is-rtl', isRtl);
        const phraseWrap = document.createElement('span');
        phraseWrap.className = 'lyric-phrase';
        phraseWrap.dir = isRtl ? 'rtl' : 'ltr';
        let totalW = 0;
        const weights = activeChunk.words.map((wd) => { const w = Math.max(2, wd.length + 1.8); totalW += w; return w; });
        let acc = 0;
        activeChunk.words.forEach((wd, wi) => {
          const sp = document.createElement('span');
          sp.className = 'lw';
          sp.style.setProperty('--wi', wi);
          sp.textContent = wd;
          phraseWrap.appendChild(sp);
          lyrWordEls.push(sp);
          acc += weights[wi];
          lyrWordBounds.push(acc / Math.max(1, totalW));
        });
        txt.appendChild(phraseWrap);
        if (changed && !forceUi && idx >= 0) {
          artBeat();
          if (typeof Q.glPoke === 'function') Q.glPoke(540);
          if (typeof Q.spawnLyricSparkle === 'function') Q.spawnLyricSparkle();
        }
      }
      if (changed && _.cur === 'media' && !st.tucked) Q.render();
    }
  }

  // Real-time word-by-word karaoke beam (exact Enhanced LRC timestamps when present, else natural vocal pace)
  if (lyrWordEls.length) {
    let activeW = 0;
    if (activeChunk && Array.isArray(activeChunk.wMs) && activeChunk.wMs.length === lyrWordEls.length) {
      for (let i = 0; i < activeChunk.wMs.length; i++) {
        if (pos >= activeChunk.wMs[i]) activeW = i;
      }
    } else {
      const prog = clamp((pos - chunkStart) / chunkSpan, 0, 0.999);
      for (let i = 0; i < lyrWordBounds.length; i++) {
        if (prog <= lyrWordBounds[i]) { activeW = i; break; }
        activeW = i;
      }
    }
    if (activeW !== lyrLastWord || forceUi) {
      lyrLastWord = activeW;
      for (let i = 0; i < lyrWordEls.length; i++) {
        const el = lyrWordEls[i];
        el.classList.toggle('lit', i <= activeW);
        el.classList.toggle('now', i === activeW);
      }
    }
  }
}
function onLyrics(m) {
  if (!m || (st.media.key && m.key !== st.media.key)) return;
  st.lyrics = {
    key: m.key || '',
    status: m.status || '',
    track: m.track || st.media.title || '',
    artist: m.artist || st.media.artist || '',
    synced: Array.isArray(m.synced) ? m.synced : [],
    plain: m.plain || '',
    instrumental: !!m.instrumental,
    timedMode: m.timedMode || 'none',
    offsetMs: Number(m.offsetMs) || 0,
  };
  st.lyricsIdx = -2;
  lyrChunkKey = '';
  lyrChunkCache = { key: '', chunks: [] };
  lyrLastWord = -2;
  updateLyricUi();
  Q.render();
  if (st.stackOpen && st.stackKind === 'lyrics') renderLyrics();
}
let lyrScrollHooked = false, lyrSearchResults = null, lyrSearchBusy = false;
function renderLyrics() {
  $('#stack-clear').classList.add('hidden');
  if (!lyrScrollHooked) {
    lyrScrollHooked = true;
    stackList.addEventListener('wheel', () => { if (st.stackKind === 'lyrics') st.lyricsUserScrollAt = Date.now(); }, { passive: true });
    stackList.addEventListener('pointerdown', () => { if (st.stackKind === 'lyrics') st.lyricsUserScrollAt = Date.now(); });
  }
  const prevScroll = stackList.scrollTop;
  const existingQRow = st.lyricsQueryOpen ? stackList.querySelector('.lyr-q') : null;
  if (existingQRow) existingQRow.remove();
  stackList.textContent = '';

  const l = st.lyrics || {};
  const bar = document.createElement('div'); bar.className = 'lyr-bar';
  const meta = document.createElement('span'); meta.className = 'lyr-meta'; meta.dir = 'auto';
  meta.textContent = l.track || st.media.title || 'Lyrics';
  bar.appendChild(meta);
  if (l.timedMode === 'synced' || l.timedMode === 'auto') {
    const bd = document.createElement('span');
    bd.className = 'lyr-badge ' + (l.timedMode === 'synced' ? 'synced' : 'auto');
    bd.textContent = l.timedMode === 'synced' ? '♪ Synced' : '~ Auto';
    bd.title = l.timedMode === 'synced'
      ? 'Exact timestamped lyrics from LRCLIB'
      : 'Approximate timing from plain lyrics — tap 🔍 to pick a synced version';
    bar.appendChild(bd);
  }

  if (l.synced && l.synced.length) {
    const nudgeOff = (delta) => {
      const next = clamp((Number(l.offsetMs) || 0) + delta, -30000, 30000);
      l.offsetMs = next;
      window.qazi.lyricsOffset(l.key, next);
      syncLyricLine(true);
      renderLyrics();
    };
    const bMinus = document.createElement('button'); bMinus.className = 'lyr-chip'; bMinus.textContent = '-0.5s'; bMinus.title = 'Lyrics appear 0.5s earlier';
    bMinus.addEventListener('click', () => nudgeOff(-500));
    const offLbl = document.createElement('span'); offLbl.className = 'lyr-off';
    const sec = (Number(l.offsetMs) || 0) / 1000;
    offLbl.textContent = (sec > 0 ? '+' : '') + sec.toFixed(1) + 's';
    const bPlus = document.createElement('button'); bPlus.className = 'lyr-chip'; bPlus.textContent = '+0.5s'; bPlus.title = 'Lyrics appear 0.5s later';
    bPlus.addEventListener('click', () => nudgeOff(500));
    bar.append(bMinus, offLbl, bPlus);
  }

  if (st.outputs.length >= 2) {
    const curDev = st.outputs.find((d) => d.isDefault) || st.outputs[0];
    const bDev = document.createElement('button'); bDev.className = 'lyr-chip blue';
    bDev.title = `${curDev ? curDev.name : 'Output'} — Switch audio output`;
    bDev.innerHTML = svg(curDev && curDev.kind === 'headphones' ? 'headphones' : 'speaker');
    bDev.addEventListener('click', () => {
      Q.sfx.tick();
      window.qazi.audioCycleOutput().then((res) => { if (res && res.devices) { st.outputs = res.devices; Q.paintVolDev(); renderLyrics(); } });
    });
    bar.appendChild(bDev);
  }

  const bSearch = document.createElement('button'); bSearch.className = 'lyr-chip'; bSearch.title = 'Search another lyrics version';
  bSearch.innerHTML = svg('search');
  bSearch.addEventListener('click', () => {
    st.lyricsQueryOpen = !st.lyricsQueryOpen;
    if (!st.lyricsQueryOpen) lyrSearchResults = null;
    renderLyrics();
  });
  bar.appendChild(bSearch);
  stackList.appendChild(bar);

  if (st.lyricsQueryOpen) {
    if (existingQRow) {
      const goBtn = existingQRow.querySelector('button.lyr-chip');
      if (goBtn) goBtn.textContent = lyrSearchBusy ? '…' : 'Find';
      stackList.appendChild(existingQRow);
    } else {
      const qRow = document.createElement('div'); qRow.className = 'lyr-q';
      const inp = document.createElement('input'); inp.type = 'text'; inp.dir = 'auto'; inp.spellcheck = false;
      inp.placeholder = 'Search song / artist on LRCLIB…';
      inp.value = `${st.media.artist ? st.media.artist + ' ' : ''}${st.media.title || ''}`.trim();
      inp.addEventListener('focus', () => holdKeys());
      inp.addEventListener('blur', () => releaseKeys(false));
      const go = document.createElement('button'); go.className = 'lyr-chip blue'; go.textContent = lyrSearchBusy ? '…' : 'Find';
      const runSearch = async () => {
        const q = inp.value.trim();
        if (!q || lyrSearchBusy) return;
        lyrSearchBusy = true; renderLyrics();
        const res = await window.qazi.lyricsSearch(q, Number(st.media.dur) || 0);
        lyrSearchBusy = false;
        if (!(st.stackOpen && st.stackKind === 'lyrics')) return;
        lyrSearchResults = res;
        renderLyrics();
      };
      inp.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); runSearch(); }
        else if (e.key === 'Escape') { e.preventDefault(); releaseKeys(false); st.lyricsQueryOpen = false; lyrSearchResults = null; renderLyrics(); }
      });
      go.addEventListener('click', runSearch);
      qRow.append(inp, go);
      stackList.appendChild(qRow);
      setTimeout(() => inp.focus(), 20);
    }
  }

  if (Array.isArray(lyrSearchResults)) {
    if (!lyrSearchResults.length) {
      const em = document.createElement('div'); em.className = 'row empty wide'; em.textContent = 'No LRCLIB results — try simpler English/Persian keywords';
      stackList.appendChild(em);
      return;
    }
    lyrSearchResults.forEach((c) => {
      const r = document.createElement('div'); r.className = 'row wd'; r.style.cursor = 'pointer';
      const lbl = document.createElement('span'); lbl.className = 'lbl'; lbl.dir = 'auto';
      lbl.textContent = `${c.hasSynced ? '♪ ' : ''}${c.artist} — ${c.track} (${fmtLyrT((c.durSec || 0) * 1000)})`;
      const pk = document.createElement('button'); pk.className = 'go'; pk.textContent = 'Use';
      r.addEventListener('click', async () => {
        lyrSearchResults = null; st.lyricsQueryOpen = false;
        await window.qazi.lyricsPick(st.media.key, c.id);
      });
      r.append(lbl, pk);
      stackList.appendChild(r);
    });
    return;
  }

  if (!st.media.active) {
    const e = document.createElement('div'); e.className = 'row empty wide'; e.textContent = 'Play a song to view live synced lyrics';
    stackList.appendChild(e); return;
  }
  if (l.status === 'loading') {
    const e = document.createElement('div'); e.className = 'row empty wide'; e.textContent = 'Fetching synced lyrics from LRCLIB…';
    stackList.appendChild(e); return;
  }
  if (l.synced && l.synced.length) {
    const curIdx = st.lyricsIdx;
    l.synced.forEach((line, i) => {
      const r = document.createElement('div');
      r.className = 'row lyr' + (i === curIdx ? ' active' : i < curIdx ? ' past' : '');
      const tEl = document.createElement('span'); tEl.className = 'lyr-t';
      tEl.textContent = fmtLyrT(line.ms + (Number(l.offsetMs) || 0));
      const txEl = document.createElement('span'); txEl.className = 'lyr-txt'; txEl.dir = 'auto';
      txEl.textContent = line.text.trim() ? line.text : '• • •';
      r.append(tEl, txEl);
      if (st.media.canSeek) {
        r.title = 'Click to jump here';
        r.addEventListener('click', () => {
          const targetMs = Math.max(0, line.ms + (Number(l.offsetMs) || 0));
          st.media.pos = targetMs; st.media.at = performance.now(); st.seekAt = Date.now();
          st.lyricsUserScrollAt = 0;
          window.qazi.seek(targetMs);
          syncLyricLine(true);
        });
      }
      stackList.appendChild(r);
    });
    if (curIdx >= 0 && Date.now() - st.lyricsUserScrollAt > 3500) {
      const rows = stackList.querySelectorAll('.row.lyr');
      if (rows[curIdx]) stackList.scrollTop = Math.max(0, rows[curIdx].offsetTop - stackList.clientHeight * 0.42);
    } else {
      stackList.scrollTop = prevScroll;
    }
    return;
  }
  if (l.plain) {
    const p = document.createElement('div'); p.className = 'row lyr-plain'; p.dir = 'auto'; p.textContent = l.plain;
    stackList.appendChild(p); return;
  }
  const msg = document.createElement('div'); msg.className = 'row empty wide';
  msg.textContent = l.instrumental ? '♪ Instrumental track' : 'No lyrics matched yet — tap 🔍 above to search';
  stackList.appendChild(msg);
}

// Films and series are not "now playing" material: the player says so (kind), or it is a known video app.
const VIDEO_APPS = /vlc|mpv|mpc-hc|mpc-be|potplayer|kmplayer|smplayer|gomplayer|zunevideo|netflix|primevideo|disney|plex|kodi|stremio|filimo|namava|aparat/i;
function onMedia(m) {
  const was = st.media;
  if (!m.active) {
    st.media = { active: false, playing: false, title: '', artist: '', pos: 0, dur: 0, at: 0, key: '', video: false };
    setArt(null);
    resetLyrics('', '', '');
  } else {
    const justSeeked = Date.now() - (st.seekAt || 0) < 1500 && m.key === was.key;     // the player has not caught up yet
    const prevUiPos = was.active ? mediaPos() : 0;
    const sameRate = Number(m.rate || 1) === Number(was.rate || 1);
    const posDelta = (Number(m.pos) || 0) - prevUiPos;
    const backwardJitter = posDelta < 0 && posDelta > -450;
    const smallJitter = m.key === was.key && m.playing && was.playing && sameRate && (backwardJitter || Math.abs(posDelta) < 45);
    st.media = { ...m, rate: Number(m.rate) || 1, at: performance.now(), video: m.kind === 'Video' || VIDEO_APPS.test(m.app || '') };
    if (justSeeked || smallJitter) { st.media.pos = was.pos; st.media.at = was.at; }
    if (!st.scrubbing) $('#m-artist').textContent = m.artist || '';
    if (m.key !== was.key) {
      $('#m-title').textContent = m.title || 'Unknown title';
      resetLyrics(m.key, m.title, m.artist);
      lyrSearchResults = null;
      if (st.lyricsMode) window.qazi.lyricsGet(m.key, m.title || '', m.artist || '', Number(m.dur) || 0, false);
      if (st.stackOpen && st.stackKind === 'media-card') Q.renderStack();
    }
    if (Q.musicOn()) {
      if (m.key !== was.key && m.playing && !st.menuMode) { st.revealUntil = Date.now() + 3000; if (was.key) Q.bump(); }   // announce the new track
    }
    if (!m.playing && was.playing) st.pausedAt = Date.now();
  }
  const icon = st.media.playing ? 'pause' : 'play';
  setIcon($('#b-play'), icon); setIcon($('#t-play'), icon);
  $('#t-play').classList.toggle('hidden', !st.media.active);
  $('#t-track').classList.toggle('hidden', !(st.menuMode && Q.musicOn()));
  updateLyricUi();
  Q.render();
}
function setMenuMode(on) {
  st.menuMode = on;
  try { localStorage.setItem('qazi.menuMode', on ? '1' : ''); } catch { /* storage unavailable */ }
  $('#t-track').classList.toggle('hidden', !(on && Q.musicOn()));
  st.manual = null;
  if (on) st.enteredAt = 0;      // the cursor is already on the pill: show the menu at once
  Q.render();
}
try { st.menuMode = localStorage.getItem('qazi.menuMode') === '1'; } catch { /* storage unavailable */ }
const optimisticToggle = () => {      // instant feedback; the helper confirms within ~0.5s
  window.qazi.media('toggle');
  st.pausedAt = st.media.playing ? Date.now() : 0;
};
$('#b-play').addEventListener('click', optimisticToggle);
$('#t-play').addEventListener('click', optimisticToggle);
$('#b-next').addEventListener('click', () => window.qazi.media('next'));
$('#b-prev').addEventListener('click', () => window.qazi.media('prev'));
$('#b-lyr').addEventListener('click', () => {
  st.holdUntil = Date.now() + 5000;
  const open = st.stackOpen && st.stackKind === 'lyrics';
  if (open) Q.setStack(false);
  else {
    if (st.media.active && !st.lyrics.synced.length && !st.lyrics.plain && st.lyrics.status !== 'loading') {
      window.qazi.lyricsGet(st.media.key, st.media.title || '', st.media.artist || '', Number(st.media.dur) || 0, true);
    }
    Q.setStack(true, 'lyrics');
  }
  updateLyricUi();
});
$('#m-lyric').addEventListener('click', () => {
  st.holdUntil = Date.now() + 5000;
  Q.setStack(!(st.stackOpen && st.stackKind === 'lyrics'), 'lyrics');
  updateLyricUi();
});
$('#b-more').addEventListener('click', () => setMenuMode(true));
$('#t-track').addEventListener('click', () => { Q.setStack(false); setMenuMode(false); });
setArt(null);
// ------------------------------------------------------------ track position + scrubbing
// A hairline along the bottom of the pill shows where the track is. Bring the cursor to that edge and it
// thickens into a scrubber: click or drag to jump (only for players that allow it).
const seekEl = $('#seek'), fmtT = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)); return Math.floor(s / 60) + ':' + pad(s % 60); };
let scrubRatio = 0, artistText = '';
const mediaPos = () => { const m = st.media; return clamp(m.pos + (m.playing ? (performance.now() - m.at) * (m.rate || 1) : 0), 0, m.dur || 0); };
function paintSeek() {
  const m = st.media, on = _.cur === 'media' && m.dur > 0 && !st.tucked;
  if (seekEl.classList.contains('on') !== on) seekEl.classList.toggle('on', on);
  if (seekEl.classList.contains('can') !== !!m.canSeek) seekEl.classList.toggle('can', !!m.canSeek);
  if (!on) return;
  const r = st.scrubbing ? scrubRatio : mediaPos() / m.dur;
  $('#seek-fill').style.width = (r * 100).toFixed(2) + '%';
  $('#seek-knob').style.left = (r * 100).toFixed(2) + '%';
}
const ratioAt = (e) => { const r = seekEl.getBoundingClientRect(); return clamp((e.clientX - r.left) / r.width, 0, 1); };
seekEl.addEventListener('pointerdown', (e) => {
  if (!st.media.canSeek) return;
  e.preventDefault();
  try { seekEl.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
  st.scrubbing = true; seekEl.classList.add('scrub'); $('.meta').classList.add('scrubbing');
  artistText = $('#m-artist').textContent;
  scrubRatio = ratioAt(e);
  $('#m-artist').textContent = fmtT(scrubRatio * st.media.dur) + ' / ' + fmtT(st.media.dur);
});
seekEl.addEventListener('pointermove', (e) => {
  if (!st.scrubbing) return;
  scrubRatio = ratioAt(e);
  $('#m-artist').textContent = fmtT(scrubRatio * st.media.dur) + ' / ' + fmtT(st.media.dur);
});
function endScrub(apply) {
  if (!st.scrubbing) return;
  st.scrubbing = false; seekEl.classList.remove('scrub'); $('.meta').classList.remove('scrubbing');
  $('#m-artist').textContent = st.media.artist || artistText || '';
  if (apply && st.media.dur > 0) {
    const ms = Math.round(scrubRatio * st.media.dur);
    st.media.pos = ms; st.media.at = performance.now(); st.seekAt = Date.now();   // show it at once; the player confirms shortly
    window.qazi.seek(ms);
    syncLyricLine(true);
  }
  st.leftAt = Date.now();
}
seekEl.addEventListener('pointerup', () => endScrub(true));
seekEl.addEventListener('pointercancel', () => endScrub(false));

Q.panels.lyrics = renderLyrics;
Object.assign(Q, {
  setArt, resetLyrics, updateLyricUi, syncLyricLine, onLyrics, renderLyrics,
  onMedia, fmtT, mediaPos, paintSeek, endScrub,
});
})();
