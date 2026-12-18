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

  var forms = document.querySelectorAll('form.nx-form');
  for (var i = 0; i < forms.length; i++) {
    var f = forms[i];
    if (f.elements.page) f.elements.page.value = location.href;
    // on a campus page, pick that campus in the School list
    var sel = f.elements.school;
    if (sel && !sel.value) {
      if (/\/lower-parel\//.test(path)) sel.value = 'Lower Parel, Mumbai';
      else if (/\/south-goa\//.test(path)) sel.value = 'South Goa';
      else if (/\/mulund\//.test(path)) sel.value = 'Mulund, Mumbai';
    }
  }

  document.addEventListener('submit', function (ev) {
    var f = ev.target;
    if (!f.matches || !f.matches('form.nx-form')) return;
    ev.preventDefault();
    if (f.dataset.busy) return;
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
