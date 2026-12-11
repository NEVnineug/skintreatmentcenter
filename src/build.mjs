// Static site generator for Skin Treatment Center.
// Usage: node src/build.mjs   → writes HTML pages into ./docs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SITE, SERVICES, GROUPS, CONDITIONS, CONCERNS, DOCTORS, FAQ, ABOUT } from './data.mjs';
import { wavesSvg } from './waves.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'docs');
const IMG = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/image-manifest.json'), 'utf8'));
const VERSION = Date.now().toString(36);
const YEAR = new Date().getFullYear();

/* ───────────────────────── helpers ───────────────────────── */
const NBSP = ' ';
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const money = (p) => String(p).replace(/\B(?=(\d{3})+(?!\d))/g, NBSP) + NBSP + '₴';
const allItems = (s) => (s.items || []).concat(...(s.subgroups || []).map((g) => g.items));
const minPrice = (s) => s.fromPrice || Math.min(...allItems(s).flatMap((i) => [i.p, i.p2].filter(Boolean)));
const svc = (slug) => SERVICES.find((s) => s.slug === slug);
const doc = (id) => DOCTORS.find((d) => d.id === id);

let REL = ''; // relative prefix to site root for the page being rendered
const u = (p = '') => (REL + p) || './';

function img(name, { alt = '', sizes = '100vw', cls = '', eager = false, max } = {}) {
  const m = IMG[name];
  if (!m) throw new Error('Unknown image ' + name);
  const widths = max ? m.widths.filter((w) => w <= max).concat(m.widths.find((w) => w > max) || []) : m.widths;
  const src = `${REL}assets/img/${name}-${widths.includes(800) ? 800 : widths[widths.length - 1]}.webp`;
  const srcset = widths.map((w) => `${REL}assets/img/${name}-${w}.webp ${w}w`).join(', ');
  return `<img${cls ? ` class="${cls}"` : ''} src="${src}" srcset="${srcset}" sizes="${sizes}" width="${m.w}" height="${m.h}" alt="${esc(alt)}"${eager ? ' fetchpriority="high"' : ' loading="lazy"'} decoding="async">`;
}

const ICONS = {
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6" />',
  arrowUpRight: '<path d="M7 17 17 7M8 7h9v9" />',
  phone: '<path d="M5 4h3.2l1.6 4-2 1.3a11 11 0 0 0 6.9 6.9l1.3-2 4 1.6V19a1.6 1.6 0 0 1-1.7 1.6A16 16 0 0 1 3.4 5.7 1.6 1.6 0 0 1 5 4Z" />',
  pin: '<path d="M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12Z" /><circle cx="12" cy="9" r="2.5" />',
  mail: '<rect x="3" y="5" width="18" height="14" rx="1.5" /><path d="m3.5 6 8.5 7 8.5-7" />',
  calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="1.5" /><path d="M3.5 10h17M8 3v4m8-4v4" />',
  chev: '<path d="m6 9 6 6 6-6" />',
  plus: '<path d="M12 5v14M5 12h14" />',
  close: '<path d="M6 6l12 12M18 6 6 18" />',
  search: '<circle cx="11" cy="11" r="6.5" /><path d="m20 20-4.2-4.2" />',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5" />',
  info: '<circle cx="12" cy="12" r="9" /><path d="M12 11v5.5M12 7.6v.1" />',
  instagram: '<rect x="3.5" y="3.5" width="17" height="17" rx="4.5" /><circle cx="12" cy="12" r="4" /><circle cx="17.2" cy="6.8" r=".6" fill="currentColor" />',
  telegram: '<path d="M20.5 4.5 3.6 11.1c-.9.4-.9 1.1 0 1.4l4.2 1.3 1.6 5c.2.6.7.7 1.1.3l2.4-2.2 4.4 3.2c.6.4 1.2.2 1.3-.6l2.9-13.6c.2-1-.4-1.5-1-1.2Z" /><path d="m8 13.8 9-6.3-6.6 7.7" />',
  viber: '<path d="M12 3c4.6 0 8 1.9 8 7.6 0 5.2-3 7.2-7.6 7.2l-3.4 3v-3.4C5.4 16.6 4 14.4 4 10.6 4 4.9 7.4 3 12 3Z" /><path d="M9.4 7.6c-.5.1-1 .6-1 1.2 0 2.7 3.1 5.8 5.8 5.8.6 0 1.1-.5 1.2-1l-1.6-1-.9.8a4.3 4.3 0 0 1-2.3-2.3l.8-.9Z" />',
  menu: '<path d="M4 8h16M4 16h16" />',
};
const icon = (n, cls = '') => `<svg class="ico${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${ICONS[n]}</svg>`;

const LOGO_SRC = fs.readFileSync(path.join(ROOT, 'assets-src/img/logo.svg'), 'utf8');
function logo(cls = '') {
  return `<img class="logo-svg ${cls}" src="${REL}assets/img/logo.svg" width="489" height="583" alt="">`;
}

const btn = (label, { href, cls = 'btn--primary', data = '', ico = 'arrow', attrs = '' } = {}) => {
  const inner = `<span>${label}</span>${ico ? icon(ico, 'btn__ico') : ''}`;
  return href
    ? `<a class="btn ${cls}" href="${href}" ${attrs}>${inner}</a>`
    : `<button type="button" class="btn ${cls}" ${data} ${attrs}>${inner}</button>`;
};
const bookBtn = (label = 'Записатися на консультацію', cls = 'btn--primary', topic = '') =>
  btn(label, { cls, data: `data-book${topic ? ` data-topic="${esc(topic)}"` : ''}` });

const eyebrow = (t, cls = '') => `<p class="eyebrow ${cls}">${t}</p>`;

