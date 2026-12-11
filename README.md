# Skin Treatment Center — сайт

Новий сайт дерматологічної клініки [Skin Treatment Center](https://skintreatmentcenter.com.ua/) (Львів).
Аналіз оригіналу, бренд-система та рішення — у [AUDIT.md](AUDIT.md).

Готовий сайт лежить у `docs/` (статичні файли, без серверної частини) і може бути розміщений на будь-якому хостингу або GitHub Pages (workflow `.github/workflows/static.yml` публікує `docs/` на GitHub Pages).

## Структура

```
src/data.mjs        увесь контент: контакти, прайс, послуги, лікарі, FAQ
src/build.mjs       шаблони сторінок і генерація docs/
src/main.css        дизайн-система та стилі
src/main.js         інтерактив: меню, запис, форми, слайдер, пошук у прайсі
src/waves.mjs       генератор фірмового патерну «лінії шкіри»
assets-src/         вихідні фото, логотип, шрифти Gilroy
scripts/assets.py   оптимізація зображень (WebP srcset) та шрифтів (WOFF2)
scripts/qa.mjs      наскрізні перевірки (Playwright)
docs/               зібраний сайт
```

## Команди

```bash
pip install pillow fonttools brotli   # один раз, для scripts/assets.py
npm run assets                        # після зміни фото/шрифтів
npm run build                         # після зміни контенту, стилів чи скриптів
npm run serve                         # http://localhost:8765
npm run qa                            # при запущеному serve; потребує Playwright
```

Щоб змінити ціну, телефон чи текст — відредагуйте `src/data.mjs` і запустіть `npm run build`.

## Заявки

Форми надсилають дані в наявну форму Contact Form 7 (#962) на WordPress через REST API
(`/wp-json/contact-form-7/v1/contact-forms/962/feedback`), тож заявки надходять так само, як і раніше.
Якщо сайт переїде з WordPress, замініть `SITE.form.endpoint` у `src/data.mjs` (наприклад, на Telegram-бота або CRM).

`404.html` визначає базовий шлях під час роботи: корінь домену або `/skintreatmentcenter/` на GitHub Pages.
