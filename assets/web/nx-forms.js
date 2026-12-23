/* NEXT School enquiry forms + tracking events.
 *
 * Forms: every <form class="nx-form"> posts its fields to the address in data-endpoint
 * (set from content/settings.json -> form_endpoint at build time). Any service that accepts a normal
 * form POST works: Formspree, Web3Forms, Basin, a Google Apps Script web app, a CRM's web-to-lead URL.
 * After a successful send the visitor goes to the matching thank-you page, at the same address the
 * old site used, so ad conversion goals keep counting. With no endpoint set nothing is sent and the
 * form says so.
 *
 * Tracking: pushes events into window.dataLayer for Google Tag Manager (only loaded on the real site):
 *   generate_lead  {form_name, school, program}   after a form is sent
 *   contact_click  {contact_method: phone|email|whatsapp|careers, link_url}
 * Without Tag Manager these pushes do nothing.
 */
(function () {
  var dl = (window.dataLayer = window.dataLayer || []);
  var me = document.currentScript && document.currentScript.src;
  var root = me ? me.replace(/assets\/web\/nx-forms\.js.*$/, '') : '/';
  var path = location.pathname;

  // thank-you page for a sent form (addresses match the old site's)
  function thankYou(f) {
    var school = (f.elements.school && f.elements.school.value) || '';
    var program = (f.elements.program && f.elements.program.value) || '';
    if (/NEXT Plus/.test(program) || /\/mulund\/plus\//.test(path)) return 'thank-you-for-enquiring-at-nextplus/';
    if (/Lower Parel/.test(school)) {
      return /lower-parel\/next-steps/.test(path)
        ? 'lower-parel/thank-you-for-enquiring-lowerparel-preschool/'
        : 'thank-you-for-enquiring-lowerparel/';
    }
    if (/Goa/.test(school)) return 'thank-you-for-enquiring-southgoa/';
    return 'thank-you-for-enquiring/';
  }

  function say(f, text) {
    var m = f.querySelector('.nx-form-msg');
    if (m) m.textContent = text;
  }

  // the school a parent picked, kept only in this browser (also set by "Find your school"); never sent anywhere
  function store(k, v) { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch (e) {} }
  function stored(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }
  var calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var NAMES = ['About your child', 'Your details', 'Last step'];

  function problem(box) {   // '' when the answer is fine, otherwise what to do about it
    var el = box.querySelector('input,select'), v = (el.value || '').trim();
    if (el.type === 'radio') return box.querySelector('input:checked') ? '' : 'Please choose one.';
    if (el.type === 'checkbox') return el.checked ? '' : 'Please tick this box so we can contact you.';
    if (!v) return el.tagName === 'SELECT' ? 'Please choose one.' : 'Please fill this in.';
    if (el.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return 'Please check the email address, for example name@gmail.com.';
    if (el.type === 'tel' && v.replace(/\D/g, '').length < 8) return 'Please check the phone number.';
    return '';
  }
  function mark(box, text) {   // show or clear a message under one question
    var id = box.dataset.err || (box.dataset.err = 'nx-e' + Math.random().toString(36).slice(2, 8)), e = document.getElementById(id);
    box.classList.toggle('nx-bad', !!text);
    [].forEach.call(box.querySelectorAll('input,select'), function (i) { if (text) { i.setAttribute('aria-invalid', 'true'); i.setAttribute('aria-describedby', id); } else { i.removeAttribute('aria-invalid'); i.removeAttribute('aria-describedby'); } });
    if (!text) { if (e) e.remove(); return; }
    if (!e) { e = document.createElement('span'); e.id = id; e.className = 'nx-err'; if (box.classList.contains('nx-ok')) box.after(e); else box.appendChild(e); }
    e.textContent = text;
  }

  function stepped(f) {
    var steps = [].slice.call(f.querySelectorAll('.nx-step3')), at = 0;
    var wrap = f.querySelector('.nx-steps3'), prog = f.querySelector('.nx-prog'), bar = prog.querySelector('.nx-prog-bar'), label = prog.querySelector('.nx-prog-n');
    var back = f.querySelector('.nx-back'), next = f.querySelector('.nx-next'), send = f.querySelector('[type=submit]'), what = document.createElement('span');
    var asks = [].slice.call(f.querySelectorAll('.nx-f,.nx-ok'));
    f.noValidate = true; f.classList.add('nx-stepped'); prog.hidden = false; label.parentNode.insertBefore(what, label);
    steps.forEach(function (s) { s.tabIndex = -1; s.style.outline = 'none'; });
    function open(i) { return [].slice.call(steps[i].querySelectorAll('.nx-f,.nx-ok')); }
    function paint() {
      var done = 0; asks.forEach(function (b) { var ok = !problem(b); if (ok) done++; b.classList.toggle('nx-done', ok); });
      var pc = done / asks.length; bar.style.setProperty('--p', Math.max(0.05, pc)); bar.setAttribute('aria-valuenow', Math.round(pc * 100));
      prog.classList.toggle('full', pc === 1);
      f.classList.toggle('nx-ready', open(at).every(function (b) { return !problem(b); }));
    }
    function buttons() {
      label.textContent = 'Step ' + (at + 1) + ' of ' + steps.length; what.textContent = NAMES[at] || '';
      back.hidden = at === 0; next.hidden = at === steps.length - 1; if (send) send.hidden = at !== steps.length - 1;
    }
    function check(i) {   // true when a step is complete; otherwise says what is missing and goes to it
      var bad = null; open(i).forEach(function (b) { var t = problem(b); mark(b, t); if (t && !bad) bad = b; });
      if (bad) bad.querySelector('input,select').focus();
      return !bad;
    }
    function go(to) {
      var dir = to > at ? 1 : -1, h = wrap.offsetHeight; steps[at].classList.remove('on', 'go'); at = to;
      steps[at].style.setProperty('--dir', dir); steps[at].classList.add('on', 'go'); buttons(); paint();
      if (!calm) { var h2 = wrap.offsetHeight; wrap.style.height = h + 'px'; wrap.offsetHeight; wrap.style.height = h2 + 'px'; setTimeout(function () { wrap.style.height = ''; }, 480); }
      var first = steps[at].querySelector('input,select');
      (matchMedia('(hover: hover)').matches && first.type === 'text' ? first : steps[at]).focus({ preventScroll: true });
      var top = f.getBoundingClientRect().top; if (top < 80) scrollBy({ top: top - 150, behavior: calm ? 'auto' : 'smooth' });
    }
    next.addEventListener('click', function () { if (check(at)) go(at + 1); });
    back.addEventListener('click', function () { go(at - 1); });
    f.addEventListener('input', function (e) { var b = e.target.closest('.nx-f,.nx-ok'); if (b && b.classList.contains('nx-bad') && !problem(b)) mark(b, ''); paint(); });
    f.addEventListener('change', function (e) {
      if (e.target.name === 'school') { store('nx-school', e.target.value); f.querySelector('.nx-kept').hidden = true; }
      var b = e.target.closest('.nx-f'); if (b && e.target.value && /email|tel/.test(e.target.type)) mark(b, problem(b)); paint();
    });
    f.nxNext = function () { if (at < steps.length - 1) { if (check(at)) go(at + 1); return false; } return check(at); };
    f.nxPaint = paint;
    steps[0].classList.add('on'); buttons(); paint();
  }

  var forms = document.querySelectorAll('form.nx-form');
  for (var i = 0; i < forms.length; i++) (function (f) {
    if (f.elements.page) f.elements.page.value = location.href;
    // on a campus page pick that campus; elsewhere the school this parent chose last time
    var sel = f.elements.school, kept = stored('nx-school'), note = f.querySelector('.nx-kept');
    if (sel && !sel.value) {
      if (/\/lower-parel\//.test(path)) sel.value = 'Lower Parel, Mumbai';
      else if (/\/south-goa\//.test(path)) sel.value = 'South Goa';
      else if (/\/mulund\//.test(path)) sel.value = 'Mulund, Mumbai';
      else if (kept) {
        sel.value = kept;
        if (sel.value) { note.hidden = false; note.querySelector('span').textContent = 'We remembered ' + kept + ' from your last choice.'; }
      }
    }
    if (f.querySelector('.nx-step3')) stepped(f);
    if (note) note.querySelector('button').addEventListener('click', function () {
      store('nx-school', ''); note.hidden = true; [].forEach.call(f.querySelectorAll('[name=school]'), function (r) { r.checked = false; }); if (f.nxPaint) f.nxPaint();
    });
  })(forms[i]);

  // ---- the one-on-one strip: once, after about half a page, never over a form, quiet for 30 days once closed or used
  (function () {
    var n = document.querySelector('.nx-nudge'), DAY = 864e5; if (!n) return;
    if (+stored('nx-strip') > Date.now()) return;
    var form = document.querySelector('form.nx-form'), away = false, near = false, due = false;
    function show() { n.hidden = !due || away || near; }
    function quiet() { away = true; store('nx-strip', String(Date.now() + 30 * DAY)); show(); }
    if (form && window.IntersectionObserver) new IntersectionObserver(function (es) { near = es[0].isIntersecting; show(); }).observe(form);
    var t0 = Date.now();
    addEventListener('scroll', function look() {
      if (Date.now() - t0 < 8000 || scrollY < (document.documentElement.scrollHeight - innerHeight) * 0.45) return;
      removeEventListener('scroll', look); due = true; show();
    }, { passive: true });
    n.querySelector('button').addEventListener('click', quiet); n.querySelector('a').addEventListener('click', quiet);
    addEventListener('submit', quiet);
  })();

  document.addEventListener('submit', function (ev) {
    var f = ev.target;
    if (!f.matches || !f.matches('form.nx-form')) return;
    ev.preventDefault();
    if (f.dataset.busy) return;
    if (f.nxNext && !f.nxNext()) return;   // Enter on an early step goes to the next one
    // spam trap: people never see this field, bots fill it in
    if (f.elements.website && f.elements.website.value) { say(f, 'Thank you.'); return; }
    var url = f.getAttribute('data-endpoint');
    if (!url) {
      say(f, 'This form is not connected yet. Please call or email the school using the details on this page.');
      return;
    }
    var btn = f.querySelector('[type=submit]');
    f.dataset.busy = '1';
    if (btn) btn.disabled = true;
    say(f, 'Sending…');
    fetch(url, { method: 'POST', body: new FormData(f), headers: { Accept: 'application/json' } })
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        dl.push({
          event: 'generate_lead',
          form_name: (f.elements.form && f.elements.form.value) || 'enquiry',
          school: (f.elements.school && f.elements.school.value) || '',
          program: (f.elements.program && f.elements.program.value) || ''
        });
        var next = root + thankYou(f);
        // give Tag Manager a moment to send the event before the page changes
        setTimeout(function () { location.href = next; }, 300);
      })
      .catch(function () {
        delete f.dataset.busy;
        if (btn) btn.disabled = false;
        say(f, 'Sorry, that did not send. Please try again, or call or email the school using the details on this page.');
      });
  });

  // clicks worth counting
  document.addEventListener('click', function (ev) {
    var a = ev.target.closest && ev.target.closest('a[href]');
    if (!a) return;
    var h = a.getAttribute('href'), m = null;
    if (/^tel:/.test(h)) m = 'phone';
    else if (/^mailto:/.test(h)) m = 'email';
    else if (/wa\.me|whatsapp\.com/.test(h)) m = 'whatsapp';
    else if (/breezy\.hr/.test(h)) m = 'careers';
    if (m) dl.push({ event: 'contact_click', contact_method: m, link_url: h });
  }, true);
})();