/* ───────────────────────── shared blocks ───────────────────────── */
function header(active) {
  const nav = [
    ['tsiny/', 'Ціни', 'prices'],
    ['likari/', 'Лікарі', 'doctors'],
    ['pro-kliniku/', 'Про клініку', 'about'],
    ['kontakty/', 'Контакти', 'contacts'],
  ];
  const mega = GROUPS.map((g) => `
        <div class="mega__col">
          <p class="mega__title"><span>${g.num}</span>${g.title}</p>
          <ul>${SERVICES.filter((s) => s.group === g.id).map((s) => `
            <li><a href="${u(`poslugy/${s.slug}/`)}">${s.short}<small>від ${money(minPrice(s))}</small></a></li>`).join('')}
          </ul>
        </div>`).join('');
  return `
<a class="skip" href="#main">Перейти до вмісту</a>
<header class="hdr" data-hdr>
  <div class="hdr__bar wrap">
    <a class="hdr__logo" href="${u()}" aria-label="Skin Treatment Center — на головну">${logo()}</a>
    <nav class="nav" aria-label="Головне меню">
      <ul class="nav__list">
        <li class="nav__item has-mega" data-mega>
          <button class="nav__link${active === 'services' ? ' is-active' : ''}" type="button" aria-expanded="false" aria-controls="mega">Послуги ${icon('chev', 'nav__chev')}</button>
          <div class="mega" id="mega">
            <div class="mega__inner wrap">
              ${mega}
              <div class="mega__aside">
                <p>Не знаєте, до якого спеціаліста звернутися?</p>
                ${bookBtn('Записатися на консультацію', 'btn--primary btn--sm')}
                <a class="link" href="${u('poslugy/')}">Усі напрямки ${icon('arrow')}</a>
              </div>
            </div>
          </div>
        </li>
        ${nav.map(([h, t, k]) => `<li class="nav__item"><a class="nav__link${active === k ? ' is-active' : ''}" href="${u(h)}"${active === k ? ' aria-current="page"' : ''}>${t}</a></li>`).join('')}
      </ul>
    </nav>
    <div class="hdr__actions">
      <a class="hdr__phone" href="tel:${SITE.phone}" data-track="phone" aria-label="Зателефонувати: ${SITE.phoneDisplay}">${icon('phone')}<span>${SITE.phoneDisplay}</span></a>
      ${bookBtn('Записатися', 'btn--primary btn--sm hdr__cta')}
      <button class="burger" type="button" aria-expanded="false" aria-controls="mnav" aria-label="Відкрити меню"><span></span><span></span></button>
    </div>
  </div>
</header>
<div class="mnav" id="mnav" hidden>
  <nav class="mnav__inner" aria-label="Мобільне меню">
    <details class="mnav__group">
      <summary>Послуги ${icon('plus')}</summary>
      <ul>${SERVICES.map((s) => `<li><a href="${u(`poslugy/${s.slug}/`)}">${s.short}</a></li>`).join('')}
        <li><a href="${u('poslugy/')}"><b>Усі напрямки</b></a></li></ul>
    </details>
    ${nav.map(([h, t]) => `<a class="mnav__link" href="${u(h)}">${t}</a>`).join('')}
    <div class="mnav__foot">
      <a class="mnav__phone" href="tel:${SITE.phone}" data-track="phone">${SITE.phoneDisplay}</a>
      <p>${SITE.addressFull}</p>
      ${bookBtn('Записатися на консультацію', 'btn--primary btn--block')}
      <div class="social">${socialLinks()}</div>
    </div>
  </nav>
</div>`;
}

function socialLinks(labels = false) {
  return [
    ['instagram', SITE.instagram, 'Instagram'],
    ['viber', SITE.viber, 'Viber'],
    ['telegram', SITE.telegram, 'Telegram'],
  ].map(([i, h, t]) => `<a class="social__a" href="${h}" ${i === 'viber' ? '' : 'target="_blank" rel="noopener"'} data-track="${i}" aria-label="${t}">${icon(i)}${labels ? `<span>${t}</span>` : ''}</a>`).join('');
}

function footer() {
  return `
<footer class="ftr">
  <div class="ftr__waves" aria-hidden="true"></div>
  <div class="wrap">
    <div class="ftr__cta">
      <h2 class="ftr__title">Запишіться на консультацію дерматолога</h2>
      <div class="ftr__cta-actions">
        ${bookBtn('Записатися', 'btn--light')}
        <a class="btn btn--ghost-light" href="tel:${SITE.phone}" data-track="phone"><span>${SITE.phoneDisplay}</span>${icon('phone', 'btn__ico')}</a>
      </div>
    </div>
    <div class="ftr__grid">
      <div class="ftr__brand">
        <a class="ftr__logo" href="${u()}" aria-label="Skin Treatment Center — на головну">${logo()}</a>
        <p>Центр лікування хронічних захворювань шкіри. Універсальна дерматологічна клініка у Львові.</p>
      </div>
      <div class="ftr__col">
        <p class="ftr__h">Послуги</p>
        <ul>${SERVICES.slice(0, 7).map((s) => `<li><a href="${u(`poslugy/${s.slug}/`)}">${s.short}</a></li>`).join('')}</ul>
      </div>
      <div class="ftr__col">
        <p class="ftr__h ftr__h--ghost" aria-hidden="true">&nbsp;</p>
        <ul>${SERVICES.slice(7).map((s) => `<li><a href="${u(`poslugy/${s.slug}/`)}">${s.short}</a></li>`).join('')}</ul>
      </div>
      <div class="ftr__col">
        <p class="ftr__h">Клініка</p>
        <ul>
          <li><a href="${u('tsiny/')}">Ціни</a></li>
          <li><a href="${u('likari/')}">Лікарі</a></li>
          <li><a href="${u('pro-kliniku/')}">Про клініку</a></li>
          <li><a href="${u('kontakty/')}">Контакти</a></li>
        </ul>
      </div>
      <div class="ftr__col ftr__contacts">
        <p class="ftr__h">Контакти</p>
        <a href="tel:${SITE.phone}" data-track="phone">${SITE.phoneDisplay}</a>
        <a href="${SITE.mapUrl}" target="_blank" rel="noopener">${SITE.addressFull}</a>
        <a href="mailto:${SITE.email}">${SITE.email}</a>
        <div class="social social--light">${socialLinks()}</div>
      </div>
    </div>
    <div class="ftr__bottom">
      <p>Skin Treatment Center © ${YEAR}. Всі права захищені.</p>
      <p>Є протипоказання. Необхідна консультація лікаря.</p>
    </div>
  </div>
</footer>
<div class="mbar" data-mbar>
  <a class="mbar__call" href="tel:${SITE.phone}" data-track="phone">${icon('phone')}<span>Подзвонити</span></a>
  <button class="mbar__book" type="button" data-book>${icon('calendar')}<span>Записатися</span></button>
</div>
${bookingDialog()}`;
}

function topicOptions(selected = '') {
  return `<option value="">Оберіть напрямок</option>` +
    SERVICES.map((s) => `<option${s.short === selected ? ' selected' : ''}>${s.short}</option>`).join('');
}

function leadForm({ id, topic = '', submit = 'Чекаю на дзвінок', compact = false, dark = false } = {}) {
  return `
<form class="lead${dark ? ' lead--dark' : ''}" data-lead-form novalidate>
  <div class="field">
    <label for="${id}-name">Ваше ім’я</label>
    <input id="${id}-name" name="name" type="text" autocomplete="given-name" required maxlength="80" placeholder="Як до вас звертатися">
    <p class="field__err" data-err="name"></p>
  </div>
  <div class="field">
    <label for="${id}-tel">Номер телефону</label>
    <input id="${id}-tel" name="tel" type="tel" inputmode="tel" autocomplete="tel" required placeholder="+38 (0__) ___ __ __">
    <p class="field__err" data-err="tel"></p>
  </div>
  ${compact ? `<input type="hidden" name="topic" value="${esc(topic)}">` : `
  <div class="field field--select">
    <label for="${id}-topic">Що вас цікавить <span class="opt">(необов’язково)</span></label>
    <select id="${id}-topic" name="topic">${topicOptions(topic)}</select>
    ${icon('chev', 'field__chev')}
  </div>`}
  <div class="hp" aria-hidden="true"><label>Не заповнюйте<input name="website" tabindex="-1" autocomplete="off"></label></div>
  <button class="btn btn--primary btn--block" type="submit"><span>${submit}</span>${icon('arrow', 'btn__ico')}</button>
  <p class="lead__status" role="status" aria-live="polite"></p>
</form>`;
}

