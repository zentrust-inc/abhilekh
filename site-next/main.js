// Abhilekh website v4 · language switch and the film. No network until the film's play is tapped; no cookies, no tracking.
(function () {
  'use strict';
  var doc = document.documentElement;

  /* language: Nepali by default; the choice is remembered on this device only */
  var btns = document.querySelectorAll('[data-set-lang]');
  function setLang(l, save) {
    doc.setAttribute('data-lang', l);
    doc.setAttribute('lang', l);
    btns.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-set-lang') === l)); });
    if (save) { try { localStorage.setItem('abhilekh-lang', l); } catch (e) {} }
  }
  var start = 'ne';
  try { start = localStorage.getItem('abhilekh-lang') || start; } catch (e) {}
  if (location.hash === '#en') start = 'en';
  if (location.hash === '#ne') start = 'ne';
  setLang(start === 'en' ? 'en' : 'ne', false);
  btns.forEach(function (b) { b.addEventListener('click', function () { setLang(b.getAttribute('data-set-lang'), true); }); });

  /* close the phone menu after a tap on a link */
  var menu = document.querySelector('.menu');
  if (menu) menu.querySelectorAll('a').forEach(function (a) { a.addEventListener('click', function () { menu.open = false; }); });

  /* the film: nothing loads from YouTube until play is tapped */
  var FILM_ID = 'mw13BK-zZ8M';
  document.querySelectorAll('.yt-film').forEach(function (box) {
    var img = box.querySelector('img');
    if (img) img.addEventListener('error', function () { img.remove(); });
    box.querySelector('.yt-play').addEventListener('click', function () {
      var ne = doc.getAttribute('data-lang') !== 'en';
      var f = document.createElement('iframe');
      f.src = 'https://www.youtube-nocookie.com/embed/' + FILM_ID + '?autoplay=1&rel=0&playsinline=1&cc_load_policy=1&cc_lang_pref=' + (ne ? 'ne' : 'en') + '&hl=' + (ne ? 'ne' : 'en');
      f.title = ne ? 'अभिलेख · आमाको कथा' : 'Abhilekh · Aama’s story';
      f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      f.allowFullscreen = true;
      f.referrerPolicy = 'strict-origin-when-cross-origin';
      box.querySelector('.yt-frame').replaceChildren(f);
      box.classList.add('playing');
      f.focus();
    });
  });
})();

// Proof: tap a value on the SAMPLE report to see what each reader read (uses a view transition where supported).
(function () {
  'use strict';
  var vals = document.querySelectorAll('.specimen .val');
  var vds = document.querySelectorAll('.specimen .vd');
  if (!vals.length) return;
  function show(k) {
    vals.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-k') === k)); });
    vds.forEach(function (d) { d.hidden = d.getAttribute('data-k') !== k; });
  }
  vals.forEach(function (b) {
    b.addEventListener('click', function () {
      var k = b.getAttribute('data-k');
      if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) document.startViewTransition(function () { show(k); });
      else show(k);
    });
  });
})();
