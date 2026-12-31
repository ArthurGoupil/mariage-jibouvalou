(function () {
  'use strict';
  var cfg = window.SITE_CONFIG || {};
  var root = document.documentElement;
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var OM_FONTS = 'https://fonts.googleapis.com/css2?family=Oswald:wght@400;500;700&family=Barlow:ital,wght@0,400;0,500;1,400&display=swap';
  var TITLES = { classic: document.title, om: 'Olympique de Mariage · Valentine & Jean-Baptiste' };

  /* ---------- theme (classic / OM easter egg) ---------- */
  function isOm() { return root.getAttribute('data-theme') === 'om'; }

  function applyTheme(om) {
    if (om) {
      root.setAttribute('data-theme', 'om');
      if (!$('#om-fonts')) {
        var l = document.createElement('link');
        l.id = 'om-fonts'; l.rel = 'stylesheet'; l.href = OM_FONTS;
        document.head.appendChild(l);
      }
    } else {
      root.removeAttribute('data-theme');
    }
    $$('[data-om]').forEach(function (el) {
      if (el.dataset.fr === undefined) el.dataset.fr = el.innerHTML;
      el.innerHTML = om ? el.dataset.om : el.dataset.fr;
    });
    document.title = om ? TITLES.om : TITLES.classic;
    var meta = $('meta[name=theme-color]');
    if (meta) meta.content = om ? '#07203f' : '#16285f';
    updateNav();
  }

  $('#egg').addEventListener('click', function () {
    var om = !isOm();
    try { localStorage.setItem('theme', om ? 'om' : 'classic'); } catch (e) {}
    applyTheme(om);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  /* ---------- navigation ---------- */
  var nav = $('#nav');
  var hero = $('#top');
  var sections = $$('main section');
  function updateNav() {
    nav.classList.toggle('solid', window.scrollY > hero.offsetHeight - nav.offsetHeight - 40);
    var offset = nav.offsetHeight + 40, current = null;
    sections.forEach(function (s) { if (s.getBoundingClientRect().top <= offset) current = s.id; });
    $$('a', nav).forEach(function (a) { a.classList.toggle('on', a.getAttribute('href') === '#' + current); });
  }
  var burger = $('#burger');
  function setMenu(open) {
    nav.classList.toggle('open', open);
    burger.setAttribute('aria-expanded', String(open));
  }
  burger.addEventListener('click', function () { setMenu(!nav.classList.contains('open')); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setMenu(false); });
  document.addEventListener('click', function (e) { if (!nav.contains(e.target)) setMenu(false); });
  var lastW = window.innerWidth;
  window.addEventListener('resize', function () { if (window.innerWidth !== lastW) { lastW = window.innerWidth; setMenu(false); } });

  var ticking = false;
  window.addEventListener('scroll', function () {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () { updateNav(); ticking = false; });
  }, { passive: true });
  window.addEventListener('resize', updateNav);

  // keep section titles clear of the fixed bar when jumping via the tabs
  $$('a[href^="#"]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      var target = $(a.getAttribute('href'));
      if (!target || target === hero) return;
      e.preventDefault();
      setMenu(false);
      var top = target.getBoundingClientRect().top + window.scrollY - (a.classList.contains('arrow') ? 0 : nav.offsetHeight - 30);
      window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    });
  });

  /* ---------- cagnotte ---------- */
  var cag = $('#cagnotte-link');
  if (cfg.cagnotteUrl) {
    cag.href = cfg.cagnotteUrl;
  } else {
    cag.setAttribute('aria-disabled', 'true');
    cag.removeAttribute('target');
    cag.addEventListener('click', function (e) { e.preventDefault(); });
  }

  /* ---------- RSVP ---------- */
  var form = $('#rsvp-form');
  var deadline = new Date(cfg.rsvpDeadline || '2027-03-30T23:59:59+02:00');
  var statusEl = $('#rsvp-status');
  var submitBtn = $('#rsvp-submit');

  if (new Date() > deadline) {
    form.hidden = true;
    $('#rsvp-note').hidden = true;
    $('#rsvp-closed').hidden = false;
  }

  function radio(name) { var r = form.querySelector('input[name=' + name + ']:checked'); return r ? r.value : ''; }
  function toggleDetails() {
    $('#details').hidden = radio('present') !== 'Oui';
    $('#lodging-needs').hidden = radio('lodging') !== 'Oui';
    $('#child-menu').hidden = !(parseInt(form.children.value, 10) > 0);
  }
  form.addEventListener('change', function (e) {
    var wasHidden = $('#details').hidden;
    toggleDetails();
    if (e.target.name === 'present' && e.target.value === 'Oui' && wasHidden) {
      // let the new fields render, then bring them under the fixed bar
      requestAnimationFrame(function () {
        var first = $('#details fieldset');
        var top = first.getBoundingClientRect().top + window.scrollY - nav.offsetHeight - 24;
        window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
      });
    }
  });
  form.addEventListener('input', function (e) { if (e.target.name === 'children') toggleDetails(); });
  toggleDetails();

  function showError(msg) { statusEl.textContent = msg; statusEl.hidden = false; }

  function payload() {
    var present = radio('present') === 'Oui';
    var yn = function (n) { return present && form[n].checked ? 'Oui' : 'Non'; };
    var children = parseInt(form.children.value, 10) || 0;
    return {
      firstName: form.firstName.value.trim(),
      lastName: form.lastName.value.trim(),
      email: form.email.value.trim(),
      address: form.address.value.trim(),
      adults: parseInt(form.adults.value, 10) || 0,
      children: children,
      babies: parseInt(form.babies.value, 10) || 0,
      present: present ? 'Oui' : 'Non',
      welcome: yn('welcome'), ceremony: yn('ceremony'), vin: yn('vin'), dinner: yn('dinner'), brunch: yn('brunch'),
      lodging: present && radio('lodging') === 'Oui' ? 'Oui' : 'Non',
      needs: present && radio('lodging') === 'Oui' ? form.needs.value.trim() : '',
      childMenu: present && children > 0 && form.childMenu.checked ? 'Oui' : 'Non',
      allergies: present ? form.allergies.value.trim() : '',
      song: present ? form.song.value.trim() : '',
      website: form.website.value
    };
  }

  function send(data) {
    if (!cfg.rsvpEndpoint) {
      console.info('[RSVP demo mode] payload:', data);
      return new Promise(function (resolve) { setTimeout(function () { resolve({ ok: true }); }, 700); });
    }
    return fetch(cfg.rsvpEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(data)
    }).then(function (r) { return r.json(); });
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    statusEl.hidden = true;
    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }
    if (new Date() > deadline) { showError('La date limite de réponse est dépassée.'); return; }
    var data = payload();
    if (data.adults + data.children + data.babies < 1) { showError('Merci d’indiquer le nombre de personnes.'); return; }
    submitBtn.disabled = true;
    var label = submitBtn.textContent;
    submitBtn.textContent = '…';
    send(data).then(function (res) {
      if (!res || !res.ok) throw new Error(res && res.error || 'error');
      form.hidden = true;
      $('#rsvp-note').hidden = true;
      $('#rsvp-done').hidden = false;
      $('#rsvp-done').scrollIntoView({ behavior: 'smooth', block: 'center' });
    }).catch(function (err) {
      submitBtn.disabled = false;
      submitBtn.textContent = label;
      showError(err.message === 'deadline'
        ? 'La date limite de réponse est dépassée.'
        : 'Oups, l’envoi a échoué. Merci de réessayer dans un instant.');
    });
  });

  /* ---------- init ---------- */
  applyTheme(isOm());
  updateNav();
})();
