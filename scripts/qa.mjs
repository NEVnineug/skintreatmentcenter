// End-to-end QA for the static site.
// Usage: (serve ./docs on :8765) node scripts/qa.mjs
// The Contact Form 7 endpoint is mocked — no real leads are sent.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import fs from 'node:fs';
import path from 'node:path';

const BASE = process.env.BASE || 'http://localhost:8765/';
const DOCS = path.resolve('docs');
const ENDPOINT = /contact-form-7\/v1\/contact-forms\/962\/feedback/;
const EXTERNAL_NOISE = /googletagmanager|google\.com|gstatic|ERR_TUNNEL|ERR_CONNECTION|net::ERR_FAILED/;

const pages = [];
(function walk(dir) {
  for (const f of fs.readdirSync(dir)) {
    const p = path.join(dir, f);
    if (fs.statSync(p).isDirectory()) { if (f !== 'assets') walk(p); }
    else if (f === 'index.html') pages.push(path.relative(DOCS, path.dirname(p)).replace(/\\/g, '/'));
  }
})(DOCS);

let failures = 0;
const fail = (msg) => { failures++; console.log('  ✗ ' + msg); };
const ok = (msg) => console.log('  ✓ ' + msg);

const browser = await chromium.launch();

/* ---------- 1. every page × 3 viewports ---------- */
const linkSet = new Set();
for (const vp of [{ w: 1440, h: 900 }, { w: 820, h: 1180 }, { w: 375, h: 812 }]) {
  console.log(`\nViewport ${vp.w}×${vp.h}`);
  const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h } });
  for (const p of pages) {
    const page = await ctx.newPage();
    const errs = [];
    page.on('console', (m) => { if (m.type() === 'error' && !EXTERNAL_NOISE.test(m.text())) errs.push(m.text()); });
    page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
    page.on('response', (r) => { if (r.url().startsWith(BASE) && r.status() >= 400) errs.push(`${r.status()} ${r.url()}`); });
    await page.goto(BASE + (p ? p + '/' : ''), { waitUntil: 'load' });
    await page.evaluate(() => document.querySelectorAll('img[loading=lazy]').forEach((i) => { i.loading = 'eager'; }));
    await page.evaluate(async () => { await Promise.all([...document.images].map((i) => (i.complete ? 0 : new Promise((r) => { i.onload = i.onerror = r; })))); });
    const res = await page.evaluate(() => ({
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      broken: [...document.images].filter((i) => !i.naturalWidth).map((i) => i.src),
      h1: document.querySelectorAll('h1').length,
      title: document.title,
      desc: document.querySelector('meta[name=description]')?.content || '',
      noAlt: [...document.images].filter((i) => !i.hasAttribute('alt')).length,
      links: [...document.querySelectorAll('a[href]')].map((a) => a.href),
      dupIds: (() => { const ids = [...document.querySelectorAll('[id]')].map((e) => e.id); return ids.filter((x, i) => ids.indexOf(x) !== i); })(),
    }));
    res.links.forEach((l) => linkSet.add(l));
    const label = `/${p}`;
    const issues = [];
    if (res.overflow > 1) issues.push(`horizontal overflow ${res.overflow}px`);
    if (res.broken.length) issues.push('broken images ' + res.broken.join(', '));
    if (res.h1 !== 1) issues.push(`h1 count ${res.h1}`);
    if (!res.title || !res.desc) issues.push('missing title/description');
    if (res.noAlt) issues.push(`${res.noAlt} images without alt`);
    if (res.dupIds.length) issues.push('duplicate ids ' + res.dupIds.join(','));
    if (errs.length) issues.push('console: ' + errs.join(' | '));
    issues.length ? fail(`${label}: ${issues.join('; ')}`) : ok(label);
    await page.close();
  }
  await ctx.close();
}

/* ---------- 2. internal links resolve ---------- */
console.log('\nInternal links');
{
  const ctx = await browser.newContext();
  const req = ctx.request;
  let n = 0;
  for (const l of linkSet) {
    if (!l.startsWith(BASE)) continue;
    const url = l.split('#')[0];
    const r = await req.get(url);
    n++;
    if (r.status() >= 400) fail(`${r.status()} ${url}`);
    const hash = l.split('#')[1];
    if (hash && r.ok()) {
      const html = await r.text();
      if (!html.includes(`id="${hash}"`)) fail(`missing anchor #${hash} on ${url}`);
    }
  }
  ok(`${n} internal links checked`);
  const ext = [...linkSet].filter((l) => !l.startsWith(BASE));
  ok('external links: ' + [...new Set(ext.map((l) => l.replace(/\?.*/, '')))].join(', '));
  await ctx.close();
}

