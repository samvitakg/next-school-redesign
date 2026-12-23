/* NEXT School photos: arrow buttons for the photo rows, and a full-screen viewer for every photo inside [data-nx-view].
   Without JavaScript the photos are still all there; the rows can be swiped or scrolled sideways. */
(function () {
  var calm = matchMedia('(prefers-reduced-motion: reduce)');

  [].forEach.call(document.querySelectorAll('.nx-rail'), function (rail) {
    var track = rail.querySelector('.nx-rail-track'), nav = rail.querySelector('.nx-rail-nav');
    if (!track || !nav) return;
    var b = nav.querySelectorAll('button');
    function sync() {
      b[0].disabled = track.scrollLeft < 8;
      b[1].disabled = track.scrollLeft > track.scrollWidth - track.clientWidth - 8;
      nav.style.visibility = track.scrollWidth > track.clientWidth + 8 ? '' : 'hidden';
    }
    function step(dir) { track.scrollBy({ left: dir * track.clientWidth * 0.7, behavior: calm.matches ? 'auto' : 'smooth' }); }
    b[0].addEventListener('click', function () { step(-1); });
    b[1].addEventListener('click', function () { step(1); });
    track.addEventListener('scroll', sync, { passive: true });
    addEventListener('resize', sync); addEventListener('load', sync);
    nav.hidden = false; sync();
  });

  if (!window.HTMLDialogElement) return;
  var pics = [].slice.call(document.querySelectorAll('[data-nx-view] img')), at = 0, view, img, cap, num, x0 = null;
  pics.forEach(function (im, i) {
    var box = im.closest('figure, .nx-ph'); if (!box) return;
    box.classList.add('nx-can-open');
    box.setAttribute('role', 'button'); box.tabIndex = 0;
    box.setAttribute('aria-label', 'Open photo: ' + im.alt);
    box.addEventListener('click', function () { open(i); });
  });

  function build() {
    view = document.createElement('dialog'); view.className = 'nx-view'; view.setAttribute('aria-label', 'Photo viewer');
    view.innerHTML = '<div class="nx-view-bar"><span></span><button type="button" aria-label="Close">\u2715</button></div>'
      + '<div class="nx-view-pic"></div>'
      + '<div class="nx-view-foot"><button type="button" aria-label="Previous photo">\u2190</button><p aria-live="polite"></p><button type="button" aria-label="Next photo">\u2192</button></div>';
    document.body.appendChild(view);
    var b = view.querySelectorAll('button'), stage = view.querySelector('.nx-view-pic');
    num = view.querySelector('span'); cap = view.querySelector('p');
    b[0].addEventListener('click', function () { view.close(); });
    b[1].addEventListener('click', function () { go(-1); });
    b[2].addEventListener('click', function () { go(1); });
    view.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
      if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
    });
    stage.addEventListener('click', function (e) { if (e.target === stage) view.close(); });
    stage.addEventListener('pointerdown', function (e) { x0 = e.clientX; });
    stage.addEventListener('pointerup', function (e) { var d = e.clientX - x0; if (x0 !== null && Math.abs(d) > 45) go(d < 0 ? 1 : -1); x0 = null; });
    stage.addEventListener('pointercancel', function () { x0 = null; });
    view.addEventListener('close', function () { document.documentElement.style.overflow = ''; });
  }
  function open(i) {
    if (!view) build();
    at = i; show(0); view.showModal(); document.documentElement.style.overflow = 'hidden';
  }
  function go(d) { at = (at + d + pics.length) % pics.length; show(d); }
  function show(d) {
    var p = pics[at], src = p.closest('picture') && p.closest('picture').querySelector('source');
    img = new Image(); img.draggable = false; img.alt = p.alt; img.style.setProperty('--dir', d); img.sizes = '100vw';
    img.srcset = src ? src.srcset : p.srcset; img.src = p.src;
    view.querySelector('.nx-view-pic').replaceChildren(img);
    cap.textContent = p.alt; num.textContent = (at + 1) + ' / ' + pics.length;
  }
})();
