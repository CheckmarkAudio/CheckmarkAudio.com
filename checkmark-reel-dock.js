// Checkmark Audio — floating "Sound demo" mini player.
//
// The homepage sound demo (the gold logo in the "Inside the work" console,
// driven by checkmark-home-visualizer.js) keeps playing when the visitor
// scrolls on. Once they have started it and the console leaves the screen,
// a small player docks bottom-left with play/pause, previous/next, a button
// back to the full console, and close. It never starts audio on its own.
// While another page is shown on top by checkmark-reel-continue.js, the dock
// measures that page (booking buttons, footer) instead of the one underneath.
(() => {
  'use strict';
  // ---- Shared pieces for the full-song reel: scrubber + track list ---------
  // bindScrub is used by this mini player and the home console;
  // buildTrackList is used only by the home console (checkmark-demo-controls.js).
  const clock = t => {
    t = Math.max(0, Math.floor(Number(t) || 0));
    return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
  };
  // Click, drag, or touch anywhere on `el` to seek. While dragging the bar and
  // time preview follow the finger; the jump happens on release (no stutter).
  function bindScrub(el, reel, onPaint) {
    const { audio } = reel;
    let dragFrac = null;
    const frac = () => {
      const d = reel.duration ? reel.duration() : audio.duration;
      if (!(d > 0)) return 0;
      const pos = reel.position ? reel.position() : audio.currentTime;
      return Math.max(0, Math.min(1, pos / d));
    };
    const paint = () => {
      const d = reel.duration ? reel.duration() : 0;
      const f = dragFrac != null ? dragFrac : frac();
      el.style.setProperty('--scrub', f.toFixed(4));
      const now = f * d;
      el.setAttribute('aria-valuemax', String(Math.round(d)));
      el.setAttribute('aria-valuenow', String(Math.round(now)));
      el.setAttribute('aria-valuetext', `${clock(now)} of ${clock(d)}`);
      el.classList.toggle('is-dragging', dragFrac != null);
      if (onPaint) onPaint(now, d);
    };
    const fracAt = x => {
      const r = el.getBoundingClientRect();
      return r.width ? Math.max(0, Math.min(1, (x - r.left) / r.width)) : 0;
    };
    const commit = f => { const d = reel.duration(); if (d > 0) reel.seek(f * d); };
    el.addEventListener('pointerdown', event => {
      if (event.button > 0) return;
      event.preventDefault();
      try { el.setPointerCapture(event.pointerId); } catch (e) {}
      dragFrac = fracAt(event.clientX);
      paint();
    });
    el.addEventListener('pointermove', event => {
      if (dragFrac == null) return;
      dragFrac = fracAt(event.clientX);
      paint();
    });
    const end = (event, keep) => {
      if (dragFrac == null) return;
      const f = dragFrac;
      dragFrac = null;
      if (keep) commit(f);
      paint();
    };
    el.addEventListener('pointerup', event => end(event, true));
    el.addEventListener('pointercancel', event => end(event, false));
    el.addEventListener('lostpointercapture', event => end(event, true));
    el.addEventListener('keydown', event => {
      const d = reel.duration();
      if (!(d > 0)) return;
      const pos = reel.position();
      const jumps = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5, PageUp: 30, PageDown: -30 };
      let to = null;
      if (event.key in jumps) to = pos + jumps[event.key];
      else if (event.key === 'Home') to = 0;
      else if (event.key === 'End') to = d - 1;
      if (to == null) return;
      event.preventDefault();
      event.stopPropagation();
      reel.seek(to);
    });
    ['timeupdate', 'durationchange', 'loadedmetadata', 'emptied', 'seeked'].forEach(type => audio.addEventListener(type, paint));
    document.addEventListener('checkmark:demo-track', () => requestAnimationFrame(paint));
    document.addEventListener('checkmark:demo-seek', paint);
    paint();
    return { paint };
  }
  // Every song as a row: number, title — artist, length. Tap a row to play it.
  function buildTrackList(list, reel, onPick) {
    const { tracks, audio } = reel;
    list.setAttribute('role', 'list');
    list.innerHTML = '';
    tracks.forEach((track, i) => {
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'reel-tracklist__item';
      btn.dataset.index = String(i);
      btn.innerHTML = '<span class="reel-tracklist__num"></span><span class="reel-tracklist__name"><b></b><small></small></span><span class="reel-tracklist__len"></span>';
      btn.querySelector('.reel-tracklist__num').textContent = String(i + 1).padStart(2, '0');
      btn.querySelector('b').textContent = track.title;
      btn.querySelector('small').textContent = [track.artist, track.clip ? 'Clip' : ''].filter(Boolean).join(' · ');
      btn.querySelector('.reel-tracklist__len').textContent = track.duration ? clock(track.duration) : '';
      btn.addEventListener('click', () => {
        if (i === reel.index && !audio.paused) { if (onPick) onPick(i); return; }
        reel.select ? reel.select(i) : reel.load(i, true);
        if (onPick) onPick(i);
      });
      li.appendChild(btn);
      list.appendChild(li);
    });
    const mark = () => {
      list.querySelectorAll('.reel-tracklist__item').forEach(btn => {
        const current = Number(btn.dataset.index) === reel.index;
        btn.classList.toggle('is-current', current);
        btn.classList.toggle('is-playing', current && !audio.paused);
        if (current) btn.setAttribute('aria-current', 'true'); else btn.removeAttribute('aria-current');
      });
    };
    document.addEventListener('checkmark:demo-track', mark);
    audio.addEventListener('play', mark);
    audio.addEventListener('pause', mark);
    mark();
    return {
      mark,
      reveal: () => {
        const cur = list.querySelector('.is-current');
        if (cur && list.scrollHeight > list.clientHeight) list.scrollTop = Math.max(0, cur.offsetTop - list.clientHeight / 2 + cur.offsetHeight / 2);
      }
    };
  }
  window.CheckmarkReelUI = { clock, bindScrub, buildTrackList };
})();

