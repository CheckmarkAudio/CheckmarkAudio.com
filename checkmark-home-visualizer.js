// Checkmark Audio — homepage sound demo visualizer.
// Locked visual baseline: ARCHIVE/ignored-local/paused-uncommitted-2026-09-29/DRAFTS/active/shared-or-uncertain/logo-audio-visualizer-2026-09-01/APPROVED-LOCKED-2026-09-01.html
// Plays the tracks from checkmark-demo-playlist.js inside the gear console,
// with the official gold logo pulsing inside an ambient reactive halo.
(() => {
  const stage = document.getElementById('demoVizStage');
  const canvas = document.getElementById('demoVizCanvas');
  const logoBtn = document.getElementById('demoVizLogo');
  const glow = document.getElementById('demoVizGlow');
  const audio = document.getElementById('demoVizAudio');
  const fader = document.getElementById('demoReelVolume');
  const output = document.getElementById('demoReelVolumeOutput');
  const cueStatus = document.getElementById('demoCueStatus');
  const cueButtons = document.querySelectorAll('[data-demo-cue]');
  const tracks = window.CHECKMARK_DEMO_TRACKS || [];
  if (!stage || !canvas || !logoBtn || !audio || !tracks.length) return;

  const ctx = canvas.getContext('2d');
  const supportsFilter = typeof ctx.filter === 'string';
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---- Track handling -------------------------------------------------
  let trackIndex = 0, playbackGeneration = 0;
  // A spot picked on the scrubber before the song has loaded (preload is
  // "none", so nothing is fetched until play); applied once it can seek.
  let pendingSeek = null;
  let retryPlayback = null;
  const trackLabel = track => track.artist ? `${track.title} — ${track.artist}` : track.title;
  function stopPlayback(keepTail) {
    playbackGeneration++;
    if (!keepTail) { killTail(0.12); resetTrackGain(); }
    if (retryPlayback) audio.removeEventListener('canplay', retryPlayback);
    retryPlayback = null;
    audio.pause();
  }
  const showTrack = () => {
    const b = cueStatus && cueStatus.querySelector('b');
    const small = cueStatus && cueStatus.querySelector('small');
    if (b) b.textContent = `Track ${String(trackIndex + 1).padStart(2, '0')} / ${String(tracks.length).padStart(2, '0')}`;
    if (small) small.textContent = trackLabel(tracks[trackIndex]);
    document.dispatchEvent(new CustomEvent('checkmark:demo-track', { detail: { index: trackIndex, track: tracks[trackIndex], label: trackLabel(tracks[trackIndex]) } }));
  };
  const loadTrack = (index, andPlay, crossfading) => {
    stopPlayback(crossfading);
    pendingSeek = null;
    trackIndex = ((index % tracks.length) + tracks.length) % tracks.length;
    audio.src = tracks[trackIndex].src;
    audio.load();
    showTrack();
    if (andPlay) startPlayback();
  };
  showTrack();

  // ---- Crossfade ------------------------------------------------------
  // The last XFADE seconds of a clip overlap the first XFADE of the next, so
  // the reel never drops to silence between songs. The outgoing clip keeps
  // playing on a detached "tail" element while the one real <audio> (which
  // the mini player, follow and continue scripts all hold) moves on to the
  // next song. Pause, skip, or the fader all still act on that one element.
  const XFADE = 1.8;
  let tail = null, crossfading = false, preloadEl = null;
  const curve = (fadeIn, n = 64) => {
    const c = new Float32Array(n);
    for (let i = 0; i < n; i++) { const x = i / (n - 1) * Math.PI / 2; c[i] = fadeIn ? Math.sin(x) : Math.cos(x); }
    return c;
  };
  function killTail(fade) {
    crossfading = false;
    const t = tail; tail = null;
    if (!t) return;
    const done = () => { t.el.pause(); t.el.removeAttribute('src'); t.el.load(); if (t.node) t.node.disconnect(); };
    if (t.gain && audioCtx && fade) {
      const now = audioCtx.currentTime;
      t.gain.gain.cancelScheduledValues(now);
      t.gain.gain.setValueAtTime(t.gain.gain.value, now);
      t.gain.gain.linearRampToValueAtTime(0, now + fade);
      setTimeout(done, fade * 1000 + 50);
    } else done();
  }
  function resetTrackGain() {
    if (!trackGain || !audioCtx) return;
    trackGain.gain.cancelScheduledValues(audioCtx.currentTime);
    trackGain.gain.setValueAtTime(1, audioCtx.currentTime);
  }
  // Warm the cache for the next clip so the overlap starts on time.
  function preloadNext() {
    const next = tracks[(trackIndex + 1) % tracks.length];
    if (!next || (preloadEl && preloadEl.dataset.src === next.src)) return;
    preloadEl = preloadEl || new Audio();
    preloadEl.preload = 'auto';
    preloadEl.dataset.src = next.src;
    preloadEl.src = next.src;
  }
  function beginCrossfade() {
    if (crossfading || !audioCtx || tracks.length < 2) return;
    crossfading = true;
    const el = new Audio();
    el.preload = 'auto';
    const t = { el, node: null, gain: null };
    tail = t;
    let handed = false;
    const handOver = () => {
      if (handed || tail !== t) return;
      handed = true;
      const now = audioCtx.currentTime;
      if (!el.paused) {
        t.node = audioCtx.createMediaElementSource(el);
        t.gain = audioCtx.createGain();
        const left = Math.max(0.2, (el.duration || 0) - el.currentTime);
        t.gain.gain.setValueCurveAtTime(curve(false), now, left);
        t.node.connect(t.gain); t.gain.connect(analyser);
        el.addEventListener('ended', () => { if (tail === t) killTail(0); }, { once: true });
      } else { killTail(0); }
      loadTrack(trackIndex + 1, true, true);
      crossfading = false; // the new song may start its own overlap later
      try {
        trackGain.gain.cancelScheduledValues(now);
        trackGain.gain.setValueCurveAtTime(curve(true), now, XFADE);
      } catch (e) { resetTrackGain(); }
    };
    el.addEventListener('loadedmetadata', () => { el.currentTime = Math.min(audio.currentTime + 0.03, el.duration || audio.currentTime); }, { once: true });
    el.addEventListener('seeked', () => { if (tail === t) el.play().then(handOver).catch(handOver); }, { once: true });
    setTimeout(handOver, 900); // slow network: move on anyway
    el.src = audio.currentSrc || audio.src;
  }
  audio.addEventListener('timeupdate', () => {
    if (audio.paused || crossfading || !Number.isFinite(audio.duration)) return;
    const left = audio.duration - audio.currentTime;
    if (left <= XFADE + 4) preloadNext();
    if (left <= XFADE) beginCrossfade();
  });

  // ---- Audio graph ----------------------------------------------------
  let audioCtx = null, analyser = null, gainNode = null, trackGain = null, freqData = null;
  function ensureAudio() {
    if (audioCtx) return;
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const src = audioCtx.createMediaElementSource(audio);
    analyser = audioCtx.createAnalyser();
    analyser.fftSize = 4096;
    analyser.smoothingTimeConstant = 0.68;
    gainNode = audioCtx.createGain();
    gainNode.gain.value = Number(fader ? fader.value : 1);
    trackGain = audioCtx.createGain();
    src.connect(trackGain);
    trackGain.connect(analyser);
    analyser.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    freqData = new Uint8Array(analyser.frequencyBinCount);
  }

  async function startPlayback() {
    document.dispatchEvent(new CustomEvent('checkmark:playback-request', { detail: audio }));
    document.querySelectorAll('audio,video').forEach(media => {
      if (media !== audio) media.pause();
    });
    const token = ++playbackGeneration;
    ensureAudio();
    if (audioCtx.state === 'suspended') await audioCtx.resume();
    if (token !== playbackGeneration) return;
    if (!audio.src) audio.src = tracks[trackIndex].src;
    try {
      await audio.play();
    } catch (e) {
      // A src change can abort an in-flight play(); retry once the new track is ready.
      if (token !== playbackGeneration) return;
      retryPlayback = () => {
        retryPlayback = null;
        if (token === playbackGeneration) audio.play().catch(() => {});
      };
      audio.addEventListener('canplay', retryPlayback, { once: true });
    }
  }
  function togglePlay() {
    if (audio.paused) startPlayback();
    else stopPlayback();
  }
  logoBtn.addEventListener('click', togglePlay);

  // Small control surface for the floating mini player (checkmark-reel-dock.js).
  // Every action goes through the same functions as the console's own buttons.
  window.CheckmarkDemoReel = {
    audio,
    tracks,
    stage,
    playButton: logoBtn,
    get index() { return trackIndex; },
    label: index => trackLabel(tracks[index == null ? trackIndex : index]),
    play: startPlayback,
    pause: stopPlayback,
    toggle: togglePlay,
    load: (index, andPlay) => loadTrack(index, andPlay),
    // Pick the song without fetching it (used when the visitor comes back from
    // another page mid-demo); the clip loads on the next play.
    park: index => {
      if (audio.getAttribute('src')) return loadTrack(index, false);
      trackIndex = ((index % tracks.length) + tracks.length) % tracks.length;
      showTrack();
    },
    step: delta => loadTrack(trackIndex + delta, !audio.paused),
    // Jump straight to any song and play it (track list, "click a song").
    select: index => loadTrack(index, true),
    // Full song length, known before download from the playlist entry.
    duration: index => {
      const i = index == null ? trackIndex : index;
      if (i === trackIndex && Number.isFinite(audio.duration) && audio.duration > 0) return audio.duration;
      if (i === trackIndex && window.CheckmarkDemoReel && window.CheckmarkDemoReel.restingDuration) return window.CheckmarkDemoReel.restingDuration;
      return Number(tracks[i] && tracks[i].duration) || 0;
    },
    // Where the song is (or will start from, if not loaded yet).
    position: () => {
      const reel = window.CheckmarkDemoReel;
      if (pendingSeek != null) return pendingSeek;
      if (reel && reel.pendingTime != null) return reel.pendingTime;
      return audio.currentTime || 0;
    },
    seek: t => {
      const reel = window.CheckmarkDemoReel;
      const d = reel.duration();
      if (!(d > 0)) return;
      t = Math.max(0, Math.min(d - 0.25, Number(t) || 0));
      // A spot carried over from another page (checkmark-reel-follow.js) is replaced.
      if (reel.pendingTime != null) { reel.pendingTime = t; reel.restingProgress = t / d; }
      if (audio.getAttribute('src') && audio.readyState >= 1) { pendingSeek = null; audio.currentTime = t; }
      else pendingSeek = t;
      document.dispatchEvent(new CustomEvent('checkmark:demo-seek', { detail: { time: t } }));
    }
  };
  audio.addEventListener('loadedmetadata', () => {
    if (pendingSeek == null) return;
    const t = pendingSeek; pendingSeek = null;
    try { audio.currentTime = Math.min(t, (audio.duration || t) - 0.25); } catch (e) {}
  });
  document.dispatchEvent(new CustomEvent('checkmark:demo-reel-ready'));
  document.addEventListener('checkmark:playback-request', event => {
    if (event.detail !== audio) stopPlayback();
  });
  document.addEventListener('play', event => {
    if (event.target !== audio && !event.target.paused) stopPlayback();
  }, true);
  audio.addEventListener('play', () => stage.classList.remove('is-paused'));
  audio.addEventListener('pause', () => stage.classList.add('is-paused'));
  // Fallback when the overlap could not start (very short clip, no audio graph).
  audio.addEventListener('ended', () => { if (!crossfading) loadTrack(trackIndex + 1, true); });
  stage.classList.add('is-paused');

  cueButtons.forEach(button => button.addEventListener('click', () => {
    const step = button.dataset.demoCue === 'previous' ? -1 : 1;
    loadTrack(trackIndex + step, !audio.paused);
    button.classList.remove('cue-pulse');
    requestAnimationFrame(() => button.classList.add('cue-pulse'));
  }));

  // ---- Gain fader (same look/persistence as the old video console) ----
  const paintVolume = value => {
    const safeValue = Math.max(0, Math.min(1, Number(value)));
    if (fader) fader.style.setProperty('--fader-level', `${safeValue * 100}%`);
    if (output) {
      output.value = String(Math.round(safeValue * 100));
      output.textContent = String(Math.round(safeValue * 100));
    }
  };
  if (fader) {
    const savedVolume = Number.parseFloat(localStorage.getItem('checkmark-demo-reel-volume'));
    const initialVolume = Number.isFinite(savedVolume) ? Math.max(0, Math.min(1, savedVolume)) : Number(fader.value);
    fader.value = String(initialVolume);
    paintVolume(initialVolume);
    fader.addEventListener('input', () => {
      const v = Number(fader.value);
      if (gainNode) gainNode.gain.value = v;
      paintVolume(v);
      localStorage.setItem('checkmark-demo-reel-volume', String(v));
    });
  }

  // ---- Sizing ---------------------------------------------------------
  let W = 0, H = 0, dpr = 1, minDim = 0;
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = stage.clientWidth; H = stage.clientHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    minDim = Math.min(W, H);
    stage.style.setProperty('--viz-logo', Math.round(minDim * 0.31) + 'px');
  }
  window.addEventListener('resize', resize);
  resize();

  // ---- Visibility: draw only when the console is on screen -----------
  let onScreen = true;
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      onScreen = entries[0].isIntersecting;
    }).observe(stage);
  }

  // ---- Spectrum model (locked baseline values) ------------------------
  // ---- TV static -------------------------------------------------------
  // Lifts the screen off the console's black bezel so the panel reads lit
  // rather than sunk in. Pre-rendered tiles cycled as a repeat pattern: one
  // fillRect per frame instead of per-pixel work every frame.
  const NOISE_TILE = 128, NOISE_FRAMES = 8;
  const noisePatterns = [];
  (function buildNoise() {
    for (let f = 0; f < NOISE_FRAMES; f++) {
      const c = document.createElement('canvas');
      c.width = c.height = NOISE_TILE;
      const nctx = c.getContext('2d');
      const img = nctx.createImageData(NOISE_TILE, NOISE_TILE);
      const d = img.data;
      for (let i = 0; i < d.length; i += 4) {
        // Narrow value and alpha spreads keep the grain soft: a wide spread
        // reads as harsh on/off speckle rather than a haze.
        const v = 185 + Math.random() * 35;
        d[i] = d[i + 1] = d[i + 2] = v;
        d[i + 3] = 80 + Math.random() * 100;
      }
      nctx.putImageData(img, 0, 0);
      noisePatterns.push(ctx.createPattern(c, 'repeat'));
    }
  })();
  // Each noise frame is held for NOISE_HOLD render frames, so the static
  // settles at roughly 10fps instead of churning at the display's 60. The
  // tile and its offset both change only on that beat — re-randomising the
  // offset every frame is what made it read as frantic.
  const NOISE_HOLD = 6;
  let noiseTick = 0, noiseStep = -1, noiseIndex = 0, noiseOffX = 0, noiseOffY = 0;
  let atRest = false;

  function drawStatic() {
    const step = (noiseTick++ / NOISE_HOLD) | 0;
    if (step !== noiseStep) {
      noiseStep = step;
      noiseIndex = (noiseIndex + 1) % NOISE_FRAMES;
      noiseOffX = -Math.floor(Math.random() * NOISE_TILE);
      noiseOffY = -Math.floor(Math.random() * NOISE_TILE);
    }
    const pattern = noisePatterns[noiseIndex];
    if (!pattern) return;
    ctx.save();
    // Barely coupled to energy on purpose: a big energy boost brightened the
    // grain exactly when the waveform peaks, which is when it competes.
    ctx.globalAlpha = 0.12 + energyLevel * 0.03;
    ctx.fillStyle = pattern;
    // Offset keeps the tile seams from settling into a visible grid.
    ctx.translate(noiseOffX, noiseOffY);
    ctx.fillRect(0, 0, W + NOISE_TILE, H + NOISE_TILE);
    ctx.restore();
  }

  const BAR_COUNT = 32;
  const ANGLE_ORDER = new Array(BAR_COUNT);
  for (let i = 0; i < BAR_COUNT; i++) ANGLE_ORDER[i] = (i * 13) % BAR_COUNT;
  const smoothBars = new Float32Array(BAR_COUNT);
  const drawn = new Float32Array(BAR_COUNT);
  let bassLevel = 0, energyLevel = 0;

  function barValue(i) {
    const nyquist = audioCtx.sampleRate / 2;
    const fMin = 40, fMax = 15000;
    const f0 = fMin * Math.pow(fMax / fMin, i / BAR_COUNT);
    const f1 = fMin * Math.pow(fMax / fMin, (i + 1) / BAR_COUNT);
    let b0 = Math.floor(f0 / nyquist * freqData.length);
    let b1 = Math.max(b0 + 1, Math.ceil(f1 / nyquist * freqData.length));
    let sum = 0;
    for (let b = b0; b < b1 && b < freqData.length; b++) sum += freqData[b];
    return (sum / (b1 - b0)) / 255;
  }

  function draw() {
    requestAnimationFrame(draw);
    if (!onScreen || document.hidden) return;
    ctx.clearRect(0, 0, W, H);
    // Off means off: no static, no halo, logo back at rest.
    if (!analyser || audio.paused) {
      if (!atRest) {
        atRest = true;
        logoBtn.style.transform = 'translate(-50%, -50%)';
        if (glow) glow.style.opacity = '0';
      }
      return;
    }
    atRest = false;
    // Static goes down first so the halo's feathered punch-out carves it back
    // out behind the logo, leaving the clean dark disc the logo reads against.
    drawStatic();

    analyser.getByteFrequencyData(freqData);

    const nyquist = audioCtx.sampleRate / 2;
    const bassBins = Math.max(4, Math.round(150 / nyquist * freqData.length));
    let bass = 0;
    for (let i = 0; i < bassBins; i++) bass += freqData[i];
    bass = bass / bassBins / 255;
    bassLevel += (bass - bassLevel) * (bass > bassLevel ? 0.6 : 0.16);

    let energy = 0;
    for (let i = 0; i < BAR_COUNT; i++) {
      const v = barValue(i);
      smoothBars[i] += (v - smoothBars[i]) * (v > smoothBars[i] ? 0.65 : 0.22);
      energy += smoothBars[i];
    }
    energy /= BAR_COUNT;
    energyLevel += (energy - energyLevel) * 0.15;

    const cx = W / 2, cy = H / 2;
    const logoR = minDim * 0.16;
    const innerR = logoR * 1.42 * (1 + bassLevel * 0.05);
    const maxLen = minDim * 0.20;

    // Steep curve: averages sit low near the logo, real peaks throw far.
    for (let i = 0; i < BAR_COUNT; i++) drawn[i] = Math.pow(smoothBars[ANGLE_ORDER[i]], 2.6);
    const rOff = new Float32Array(BAR_COUNT);
    for (let i = 0; i < BAR_COUNT; i++) {
      const m1 = drawn[(i + BAR_COUNT - 1) % BAR_COUNT];
      const p1 = drawn[(i + 1) % BAR_COUNT];
      rOff[i] = 4 + ((m1 + 2 * drawn[i] + p1) / 4) * maxLen;
    }
    function haloPath(scale, rot = 0, rippleFreq = 0, ripplePhase = 0, rippleAmp = 0) {
      const px = new Float32Array(BAR_COUNT), py = new Float32Array(BAR_COUNT);
      for (let i = 0; i < BAR_COUNT; i++) {
        const frac = (i + 0.5) / BAR_COUNT;
        let r = innerR + rOff[i] * scale;
        if (rippleAmp) r += Math.sin(frac * Math.PI * 2 * rippleFreq + ripplePhase) * rippleAmp;
        const ang = -Math.PI / 2 + frac * Math.PI * 2 + rot;
        px[i] = cx + Math.cos(ang) * r;
        py[i] = cy + Math.sin(ang) * r;
      }
      ctx.beginPath();
      ctx.moveTo((px[BAR_COUNT - 1] + px[0]) / 2, (py[BAR_COUNT - 1] + py[0]) / 2);
      for (let i = 0; i < BAR_COUNT; i++) {
        const j = (i + 1) % BAR_COUNT;
        ctx.quadraticCurveTo(px[i], py[i], (px[i] + px[j]) / 2, (py[i] + py[j]) / 2);
      }
      ctx.closePath();
    }
    function haloFill(alphaMul) {
      const fill = ctx.createRadialGradient(cx, cy, innerR * 0.9, cx, cy, innerR + maxLen * 1.3);
      fill.addColorStop(0, 'rgba(169, 108, 34, ' + ((0.10 + energyLevel * 0.14) * alphaMul).toFixed(3) + ')');
      fill.addColorStop(0.55, 'rgba(229, 189, 109, ' + ((0.13 + energyLevel * 0.20) * alphaMul).toFixed(3) + ')');
      fill.addColorStop(1, 'rgba(245, 220, 155, ' + ((0.05 + energyLevel * 0.10) * alphaMul).toFixed(3) + ')');
      return fill;
    }
    ctx.save();
    if (supportsFilter) {
      ctx.filter = 'blur(26px)';
      haloPath(1.45);
      ctx.fillStyle = haloFill(0.7);
      ctx.fill();
      ctx.filter = 'blur(10px)';
      haloPath(1.12);
      ctx.fillStyle = haloFill(0.85);
      ctx.fill();
      ctx.filter = 'blur(3px)';
    } else {
      // Older Safari: no canvas blur — soften with shadow glow instead.
      ctx.shadowColor = 'rgba(229, 189, 109, 0.55)';
      ctx.shadowBlur = 22;
      haloPath(1.30);
      ctx.fillStyle = haloFill(0.5);
      ctx.fill();
    }
    haloPath(0.82);
    ctx.fillStyle = haloFill(1);
    ctx.fill();
    // Twin dissonant lines weaving around the halo.
    const t = performance.now() / 1000;
    if (supportsFilter) ctx.filter = 'none';
    ctx.shadowBlur = 0;
    ctx.lineJoin = 'round';
    ctx.lineWidth = 1;
    haloPath(0.90, Math.sin(t * 0.31) * 0.10, 5, t * 1.2, 2.5 + energyLevel * 5);
    ctx.strokeStyle = 'rgba(245, 220, 155, ' + (0.30 + energyLevel * 0.30).toFixed(3) + ')';
    ctx.stroke();
    haloPath(0.97, -Math.sin(t * 0.23 + 1.1) * 0.10, 3, -t * 1.7, 2.5 + energyLevel * 5);
    ctx.strokeStyle = 'rgba(214, 168, 94, ' + (0.28 + energyLevel * 0.28).toFixed(3) + ')';
    ctx.stroke();
    ctx.restore();

    // Feathered punch-out of the logo disc so the halo fades in around it.
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    const punch = ctx.createRadialGradient(cx, cy, innerR * 0.8, cx, cy, innerR + 14);
    punch.addColorStop(0, 'rgba(0,0,0,1)');
    punch.addColorStop(0.75, 'rgba(0,0,0,1)');
    punch.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = punch;
    ctx.beginPath();
    ctx.arc(cx, cy, innerR + 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Faint breathing ring on the inner edge of the halo.
    ctx.beginPath();
    ctx.arc(cx, cy, innerR, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(214, 168, 94,' + (0.14 + bassLevel * 0.30).toFixed(3) + ')';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Logo pulse + glow.
    const scale = 1 + bassLevel * 0.085;
    logoBtn.style.transform = 'translate(-50%, -50%) scale(' + scale.toFixed(4) + ')';
    if (glow) glow.style.opacity = (0.25 + bassLevel * 0.75).toFixed(3);
  }
  if (!reducedMotion) {
    requestAnimationFrame(draw);
  } else if (glow) {
    // Reduced motion: soft glow only while playing, audio otherwise unaffected.
    audio.addEventListener('play', () => { glow.style.opacity = '0.3'; });
    audio.addEventListener('pause', () => { glow.style.opacity = '0'; });
  }
})();
