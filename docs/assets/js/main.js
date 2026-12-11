/* Skin Treatment Center — site interactions (no dependencies) */
(() => {
  'use strict';
  const doc = document;
  const root = doc.documentElement;
  const CFG = window.STC || { root: './' };
  const $ = (s, c = doc) => c.querySelector(s);
  const $$ = (s, c = doc) => Array.from(c.querySelectorAll(s));
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  root.classList.add('js');

  /* ---------- analytics (GTM loaded lazily to protect page speed) ---------- */
  window.dataLayer = window.dataLayer || [];
  const track = (event, params = {}) => window.dataLayer.push({ event, ...params });
  let gtmLoaded = false;
  let leadFromForm = false;
  try { leadFromForm = CFG.page === 'success' && sessionStorage.getItem('stc_lead') === '1'; if (leadFromForm) sessionStorage.removeItem('stc_lead'); } catch (_) { /* ignore */ }
  if (leadFromForm) track('lead_success');
  const loadGTM = () => {
    if (gtmLoaded) return;
    gtmLoaded = true;
    if (CFG.gtm) {
      window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
      const s = doc.createElement('script');
      s.async = true;
      s.src = 'https://www.googletagmanager.com/gtm.js?id=' + CFG.gtm;
      doc.head.appendChild(s);
    }
    if (CFG.pixel && !window.fbq) {
      // Meta Pixel (same ID as on the original site): PageView + Lead after a successful form submission
      const n = (window.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); });
      if (!window._fbq) window._fbq = n;
      n.push = n; n.loaded = true; n.version = '2.0'; n.queue = [];
      const f = doc.createElement('script');
      f.async = true;
      f.src = 'https://connect.facebook.net/en_US/fbevents.js';
      doc.head.appendChild(f);
      window.fbq('init', CFG.pixel);
      window.fbq('track', 'PageView');
      if (leadFromForm) window.fbq('track', 'Lead');
    }
  };
  ['pointerdown', 'keydown', 'scroll', 'touchstart'].forEach((e) => window.addEventListener(e, loadGTM, { once: true, passive: true }));
  window.addEventListener('load', () => setTimeout(loadGTM, 3500));

  doc.addEventListener('click', (e) => {
    const a = e.target.closest('[data-track]');
    if (a) track('contact_click', { channel: a.dataset.track, location: a.closest('section, header, footer, dialog, .mbar')?.className.split(' ')[0] || 'page' });
  });

  /* ---------- header ---------- */
  const hdr = $('[data-hdr]');
  const mbar = $('[data-mbar]');
  let lastY = 0;
  const onScroll = () => {
    const y = window.scrollY;
    hdr?.classList.toggle('is-scrolled', y > 12);
    mbar?.classList.toggle('is-visible', y > 480);
    lastY = y;
  };
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  /* ---------- mega menu ---------- */
  const mega = $('[data-mega]');
  if (mega) {
    const btn = $('.nav__link', mega);
    let closeT;
    let hoverOpenedAt = 0;
    const open = (v) => {
      mega.classList.toggle('is-open', v);
      btn.setAttribute('aria-expanded', String(v));
      hdr.classList.toggle('is-open', v);
    };
    btn.addEventListener('click', () => {
      // a mouse click right after hover-open should not immediately close the menu
      if (Date.now() - hoverOpenedAt < 600) return;
      open(btn.getAttribute('aria-expanded') !== 'true');
    });
    const fine = window.matchMedia('(hover: hover) and (pointer: fine)');
    mega.addEventListener('mouseenter', () => {
      if (!fine.matches) return;
      clearTimeout(closeT);
      if (btn.getAttribute('aria-expanded') !== 'true') hoverOpenedAt = Date.now();
      open(true);
    });
    mega.addEventListener('mouseleave', () => { if (fine.matches) closeT = setTimeout(() => open(false), 180); });
    doc.addEventListener('keydown', (e) => { if (e.key === 'Escape' && mega.classList.contains('is-open')) { open(false); btn.focus(); } });
    doc.addEventListener('click', (e) => { if (!mega.contains(e.target)) open(false); });
    mega.addEventListener('focusout', (e) => { if (!mega.contains(e.relatedTarget)) open(false); });
  }

  /* ---------- mobile nav ---------- */
  const burger = $('.burger');
  const mnav = $('#mnav');
  const setNav = (v) => {
    if (!mnav) return;
    burger.setAttribute('aria-expanded', String(v));
    burger.setAttribute('aria-label', v ? 'Закрити меню' : 'Відкрити меню');
    hdr.classList.toggle('is-open', v);
    doc.body.classList.toggle('is-locked', v);
    if (v) {
      mnav.hidden = false;
      requestAnimationFrame(() => mnav.classList.add('is-open'));
    } else {
      mnav.classList.remove('is-open');
      setTimeout(() => { if (burger.getAttribute('aria-expanded') === 'false') mnav.hidden = true; }, 300);
    }
  };
  burger?.addEventListener('click', () => setNav(burger.getAttribute('aria-expanded') !== 'true'));
  mnav?.addEventListener('click', (e) => { if (e.target.closest('a')) setNav(false); });
  doc.addEventListener('keydown', (e) => { if (e.key === 'Escape' && burger?.getAttribute('aria-expanded') === 'true') { setNav(false); burger.focus(); } });
  window.matchMedia('(min-width: 1025px)').addEventListener('change', (m) => { if (m.matches) setNav(false); });

  /* ---------- booking dialog ---------- */
  const dlg = $('#book');
  const openBook = (topic) => {
    if (!dlg) return;
    setNav(false);
    const sel = $('select[name="topic"]', dlg);
    if (sel) sel.value = topic || '';
    if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
    requestAnimationFrame(() => dlg.classList.add('is-visible'));
    doc.body.classList.add('is-locked');
    setTimeout(() => $('input[name="name"]', dlg)?.focus({ preventScroll: true }), 60);
    track('booking_open', { topic: topic || '' });
  };
  const closeBook = () => {
    if (!dlg?.open) return;
    dlg.classList.remove('is-visible');
    setTimeout(() => { dlg.close(); doc.body.classList.remove('is-locked'); }, reduceMotion ? 0 : 260);
  };
  doc.addEventListener('click', (e) => {
    const b = e.target.closest('[data-book]');
    if (b) { e.preventDefault(); openBook(b.dataset.topic); }
  });
  dlg?.addEventListener('click', (e) => {
    if (e.target === dlg || e.target.closest('[data-close]')) closeBook();
  });
  dlg?.addEventListener('cancel', (e) => { e.preventDefault(); closeBook(); });

  /* ---------- lead forms → Contact Form 7 REST API ---------- */
  const digits = (v) => v.replace(/\D/g, '');
  // Returns the 9-digit national number without the trunk "0" (e.g. 671234567),
  // tolerant to "+38", "380", "8 0…", leading zeros and a double "0" after the mask prefix.
  const nationalDigits = (v) => {
    let d = digits(v);
    if (d.startsWith('38')) d = d.slice(2);
    else if (d.startsWith('80') && d.length >= 11) d = d.slice(1);
    d = d.replace(/^0+/, '');
    // full international number typed/pasted after the "+38 (0" prefix → drop the duplicated code
    while (d.length > 9 && d.startsWith('38')) d = d.slice(2).replace(/^0+/, '');
    return d.slice(0, 9);
  };
  const formatPhone = (v) => {
    const n = nationalDigits(v);
    if (!n) return '';
    let out = '+38 (0' + n.slice(0, 2);
    if (n.length >= 2) out += ') ' + n.slice(2, 5);
    if (n.length >= 5) out += ' ' + n.slice(5, 7);
    if (n.length >= 7) out += ' ' + n.slice(7, 9);
    return out;
  };

  $$('[data-lead-form]').forEach((form, idx) => {
    const tel = $('input[name="tel"]', form);
    const name = $('input[name="name"]', form);
    const status = $('.lead__status', form);
    const submitBtn = $('button[type="submit"]', form);

    tel.addEventListener('input', (e) => {
      if (e.inputType && e.inputType.startsWith('delete')) return;
      const f = formatPhone(tel.value);
      if (f) tel.value = f;
    });
    tel.addEventListener('focus', () => { if (!tel.value) tel.value = '+38 (0'; });
    tel.addEventListener('blur', () => { if (digits(tel.value).length <= 3) tel.value = ''; });

    const setErr = (field, msg) => {
      const wrap = field.closest('.field');
      wrap.classList.toggle('is-invalid', !!msg);
      field.setAttribute('aria-invalid', msg ? 'true' : 'false');
      const p = $('.field__err', wrap);
      p.textContent = msg || '';
      if (msg) { p.id = p.id || `err-${idx}-${field.name}`; field.setAttribute('aria-describedby', p.id); }
    };
    const validate = () => {
      let ok = true;
      if (name.value.trim().length < 2) { setErr(name, 'Будь ласка, вкажіть ваше ім’я.'); ok = false; } else setErr(name, '');
      if (nationalDigits(tel.value).length !== 9) { setErr(tel, 'Вкажіть номер у форматі +38 (0XX) XXX XX XX.'); ok = false; } else setErr(tel, '');
      return ok;
    };
    [name, tel].forEach((f) => f.addEventListener('input', () => { if (f.closest('.field').classList.contains('is-invalid')) validate(); }));

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      status.className = 'lead__status';
      status.textContent = '';
      if (!validate()) { $('[aria-invalid="true"]', form)?.focus(); return; }
      if ($('input[name="website"]', form).value) return; // bot

      const topic = (form.elements.topic?.value || '').trim();
      const phone = '0' + nationalDigits(tel.value);
      const fd = new FormData();
      fd.append('_wpcf7', CFG.form.id);
      fd.append('_wpcf7_version', CFG.form.version);
      fd.append('_wpcf7_locale', 'uk');
      fd.append('_wpcf7_unit_tag', `wpcf7-f${CFG.form.id}-o1`);
      fd.append('_wpcf7_container_post', '0');
      fd.append('your-name', name.value.trim() + (topic ? ` — ${topic}` : ''));
      fd.append('tel-3', '+38' + phone);

      form.classList.add('is-loading');
      submitBtn.disabled = true;
      try {
        const res = await fetch(CFG.form.endpoint, { method: 'POST', body: fd });
        const data = await res.json().catch(() => ({}));
        if (data.status === 'mail_sent') {
          track('generate_lead', { form: form.closest('dialog') ? 'dialog' : 'inline', topic });
          try { sessionStorage.setItem('stc_lead', '1'); } catch (_) { /* ignore */ }
          window.location.href = CFG.root + 'success/';
          return;
        }
        if (data.status === 'validation_failed' && Array.isArray(data.invalid_fields)) {
          data.invalid_fields.forEach((f) => {
            const el = /tel/.test(f.field) ? tel : name;
            setErr(el, f.message);
          });
          throw new Error('validation');
        }
        throw new Error(data.status || 'http_' + res.status);
      } catch (err) {
        if (err.message !== 'validation') {
          status.classList.add('is-error');
          status.innerHTML = 'Не вдалося надіслати заявку. Будь ласка, зателефонуйте нам: <a href="tel:+380980007791">+38 098 000 77 91</a> або напишіть у <a href="viber://chat/?number=380980007791">Viber</a>.';
          track('lead_error', { reason: err.message });
        }
      } finally {
        form.classList.remove('is-loading');
        submitBtn.disabled = false;
      }
    });
  });

  /* ---------- before / after ---------- */
  $$('[data-ba]').forEach((el) => {
    const r = $('.ba__range', el);
    const set = () => el.style.setProperty('--pos', r.value + '%');
    r.addEventListener('input', set);
    set();
  });

  /* ---------- FAQ: smooth open/close ---------- */
  if (!reduceMotion) {
    $$('details.qa').forEach((d) => {
      const s = $('summary', d);
      const body = $('.qa__a', d);
      s.addEventListener('click', (e) => {
        e.preventDefault();
        if (d.dataset.anim) return;
        d.dataset.anim = '1';
        if (d.open) {
          const h = body.offsetHeight;
          body.animate([{ height: h + 'px', opacity: 1 }, { height: '0px', opacity: 0 }], { duration: 320, easing: 'cubic-bezier(.2,.7,.2,1)' })
            .onfinish = () => { d.open = false; delete d.dataset.anim; };
        } else {
          d.open = true;
          const h = body.offsetHeight;
          body.animate([{ height: '0px', opacity: 0 }, { height: h + 'px', opacity: 1 }], { duration: 380, easing: 'cubic-bezier(.2,.7,.2,1)' })
            .onfinish = () => { delete d.dataset.anim; };
        }
      });
    });
  }

  /* ---------- reveal on scroll ---------- */
  const reveals = $$('[data-reveal]');
  if ('IntersectionObserver' in window && !reduceMotion) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    reveals.forEach((el) => io.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add('is-in'));
  }

  /* ---------- prices: search + sticky category nav ---------- */
  const search = $('[data-psearch]');
  const cats = $$('[data-pcat]');
  if (search) {
    const empty = $('[data-pempty]');
    const norm = (s) => s.toLowerCase().replace(/[’'ʼ]/g, '').replace(/ё/g, 'е');
    cats.forEach((c) => $$('tbody th', c).forEach((th) => { th.dataset.src = th.innerHTML; }));
    let t;
    const run = () => {
      const q = norm(search.value.trim());
      let any = false;
      cats.forEach((cat) => {
        const catHit = q && norm($('.pcat__title', cat).textContent).includes(q);
        let catAny = false;
        $$('.pgroup', cat).forEach((g) => { g.hidden = false; });
        $$('tbody tr', cat).forEach((tr) => {
          const th = $('th', tr);
          th.innerHTML = th.dataset.src;
          const hit = !q || catHit || norm(tr.textContent).includes(q);
          tr.hidden = !hit;
          if (hit) catAny = true;
          if (q && hit && !catHit) {
            // highlight match inside the service name
            const walker = doc.createTreeWalker(th, NodeFilter.SHOW_TEXT);
            let node;
            while ((node = walker.nextNode())) {
              const i = norm(node.nodeValue).indexOf(q);
              if (i > -1) {
                const range = doc.createRange();
                range.setStart(node, i);
                range.setEnd(node, i + q.length);
                range.surroundContents(doc.createElement('mark'));
                break;
              }
            }
          }
        });
        $$('.pgroup', cat).forEach((g) => { g.hidden = !$$('tbody tr', g).some((tr) => !tr.hidden); });
        cat.hidden = !catAny;
        if (catAny) any = true;
      });
      empty.hidden = any;
      if (q) track('price_search', { q });
    };
    search.addEventListener('input', () => { clearTimeout(t); t = setTimeout(run, 120); });
    $$('.pnav__a').forEach((a) => a.addEventListener('click', () => { if (search.value) { search.value = ''; run(); } }));
  }
  const pnavLinks = $$('.pnav__a');
  if (pnavLinks.length && 'IntersectionObserver' in window) {
    const map = new Map(pnavLinks.map((a) => [a.getAttribute('href').slice(1), a]));
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        pnavLinks.forEach((a) => a.classList.remove('is-active'));
        const a = map.get(en.target.id);
        if (a) {
          a.classList.add('is-active');
          const list = a.closest('.pnav__list');
          list.scrollTo({ left: a.offsetLeft - list.clientWidth / 2 + a.clientWidth / 2, behavior: reduceMotion ? 'auto' : 'smooth' });
        }
      });
    }, { rootMargin: '-35% 0px -60% 0px' });
    cats.forEach((c) => io.observe(c));
  }
})();
