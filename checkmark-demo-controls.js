// Checkmark Audio — full-song controls for the homepage "Sound demo" console.
//
// Adds, under the animated logo screen (which stays exactly as it is):
//   • a scrubber with current time / song length — click, drag or touch
//     anywhere on it to jump through the song;
//   • a track list that drops down from the "Track 03 / 17" button between
//     the ← → buttons, so any song can be picked directly.
// Playback itself stays in checkmark-home-visualizer.js; this only calls its
// CheckmarkDemoReel API (select / seek / duration / position). The scrubber and
// list helpers are shared with the floating mini player (checkmark-reel-dock.js).
(() => {
  'use strict';
  function init(reel) {
    const UI = window.CheckmarkReelUI;
    const consoleEl = document.getElementById('demoVideoConsole');
    const cues = consoleEl && consoleEl.querySelector('.video-console-cues');
    const status = document.getElementById('demoCueStatus');
    if (!UI || !consoleEl || !cues || !status) return;

    // ---- Scrubber row ------------------------------------------------------
    const timeline = document.createElement('div');
    timeline.className = 'demo-timeline';
    timeline.innerHTML = `
      <span class="demo-time" data-demo-time="now">0:00</span>
      <div class="demo-scrub" role="slider" tabindex="0" aria-label="Song position" aria-valuemin="0" aria-valuemax="0" aria-valuenow="0">
        <span class="demo-scrub__rail"><i></i></span><span class="demo-scrub__thumb"></span>
      </div>
      <span class="demo-time" data-demo-time="total">0:00</span>`;
    cues.parentNode.insertBefore(timeline, cues);
    const now = timeline.querySelector('[data-demo-time="now"]');
    const total = timeline.querySelector('[data-demo-time="total"]');
    UI.bindScrub(timeline.querySelector('.demo-scrub'), reel, (t, d) => {
      now.textContent = UI.clock(t);
      total.textContent = UI.clock(d);
    });

    // ---- Track list (drops down under the ← Track → row) -------------------
    const panel = document.createElement('div');
    panel.className = 'demo-tracklist';
    panel.id = 'demoTrackList';
    panel.hidden = true;
    panel.innerHTML = '<ol class="reel-tracklist"></ol>';
    cues.parentNode.insertBefore(panel, cues.nextSibling);
    const list = UI.buildTrackList(panel.querySelector('ol'), reel, () => setOpen(false));
    const hintText = `All ${reel.tracks.length} songs`;
    const chev = document.createElement('span');
    chev.className = 'demo-cue-status__more';
    chev.setAttribute('aria-hidden', 'true');
    chev.innerHTML = `${hintText}<svg viewBox="0 0 12 12" focusable="false"><path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    status.appendChild(chev);
    status.setAttribute('aria-label', `Show all ${reel.tracks.length} songs`);
    // The site header is fixed, so leave a gap equal to its height. Without
    // this, opening the list and scrolling to it tucks the top of the console
    // under the header.
    const headerClearance = () => {
      const header = document.querySelector('.header');
      if (!header) return 8;
      const style = getComputedStyle(header);
      if (style.position !== 'fixed' && style.position !== 'sticky') return 8;
      return Math.round(header.getBoundingClientRect().height) + 8;
    };
    const applyClearance = () => {
      const gap = headerClearance();
      consoleEl.style.scrollMarginTop = gap + 'px';
      document.documentElement.style.setProperty('--demo-console-clearance', gap + 'px');
      return gap;
    };
    applyClearance();
    window.addEventListener('resize', applyClearance);
    function revealConsoleClearOfHeader() {
      applyClearance();
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const p = panel.getBoundingClientRect();
      // While the list is open, keep all seven rows on screen. The console may
      // tuck under the header if there is not room for both.
      const dy = p.bottom - window.innerHeight + 8;
      if (dy > 1) window.scrollBy({ top: dy, behavior: reduced ? 'auto' : 'smooth' });
    }
    const ol = panel.querySelector('.reel-tracklist');
    const paintFades = () => {
      const top = ol.scrollTop;
      const moreBelow = top + ol.clientHeight < ol.scrollHeight - 1;
      const moreAbove = top > 1;
      panel.classList.toggle('has-more-below', moreBelow);
      panel.classList.toggle('has-more-above', moreAbove);
    };
    // Size the open list to seven song rows, measured from a real row so
    // phone and desktop stay at the same count even if row height changes.
    const sizeList = () => {
      const item = ol.querySelector('.reel-tracklist__item');
      const h = item ? item.getBoundingClientRect().height : 0;
      if (h > 0) panel.style.setProperty('--demo-track-row', h + 'px');
      paintFades();
    };
    ol.addEventListener('scroll', paintFades, { passive: true });
    // Desktop: click-and-drag also scrolls the list (wheel and trackpad already do).
    // A real click on a song (little or no move) still picks it.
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
    function setOpen(open) {
      if (open === !panel.hidden) return;
      panel.hidden = !open;
      consoleEl.classList.toggle('is-tracklist-open', open);
      status.setAttribute('aria-expanded', String(open));
      if (open) {
        list.mark();
        sizeList();
        list.reveal();
        paintFades();
        requestAnimationFrame(() => {
          sizeList();
          list.reveal();
          paintFades();
          requestAnimationFrame(revealConsoleClearOfHeader);
        });
      }
    }
    status.addEventListener('click', () => setOpen(panel.hidden));
    // Open the song list by default on page load. Tapping the Track button
    // (or picking a song) still closes it. Do not scroll the page on load.
    panel.hidden = false;
    consoleEl.classList.add('is-tracklist-open');
    status.setAttribute('aria-expanded', 'true');
    list.mark();
    sizeList();
    list.reveal();
    paintFades();
    requestAnimationFrame(() => { sizeList(); list.reveal(); paintFades(); });
    panel.addEventListener('keydown', event => {
      if (event.key === 'Escape') { event.preventDefault(); setOpen(false); status.focus(); }
    });
  }
  if (window.CheckmarkDemoReel && document.getElementById('demoVideoConsole')) init(window.CheckmarkDemoReel);
})();