function bookingDialog() {
  return `
<dialog class="dlg" id="book" aria-labelledby="book-title">
  <div class="dlg__panel">
    <button class="dlg__close" type="button" data-close aria-label="Закрити">${icon('close')}</button>
    <div class="dlg__main">
      ${eyebrow('Запис на прийом')}
      <h2 class="dlg__title" id="book-title">Залиште номер — ми передзвонимо</h2>
      <p class="dlg__text">Адміністратор зв’яжеться з вами, відповість на запитання та підбере зручний час візиту.</p>
      ${leadForm({ id: 'dlg' })}
    </div>
    <div class="dlg__alt">
      <p class="dlg__alt-title">Інші способи запису</p>
      <a class="alt" href="${SITE.booking}" target="_blank" rel="noopener" data-track="booking">
        <span class="alt__ico">${icon('calendar')}</span>
        <span><b>Онлайн-запис</b><small>Оберіть лікаря та час самостійно</small></span>${icon('arrowUpRight', 'alt__go')}
      </a>
      <a class="alt" href="tel:${SITE.phone}" data-track="phone">
        <span class="alt__ico">${icon('phone')}</span>
        <span><b>${SITE.phoneDisplay}</b><small>Зателефонувати</small></span>${icon('arrowUpRight', 'alt__go')}
      </a>
      <a class="alt" href="${SITE.viber}" data-track="viber">
        <span class="alt__ico">${icon('viber')}</span>
        <span><b>Viber</b><small>Написати в месенджер</small></span>${icon('arrowUpRight', 'alt__go')}
      </a>
      <a class="alt" href="${SITE.telegram}" target="_blank" rel="noopener" data-track="telegram">
        <span class="alt__ico">${icon('telegram')}</span>
        <span><b>Telegram</b><small>Написати в месенджер</small></span>${icon('arrowUpRight', 'alt__go')}
      </a>
    </div>
  </div>
</dialog>`;
}

function crumbs(items) {
  return `<nav class="crumbs" aria-label="Навігаційний ланцюжок"><ol>
    <li><a href="${u()}">Головна</a></li>
    ${items.map(([t, h], i) => `<li>${h && i < items.length - 1 ? `<a href="${u(h)}">${t}</a>` : `<span aria-current="page">${t}</span>`}</li>`).join('')}
  </ol></nav>`;
}

function priceRows(items, twoCol) {
  return items.map((i) => `
      <tr>
        <th scope="row">${i.n}${i.note ? `<small>${i.note}</small>` : ''}</th>
        <td>${i.from ? 'від ' : ''}${money(i.p)}</td>
        ${twoCol ? `<td>${i.p2 ? money(i.p2) : '—'}</td>` : ''}
      </tr>`).join('');
}

function priceTable(items, twoCol, caption) {
  return `
  <div class="ptable-wrap">
  <table class="ptable${twoCol ? ' ptable--two' : ''}">
    ${caption ? `<caption class="sr">${caption}</caption>` : ''}
    <thead><tr><th scope="col">Послуга</th>${twoCol ? `<th scope="col">${twoCol[0]}</th><th scope="col">${twoCol[1]}</th>` : '<th scope="col">Вартість</th>'}</tr></thead>
    <tbody>${priceRows(items, twoCol)}</tbody>
  </table>
  </div>`;
}

function servicePrices(s) {
  if (s.subgroups) {
    return s.subgroups.map((g) => `
      <div class="pgroup">
        <h3 class="pgroup__title">${g.title}</h3>
        ${g.note ? `<p class="note">${icon('info')}<span>${g.note}</span></p>` : ''}
        ${priceTable(g.items, g.twoCol, g.title)}
      </div>`).join('');
  }
  return priceTable(s.items, s.twoCol, s.title);
}

function doctorCard(d, { prices = false, big = false } = {}) {
  const items = prices ? SERVICES.flatMap((s) => allItems(s).filter((i) => i.doc === d.id)) : [];
  return `
  <article class="doc${big ? ' doc--big' : ''}">
    <div class="doc__photo">${img(d.img, { alt: `${d.name} — ${d.role}`, sizes: big ? '(min-width: 900px) 40vw, 80vw' : '(min-width: 900px) 22vw, 70vw' })}</div>
    <div class="doc__body">
      <h3 class="doc__name">${d.name.replace(' ', '<br>')}</h3>
      <p class="doc__role">${d.role}</p>
      ${d.note ? `<p class="doc__note">${d.note}</p>` : ''}
      ${items.length ? `<ul class="doc__prices">${items.map((i) => `<li><span>${i.n.replace(/ (Тимчишин С\.М\.|Яремкевич Р\.Р\.)$/, '').replace(/ з проф\. Андрашком Ю\.В\.$/, '')}</span><b>${money(i.p)}</b></li>`).join('')}</ul>` : ''}
    </div>
  </article>`;
}

function leadSection({ title = 'Запишіться на консультацію', text, topic = '', id = 'lead' } = {}) {
  return `
<section class="leadsec" id="zapys" aria-labelledby="${id}-title">
  <div class="wrap leadsec__grid">
    <div class="leadsec__copy" data-reveal>
      ${eyebrow('Запис на прийом', 'eyebrow--light')}
      <h2 class="h2" id="${id}-title">${title}</h2>
      <p class="leadsec__text">${text || 'Залиште номер телефону — адміністратор передзвонить, відповість на запитання та підбере зручний час.'}</p>
      <ol class="steps">
        <li><span>01</span><div><b>Заявка</b><p>Залиште номер або оберіть лікаря й час в <a href="${SITE.booking}" target="_blank" rel="noopener" data-track="booking">онлайн-записі</a>.</p></div></li>
        <li><span>02</span><div><b>Консультація</b><p>Прийом у клініці за адресою вул. Б. Хмельницького, 223в, або онлайн.</p></div></li>
        <li><span>03</span><div><b>Лікування</b><p>Лікар проведе огляд і порекомендує подальші кроки.</p></div></li>
      </ol>
    </div>
    <div class="leadsec__card" data-reveal>
      ${leadForm({ id, topic, dark: false })}
      <div class="leadsec__alt">
        <span>Або напишіть нам:</span>
        <div class="social">${socialLinks()}</div>
      </div>
    </div>
  </div>
</section>`;
}

