/* =====================================================
   저사양 호러 2 — Web Audio 프로시저럴 사운드 + 전용 MP3
   (점프스케어 비명 · 괴물 포효 · 60Hz 형광등 험 · 낮길 바람/새소리 · 싱크홀 · 분전반 CLUNK)
   ===================================================== */
window.LSH2Audio = (function () {
  let ctx = null, master = null, comp = null;
  let noiseBuf = null;
  let humGain = null, buzzGain = null, streetGain = null, droneGain = null;
  let ambMode = 0;           // 0 = 없음, 1 = 낮길(바람·새), 2 = 백룸(60Hz 형광등 험)
  let muted = false, paused = false, playing = false;
  let birdTimer = null;
  let jumpBuf = null, jumpLoading = false, jumpFailed = false, jumpPlays = 0, jumpLastMp3 = null;
  let roarBuf = null, roarLoading = false, roarFailed = false, roarPlays = 0, roarLastMp3 = null;
  const JUMP_URL = 'assets/monster_jumpscare.mp3';
  const ROAR_URL = 'assets/monster_grab_roar.mp3';
  const JUMP_FALLBACK_DUR = 2.6;   // 비명 길이(2.60초)
  const ROAR_FALLBACK_DUR = 1.6;
  const counters = { clunk: 0, foot: 0, rumble: 0, crack: 0, whoosh: 0, thud: 0, chime: 0, power: 0, locked: 0, exit: 0, sting: 0, heart: 0, step: 0 };

  function init() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { ctx = new AC(); } catch (e) { ctx = null; return null; }
    comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -12; comp.knee.value = 12; comp.ratio.value = 8; comp.attack.value = 0.003; comp.release.value = 0.22;
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.85;
    master.connect(comp); comp.connect(ctx.destination);

    // 흰소음 버퍼 1.6초
    noiseBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 1.6), ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

    buildHum();
    buildStreet();
    buildDrone();
    birdLoop();
    preloadClip(JUMP_URL, function (b) { jumpBuf = b; }, function (v) { jumpLoading = v; }, function (v) { jumpFailed = v; }, function () { return jumpBuf || jumpLoading; });
    preloadClip(ROAR_URL, function (b) { roarBuf = b; }, function (v) { roarLoading = v; }, function (v) { roarFailed = v; }, function () { return roarBuf || roarLoading; });
    applyAmb();
    return ctx;
  }

  /* ---------- MP3 클립 프리로드 ---------- */
  function preloadClip(url, setBuf, setLoad, setFail, busy) {
    if (!ctx || busy()) return;
    setLoad(true);
    try {
      fetch(url).then(function (res) {
        if (!res || !res.ok) throw new Error('clip fetch ' + (res && res.status) + ' ' + url);
        return res.arrayBuffer();
      }).then(function (ab) {
        return new Promise(function (resolve, reject) {
          let settled = false;
          const ok = function (b) { if (!settled) { settled = true; setBuf(b); } resolve(b); };
          const bad = function (e) { if (!settled) { settled = true; setFail(true); reject(e); } };
          let ret;
          try { ret = ctx.decodeAudioData(ab.slice(0), ok, bad); } catch (e) { bad(e); return; }
          if (ret && typeof ret.then === 'function') ret.then(ok, bad);
        });
      }).catch(function () { setFail(true); }).then(function () { setLoad(false); });
    } catch (e) { setLoad(false); setFail(true); }
  }
  function clipDur(buf, fallback) { return (buf && isFinite(buf.duration) && buf.duration > 0) ? buf.duration : fallback; }
  function jumpDuration() { return clipDur(jumpBuf, JUMP_FALLBACK_DUR); }
  function jumpscareInfo() { return { ready: !!jumpBuf, loading: jumpLoading, failed: jumpFailed, plays: jumpPlays, lastUsedMp3: jumpLastMp3, src: JUMP_URL, duration: +jumpDuration().toFixed(2) }; }
  function roarInfo() { return { ready: !!roarBuf, loading: roarLoading, failed: roarFailed, plays: roarPlays, lastUsedMp3: roarLastMp3, src: ROAR_URL, duration: +clipDur(roarBuf, ROAR_FALLBACK_DUR).toFixed(2) }; }
  function playClip(buf, gain) {
    const src = ctx.createBufferSource(); src.buffer = buf;
    const g = ctx.createGain(); g.gain.value = gain;
    src.connect(g); g.connect(master); src.start(0);
  }

  /* ---------- 백룸 60Hz 형광등 험 ---------- */
  function buildHum() {
    humGain = ctx.createGain(); humGain.gain.value = 0.0001; humGain.connect(master);
    // 60Hz 기본음 + 120Hz/180Hz 배음 (사인)
    [[60, 0.16, 'sine'], [120, 0.085, 'sine'], [180, 0.03, 'sine'], [240, 0.014, 'triangle']].forEach(function (a) {
      const o = ctx.createOscillator(); o.type = a[2]; o.frequency.value = a[0];
      const g = ctx.createGain(); g.gain.value = a[1];
      o.connect(g); g.connect(humGain); o.start();
    });
    // 120Hz 톱니 버즈 → 밴드패스로 '윙~' 하는 형광등 특유의 찌릿함
    buzzGain = ctx.createGain(); buzzGain.gain.value = 0.0001; buzzGain.connect(master);
    const saw = ctx.createOscillator(); saw.type = 'sawtooth'; saw.frequency.value = 120;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 3300; bp.Q.value = 2.2;
    const bg = ctx.createGain(); bg.gain.value = 0.028;
    saw.connect(bp); bp.connect(bg); bg.connect(buzzGain); saw.start();
    // 아주 느린 맥동
    const lfo = ctx.createOscillator(); lfo.type = 'sine'; lfo.frequency.value = 0.27;
    const lg = ctx.createGain(); lg.gain.value = 0.006;
    lfo.connect(lg); lg.connect(humGain.gain); lfo.start();
  }

  /* ---------- 낮길 바람 + 새소리 ---------- */
  function buildStreet() {
    streetGain = ctx.createGain(); streetGain.gain.value = 0.0001; streetGain.connect(master);
    const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true; src.playbackRate.value = 0.7;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 640; lp.Q.value = 0.4;
    const g = ctx.createGain(); g.gain.value = 0.075;
    src.connect(lp); lp.connect(g); g.connect(streetGain); src.start();
    const hp = ctx.createBufferSource(); hp.buffer = noiseBuf; hp.loop = true; hp.playbackRate.value = 1.2;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2400; bp.Q.value = 0.7;
    const g2 = ctx.createGain(); g2.gain.value = 0.008;
    hp.connect(bp); bp.connect(g2); g2.connect(streetGain); hp.start();
    const lfo = ctx.createOscillator(); lfo.type = 'sine'; lfo.frequency.value = 0.13;
    const lg = ctx.createGain(); lg.gain.value = 0.03;
    lfo.connect(lg); lg.connect(streetGain.gain); lfo.start();
  }
  function chirp() {
    const t0 = nw() + Math.random() * 0.1;
    const base = 2700 + Math.random() * 900;
    const n = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) {
      const o = ctx.createOscillator(); o.type = 'sine';
      const t = t0 + i * (0.085 + Math.random() * 0.05);
      o.frequency.setValueAtTime(base * (0.92 + Math.random() * 0.2), t);
      o.frequency.exponentialRampToValueAtTime(base * (1.22 + Math.random() * 0.25), t + 0.055);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.026, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.075);
      o.connect(g); g.connect(streetGain);
      o.start(t); o.stop(t + 0.1);
    }
  }
  function birdLoop() {
    if (birdTimer) clearTimeout(birdTimer);
    birdTimer = setTimeout(function () {
      if (ctx && !muted && !paused && ctx.state === 'running' && ambMode === 1) chirp();
      birdLoop();
    }, 2000 + Math.random() * 5200);
  }

  /* ---------- 저음 드론 (괴물 추격 긴장) ---------- */
  function buildDrone() {
    droneGain = ctx.createGain(); droneGain.gain.value = 0.0001; droneGain.connect(master);
    const sum = ctx.createGain(); sum.gain.value = 0.5;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 330; lp.Q.value = 1.2;
    sum.connect(lp); lp.connect(droneGain);
    [[55.0, 'sawtooth', 0.24], [58.6, 'sawtooth', 0.2], [110.4, 'triangle', 0.16], [164.8, 'sawtooth', 0.06]].forEach(function (a) {
      const o = ctx.createOscillator(); o.type = a[1]; o.frequency.value = a[0];
      const g = ctx.createGain(); g.gain.value = a[2];
      o.connect(g); g.connect(sum); o.start();
    });
    const lfo = ctx.createOscillator(); lfo.type = 'sine'; lfo.frequency.value = 5.1;
    const lg = ctx.createGain(); lg.gain.value = 0.16;
    const trem = ctx.createGain(); trem.gain.value = 0.84;
    lfo.connect(lg); lg.connect(trem.gain); lfo.start();
    lp.disconnect(); lp.connect(trem); trem.connect(droneGain);
  }

  function nw() { return ctx.currentTime; }

  /* ---------- 기본 합성 헬퍼 ---------- */
  function tone(o) {
    if (!ctx || muted) return;
    const t0 = nw() + (o.t || 0);
    const dur = o.dur || 0.2;
    const osc = ctx.createOscillator();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(Math.max(1, o.f0), t0);
    if (o.f1 != null && o.f1 !== o.f0) osc.frequency.exponentialRampToValueAtTime(Math.max(1, o.f1), t0 + dur);
    const g = ctx.createGain();
    const peak = Math.max(0.0002, o.gain == null ? 0.2 : o.gain);
    const atk = o.attack == null ? 0.006 : o.attack;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + Math.min(atk, dur * 0.5));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    let node = osc;
    if (o.lp) {
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; f.Q.value = o.q || 0.7;
      osc.connect(f); node = f;
    }
    node.connect(g);
    if (o.bus) g.connect(o.bus); else g.connect(master);
    osc.start(t0); osc.stop(t0 + dur + 0.04);
  }
  function noise(o) {
    if (!ctx || muted) return;
    const t0 = nw() + (o.t || 0);
    const dur = o.dur || 0.1;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf; src.loop = true;
    src.playbackRate.value = o.rate || 1;
    const f = ctx.createBiquadFilter();
    f.type = o.type || 'bandpass';
    f.frequency.setValueAtTime(o.f0 || 1000, t0);
    if (o.f1 != null) f.frequency.exponentialRampToValueAtTime(Math.max(20, o.f1), t0 + dur);
    f.Q.value = o.Q == null ? 1 : o.Q;
    const g = ctx.createGain();
    const peak = Math.max(0.0002, o.gain == null ? 0.2 : o.gain);
    const atk = o.attack == null ? 0.003 : o.attack;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + Math.min(atk, dur * 0.5));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(g);
    if (o.bus) g.connect(o.bus); else g.connect(master);
    src.start(t0, Math.random() * 1.2); src.stop(t0 + dur + 0.04);
  }

  /* ---------- 앰비언스 모드 ---------- */
  function applyAmb() {
    if (!ctx) return;
    const t = nw();
    const on = !muted && !paused;
    const humOn = on && (ambMode === 2 || ambMode === 3);     // 2 = 백룸만, 3 = 백룸 + 웅장? (2만 사용)
    humGain.gain.setTargetAtTime(on && ambMode === 2 ? 0.9 : 0.0001, t, 0.5);
    buzzGain.gain.setTargetAtTime(on && ambMode === 2 ? 0.9 : 0.0001, t, 0.5);
    streetGain.gain.setTargetAtTime(on && ambMode === 1 ? 0.9 : 0.0001, t, 0.4);
    void humOn;
  }
  function setAmb(mode) {
    if (mode === ambMode) return;
    ambMode = mode;
    applyAmb();
  }
  function ambInfo() {
    return {
      mode: ambMode, hum: humGain ? +humGain.gain.value.toFixed(4) : 0, buzz: buzzGain ? +buzzGain.gain.value.toFixed(4) : 0,
      street: streetGain ? +streetGain.gain.value.toFixed(4) : 0, drone: droneGain ? +droneGain.gain.value.toFixed(4) : 0
    };
  }
  function setDrone(level) {
    if (!ctx || !droneGain) return;
    const v = Math.max(0.0001, level * 0.30);
    droneGain.gain.setTargetAtTime(v, nw(), 0.25);
  }
  function resume() { if (ctx && ctx.state === 'suspended') { try { ctx.resume(); } catch (e) {} } }
  function setMuted(m) {
    muted = !!m;
    if (master) master.gain.setTargetAtTime(muted ? 0 : 0.85, nw(), 0.04);
    applyAmb();
  }
  function isMuted() { return muted; }
  function setPaused(p) {
    paused = !!p;
    if (!ctx) return;
    applyAmb();
    if (paused) setDrone(0);
  }
  function setPlaying(p) { playing = !!p; if (!p) setDrone(0); }

  /* ---------- UI / 발소리 ---------- */
  function click() { tone({ type: 'square', f0: 1250, f1: 880, dur: 0.022, gain: 0.10 }); noise({ dur: 0.018, gain: 0.16, f0: 2400, Q: 0.8 }); }

  // 타일 바닥 발소리: 또렷한 앞꿈치 클릭 + 짧은 울림(에코)
  function footstep(run, crouch, street) {
    counters.foot++;
    if (!ctx || muted) return;
    const r = 0.92 + Math.random() * 0.2;
    if (street) {
      noise({ dur: 0.075, gain: crouch ? 0.025 : (run ? 0.2 : 0.09), f0: (run ? 720 : 520) * r, Q: 0.8, type: 'bandpass' });
      tone({ type: 'sine', f0: 74 * r, f1: 46, dur: 0.06, gain: crouch ? 0.02 : (run ? 0.22 : 0.1) });
      return;
    }
    const v = crouch ? 0.28 : (run ? 1.0 : 0.56);
    noise({ dur: 0.045, gain: 0.19 * v, f0: 1900 * r, f1: 1300, Q: 1.5, type: 'bandpass', attack: 0.002 });
    noise({ dur: 0.03, gain: 0.12 * v, f0: 5200 * r, Q: 1.1, type: 'highpass', attack: 0.001 });
    tone({ type: 'sine', f0: 118 * r, f1: 62, dur: 0.055, gain: 0.14 * v });
    noise({ dur: 0.06, gain: 0.052 * v, f0: 1650 * r, Q: 1.7, type: 'bandpass', t: 0.085 });
    noise({ dur: 0.08, gain: 0.022 * v, f0: 1400 * r, Q: 1.5, type: 'bandpass', t: 0.19 });
  }

  function heartbeat(strength) {
    counters.heart++;
    if (!ctx || muted || strength <= 0.03) return;
    const s = Math.min(1, strength);
    tone({ type: 'sine', f0: 56, f1: 40, dur: 0.15, gain: 0.55 * s, attack: 0.01 });
    tone({ type: 'sine', f0: 48, f1: 34, dur: 0.14, gain: 0.4 * s, attack: 0.01, t: 0.17 });
  }

  // 괴물 발소리: 무겁고 젖은 타일 쿵 + 살짝 긁힘
  function stalkerStep(strength) {
    counters.step++;
    if (!ctx || muted) return;
    const s = Math.min(1, strength);
    tone({ type: 'sine', f0: 70, f1: 38, dur: 0.13, gain: 0.36 * s });
    noise({ dur: 0.06, gain: 0.15 * s, f0: 2100, Q: 1.3, type: 'bandpass' });
    noise({ dur: 0.1, gain: 0.1 * s, f0: 240, Q: 0.6, type: 'lowpass', t: 0.01 });
  }

  function sting() {
    counters.sting++;
    if (!ctx || muted) return;
    noise({ dur: 0.45, gain: 0.2, f0: 300, f1: 2600, Q: 1.6, type: 'bandpass' });
    tone({ type: 'sawtooth', f0: 72, f1: 48, dur: 0.9, gain: 0.3, lp: 420, q: 1.4 });
    tone({ type: 'sine', f0: 1500, f1: 430, dur: 0.42, gain: 0.08 });
    tone({ type: 'sine', f0: 46, f1: 34, dur: 0.85, gain: 0.38, attack: 0.02 });
  }

  /* ---------- 싱크홀 도입부 ---------- */
  function sinkRumble() {
    counters.rumble++;
    if (!ctx || muted) return;
    noise({ dur: 1.35, gain: 0.6, f0: 92, f1: 42, Q: 0.6, type: 'lowpass', attack: 0.18, rate: 0.5 });
    noise({ dur: 0.95, gain: 0.22, f0: 380, f1: 110, Q: 0.8, type: 'bandpass', attack: 0.25 });
    tone({ type: 'sine', f0: 44, f1: 30, dur: 1.3, gain: 0.42, attack: 0.3 });
    tone({ type: 'triangle', f0: 62, f1: 34, dur: 1.1, gain: 0.18, attack: 0.2, t: 0.1 });
  }
  function crackBurst() {
    counters.crack++;
    if (!ctx || muted) return;
    // 날카로운 균열 + 돌 조각
    noise({ dur: 0.09, gain: 0.55, f0: 2600, f1: 900, Q: 1.2, type: 'bandpass', attack: 0.001 });
    noise({ dur: 0.16, gain: 0.36, f0: 420, f1: 130, Q: 0.9, type: 'lowpass', t: 0.01 });
    noise({ dur: 0.07, gain: 0.34, f0: 3400, f1: 1400, Q: 1.4, type: 'bandpass', t: 0.16 });
    tone({ type: 'square', f0: 110, f1: 38, dur: 0.22, gain: 0.34, t: 0.02 });
    noise({ dur: 0.2, gain: 0.22, f0: 600, f1: 180, Q: 0.8, type: 'bandpass', t: 0.3 });
    noise({ dur: 0.06, gain: 0.26, f0: 3000, Q: 1.6, type: 'bandpass', t: 0.42 });
  }
  function whoosh() {
    counters.whoosh++;
    if (!ctx || muted) return;
    noise({ dur: 1.15, gain: 0.5, f0: 1500, f1: 160, Q: 0.9, type: 'bandpass', attack: 0.05 });
    tone({ type: 'sine', f0: 420, f1: 58, dur: 1.05, gain: 0.22, attack: 0.04 });
    noise({ dur: 0.9, gain: 0.22, f0: 240, f1: 80, Q: 0.7, type: 'lowpass', t: 0.15 });
  }
  function thud() {
    counters.thud++;
    if (!ctx || muted) return;
    tone({ type: 'sine', f0: 84, f1: 26, dur: 0.55, gain: 0.85, attack: 0.004 });
    tone({ type: 'square', f0: 150, f1: 40, dur: 0.16, gain: 0.32 });
    noise({ dur: 0.3, gain: 0.5, f0: 240, f1: 60, Q: 0.6, type: 'lowpass', attack: 0.002 });
    noise({ dur: 0.12, gain: 0.18, f0: 1400, f1: 400, Q: 1.0, type: 'bandpass', t: 0.05 });
  }
  function wakeSwell() {
    if (!ctx || muted) return;
    noise({ dur: 1.5, gain: 0.1, f0: 300, f1: 1800, Q: 0.7, type: 'bandpass', attack: 0.5 });
    tone({ type: 'sine', f0: 220, f1: 440, dur: 1.6, gain: 0.05, attack: 0.6 });
  }

  /* ---------- 분전반 · 전원 · EXIT ---------- */
  // 묵직한 기계식 철컥 CLUNK
  function breakerClunk() {
    counters.clunk++;
    if (!ctx || muted) return;
    // 금속 레버가 걸리는 '철' + 몸통에 울리는 '컥'
    noise({ dur: 0.035, gain: 0.5, f0: 3200, f1: 1800, Q: 2.0, type: 'bandpass', attack: 0.001 });
    tone({ type: 'square', f0: 240, f1: 64, dur: 0.13, gain: 0.5 });
    noise({ dur: 0.12, gain: 0.44, f0: 780, f1: 260, Q: 1.6, type: 'bandpass', t: 0.012 });
    tone({ type: 'triangle', f0: 104, f1: 48, dur: 0.34, gain: 0.5, t: 0.01 });
    tone({ type: 'sine', f0: 58, f1: 34, dur: 0.42, gain: 0.46, t: 0.02 });
    noise({ dur: 0.09, gain: 0.24, f0: 2400, Q: 3.0, type: 'bandpass', t: 0.085 });
    tone({ type: 'square', f0: 1450, f1: 900, dur: 0.03, gain: 0.14, t: 0.09 });
  }
  // 5개 완료: 전원이 들어오는 버즈 + 상승음
  function powerOn() {
    counters.power++;
    if (!ctx || muted) return;
    tone({ type: 'sawtooth', f0: 60, f1: 120, dur: 0.7, gain: 0.2, lp: 700, q: 3, attack: 0.08 });
    noise({ dur: 0.5, gain: 0.16, f0: 1800, f1: 3600, Q: 2.2, type: 'bandpass', attack: 0.06 });
    tone({ type: 'sine', f0: 120, dur: 1.0, gain: 0.16, attack: 0.05, t: 0.05 });
    tone({ type: 'sine', f0: 240, dur: 0.7, gain: 0.07, attack: 0.05, t: 0.1 });
    tone({ type: 'square', f0: 200, f1: 90, dur: 0.09, gain: 0.3, t: 0.0 });
  }
  function chime() {
    counters.chime++;
    if (!ctx || muted) return;
    [659.25, 830.61, 987.77, 1318.5].forEach(function (f, i) { tone({ type: 'sine', f0: f, dur: 0.5, gain: 0.15, t: i * 0.1 }); });
    tone({ type: 'triangle', f0: 329.6, dur: 1.25, gain: 0.07, attack: 0.08 });
    tone({ type: 'triangle', f0: 493.9, dur: 1.1, gain: 0.05, attack: 0.1, t: 0.05 });
  }
  function locked() {
    counters.locked++;
    if (!ctx || muted) return;
    tone({ type: 'triangle', f0: 125, f1: 66, dur: 0.17, gain: 0.3 });
    noise({ dur: 0.09, gain: 0.24, f0: 230, Q: 1.4 });
    tone({ type: 'triangle', f0: 110, f1: 60, dur: 0.15, gain: 0.2, t: 0.13 });
    noise({ dur: 0.07, gain: 0.16, f0: 190, Q: 1.2, t: 0.12 });
  }
  function exitOpen() {
    counters.exit++;
    if (!ctx || muted) return;
    tone({ type: 'sawtooth', f0: 190, f1: 82, dur: 0.75, gain: 0.13, lp: 800, q: 3 });
    noise({ dur: 0.65, gain: 0.16, f0: 520, f1: 240, Q: 2 });
    tone({ type: 'triangle', f0: 66, f1: 40, dur: 0.5, gain: 0.34, t: 0.55 });
    tone({ type: 'sine', f0: 440, f1: 880, dur: 0.5, gain: 0.08, t: 0.7 });
  }

  /* ---------- 괴물 포효 (추격 시작) · 점프스케어 ---------- */
  function grabRoar() {
    const dur = clipDur(roarBuf, ROAR_FALLBACK_DUR);
    if (!ctx || muted) return dur;
    if (roarBuf) {
      try { playClip(roarBuf, 1.05); roarLastMp3 = true; roarPlays++; return dur; } catch (e) {}
    }
    roarLastMp3 = false;
    noise({ dur: 0.8, gain: 0.5, f0: 300, f1: 90, Q: 0.8, type: 'lowpass', attack: 0.02 });
    tone({ type: 'sawtooth', f0: 130, f1: 44, dur: 1.05, gain: 0.4, lp: 520, q: 2 });
    noise({ dur: 0.5, gain: 0.18, f0: 1500, f1: 420, Q: 1.4, type: 'bandpass', t: 0.05 });
    return dur;
  }
  function jumpscare() {
    const dur = jumpDuration();
    if (!ctx || muted) return dur;
    if (jumpBuf) {
      try {
        const src = ctx.createBufferSource();
        src.buffer = jumpBuf;
        const g = ctx.createGain();
        g.gain.value = 1.25;
        src.connect(g); g.connect(master);
        src.start(0);
        jumpLastMp3 = true; jumpPlays++;
        return dur;
      } catch (e) {}
    }
    jumpLastMp3 = false;
    noise({ dur: 0.7, gain: 0.7, f0: 3400, Q: 0.7, type: 'lowpass', attack: 0.004 });
    noise({ dur: 0.4, gain: 0.35, f0: 1600, f1: 300, Q: 1.5, type: 'bandpass' });
    tone({ type: 'sawtooth', f0: 1300, f1: 62, dur: 0.62, gain: 0.42 });
    tone({ type: 'sawtooth', f0: 1372, f1: 68, dur: 0.62, gain: 0.34 });
    tone({ type: 'square', f0: 320, f1: 180, dur: 0.35, gain: 0.14 });
    tone({ type: 'sine', f0: 52, f1: 30, dur: 0.95, gain: 0.75, attack: 0.008 });
    return dur;
  }

  function info() {
    return { jump: jumpscareInfo(), roar: roarInfo(), amb: ambInfo(), counters: Object.assign({}, counters) };
  }

  return {
    init: init, resume: resume, setMuted: setMuted, isMuted: isMuted, setPaused: setPaused, setPlaying: setPlaying,
    setAmb: setAmb, ambInfo: ambInfo, setDrone: setDrone,
    click: click, footstep: footstep, heartbeat: heartbeat, stalkerStep: stalkerStep, sting: sting,
    sinkRumble: sinkRumble, crackBurst: crackBurst, whoosh: whoosh, thud: thud, wakeSwell: wakeSwell,
    breakerClunk: breakerClunk, powerOn: powerOn, chime: chime, locked: locked, exitOpen: exitOpen,
    jumpscare: jumpscare, jumpDuration: jumpDuration, jumpscareInfo: jumpscareInfo,
    grabRoar: grabRoar, roarInfo: roarInfo, info: info
  };
})();
