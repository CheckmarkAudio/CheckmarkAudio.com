// Checkmark Audio — full-song controls for the homepage "Sound demo" console.
//
// Lays the console out as two panels side by side:
//   • left: the animated logo screen (unchanged), gain fader, a scrubber with
//     current time / song length, and the ← Play/Pause · Now playing → row;
//   • right: the full track list, always visible. It never collapses, never
//     changes height and never scrolls the page — only the list itself scrolls.
// On narrow screens the two panels stack and the list keeps a fixed height.
// Playback itself stays in checkmark-home-visualizer.js; this only calls its
// CheckmarkDemoReel API (select / play / pause / seek / duration / position).
// The scrubber and row helpers are shared with checkmark-reel-dock.js.
(() => {
  'use strict';
  function init(reel) {
    const UI = window.CheckmarkReelUI;
    const consoleEl = document.getElementById('demoVideoConsole');
    const head = consoleEl && consoleEl.querySelector('.video-console-head');
    const body = consoleEl && consoleEl.querySelector('.video-console-body');
    const cues = consoleEl && consoleEl.querySelector('.video-console-cues');
    const status = document.getElementById('demoCueStatus');
    if (!UI || !consoleEl || !head || !body || !cues || !status) return;
    const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // ---- Two-panel layout ---------------------------------------------------
    const layout = document.createElement('div');
    layout.className = 'demo-console-layout';
    const main = document.createElement('div');
    main.className = 'demo-console-main';
    const side = document.createElement('section');
    side.className = 'demo-console-side';
    side.setAttribute('aria-label', 'Sound demo track list');
    head.after(layout);
    layout.append(main, side);
    main.append(body);

    // ---- Scrubber row -------------------------------------------------------
    const timeline = document.createElement('div');
    timeline.className = 'demo-timeline';
    timeline.innerHTML = `
      <span class="demo-time" data-demo-time="now">0:00</span>
      <div class="demo-scrub" role="slider" tabindex="0" aria-label="Song position" aria-valuemin="0" aria-valuemax="0" aria-valuenow="0">
        <span class="demo-scrub__rail"><i></i></span><span class="demo-scrub__thumb"></span>
      </div>
      <span class="demo-time" data-demo-time="total">0:00</span>`;
    main.append(timeline, cues);
    const now = timeline.querySelector('[data-demo-time="now"]');
    const total = timeline.querySelector('[data-demo-time="total"]');
    UI.bindScrub(timeline.querySelector('.demo-scrub'), reel, (t, d) => {
      now.textContent = UI.clock(t);
      total.textContent = UI.clock(d);
    });

    // ---- Play / Pause button in the transport row ------------------------
    // A dark hardware key with an LED pip and the word PLAY / PAUSE, at the left of the scrubber row, just above ←.
    // It uses the same toggle as the logo on the screen and follows the real
    // audio state, so it stays right when a song ends, the mini player or the
    // current track-list row is used, or another audio source takes over.
    const playBtn = document.createElement('button');
    playBtn.type = 'button';
    playBtn.id = 'demoPlayToggle';
    playBtn.className = 'demo-play-toggle';
    playBtn.innerHTML = `
      <i class="demo-play-toggle__led" aria-hidden="true"></i>
      <span class="demo-play-toggle__icon" aria-hidden="true">
        <svg class="demo-play-toggle__play" viewBox="0 0 24 24" focusable="false"><path d="M7 4.5v15l12.5-7.5z"/></svg>
        <svg class="demo-play-toggle__pause" viewBox="0 0 24 24" focusable="false"><rect x="5.5" y="4.5" width="4.6" height="15" rx="1"/><rect x="13.9" y="4.5" width="4.6" height="15" rx="1"/></svg>
      </span>
      <span class="demo-play-toggle__label" aria-hidden="true"><span data-demo-play-label="play">Play</span><span data-demo-play-label="pause">Pause</span></span>`;
    timeline.prepend(playBtn);
    timeline.classList.add('has-play-toggle');
    const audioEl = reel.audio;
    const paintPlay = () => {
      const playing = !audioEl.paused && !audioEl.ended;
      playBtn.classList.toggle('is-playing', playing);
      playBtn.setAttribute('aria-pressed', playing ? 'true' : 'false');
      playBtn.setAttribute('aria-label', playing ? 'Pause the sound demo' : 'Play the sound demo');
      playBtn.title = playing ? 'Pause' : 'Play';
    };
    playBtn.addEventListener('click', () => {
      if (audioEl.paused) reel.play(); else reel.pause();
      paintPlay();
    });
    ['play', 'playing', 'pause', 'ended', 'emptied'].forEach(type => audioEl.addEventListener(type, paintPlay));
    paintPlay();

    // ---- Track list (always visible) ---------------------------------------
    const count = reel.tracks.length;
    const fullCount = reel.tracks.filter(t => !t.clip).length;
    const runtime = reel.tracks.reduce((s, t) => s + (Number(t.duration) || 0), 0);
    side.innerHTML = `
      <div class="demo-side-inner">
        <header class="demo-side-head">
          <span class="demo-side-title">Tracklist</span>
          <span class="demo-side-meta">${count} songs · ${UI.clock(runtime)}</span>
        </header>
        <div class="demo-tracklist" id="demoTrackList">
          <ol class="reel-tracklist" aria-label="All ${count} songs in the sound demo"></ol>
        </div>
        <p class="demo-side-foot">${fullCount} full songs · ${count - fullCount} clean clips</p>
      </div>`;
    const panel = side.querySelector('.demo-tracklist');
    const ol = panel.querySelector('ol');
    const list = UI.buildTrackList(ol, reel, null);

    // A small animated level meter replaces the static "playing" glyph.
    ol.querySelectorAll('.reel-tracklist__num').forEach(num => {
      const eq = document.createElement('span');
      eq.className = 'demo-eq';
      eq.setAttribute('aria-hidden', 'true');
      eq.innerHTML = '<i></i><i></i><i></i>';
      num.after(eq);
    });

    // Clicking the song that is already loaded plays / pauses it instead of
    // restarting it from the top.
    ol.addEventListener('click', event => {
      const btn = event.target.closest('.reel-tracklist__item');
      if (!btn || Number(btn.dataset.index) !== reel.index) return;
      event.stopPropagation();
      if (reel.audio.paused) reel.play(); else reel.pause();
    }, true);

    // Keep the loaded song visible INSIDE the list. Only the list scrolls —
    // the page never moves.
    const revealCurrent = smooth => {
      const cur = ol.querySelector('.is-current');
      if (!cur) return;
      const li = cur.parentElement;
      const top = li.offsetTop, bottom = top + li.offsetHeight;
      const pad = 8;
      let target = null;
      if (top < ol.scrollTop + pad) target = top - pad;
      else if (bottom > ol.scrollTop + ol.clientHeight - pad) target = bottom - ol.clientHeight + pad;
      if (target == null) return;
      ol.scrollTo({ top: Math.max(0, target), behavior: smooth && !reduced() ? 'smooth' : 'auto' });
    };

    const paintFades = () => {
      const top = ol.scrollTop;
      panel.classList.toggle('has-more-below', top + ol.clientHeight < ol.scrollHeight - 1);
      panel.classList.toggle('has-more-above', top > 1);
    };
    ol.addEventListener('scroll', paintFades, { passive: true });
    window.addEventListener('resize', () => { paintFades(); revealCurrent(false); });
    document.addEventListener('checkmark:demo-track', () => { list.mark(); requestAnimationFrame(() => revealCurrent(true)); });

    // The "Now playing" label between the arrows shows the loaded song in the list.
    status.removeAttribute('aria-expanded');
    status.setAttribute('aria-label', 'Show the current song in the track list');
    status.addEventListener('click', () => {
      revealCurrent(true);
      const cur = ol.querySelector('.is-current');
      if (cur) cur.focus({ preventScroll: true });
    });

    // Arrow keys move between songs in the list; Enter / Space picks one.
    ol.addEventListener('keydown', event => {
      const items = [...ol.querySelectorAll('.reel-tracklist__item')];
      const i = items.indexOf(document.activeElement);
      if (i < 0) return;
      let next = null;
      if (event.key === 'ArrowDown') next = Math.min(items.length - 1, i + 1);
      else if (event.key === 'ArrowUp') next = Math.max(0, i - 1);
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = items.length - 1;
      if (next == null) return;
      event.preventDefault();
      items[next].focus({ preventScroll: true });
      const li = items[next].parentElement;
      if (li.offsetTop < ol.scrollTop) ol.scrollTop = li.offsetTop;
      else if (li.offsetTop + li.offsetHeight > ol.scrollTop + ol.clientHeight) ol.scrollTop = li.offsetTop + li.offsetHeight - ol.clientHeight;
    });

    // Desktop: click-and-drag also scrolls the list (wheel and trackpad already
    // do). A real click on a song (little or no movement) still picks it.
    {
      let startY = 0, startScroll = 0, held = false, dragged = false;
      ol.addEventListener('pointerdown', event => {
        if (event.pointerType === 'touch' || event.button) return;
        held = true; dragged = false;
        startY = event.clientY; startScroll = ol.scrollTop;
      });
      ol.addEventListener('pointermove', event => {
        if (!held) return;
        const dy = event.clientY - startY;
        if (!dragged && Math.abs(dy) < 5) return;
        if (!dragged) {
          dragged = true;
          try { ol.setPointerCapture(event.pointerId); } catch (e) {}
        }
        ol.scrollTop = startScroll - dy;
      });
      const endDrag = () => { held = false; };
      ol.addEventListener('pointerup', endDrag);
      ol.addEventListener('pointercancel', endDrag);
      ol.addEventListener('click', event => {
        if (!dragged) return;
        event.preventDefault();
        event.stopPropagation();
        dragged = false;
      }, true);
    }

    consoleEl.classList.add('has-side-tracklist');
    list.mark();
    revealCurrent(false);
    paintFades();
    requestAnimationFrame(() => { revealCurrent(false); paintFades(); });
  }
  if (window.CheckmarkDemoReel && document.getElementById('demoVideoConsole')) init(window.CheckmarkDemoReel);
})();