/* ───────────────────────── layout ───────────────────────── */
const CLINIC_LD = {
  '@context': 'https://schema.org',
  '@type': 'MedicalClinic',
  '@id': SITE.url + '/#clinic',
  name: SITE.name,
  alternateName: 'Центр лікування хронічних захворювань шкіри',
  description: 'Універсальна дерматологічна клініка у Львові. Засновником материнської клініки «Асклепій» є професор Андрашко Юрій Володимирович.',
  url: SITE.url + '/',
  logo: SITE.url + '/assets/img/logo.svg',
  image: SITE.url + '/assets/img/og.jpg',
  telephone: SITE.phone,
  email: SITE.email,
  medicalSpecialty: 'Dermatology',
  address: { '@type': 'PostalAddress', streetAddress: SITE.street, addressLocality: SITE.city, postalCode: SITE.postalCode, addressCountry: 'UA' },
  hasMap: SITE.mapUrl,
  sameAs: [SITE.instagram],
};

function layout({ file, title, desc, body, active, ld = [], noindex = false }) {
  const depth = file.split('/').length - 1;
  // 404 is served from arbitrary URLs: its links resolve against a <base> set at runtime
  // (domain root in production, /skintreatmentcenter/ on GitHub Pages)
  REL = '../'.repeat(depth);
  const canonicalPath = file.replace(/index\.html$/, '');
  const canonical = `${SITE.url}/${canonicalPath}`;
  const content = body();
  const html = `<!doctype html>
<html lang="uk">
<head>
<meta charset="utf-8">
${file === '404.html' ? `<script>document.write('<base href="' + (location.pathname.indexOf('/skintreatmentcenter/') === 0 ? '/skintreatmentcenter/' : '/') + '">');</script>` : ''}
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
${noindex ? '<meta name="robots" content="noindex, follow">' : '<meta name="robots" content="index, follow, max-image-preview:large">'}
<link rel="canonical" href="${canonical}">
<meta name="theme-color" content="#536A82">
<meta property="og:locale" content="uk_UA">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${SITE.name}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${canonical}">
<meta property="og:image" content="${SITE.url}/assets/img/og.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${REL}favicon.svg" type="image/svg+xml">
<link rel="icon" href="${REL}favicon-32.png" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" href="${REL}apple-touch-icon.png">
<link rel="preload" href="${REL}assets/fonts/gilroy-light.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="${REL}assets/fonts/gilroy-regular.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${REL}assets/css/main.css?v=${VERSION}">
${[CLINIC_LD, ...ld].map((o) => `<script type="application/ld+json">${JSON.stringify(o)}</script>`).join('\n')}
</head>
<body>
${header(active)}
<main id="main">
${content}
</main>
${footer()}
<script>window.STC=${JSON.stringify({ root: REL || './', form: SITE.form, gtm: SITE.gtm, pixel: SITE.metaPixel, page: file === 'success/index.html' ? 'success' : '' })};</script>
<script src="${REL}assets/js/main.js?v=${VERSION}" defer></script>
</body>
</html>
`;
  const outFile = path.join(OUT, file);
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, html.replace(/\n\s*\n/g, '\n'));
  pages.push({ file: canonicalPath, noindex });
}
const pages = [];

/* ───────────────────────── sections ───────────────────────── */
function servicesIndex({ withLede = false } = {}) {
  return GROUPS.map((g) => `
    <div class="sgroup" data-reveal>
      <div class="sgroup__head">
        <span class="sgroup__num">${g.num}</span>
        <h3 class="sgroup__title">${g.title}</h3>
      </div>
      <ul class="slist">${SERVICES.filter((s) => s.group === g.id).map((s) => `
        <li>
          <a class="srow" href="${u(`poslugy/${s.slug}/`)}">
            <span class="srow__name">${s.title}${withLede ? `<small>${s.lede}</small>` : ''}</span>
            <span class="srow__price">від ${money(minPrice(s))}</span>
            <span class="srow__go">${icon('arrow')}</span>
          </a>
        </li>`).join('')}
      </ul>
    </div>`).join('');
}

function resultsSection() {
  const cases = [1, 2, 3];
  return `
<section class="results" aria-labelledby="results-title">
  <div class="wrap">
    <div class="sec-head sec-head--light" data-reveal>
      ${eyebrow('Результати лікування', 'eyebrow--light')}
      <h2 class="h2" id="results-title">До та після лікування</h2>
      <p class="sec-head__text">Пересувайте повзунок, щоб порівняти. Фото пацієнтів клініки публікуються з їхньої згоди; результат лікування індивідуальний.</p>
    </div>
    <div class="ba-grid">
      ${cases.map((n) => `
      <figure class="ba" data-ba data-reveal style="--pos:50%">
        <div class="ba__stage">
          ${img(`case-${n}-before`, { alt: `Випадок ${n}: до лікування`, sizes: '(min-width: 900px) 31vw, 85vw', cls: 'ba__img' })}
          <div class="ba__after">${img(`case-${n}-after`, { alt: `Випадок ${n}: після лікування`, sizes: '(min-width: 900px) 31vw, 85vw', cls: 'ba__img' })}</div>
          <span class="ba__tag ba__tag--l">До</span><span class="ba__tag ba__tag--r">Після</span>
          <span class="ba__line" aria-hidden="true"><span class="ba__knob">${icon('chev')}${icon('chev')}</span></span>
          <input class="ba__range" type="range" min="0" max="100" value="50" aria-label="Порівняння до та після, випадок ${n}">
        </div>
        <figcaption>Випадок ${String(n).padStart(2, '0')}</figcaption>
      </figure>`).join('')}
    </div>
  </div>
</section>`;
}

function teamSection() {
  return `
<section class="team" aria-labelledby="team-title">
  <div class="wrap">
    <div class="sec-head sec-head--row" data-reveal>
      <div>
        ${eyebrow('Команда')}
        <h2 class="h2" id="team-title">Лікарі центру</h2>
      </div>
      <a class="link" href="${u('likari/')}">Детальніше про лікарів ${icon('arrow')}</a>
    </div>
    <div class="team__grid" data-reveal>
      ${DOCTORS.map((d) => doctorCard(d)).join('')}
    </div>
  </div>
</section>`;
}

function faqSection(items = FAQ) {
  return `
<section class="faq" aria-labelledby="faq-title">
  <div class="wrap faq__grid">
    <div class="sec-head" data-reveal>
      ${eyebrow('Питання та відповіді')}
      <h2 class="h2" id="faq-title">Часті запитання</h2>
      <p class="sec-head__text">Не знайшли відповідь? Зателефонуйте: <a href="tel:${SITE.phone}" data-track="phone">${SITE.phoneDisplay}</a></p>
    </div>
    <div class="faq__list" data-reveal>
      ${items.map((f) => `
      <details class="qa">
        <summary><span>${f.q}</span><i aria-hidden="true">${icon('plus')}</i></summary>
        <div class="qa__a"><p>${f.a}</p></div>
      </details>`).join('')}
    </div>
  </div>
</section>`;
}

const FAQ_LD = (items = FAQ) => ({
  '@context': 'https://schema.org', '@type': 'FAQPage',
  mainEntity: items.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
});