/* ---------- 3. interactions ---------- */
async function withPage(vp, fn) {
  const ctx = await browser.newContext({ viewport: vp });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  try { await fn(page); } catch (e) { fail('interaction error: ' + e.message.split('\n')[0]); }
  if (errs.length) fail('page errors: ' + errs.join(' | '));
  await ctx.close();
}

console.log('\nDesktop interactions');
await withPage({ width: 1440, height: 900 }, async (page) => {
  await page.goto(BASE, { waitUntil: 'load' });
  // mega menu
  await page.click('.has-mega .nav__link');
  await page.waitForTimeout(400);
  (await page.isVisible('.mega a[href*="dermatoskopiya"]')) ? ok('mega menu opens') : fail('mega menu not visible');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  (await page.getAttribute('.has-mega .nav__link', 'aria-expanded')) === 'false' ? ok('mega menu closes on Esc') : fail('mega menu stays open');

  // booking dialog
  await page.click('.hdr__cta');
  await page.waitForTimeout(500);
  (await page.isVisible('#book .dlg__panel')) ? ok('booking dialog opens') : fail('booking dialog not open');
  // validation
  await page.click('#book button[type=submit]');
  const errCount = await page.locator('#book .field.is-invalid').count();
  errCount === 2 ? ok('empty form shows 2 validation errors') : fail(`validation errors: ${errCount}`);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);
  (await page.evaluate(() => document.getElementById('book').open)) ? fail('dialog did not close') : ok('dialog closes on Esc');

  // topic preselect from spotlight CTA
  await page.click('.spot [data-book]');
  await page.waitForTimeout(400);
  const topic = await page.inputValue('#book select[name=topic]');
  topic.includes('Дерматоскопія') ? ok('topic preselected: ' + topic) : fail('topic not preselected: ' + topic);
  await page.click('#book [data-close]');
  await page.waitForTimeout(400);

  // successful submission (mocked)
  let payload = null;
  await page.route(ENDPOINT, async (route) => {
    payload = route.request().postData();
    await route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ status: 'mail_sent', message: 'ok' }) });
  });
  await page.fill('#home-lead-name', 'Тест');
  await page.fill('#home-lead-tel', '0671234567');
  const shown = await page.inputValue('#home-lead-tel');
  shown === '+38 (067) 123 45 67' ? ok('phone mask: ' + shown) : fail('phone mask: ' + shown);
  for (const typed of ['0671234567', '671234567', '+380671234567']) {
    await page.fill('#home-lead-tel', '');
    await page.click('#home-lead-name');
    await page.click('#home-lead-tel');
    await page.keyboard.type(typed, { delay: 15 });
    const v = await page.inputValue('#home-lead-tel');
    v === '+38 (067) 123 45 67' ? ok(`typing "${typed}" after focus → ${v}`) : fail(`typing "${typed}" → ${v}`);
  }
  await page.fill('#home-lead-tel', '');
  await page.click('#home-lead-tel');
  await page.evaluate(() => navigator.clipboard?.writeText?.('+38 067 123-45-67').catch(() => {}));
  await page.locator('#home-lead-tel').pressSequentially('+38 067 123-45-67');
  const pasted = await page.inputValue('#home-lead-tel');
  pasted === '+38 (067) 123 45 67' ? ok('formatted input with spaces/dashes → ' + pasted) : fail('formatted input → ' + pasted);
  await page.fill('#home-lead-tel', '0671234567');
  await page.selectOption('#home-lead-topic', { label: 'Лікування акне' });
  await Promise.all([page.waitForURL(/\/success\/$/), page.click('#zapys button[type=submit]')]);
  ok('lead submit → redirected to /success/');
  (payload && payload.includes('Тест — Лікування акне') && payload.includes('+380671234567') && payload.includes('wpcf7-f962-o1'))
    ? ok('CF7 payload has name+topic, normalized phone, unit tag') : fail('unexpected payload: ' + payload);
});

