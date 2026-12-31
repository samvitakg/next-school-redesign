/* NEXT School interactive parts. Each one is complete without JavaScript (all schools listed, photos in a row, a plain
   table); this file only makes them playful.
     [data-nx-find]  find your school: age + area -> matching programmes
     [data-nx-tour]  walk through the school: tap a spot in a photo to go to the next room
     [data-nx-flip]  regular school -> Big Picture school, turned over with one handle
     [data-nx-look]  drag across a picture: a regular classroom gives way to a room at NEXT
     [data-nx-trip]  three panels; the chosen one opens wide
     [data-nx-fee]   tap a grade, see that fee; the numbers are read from the fee table on the same page */
(function () {
  var calm = matchMedia('(prefers-reduced-motion: reduce)');
  function all(sel, root) { return [].slice.call((root || document).querySelectorAll(sel)); }
  // remembered only in this browser, never sent anywhere (nx-forms.js reads it to fill in the School question)
  function keep(school) { try { if (school) localStorage.setItem('nx-school', school); else localStorage.removeItem('nx-school'); } catch (e) {} }
  function kept() { try { return localStorage.getItem('nx-school') || ''; } catch (e) { return ''; } }

  // ---------------------------------------------------------------- find your school
  all('[data-nx-find]').forEach(function (box) {
    var tiles = all('.nx-tile2', box), out = box.querySelector('.nx-find-end p'), first = out.textContent;
    function val(n) { var c = box.querySelector('input[name="' + n + '"]:checked'); return c ? c.value : ''; }
    function apply() {
      var age = val('find-age'), area = val('find-area');
      var fits = tiles.filter(function (t) { return !age || t.dataset.ages.split(' ').indexOf(age) > -1; });
      var near = fits.filter(function (t) { return !area || area === 'any' || t.dataset.area === area; });
      var show = near.length ? near : fits; if (!age && !area) show = [];   // the schools themselves are already on the page
      tiles.forEach(function (t) { t.hidden = show.indexOf(t) < 0; }); box.querySelector('.nx-found').hidden = !show.length;
      out.textContent = !age && !area ? first
        : near.length ? (near.length === 1 ? 'This one fits.' : 'These ' + near.length + ' fit.') + ' Tap to see more.'
        : area + ' does not take this age. ' + (fits.length === 1 ? 'This one does.' : 'These do.');
    }
    box.addEventListener('change', function () {
      var area = val('find-area'); if (area) keep(area === 'any' ? '' : area);
      if (document.startViewTransition && !calm.matches) {
        tiles.forEach(function (t, i) { t.style.viewTransitionName = 'nx-find-' + i; });
        document.startViewTransition(apply).finished.finally(function () { tiles.forEach(function (t) { t.style.viewTransitionName = ''; }); });
      } else apply();
    });
    var k = kept(), r = k && all('input[name="find-area"]', box).filter(function (i) { return i.value === k; })[0];
    if (r) r.checked = true;
    apply();
  });

  // ---------------------------------------------------------------- walk through the school
  all('[data-nx-tour]').forEach(function (box) {
    var rooms = all('.nx-room', box), map = all('.nx-tour-map button', box), n = box.querySelector('.nx-tour-n'), at = 0, seen = { 0: 1 }, timer;
    box.classList.add('nx-tour-on'); box.querySelector('.nx-tour-stage').removeAttribute('tabindex');
    function place(room) {   // spots are given as a place in the photo, so they stay on it however the photo is cropped
      var im = room.querySelector('img'), W = im.clientWidth, H = im.clientHeight; if (!W) return;
      var iw = +im.getAttribute('width'), ih = +im.getAttribute('height'), k = Math.max(W / iw, H / ih);
      all('.nx-spot', room).forEach(function (s) {
        var x = s.dataset.x * iw * k - (iw * k - W) / 2, y = s.dataset.y * ih * k - (ih * k - H) / 2;
        s.style.left = Math.max(30, Math.min(W - 30, x)) + 'px'; s.style.top = Math.max(30, Math.min(H - 30, y)) + 'px';
        s.classList.toggle('flip', x > W * 0.58);
      });
    }
    function go(to, spot) {
      if (to === at) return;
      var from = rooms[at]; clearTimeout(timer); rooms.forEach(function (r) { r.classList.remove('off', 'on'); });
      from.style.setProperty('--ox', spot ? spot.style.left : '50%'); from.style.setProperty('--oy', spot ? spot.style.top : '50%');
      from.classList.add('off'); rooms[to].classList.add('on'); place(rooms[to]);
      timer = setTimeout(function () { from.classList.remove('off'); }, 850);
      at = to; seen[to] = 1; sync(); near();
      if (spot) { var f = rooms[to].querySelector('.nx-spot'); if (f) f.focus({ preventScroll: true }); }
    }
    function sync() {
      map.forEach(function (b, i) { b.setAttribute('aria-current', String(i === at)); b.classList.toggle('seen', !!seen[i]); });
      n.textContent = Object.keys(seen).length + ' of ' + rooms.length + ' seen';
    }
    function near() {   // fetch the rooms you can walk to next, so they are ready
      all('.nx-spot', rooms[at]).forEach(function (s) { rooms[+s.dataset.to].querySelector('img').loading = 'eager'; });
    }
    rooms[0].classList.add('on');
    box.addEventListener('click', function (e) {
      var s = e.target.closest('.nx-spot'), m = e.target.closest('.nx-tour-map button');
      if (s) go(+s.dataset.to, s); else if (m) { go(map.indexOf(m)); m.scrollIntoView({ block: 'nearest', inline: 'center', behavior: calm.matches ? 'auto' : 'smooth' }); }
    });
    if (window.ResizeObserver) new ResizeObserver(function () { place(rooms[at]); }).observe(box.querySelector('.nx-tour-stage')); else place(rooms[0]);
    sync();
    if (window.IntersectionObserver) { var io = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { io.disconnect(); near(); } }); io.observe(box); }
  });

  // ---------------------------------------------------------------- regular school -> Big Picture school
  all('[data-nx-flip]').forEach(function (box) {
    var ctl = box.querySelector('.nx-flip-ctl'), inp = ctl.querySelector('input'), rows = all('.nx-split-row:not(.nx-split-hdr)', box), bar = ctl.querySelector('.nx-flip-bar'),
      mine = false, goal = 0, now = 0, last = 0, raf = 0, on = -1;
    box.classList.add('nx-flip'); ctl.hidden = false;
    // the handle glides to where it should be, a little every frame, and the rows turn over as it passes them
    function paint() {
      bar.style.setProperty('--v', (now / 100).toFixed(4)); var n = 0;
      rows.forEach(function (r, i) { var x = now >= (i + 0.6) / rows.length * 100; if (x) n++; r.classList.toggle('on', x); });
      if (n !== on) { on = n; inp.setAttribute('aria-valuetext', on + ' of ' + rows.length + ' changed to Big Picture'); }
    }
    function step(t) {
      var dt = Math.min(0.05, (t - last) / 1000); last = t; now += (goal - now) * (1 - Math.exp(-dt * (mine ? 20 : 9)));
      if (Math.abs(goal - now) < 0.04) now = goal; paint(); raf = now === goal ? 0 : requestAnimationFrame(step);
    }
    function go(v) { goal = v; if (!raf && now !== goal) { last = performance.now(); raf = requestAnimationFrame(step); } }
    inp.addEventListener('input', function () { mine = true; go(+inp.value); });
    inp.addEventListener('pointerdown', function () { mine = true; });
    // until someone takes the handle, scrolling moves it: by how far the list has passed the middle of the screen, not row by row
    function scroll() {
      if (mine) return; var a = rows[0].getBoundingClientRect().top, b = rows[rows.length - 1].getBoundingClientRect().bottom;
      var v = Math.max(0, Math.min(100, (innerHeight * 0.52 - a) / (b - a) * 100)); inp.value = v; go(v);
    }
    addEventListener('scroll', scroll, { passive: true });
    scroll(); now = goal; paint();
  });

  // ---------------------------------------------------------------- a regular classroom / NEXT, one picture over the other
  all('[data-nx-look]').forEach(function (box) {
    var pic = box.querySelector('.nx-look-pic'), inp = pic.querySelector('input'), now = 50, goal = 50, mine = false, raf = 0, last = 0;
    function paint() { pic.style.setProperty('--v', (now / 100).toFixed(4)); }
    function step(t) {
      var dt = Math.min(0.05, (t - last) / 1000); last = t; now += (goal - now) * (1 - Math.exp(-dt * (mine ? 22 : 2.6)));
      if (Math.abs(goal - now) < 0.03) now = goal; paint(); raf = now === goal ? 0 : requestAnimationFrame(step);
    }
    function go(v) { goal = v; inp.setAttribute('aria-valuetext', Math.round(100 - v) + '% NEXT School'); if (!raf && now !== goal) { last = performance.now(); raf = requestAnimationFrame(step); } }
    inp.hidden = false; inp.step = 1;
    inp.addEventListener('input', function () { mine = true; go(+inp.value); });
    inp.addEventListener('pointerdown', function () { mine = true; });
    // it waits on the regular classroom and opens on to NEXT by itself, once, when it comes into view
    now = goal = 88; inp.value = 88; paint();
    var io = new IntersectionObserver(function (es) { if (!es[es.length - 1].isIntersecting) return; io.disconnect(); setTimeout(function () { if (!mine) { inp.value = 38; go(38); } }, 500); }, { threshold: 0.55 }); io.observe(pic);
  });

  // ---------------------------------------------------------------- three panels, one open
  all('[data-nx-trip]').forEach(function (box) {
    var items = all('article', box); box.classList.add('nx-trip-on');
    function open(k) { items.forEach(function (a, i) { a.classList.toggle('on', i === k); a.querySelector('button').setAttribute('aria-expanded', String(i === k)); }); }
    items.forEach(function (a, i) { a.addEventListener('click', function () { open(i); }); });
    open(0);
  });

  // ---------------------------------------------------------------- fee finder
  all('[data-nx-fee]').forEach(function (box, n) {
    var table = document.querySelector('.nx-fees'); if (!table) return;
    var heads = all('th', table).map(function (h) { return h.textContent; }), rows = all('tbody tr', table);
    var pick = box.querySelector('.nx-pick');
    var nums = box.querySelector('.nx-fee-nums'), once = box.querySelector('.nx-fee-once'), live = box.querySelector('[aria-live]');
    var list = all('div', once), full = list.map(function (d) { return d.lastChild.textContent; }), was = [], raf;
    rows.forEach(function (r, i) {
      var l = document.createElement('label'), inp = document.createElement('input'), t = document.createElement('span');
      inp.type = 'radio'; inp.name = 'fee-' + n; inp.value = i; t.textContent = r.cells[0].textContent;
      l.appendChild(inp); l.appendChild(t); pick.appendChild(l);
    });
    for (var c = 1; c < heads.length; c++) {
      var d = document.createElement('div'); if (heads.length > 2) d.className = 'two';
      d.innerHTML = '<span></span><b></b><small></small>'; d.firstChild.textContent = heads[c]; nums.appendChild(d);
    }
    box.hidden = false; all('.nx-once-low').forEach(function (o) { o.hidden = true; });
    pick.addEventListener('change', function (e) { show(+e.target.value, true); });
    function show(at, tapped) {
      var row = rows[at], name = row.cells[0].textContent, say = [name];
      rows.forEach(function (r) { r.classList.toggle('on', r === row); });
      var to = all('td', row).slice(1).map(function (td, i) {   // "2.95L / year" -> number, unit, the rest
        var m = td.textContent.match(/^([\d.]+)(\s*L)\s*(.*)$/), box = nums.children[i];
        say.push(heads[i + 1] + ' ' + td.textContent); box.lastChild.textContent = m ? m[3] : '';
        return { el: box.children[1], end: td.textContent, v: m ? +m[1] : null, unit: m ? m[2] : '' };
      });
      var note = once.dataset.note, skip = note && /NEXT Steps/.test(name) && /not applicable to NEXT Steps/.test(note);
      list.forEach(function (d, i) { d.lastChild.textContent = skip ? 'Not applicable to NEXT Steps' : full[i]; });
      if (tapped) live.textContent = say.join(', ');
      cancelAnimationFrame(raf); var t0 = tapped ? performance.now() : -1e4, from = to.map(function (x, i) { return was[i] || 0; });
      was = to.map(function (x) { return x.v; });
      (function tick(now) {   // the number runs to the new fee in under half a second
        var k = Math.max(0, Math.min(1, (now - t0) / 420)), q = 1 - Math.pow(1 - k, 3);
        to.forEach(function (x, i) { x.el.textContent = x.v === null ? x.end : (from[i] + (x.v - from[i]) * q).toFixed(2) + x.unit; });
        if (k < 1) raf = requestAnimationFrame(tick);
      })(performance.now());
    }
    pick.querySelector('input').checked = true; show(0);
  });
})();