function contactsSection({ h1 = false } = {}) {
  const H = h1 ? 'h1' : 'h2';
  return `
<section class="contacts" aria-labelledby="contacts-title">
  <div class="wrap contacts__grid">
    <div class="contacts__info" data-reveal>
      ${eyebrow('Як нас знайти')}
      <${H} class="${h1 ? 'h1' : 'h2'}" id="contacts-title">Контакти</${H}>
      <dl class="clist">
        <div><dt>Адреса</dt><dd><a href="${SITE.mapUrl}" target="_blank" rel="noopener">${SITE.addressFull}</a></dd></div>
        <div><dt>Телефон</dt><dd><a href="tel:${SITE.phone}" data-track="phone">${SITE.phoneDisplay}</a></dd></div>
        <div><dt>E-mail</dt><dd><a href="mailto:${SITE.email}">${SITE.email}</a></dd></div>
        <div><dt>Соціальні мережі</dt><dd><div class="social social--labels">${socialLinks(true)}</div></dd></div>
      </dl>
      <div class="contacts__actions">
        ${bookBtn('Записатися на консультацію')}
        ${btn('Прокласти маршрут', { href: SITE.mapUrl, cls: 'btn--outline', ico: 'arrowUpRight', attrs: 'target="_blank" rel="noopener"' })}
      </div>
    </div>
    <div class="contacts__map" data-reveal>
      <iframe title="Skin Treatment Center на карті: ${SITE.addressFull}" src="${SITE.mapEmbed}" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe>
      <a class="contacts__pin" href="${SITE.mapUrl}" target="_blank" rel="noopener">${icon('pin')}<span>Відкрити в Google Maps</span></a>
    </div>
  </div>
</section>`;
}

/* ───────────────────────── pages ───────────────────────── */
function home() {
  layout({
    file: 'index.html',
    title: 'Skin Treatment Center — центр лікування хронічних захворювань шкіри у Львові',
    desc: 'Skin Treatment Center — універсальна дерматологічна клініка у Львові для дорослих і дітей. Засновник материнської клініки «Асклепій» — професор Андрашко Ю.В. Ціни, лікарі, запис.',
    ld: [FAQ_LD()],
    body: () => `
<section class="hero" aria-labelledby="hero-title">
  <div class="hero__waves" aria-hidden="true"></div>
  <div class="wrap hero__grid">
    <div class="hero__copy">
      ${eyebrow('Дерматологічна клініка · Львів', 'hero__eyebrow')}
      <h1 class="hero__title" id="hero-title">Центр лікування <em>хронічних</em> захворювань шкіри</h1>
      <p class="hero__lede">Універсальна дерматологічна клініка для дорослих і дітей. Продовжуємо 30-річну історію клініки «Асклепій», заснованої професором Андрашком&nbsp;Ю.В.</p>
      <div class="hero__cta">
        ${bookBtn('Записатися на консультацію')}
        ${btn('Ціни на послуги', { href: u('tsiny/'), cls: 'btn--outline' })}
      </div>
      <ul class="hero__meta">
        <li><b>${money(1100)}</b><span>первинна консультація дерматолога</span></li>
        <li><b>Онлайн</b><span>консультації дерматолога та трихолога</span></li>
      </ul>
    </div>
    <div class="hero__media">
      <div class="hero__arch">${img('hero-dermatoscopy', { alt: 'Лікар-дерматолог проводить дерматоскопію пацієнту', sizes: '(min-width: 1025px) 34vw, (min-width: 761px) 520px, 330px', eager: true })}</div>
      <div class="hero__thumb">${img('dermatoscope-back', { alt: 'Дерматоскопія новоутворень на спині', sizes: '(min-width: 1000px) 16vw, 40vw' })}</div>
      <div class="hero__badge"><b>30</b><span>років<br>досвіду</span></div>
    </div>
  </div>
  <div class="wrap">
    <div class="router" role="navigation" aria-label="Оберіть, що вас турбує">
      <p class="router__label">Що вас турбує?</p>
      <ul class="router__list">
        ${CONCERNS.map((c) => `<li><a class="chip" href="${u(`poslugy/${c.s}/`)}">${c.t}</a></li>`).join('')}
      </ul>
    </div>
  </div>
</section>

<section class="facts" aria-label="Клініка в цифрах">
  <div class="wrap facts__grid">
    <div class="fact" data-reveal><b>30</b><p>років історії — від клініки «Асклепій» до центру у Львові</p></div>
    <div class="fact" data-reveal><b>1995</b><p>рік заснування материнської клініки «Асклепій» в Ужгороді</p></div>
    <div class="fact" data-reveal><b>${SERVICES.length}</b><p>напрямків — від діагностики до естетичної дерматології</p></div>
    <div class="fact" data-reveal><b>${DOCTORS.length}</b><p>лікарів у команді, серед них доктор медичних наук, професор</p></div>
  </div>
</section>

<section class="conds" aria-labelledby="conds-title">
  <div class="wrap conds__grid">
    <div class="sec-head" data-reveal>
      ${eyebrow('З чим ми працюємо')}
      <h2 class="h2" id="conds-title">Допомагаємо при хронічних та естетичних проблемах шкіри</h2>
      <p class="sec-head__text">Ми — універсальна дерматологічна клініка. Якщо не знайшли свій випадок у списку, запишіться на консультацію — лікар проведе огляд і порекомендує, що робити далі.</p>
      ${bookBtn('Записатися на консультацію', 'btn--outline')}
    </div>
    <ul class="conds__list" data-reveal>
      ${CONDITIONS.map((c) => `<li><a href="${u(`poslugy/${c.s}/`)}">${c.t}</a></li>`).join('')}
    </ul>
  </div>
</section>

<section class="services" id="poslugy" aria-labelledby="services-title">
  <div class="wrap">
    <div class="sec-head sec-head--row" data-reveal>
      <div>
        ${eyebrow('Послуги і ціни')}
        <h2 class="h2" id="services-title">Напрямки роботи клініки</h2>
      </div>
      <a class="link" href="${u('tsiny/')}">Повний прайс ${icon('arrow')}</a>
    </div>
    ${servicesIndex()}
  </div>
</section>

<section class="spot" aria-labelledby="spot-title">
  <div class="wrap spot__grid">
    <div class="spot__media" data-reveal>
      <div class="spot__img">${img('fotofinder', { alt: 'Система цифрової дерматоскопії FotoFinder у кабінеті клініки', sizes: '(min-width: 900px) 45vw, 92vw' })}</div>
      <div class="spot__img spot__img--sm">${img('dermatoscope-shoulder', { alt: 'Огляд родимки дерматоскопом', sizes: '(min-width: 900px) 20vw, 45vw' })}</div>
    </div>
    <div class="spot__copy" data-reveal>
      ${eyebrow('Діагностика новоутворень')}
      <h2 class="h2" id="spot-title">Цифрова дерматоскопія FotoFinder і карта родимок</h2>
      <p class="spot__text">Обстеження родимок та інших новоутворень шкіри на системі цифрової дерматоскопії. Дерматоскопію проводять лікарі центру та к.м.н. Яремкевич&nbsp;Р.Р. — лікар-дерматолог, дерматоонколог.</p>
      <ol class="spot__steps">
        <li><span>01</span><div><b>Дерматоскопія з консультацією</b><p>Від одного до 10 і більше новоутворів</p></div><em>від ${money(1500)}</em></li>
        <li><span>02</span><div><b>Карта родимок</b><p>Дерматоскопія усіх новоутворень шкіри</p></div><em>${money(4000)}</em></li>
        <li><span>03</span><div><b>Моніторинг карти</b><p>Повторна карта раз на пів року – рік</p></div><em>${money(3700)}</em></li>
      </ol>
      <div class="spot__cta">
        ${bookBtn('Записатися на дерматоскопію', 'btn--primary', svc('dermatoskopiya').short)}
        <a class="link" href="${u('poslugy/dermatoskopiya/')}">Детальніше ${icon('arrow')}</a>
      </div>
    </div>
  </div>
</section>

${resultsSection()}

${teamSection()}

<section class="about" aria-labelledby="about-title">
  <div class="wrap about__grid">
    <div class="about__copy" data-reveal>
      ${eyebrow('Про нас')}
      <h2 class="h2" id="about-title">Продовження великої історії, протяжністю у 30 років</h2>
      <p class="about__lead">${ABOUT.p[0]}</p>
      <p>${ABOUT.p[1]}</p>
      <a class="link" href="${u('pro-kliniku/')}">Більше про клініку ${icon('arrow')}</a>
    </div>
    <div class="about__timeline" data-reveal>
      <div class="tl"><b>1995</b><p>Заснування клініки «Асклепій» в Ужгороді. Засновник — професор Андрашко Ю.В.</p></div>
      <div class="tl"><b>30 років</b><p>«Асклепій» — один із провідних медичних закладів у Західній Україні</p></div>
      <div class="tl"><b>Львів</b><p>За ініціативи головного лікаря Яремкевича Р.Р. лікарі розширюють експертну діяльність — відкрито центр у Львові</p></div>
    </div>
  </div>
  <div class="gallery" data-reveal>
    ${['procedure-room', 'mole-marking', 'consultation', 'anesthesia', 'cryo'].map((n, i) => `<div class="gallery__item">${img(n, { alt: ['Процедура в операційній клініки', 'Розмітка новоутворення перед видаленням', 'Огляд пацієнта лікарем-дерматологом', 'Місцева анестезія перед видаленням новоутворення', 'Підготовка інструментів до процедури'][i], sizes: '(min-width: 900px) 22vw, 60vw', max: 800 })}</div>`).join('')}
  </div>
</section>

${leadSection({ id: 'home-lead' })}

${faqSection()}

${contactsSection()}
`,
  });
}