await withPage({ width: 1440, height: 900 }, async (page) => {
  await page.route(ENDPOINT, (route) => route.fulfill({ status: 500, body: 'oops' }));
  await page.goto(BASE + 'kontakty/', { waitUntil: 'load' });
  await page.fill('#contacts-lead-name', 'Тест');
  await page.fill('#contacts-lead-tel', '+38 067 123 45 67');
  await page.click('#zapys button[type=submit]');
  await page.waitForSelector('#zapys .lead__status.is-error');
  ok('server error → fallback message with phone shown');
});

await withPage({ width: 1440, height: 900 }, async (page) => {
  await page.goto(BASE + 'tsiny/', { waitUntil: 'load' });
  await page.fill('[data-psearch]', 'родим');
  await page.waitForTimeout(300);
  const visible = await page.locator('[data-pcat]:not([hidden])').count();
  const marks = await page.locator('mark').count();
  visible > 0 && visible < 12 && marks > 0 ? ok(`price search "родим": ${visible} categories, ${marks} highlights`) : fail(`price search: ${visible} cats, ${marks} marks`);
  await page.fill('[data-psearch]', 'zzzz');
  await page.waitForTimeout(300);
  (await page.isVisible('[data-pempty]')) ? ok('empty search state shown') : fail('empty state missing');
  await page.fill('[data-psearch]', '');
  await page.waitForTimeout(300);
  (await page.locator('[data-pcat]:not([hidden])').count()) === 12 ? ok('search reset restores all categories') : fail('reset failed');
  await page.click('.pnav__a[href="#fototerapiya"]');
  await page.waitForTimeout(1200);
  const top = await page.evaluate(() => document.getElementById('fototerapiya').getBoundingClientRect().top);
  top > 0 && top < 260 ? ok(`category jump lands below sticky bars (top=${Math.round(top)})`) : fail('category jump top=' + top);
});

await withPage({ width: 1440, height: 900 }, async (page) => {
  await page.goto(BASE, { waitUntil: 'load' });
  const ba = page.locator('[data-ba]').first();
  await ba.scrollIntoViewIfNeeded();
  await ba.locator('.ba__range').fill('20');
  const pos = await ba.evaluate((el) => el.style.getPropertyValue('--pos'));
  pos === '20%' ? ok('before/after slider responds') : fail('slider pos ' + pos);
  const qa = page.locator('details.qa').first();
  await qa.locator('summary').click();
  await page.waitForTimeout(600);
  (await qa.evaluate((d) => d.open)) ? ok('FAQ item opens') : fail('FAQ did not open');
});

console.log('\nMobile interactions');
await withPage({ width: 375, height: 812 }, async (page) => {
  await page.goto(BASE, { waitUntil: 'load' });
  (await page.isVisible('.nav')) ? fail('desktop nav visible on mobile') : ok('desktop nav hidden');
  await page.click('.burger');
  await page.waitForTimeout(400);
  (await page.isVisible('#mnav')) ? ok('mobile menu opens') : fail('mobile menu not open');
  await page.click('#mnav summary');
  await page.waitForTimeout(200);
  await Promise.all([page.waitForURL(/trykholohiya/), page.click('#mnav a[href*="trykholohiya"]')]);
  ok('mobile menu link navigates');
  await page.evaluate(() => window.scrollTo(0, 1200));
  await page.waitForTimeout(600);
  (await page.isVisible('.mbar .mbar__book')) ? ok('sticky mobile CTA bar appears on scroll') : fail('mobile bar hidden');
  await page.click('.mbar__book');
  await page.waitForTimeout(500);
  const box = await page.locator('#book .dlg__panel').boundingBox();
  box && box.width <= 375 ? ok('booking sheet fits mobile width') : fail('dialog box ' + JSON.stringify(box));
  const topic = await page.inputValue('#book select[name=topic]');
  topic === '' ? ok('generic CTA leaves topic empty') : fail('unexpected topic ' + topic);
});

await browser.close();
console.log(failures ? `\n${failures} FAILURE(S)` : '\nALL CHECKS PASSED');
process.exit(failures ? 1 : 0);