(() => {
  'use strict';
  if (window.top !== window) return; // a page shown inside the continue frame: the outer page owns the dock
  const LOGO = 'MEDIA/IMAGES/checkmark-audio-logo-official-gold-gradient-transparent-384.png';
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const icon = (name, path) => `<svg class="icon-${name}" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${path}"/></svg>`;
  const ICONS = {
    play: icon('play', 'M8 5.5v13a1 1 0 0 0 1.5.86l10.4-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z'),
    pause: icon('pause', 'M7 5h3.2v14H7zM13.8 5H17v14h-3.2z'),
    prev: icon('prev', 'M6 5h2v14H6zM19 6.2v11.6a.8.8 0 0 1-1.24.67L9.6 13.1a1.3 1.3 0 0 1 0-2.2l8.16-5.37A.8.8 0 0 1 19 6.2z'),
    next: icon('next', 'M16 5h2v14h-2zM5 6.2v11.6a.8.8 0 0 0 1.24.67l8.16-5.37a1.3 1.3 0 0 0 0-2.2L6.24 5.53A.8.8 0 0 0 5 6.2z'),
    expand: icon('expand', 'M5 5h6v2H8.4l4.3 4.3-1.4 1.4L7 8.4V11H5zm14 14h-6v-2h2.6l-4.3-4.3 1.4-1.4 4.3 4.3V13h2z'),
    close: icon('close', 'M6.4 5 12 10.6 17.6 5 19 6.4 13.4 12l5.6 5.6-1.4 1.4-5.6-5.6L6.4 19 5 17.6l5.6-5.6L5 6.4z')
  };

  function buildDock() {
    const dock = document.createElement('section');
    dock.className = 'reel-dock';
    dock.id = 'reelDock';
    dock.setAttribute('aria-label', 'Sound demo mini player');
    dock.innerHTML = `
      <button type="button" class="reel-dock__play" data-reel-dock="toggle" aria-label="Play the sound demo">
        <img src="${LOGO}" alt="" width="34" height="34">
        <span class="reel-dock__glyph">${ICONS.play}${ICONS.pause}</span>
      </button>
      <div class="reel-dock__meta">
        <span class="reel-dock__kicker"><span class="reel-dock__label">Sound demo · </span><span data-reel-dock="count"></span><span class="reel-dock__time" data-reel-dock="time"></span></span>
        <span class="reel-dock__title" data-reel-dock="title" aria-live="polite"></span>
        <span class="reel-dock__hint" data-reel-dock="hint"></span>
      </div>
      <div class="reel-dock__controls">
        <button type="button" data-reel-dock="prev" aria-label="Previous song">${ICONS.prev}</button>
        <button type="button" data-reel-dock="next" aria-label="Next song">${ICONS.next}</button>
        <button type="button" data-reel-dock="expand" aria-label="Back to the full sound demo player">${ICONS.expand}</button>
        <button type="button" class="reel-dock__close" data-reel-dock="close" aria-label="Close the mini player and stop the sound demo">${ICONS.close}</button>
      </div>
      <div class="reel-dock__scrub" data-reel-dock="scrub" role="slider" tabindex="0" aria-label="Song position" aria-valuemin="0" aria-valuemax="0" aria-valuenow="0"><span class="reel-dock__rail"><i></i></span><span class="reel-dock__thumb"></span></div>`;
    document.body.appendChild(dock);
    const part = name => dock.querySelector(`[data-reel-dock="${name}"]`);
    return { dock, part };
  }

  // Keep clear of anything fixed along the bottom edge that the dock would
  // overlap horizontally: the Netlify badge, the mobile booking bar, or any
  // fixed element marked data-reel-dock-avoid. offsetLeft/offsetWidth ignore
  // the slide-in transform, so this measures where the dock will settle.
  const FIXED_OBSTACLES = '#nl-badge-frame, .mobile-cta, [data-reel-dock-avoid]';
  const styleOf = el => el.ownerDocument.defaultView.getComputedStyle(el);
  function placeAboveObstacles(dock, docs) {
    let bottom = 0;
    const left = dock.offsetLeft;
    const right = left + dock.offsetWidth;
    docs.forEach(doc => doc.querySelectorAll(FIXED_OBSTACLES).forEach(el => {
      if (el === dock || dock.contains(el)) return;
      const style = styleOf(el);
      if (style.position !== 'fixed' || style.display === 'none' || style.visibility === 'hidden') return;
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const overlapsX = r.left < right + 8 && r.right > left - 8;
      const nearBottom = r.bottom > window.innerHeight - 160;
      if (overlapsX && nearBottom) bottom = Math.max(bottom, Math.ceil(window.innerHeight - r.top + 10));
    }));
    // Measured from the real viewport edge, so the safe-area inset is already
    // included; .is-raised drops the extra env() padding.
    dock.classList.toggle('is-raised', bottom > 0);
    if (bottom > 0) dock.style.setProperty('--reel-dock-bottom', `${bottom}px`);
    else dock.style.removeProperty('--reel-dock-bottom');
  }

  // In-page booking links the dock must never sit on top of (e.g. the hero's
  // "Book a free consultation" button on a phone, the footer's link). While one of
  // them passes under the dock, the dock steps aside and comes back once it
  // has scrolled clear.
  const INFLOW_KEEP_CLEAR = 'a[href$="#book"], #inquiryForm [type="submit"], [data-reel-dock-keep-clear]';
  function coversCallToAction(dock, doc) {
    const left = dock.offsetLeft, top = dock.offsetTop;
    const right = left + dock.offsetWidth, bottom = top + dock.offsetHeight;
    const pad = 8;
    for (const el of doc.querySelectorAll(INFLOW_KEEP_CLEAR)) {
      if (dock.contains(el) || styleOf(el).position === 'fixed') continue;
      const r = el.getBoundingClientRect();
      // Skip empty or card-sized links (a whole card that links to booking);
      // only real buttons need the dock to step aside.
      if (!r.width || !r.height || r.height > 120) continue;
      if (r.left < right + pad && r.right > left - pad && r.top < bottom + pad && r.bottom > top - pad) return true;
    }
    return false;
  }

  // The dock can land with a booking button under it. Rather than hiding (which left the card invisible
  // until the visitor scrolled), move aside: bottom-left, then bottom-right,
  // then lift above the button. Only hide if no spot is clear.
  function findClearSpot(dock, doc) {
    dock.classList.remove('is-right');
    dock.style.removeProperty('--reel-dock-lift');
    if (!coversCallToAction(dock, doc)) return false;
    dock.classList.add('is-right');
    if (!coversCallToAction(dock, doc)) return false;
    for (const side of [false, true]) {
      dock.classList.toggle('is-right', side);
      for (let lift = 24; lift <= window.innerHeight * 0.5; lift += 24) {
        dock.style.setProperty('--reel-dock-lift', `${lift}px`);
        if (!coversCallToAction(dock, doc)) return false;
      }
      dock.style.removeProperty('--reel-dock-lift');
    }
    dock.classList.remove('is-right');
    return true;
  }

  // While the dock is in use, pad the bottom of the footer so the last lines
  // of the page can always scroll clear of it.
  function reserveFooterSpace(dock, active, doc) {
    const root = doc.documentElement;
    const footer = doc.querySelector('.footer');
    root.classList.toggle('has-reel-dock', active && !!footer);
    if (!active || !footer) return;
    const dockTop = window.innerHeight - dock.offsetTop;
    const ownPad = parseFloat(styleOf(footer).paddingBottom) || 0;
    root.style.setProperty('--reel-dock-clearance', `${Math.max(0, Math.ceil(dockTop + 12 - ownPad))}px`);
  }

  function init(reel) {
    const { audio, tracks } = reel;
    const consoleEl = document.getElementById('demoVideoConsole') || reel.stage;
    const { dock, part } = buildDock();
    const playBtn = part('toggle');
    let started = !!reel.resumed; // set when the visitor already has a demo going from another page
    let dismissed = false;
    let consoleOnScreen = true;
    let yielding = false;
    let view = null; // { doc, win } of a page shown on top (checkmark-reel-continue.js)
    const pageDoc = () => (view ? view.doc : document);

    const showTrack = index => {
      part('count').textContent = `${String(index + 1).padStart(2, '0')} / ${String(tracks.length).padStart(2, '0')}`;
      const title = part('title');
      const label = reel.label(index);
      title.innerHTML = '';
      const track = document.createElement('span');
      track.className = 'reel-dock__title-track';
      const text = document.createElement('span');
      text.className = 'reel-dock__title-text';
      text.textContent = label;
      track.appendChild(text);
      title.appendChild(track);
      fitTitle();
    };
    // Titles too long for the bar run as a marquee (like Spotify / Apple
    // Music): rest left-aligned ~2s, then scroll left at a steady ~30px/s
    // with a second copy following after a gap, so it loops seamlessly.
    // Only when the title overflows, and never with reduced motion.
    const MARQUEE_SPEED = 30, MARQUEE_REST = 2000, MARQUEE_GAP = 40;
    let marquee = null;
    const fitTitle = () => {
      const title = part('title');
      const track = title.querySelector('.reel-dock__title-track');
      if (!track) return;
      if (marquee) { marquee.forEach(a => a.cancel()); marquee = null; }
      while (track.children.length > 1) track.lastChild.remove();
      const text = track.firstElementChild;
      const overflow = text.offsetWidth - title.clientWidth;
      const long = overflow > 1;
      title.classList.toggle('is-long', long);
      title.classList.remove('is-marquee');
      if (!long || reducedMotion.matches || !track.animate) return;
      const copy = text.cloneNode(true);
      copy.setAttribute('aria-hidden', 'true');
      copy.style.marginLeft = `${MARQUEE_GAP}px`;
      track.appendChild(copy);
      const distance = text.offsetWidth + MARQUEE_GAP;
      const move = distance / MARQUEE_SPEED * 1000;
      const duration = MARQUEE_REST + move;
      const rest = MARQUEE_REST / duration;
      const fadeIn = Math.min(0.04, (1 - rest) / 4);
      title.classList.add('is-marquee');
      marquee = [
        track.animate([
          { transform: 'translateX(0)', offset: 0 },
          { transform: 'translateX(0)', offset: rest, easing: 'linear' },
          { transform: `translateX(${-distance}px)`, offset: 1 }
        ], { duration, iterations: Infinity }),
        // Left-edge fade only while moving, so the first letter is crisp at rest.
        title.animate([
          { '--reel-fade-l': '0px', offset: 0 },
          { '--reel-fade-l': '0px', offset: rest },
          { '--reel-fade-l': '14px', offset: rest + fadeIn },
          { '--reel-fade-l': '14px', offset: 1 - fadeIn },
          { '--reel-fade-l': '0px', offset: 1 }
        ], { duration, iterations: Infinity })
      ];
    };
    const paintPlayState = () => {
      const playing = !audio.paused;
      dock.classList.toggle('is-playing', playing);
      playBtn.setAttribute('aria-label', playing ? 'Pause the sound demo' : 'Play the sound demo');
    };
    // Scrubber along the bottom edge; time shows in the top line.
    const scrub = window.CheckmarkReelUI.bindScrub(part('scrub'), reel, (now, d) => {
      part('time').textContent = d > 0 ? `${window.CheckmarkReelUI.clock(now)} / ${window.CheckmarkReelUI.clock(d)}` : '';
    });
    const paintProgress = () => scrub.paint();
    const wanted = () => started && !dismissed && (!!view || !consoleOnScreen);
    const update = () => {
      const want = wanted();
      if (view && !view.doc.defaultView) view = null; // that page is gone
      if (want) placeAboveObstacles(dock, view ? [document, view.doc] : [document]);
      reserveFooterSpace(dock, started && !dismissed, pageDoc());
      if (want) yielding = findClearSpot(dock, pageDoc());
      const show = want && !yielding;
      if (!show && dock.contains(document.activeElement)) {
        // Don't strand keyboard focus inside a dock that is going inert.
        if (consoleOnScreen && !view && reel.playButton) reel.playButton.focus({ preventScroll: true });
        else document.activeElement.blur();
      }
      dock.classList.toggle('is-visible', show);
      dock.toggleAttribute('inert', !show);
    };

    showTrack(reel.index);
    paintPlayState();
    paintProgress();
    update();

    document.addEventListener('checkmark:demo-track', event => showTrack(event.detail.index));
    audio.addEventListener('play', () => { started = true; dismissed = false; paintPlayState(); update(); });
    audio.addEventListener('pause', paintPlayState);
    audio.addEventListener('timeupdate', paintProgress);
    audio.addEventListener('emptied', paintProgress);

    // "On screen" = at least 15% of the console visible below the fixed header.
    // isIntersecting alone is true from the first pixel, so check the ratio.
    if ('IntersectionObserver' in window && consoleEl) {
      const header = document.querySelector('.header');
      const headerH = header && getComputedStyle(header).position === 'fixed' ? Math.round(header.getBoundingClientRect().height) : 0;
      new IntersectionObserver(entries => {
        const entry = entries[entries.length - 1];
        consoleOnScreen = entry.isIntersecting && entry.intersectionRatio >= 0.15;
        update();
      }, { threshold: [0, 0.15, 0.5, 1], rootMargin: `-${headerH}px 0px 0px 0px` }).observe(consoleEl);
    } else {
      consoleOnScreen = false;
    }

    playBtn.addEventListener('click', () => reel.toggle());
    part('prev').addEventListener('click', () => reel.step(-1));
    part('next').addEventListener('click', () => reel.step(1));
    part('expand').addEventListener('click', () => {
      document.dispatchEvent(new CustomEvent('checkmark:reel-dock-expand')); // drops the page on top, if any
      if (reel.expand) { reel.expand(); return; }
      consoleEl.scrollIntoView({ behavior: reducedMotion.matches ? 'auto' : 'smooth', block: 'center' });
      reel.playButton.focus({ preventScroll: true });
    });
    const close = () => {
      reel.pause();
      dismissed = true;
      update();
      document.dispatchEvent(new CustomEvent('checkmark:reel-dock-close'));
    };
    part('close').addEventListener('click', close);
    dock.addEventListener('keydown', event => {
      if (event.key === 'Escape') { event.preventDefault(); close(); }
    });

    // Re-check placement while scrolling (booking buttons passing under the
    // dock), on resize, and when the Netlify badge mounts, resizes or leaves.
    let queued = false;
    const recheck = () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        if (wanted()) update();
      });
    };
    window.addEventListener('scroll', recheck, { passive: true });
    let fitTimer = 0;
    window.addEventListener('resize', () => { clearTimeout(fitTimer); fitTimer = setTimeout(fitTitle, 150); recheck(); });
    reducedMotion.addEventListener && reducedMotion.addEventListener('change', fitTitle);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitTitle);
    // Late layout (web fonts, images, styles injected by inner-pages.js) can
    // move booking buttons without any scroll, so re-check when the page resizes.
    if ('ResizeObserver' in window) new ResizeObserver(recheck).observe(document.body);
    let watchedBadge = null;
    const badgeWatch = new MutationObserver(recheck);
    const watchBadge = () => {
      const badge = document.getElementById('nl-badge-frame');
      if (badge === watchedBadge) return;
      badgeWatch.disconnect();
      watchedBadge = badge;
      if (badge) badgeWatch.observe(badge, { attributes: true, attributeFilter: ['style', 'hidden', 'class'] });
    };
    watchBadge();
    new MutationObserver(() => { watchBadge(); recheck(); }).observe(document.body, { childList: true });

    // A page shown on top: follow its scrolling and late layout instead.
    let viewSize = null;
    document.addEventListener('checkmark:reel-stage', event => {
      const next = event.detail;
      if (viewSize) { viewSize.disconnect(); viewSize = null; }
      view = next && next.doc ? next : null;
      if (view) {
        view.win.addEventListener('scroll', recheck, { passive: true });
        if ('ResizeObserver' in view.win && view.doc.body) { viewSize = new view.win.ResizeObserver(recheck); viewSize.observe(view.doc.body); }
      }
      update();
    });
  }

  if (window.CheckmarkDemoReel) init(window.CheckmarkDemoReel);
  else document.addEventListener('checkmark:demo-reel-ready', () => init(window.CheckmarkDemoReel), { once: true });
})();