function servicesPage() {
  layout({
    file: 'poslugy/index.html',
    active: 'services',
    title: 'Послуги дерматологічної клініки у Львові — Skin Treatment Center',
    desc: 'Усі напрямки Skin Treatment Center: консультації дерматолога і трихолога, дерматоскопія, фототерапія, лікування акне, видалення новоутворень, лазер CO2, біоревіталізація.',
    body: () => `
<section class="phero">
  <div class="phero__waves" aria-hidden="true"></div>
  <div class="wrap">
    ${crumbs([['Послуги']])}
    <h1 class="h1">Послуги</h1>
    <p class="phero__lede">${SERVICES.length} напрямків роботи: від консультацій і діагностики до лікування хронічних захворювань шкіри та естетичної дерматології.</p>
    <div class="phero__cta">${bookBtn()} ${btn('Усі ціни', { href: u('tsiny/'), cls: 'btn--outline' })}</div>
  </div>
</section>
<section class="services services--page">
  <div class="wrap">${servicesIndex({ withLede: true })}</div>
</section>
${leadSection({ id: 'svc-lead', title: 'Не знаєте, з чого почати?', text: 'Запишіться на консультацію дерматолога — лікар проведе огляд і порекомендує подальші кроки. Залиште номер, і адміністратор передзвонить.' })}
`,
  });
}

function servicePage(s) {
  const group = GROUPS.find((g) => g.id === s.group);
  const related = SERVICES.filter((x) => x.group === s.group && x.slug !== s.slug).concat(SERVICES.filter((x) => x.group !== s.group)).slice(0, 4);
  const docIds = [...new Set(allItems(s).map((i) => i.doc).filter(Boolean).concat(s.twoCol || (s.subgroups || []).some((g) => g.twoCol) ? ['yaremkevych'] : []))];
  const crumbsLd = {
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: [['Головна', ''], ['Послуги', 'poslugy/'], [s.title, `poslugy/${s.slug}/`]].map(([n, p], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: `${SITE.url}/${p}` })),
  };
  const svcLd = {
    '@context': 'https://schema.org', '@type': 'MedicalProcedure', name: s.title, description: s.lede,
    provider: { '@id': SITE.url + '/#clinic' },
    offers: { '@type': 'AggregateOffer', priceCurrency: 'UAH', lowPrice: minPrice(s), highPrice: Math.max(...allItems(s).flatMap((i) => [i.p, i.p2].filter(Boolean))) },
  };
  layout({
    file: `poslugy/${s.slug}/index.html`,
    active: 'services',
    title: `${s.seoTitle} | Skin Treatment Center`,
    desc: s.seoDesc,
    ld: [crumbsLd, svcLd],
    body: () => `
<section class="shero${s.img ? '' : ' shero--noimg'}">
  <div class="phero__waves" aria-hidden="true"></div>
  <div class="wrap shero__grid">
    <div class="shero__copy">
      ${crumbs([['Послуги', 'poslugy/'], [s.short]])}
      ${eyebrow(`${group.num} · ${group.title}`)}
      <h1 class="h1 shero__title">${s.title}</h1>
      <p class="shero__lede">${s.lede}</p>
      <ul class="tags">${s.facts.map((f) => `<li>${icon('check')}${f}</li>`).join('')}</ul>
      <div class="shero__cta">
        ${bookBtn('Записатися', 'btn--primary', s.short)}
        <a class="btn btn--outline" href="#tsiny"><span>Ціни</span>${icon('chev', 'btn__ico')}</a>
      </div>
    </div>
    <div class="shero__aside">
      ${s.img ? `<div class="shero__img">${img(s.img, { alt: s.title, sizes: '(min-width: 900px) 40vw, 92vw', eager: true })}</div>` : ''}
      <div class="shero__price">
        <span>Вартість</span>
        <b>від ${money(minPrice(s))}</b>
        ${s.img ? '' : `<ul class="shero__plist">${allItems(s).slice(0, 3).map((i) => `<li><span>${i.n}</span><em>${i.from ? 'від ' : ''}${money(i.p)}</em></li>`).join('')}</ul>
        <a class="link" href="#tsiny">${allItems(s).length > 3 ? `Усі ціни (${allItems(s).length})` : 'Детальніше про ціни'} ${icon('arrow')}</a>`}
        <a href="tel:${SITE.phone}" data-track="phone">${icon('phone')} ${SITE.phoneDisplay}</a>
      </div>
    </div>
  </div>
</section>

${s.conditions ? `
<section class="sconds">
  <div class="wrap">
    <h2 class="h3">Показання</h2>
    <ul class="sconds__list">${s.conditions.map((c) => `<li>${c}</li>`).join('')}</ul>
  </div>
</section>` : ''}

<section class="sprices" id="tsiny" aria-labelledby="sp-title">
  <div class="wrap sprices__grid">
    <div class="sprices__head">
      <h2 class="h2" id="sp-title">Ціни</h2>
      <p class="muted">Вартість у гривнях.</p>
      ${s.histology && !s.subgroups ? `<p class="note">${icon('info')}<span>${s.histology}</span></p>` : ''}
    </div>
    <div class="sprices__body">
      ${servicePrices(s)}
      <div class="sprices__cta">
        <p>Маєте запитання щодо вартості чи процедури?</p>
        ${bookBtn('Отримати консультацію', 'btn--primary', s.short)}
      </div>
    </div>
  </div>
</section>

${docIds.length ? `
<section class="sdocs" aria-labelledby="sd-title">
  <div class="wrap">
    <h2 class="h2" id="sd-title">${docIds.length > 1 ? 'Лікарі' : 'Лікар'}</h2>
    <div class="sdocs__grid">${docIds.map((id) => doctorCard(doc(id), { prices: true, big: true })).join('')}</div>
  </div>
</section>` : ''}

${leadSection({ id: 'svc-lead', title: `Записатися: ${s.short}`, topic: s.short, text: 'Залиште номер телефону — адміністратор передзвонить, відповість на запитання щодо процедури та підбере зручний час.' })}

<section class="related" aria-labelledby="rel-title">
  <div class="wrap">
    <div class="sec-head sec-head--row">
      <h2 class="h2" id="rel-title">Інші напрямки</h2>
      <a class="link" href="${u('poslugy/')}">Усі послуги ${icon('arrow')}</a>
    </div>
    <div class="related__grid">
      ${related.map((r) => `
      <a class="rcard" href="${u(`poslugy/${r.slug}/`)}">
        <span class="rcard__group">${GROUPS.find((g) => g.id === r.group).title}</span>
        <span class="rcard__title">${r.title}</span>
        <span class="rcard__foot"><span>від ${money(minPrice(r))}</span>${icon('arrow')}</span>
      </a>`).join('')}
    </div>
  </div>
</section>
`,
  });
}

function pricesPage() {
  layout({
    file: 'tsiny/index.html',
    active: 'prices',
    title: 'Ціни на послуги дерматолога у Львові — Skin Treatment Center',
    desc: 'Повний прайс Skin Treatment Center: консультація дерматолога від 900 ₴, дерматоскопія, фототерапія, видалення новоутворень, лазер CO2, біоревіталізація, PRP.',
    body: () => `
<section class="phero phero--prices">
  <div class="phero__waves" aria-hidden="true"></div>
  <div class="wrap">
    ${crumbs([['Ціни']])}
    <h1 class="h1">Послуги і ціни</h1>
    <p class="phero__lede">Вартість послуг Skin Treatment Center у гривнях. Скористайтеся пошуком або оберіть напрямок.</p>
    <div class="psearch">
      ${icon('search')}
      <label class="sr" for="psearch">Пошук послуги</label>
      <input id="psearch" type="search" placeholder="Пошук: наприклад, «родимки» або «фототерапія»" autocomplete="off" data-psearch>
    </div>
  </div>
</section>
<div class="pnav" data-pnav>
  <div class="wrap">
    <ul class="pnav__list">${SERVICES.map((s) => `<li><a class="pnav__a" href="#${s.slug}">${s.short}</a></li>`).join('')}</ul>
  </div>
</div>
<section class="plist">
  <div class="wrap">
    <p class="plist__empty" data-pempty hidden>Нічого не знайдено. Спробуйте інший запит або <button type="button" class="link" data-book>запишіться на консультацію</button>.</p>
    ${SERVICES.map((s) => `
    <article class="pcat" id="${s.slug}" data-pcat>
      <header class="pcat__head">
        <div>
          <h2 class="pcat__title">${s.title}</h2>
          ${s.slug === 'fototerapiya' ? `<p class="pcat__desc">${s.lede}</p>` : ''}
        </div>
        <div class="pcat__actions">
          <a class="link" href="${u(`poslugy/${s.slug}/`)}">Про послугу ${icon('arrow')}</a>
          ${bookBtn('Записатися', 'btn--outline btn--sm', s.short)}
        </div>
      </header>
      ${servicePrices(s)}
    </article>`).join('')}
  </div>
</section>
${leadSection({ id: 'price-lead', title: 'Потрібна допомога з вибором?', text: 'Залиште номер — адміністратор передзвонить, допоможе обрати послугу та лікаря і підбере зручний час.' })}
`,
  });
}

function doctorsPage() {
  const ld = {
    '@context': 'https://schema.org', '@type': 'ItemList',
    itemListElement: DOCTORS.map((d, i) => ({ '@type': 'ListItem', position: i + 1, item: { '@type': 'Physician', name: d.name, description: d.role, medicalSpecialty: 'Dermatology', worksFor: { '@id': SITE.url + '/#clinic' } } })),
  };
  layout({
    file: 'likari/index.html',
    active: 'doctors',
    title: 'Лікарі-дерматологи Skin Treatment Center у Львові',
    desc: 'Команда Skin Treatment Center: проф. Андрашко Ю.В., к.м.н. Яремкевич Р.Р. (дерматоонколог), лікарі-дерматологи Тимчишин С.М., Степанюк А.О., Ленів М.О.',
    ld: [ld],
    body: () => `
<section class="phero">
  <div class="phero__waves" aria-hidden="true"></div>
  <div class="wrap">
    ${crumbs([['Лікарі']])}
    <h1 class="h1">Лікарі центру</h1>
    <p class="phero__lede">Ваші експерти з лікування шкіри — від лікарів-дерматологів до доктора медичних наук, професора.</p>
  </div>
</section>
<section class="docs-page">
  <div class="wrap">
    <div class="docs-page__lead">${DOCTORS.slice(0, 2).map((d) => doctorCard(d, { prices: true, big: true })).join('')}</div>
    <div class="docs-page__grid">${DOCTORS.slice(2).map((d) => doctorCard(d, { prices: true })).join('')}</div>
    <div class="docs-page__cta">
      <p>Оберіть лікаря та зручний час в онлайн-записі або залиште номер — ми передзвонимо.</p>
      <div>${btn('Онлайн-запис', { href: SITE.booking, cls: 'btn--outline', ico: 'arrowUpRight', attrs: 'target="_blank" rel="noopener" data-track="booking"' })} ${bookBtn('Записатися')}</div>
    </div>
  </div>
</section>
${leadSection({ id: 'docs-lead' })}
`,
  });
}

function aboutPage() {
  layout({
    file: 'pro-kliniku/index.html',
    active: 'about',
    title: 'Про клініку Skin Treatment Center — 30 років історії',
    desc: 'Skin Treatment Center — продовження 30-річної історії клініки «Асклепій» (Ужгород, з 1995 року), заснованої професором Андрашком Ю.В. Тепер — у Львові.',
    body: () => `
<section class="phero">
  <div class="phero__waves" aria-hidden="true"></div>
  <div class="wrap">
    ${crumbs([['Про клініку']])}
    <h1 class="h1">Про клініку</h1>
    <p class="phero__lede">${ABOUT.lead}</p>
  </div>
</section>
<section class="story">
  <div class="wrap story__grid">
    <div class="story__media" data-reveal>
      <div class="story__arch">${img('hero-dermatoscopy', { alt: 'Лікар клініки під час огляду пацієнта', sizes: '(min-width: 900px) 36vw, 90vw' })}</div>
    </div>
    <div class="story__copy" data-reveal>
      ${ABOUT.p.map((p) => `<p>${p}</p>`).join('')}
      <blockquote class="quote"><p>${ABOUT.quote}</p></blockquote>
    </div>
  </div>
</section>
<section class="about about--page" aria-label="Історія">
  <div class="wrap">
    <div class="about__timeline about__timeline--row" data-reveal>
      <div class="tl"><b>1995</b><p>Заснування клініки «Асклепій» в Ужгороді. Засновник — професор Андрашко Ю.В.</p></div>
      <div class="tl"><b>30 років</b><p>«Асклепій» — один із провідних медичних закладів у Західній Україні</p></div>
      <div class="tl"><b>Львів</b><p>За ініціативи головного лікаря Яремкевича Р.Р. лікарі розширюють експертну діяльність — відкрито центр у Львові</p></div>
    </div>
  </div>
  <div class="gallery" data-reveal>
    ${['procedure-room', 'fotofinder', 'mole-marking', 'consultation', 'dermatoscope-shoulder', 'cryo'].map((n, i) => `<div class="gallery__item">${img(n, { alt: ['Процедура в операційній клініки', 'Система цифрової дерматоскопії FotoFinder', 'Розмітка новоутворення перед видаленням', 'Огляд пацієнта лікарем-дерматологом', 'Огляд родимки дерматоскопом', 'Підготовка інструментів до процедури'][i], sizes: '(min-width: 900px) 22vw, 60vw', max: 800 })}</div>`).join('')}
  </div>
</section>
${teamSection()}
${leadSection({ id: 'about-lead' })}
`,
  });
}

function contactsPage() {
  layout({
    file: 'kontakty/index.html',
    active: 'contacts',
    title: 'Контакти Skin Treatment Center — Львів, вул. Богдана Хмельницького, 223в',
    desc: 'Skin Treatment Center: 79024 Львів, вул. Богдана Хмельницького, 223в. Телефон +38 098 000 77 91, info@skintreatmentcenter.com.ua. Запис онлайн.',
    body: () => `
<div class="wrap crumbs-top">${crumbs([['Контакти']])}</div>
${contactsSection({ h1: true })}
${leadSection({ id: 'contacts-lead' })}
${faqSection(FAQ.filter((f) => /записатися|онлайн|дітей/.test(f.q)))}
`,
  });
}

function successPage() {
  layout({
    file: 'success/index.html',
    title: 'Ваш запит успішно відправлено — Skin Treatment Center',
    desc: 'Дякуємо! Ваш запит успішно відправлено.',
    noindex: true,
    body: () => `
<section class="thanks">
  <div class="phero__waves" aria-hidden="true"></div>
  <div class="wrap thanks__inner">
    <span class="thanks__ico">${icon('check')}</span>
    <h1 class="h1">Ваш запит успішно відправлено</h1>
    <p class="phero__lede">Дякуємо! Адміністратор зателефонує вам, щоб підтвердити запис. Якщо питання термінове — телефонуйте: <a href="tel:${SITE.phone}" data-track="phone">${SITE.phoneDisplay}</a>.</p>
    <div class="thanks__cta">
      ${btn('На головну', { href: u(), cls: 'btn--primary' })}
      ${btn('Ціни на послуги', { href: u('tsiny/'), cls: 'btn--outline' })}
    </div>
    <div class="thanks__social"><span>Слідкуйте за нами:</span><div class="social social--labels">${socialLinks(true)}</div></div>
  </div>
</section>`,
  });
}

function notFound() {
  layout({
    file: '404.html',
    title: 'Сторінку не знайдено — Skin Treatment Center',
    desc: 'Сторінку не знайдено.',
    noindex: true,
    body: () => `
<section class="thanks">
  <div class="phero__waves" aria-hidden="true"></div>
  <div class="wrap thanks__inner">
    <p class="thanks__code">404</p>
    <h1 class="h1">Сторінку не знайдено</h1>
    <p class="phero__lede">Можливо, її було переміщено. Перейдіть на головну або оберіть послугу.</p>
    <div class="thanks__cta">
      ${btn('На головну', { href: u(), cls: 'btn--primary' })}
      ${btn('Усі послуги', { href: u('poslugy/'), cls: 'btn--outline' })}
    </div>
  </div>
</section>`,
  });
}

/* ───────────────────────── run ───────────────────────── */
home();
servicesPage();
SERVICES.forEach(servicePage);
pricesPage();
doctorsPage();
aboutPage();
contactsPage();
successPage();
notFound();

// static files
fs.writeFileSync(path.join(OUT, 'assets/img/waves.svg'), wavesSvg());
fs.writeFileSync(path.join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\nDisallow: /success/\n\nSitemap: ${SITE.url}/sitemap.xml\n`);
const today = new Date().toISOString().slice(0, 10);
fs.writeFileSync(path.join(OUT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages.filter((p) => !p.noindex).map((p) => `  <url><loc>${SITE.url}/${p.file}</loc><lastmod>${today}</lastmod></url>`).join('\n')}
</urlset>
`);
fs.writeFileSync(path.join(OUT, '.nojekyll'), '');
// favicon: logo mark (without wordmark) in white on brand mist
fs.writeFileSync(path.join(OUT, 'favicon.svg'), LOGO_SRC
  .replace(/<svg[^>]*>/, '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-70 -70 629 629"><rect x="-70" y="-70" width="629" height="629" rx="90" fill="#536A82"/>')
  .replace(/fill="#121210"/g, 'fill="#fff"'));
// css + js (light minification: strip comments and indentation)
fs.mkdirSync(path.join(OUT, 'assets/css'), { recursive: true });
fs.mkdirSync(path.join(OUT, 'assets/js'), { recursive: true });
const css = fs.readFileSync(path.join(ROOT, 'src/main.css'), 'utf8')
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/\s+/g, ' ')
  .replace(/\s*([{};,>])\s*/g, '$1')
  .replace(/:\s+/g, ':')
  .replace(/;}/g, '}')
  .trim();
fs.writeFileSync(path.join(OUT, 'assets/css/main.css'), css);
fs.copyFileSync(path.join(ROOT, 'src/main.js'), path.join(OUT, 'assets/js/main.js'));
console.log(`built ${pages.length} pages → docs/`);
