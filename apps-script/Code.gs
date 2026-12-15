/**
 * Бекенд магазину: Google Apps Script, прив'язаний до вашої Google Таблиці.
 *
 *  GET  ?action=catalog  → товари й публічні налаштування для сайту
 *  POST (JSON, text/plain) → оформлення замовлення: лист власнику + рядок у аркуші «Замовлення»
 *
 * Таблиця лишається приватною: сайт бачить тільки те, що повертає цей скрипт.
 * Посилання на файли платних товарів НІКОЛИ не потрапляють на сайт: вони потрібні лише для листа вам.
 * E-mail власника не входить у публічний каталог; його отримує лише покупець після оформлення
 * замовлення (для тексту «Що далі» на сторінці підтвердження). Посилання на файл БЕЗКОШТОВНОГО товару (ціна 0)
 * покупець отримує одразу після оформлення замовлення: сайт запускає завантаження.
 * Інструкція: docs/ТАБЛИЦЯ.md
 */

// Якщо скрипт створено не через «Розширення → Apps Script» у самій таблиці,
// вставте сюди ідентифікатор таблиці (частина адреси між /d/ і /edit).
var SPREADSHEET_ID = '';

var TAB_PRODUCTS = 'Товари';
var TAB_SETTINGS = 'Налаштування';
var TAB_ORDERS = 'Замовлення';

var MAX_ITEMS = 30;
var EMAIL_RE = /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]{2,}$/;

// ───────────────────────── Вхідні точки ─────────────────────────

function doGet(e) {
  try {
    var action = e && e.parameter && e.parameter.action;
    if (action === 'catalog' || !action) {
      return json_({ ok: true, settings: publicSettings_(readSettings_()), products: readProducts_(false) });
    }
    return json_({ ok: false, error: 'bad_action' });
  } catch (err) {
    return json_({ ok: false, error: 'server', message: String(err) });
  }
}

function doPost(e) {
  try {
    var data = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (data.action !== 'order') return json_({ ok: false, error: 'bad_action' });
    return json_(placeOrder_(data));
  } catch (err) {
    return json_({ ok: false, error: 'server', message: 'Не вдалося оформити замовлення. Спробуйте пізніше.' });
  }
}

// ───────────────────────── Замовлення ─────────────────────────

function placeOrder_(data) {
  // Приманка для ботів: людина це поле не бачить. Вдаємо успіх, нічого не роблячи.
  if (data.website) return { ok: true, number: 'OK', total: 0, items: [] };

  var settings = readSettings_();
  if (!yes_(settings['замовлення_увімкнено'], true)) {
    return fail_('disabled', 'Приймання замовлень тимчасово призупинено.');
  }
  var owner = String(settings['email_власника'] || '').trim();
  if (!EMAIL_RE.test(owner)) {
    return fail_('config', 'Магазин ще не налаштовано: немає e-mail власника.');
  }

  var email = String(data.email || '').trim();
  if (email.length > 120 || !EMAIL_RE.test(email)) return fail_('email', 'Вкажіть правильний e-mail.');
  var phone = String(data.phone || '').trim();
  if (phone && !/^[\d\s+()\-]{5,30}$/.test(phone)) return fail_('phone', 'Вкажіть правильний телефон.');
  var comment = String(data.comment || '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, 500);

  var ids = data.ids;
  if (!Array.isArray(ids) || !ids.length) return fail_('empty', 'Кошик порожній.');
  if (ids.length > MAX_ITEMS) return fail_('too_many', 'Забагато товарів в одному замовленні.');
  var unique = [];
  ids.forEach(function (id) {
    id = String(id).slice(0, 80);
    if (unique.indexOf(id) < 0) unique.push(id);
  });

  // Ціни й назви беремо з таблиці, а не з браузера: підмінити їх неможливо
  var catalog = {};
  readProducts_(true).forEach(function (p) { catalog[p.id] = p; });
  var items = [];
  var missing = [];
  unique.forEach(function (id) {
    if (catalog[id]) items.push(catalog[id]); else missing.push(id);
  });
  if (missing.length) {
    var r = fail_('unavailable', 'Деяких товарів більше немає в каталозі.');
    r.missing = missing;
    return r;
  }

  // Не більше одного замовлення на хвилину з однієї адреси (захист від спаму)
  var cache = CacheService.getScriptCache();
  var rlKey = 'rl:' + email.toLowerCase();
  if (cache.get(rlKey)) return fail_('rate', 'Замовлення з цієї адреси вже надіслано щойно. Зачекайте хвилину.');
  cache.put(rlKey, '1', 60);

  var total = 0;
  items.forEach(function (p) { total += p.price; });

  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  var number, ordersSheet, rowIndex;
  try {
    number = nextNumber_();
    ordersSheet = ordersSheet_();
    ordersSheet.appendRow([
      number,
      now_(),
      email,
      phone,
      comment,
      items.map(function (p) { return p.title + ' (' + money_(p.price, settings) + ')'; }).join('; '),
      total,
      'Нове',
    ]);
    rowIndex = ordersSheet.getLastRow();
  } finally {
    lock.releaseLock();
  }

  try {
    sendOwnerMail_(owner, settings, { number: number, email: email, phone: phone, comment: comment, items: items, total: total });
  } catch (err) {
    ordersSheet.getRange(rowIndex, 8).setValue('ПОМИЛКА ЛИСТА: перевірте замовлення вручну');
    cache.remove(rlKey);
    return fail_('mail', 'Не вдалося надіслати замовлення. Спробуйте ще раз або напишіть нам листом.');
  }

  // Безкоштовні матеріали видаємо одразу: сайт отримує посилання й запускає завантаження,
  // а покупцю ще й приходить лист із цими посиланнями (щоб не загубилися).
  var freebies = items.filter(function (p) { return p.price === 0 && /^https?:\/\//.test(p.file || ''); });
  if (freebies.length) {
    try {
      sendBuyerFreeMail_(email, owner, settings, number, freebies);
    } catch (err) {
      // Не критично: посилання покупець уже отримав на сайті
    }
  }

  return {
    ok: true,
    number: number,
    total: total,
    // Адреса власника (ключ email_власника в «Налаштуваннях») для тексту «Що далі».
    // Віддається лише після оформлення замовлення, а не в публічному каталозі.
    ownerEmail: owner,
    items: items.map(function (p) {
      var item = { id: p.id, title: p.title, price: p.price };
      if (p.price === 0 && /^https?:\/\//.test(p.file || '')) item.download = p.file;
      return item;
    }),
  };
}

/** Лист покупцю з посиланнями на безкоштовні матеріали. */
function sendBuyerFreeMail_(email, owner, settings, number, freebies) {
  var shop = settings['назва_магазину'] || 'Магазин';
  var text =
    'Дякуємо за замовлення № ' + number + '!\n\n' +
    'Ваші безкоштовні матеріали:\n' +
    freebies.map(function (p, i) { return (i + 1) + '. ' + p.title + '\n   ' + p.file; }).join('\n') +
    '\n\nЯкщо посилання не відкривається, просто дайте відповідь на цей лист.';
  var html =
    '<h2>Дякуємо за замовлення № ' + esc_(number) + '!</h2>' +
    '<p>Ваші безкоштовні матеріали:</p><ol>' +
    freebies.map(function (p) {
      return '<li><b>' + esc_(p.title) + '</b><br><a href="' + esc_(p.file) + '">Завантажити</a></li>';
    }).join('') +
    '</ol><p>Якщо посилання не відкривається, просто дайте відповідь на цей лист.</p>';
  MailApp.sendEmail({
    to: email,
    replyTo: owner,
    subject: shop + ': ваші матеріали (замовлення № ' + number + ')',
    body: text,
    htmlBody: html,
    name: shop,
  });
}

function sendOwnerMail_(owner, settings, o) {
  var shop = settings['назва_магазину'] || 'Магазин';
  var lines = [];
  var rows = [];
  o.items.forEach(function (p, i) {
    var auto = p.price === 0 && /^https?:\/\//.test(p.file || '');
    lines.push((i + 1) + '. ' + p.title + ' — ' + money_(p.price, settings) + '\n   Файл для видачі: ' + (p.file || '(не вказано в таблиці)') +
      (auto ? '\n   ✔ Безкоштовний: покупець уже отримав файл автоматично' : ''));
    rows.push(
      '<tr><td>' + (i + 1) + '</td><td>' + esc_(p.title) + '</td><td style="text-align:right;white-space:nowrap">' +
      esc_(money_(p.price, settings)) + '</td><td>' + linkOrText_(p.file) +
      (auto ? '<br><i>✔ видано автоматично</i>' : '') + '</td></tr>'
    );
  });
  var text =
    'Нове замовлення № ' + o.number + '\n\n' +
    'E-mail покупця: ' + o.email + '\n' +
    'Телефон: ' + (o.phone || '—') + '\n' +
    'Коментар: ' + (o.comment || '—') + '\n\n' +
    'Товари:\n' + lines.join('\n') + '\n\n' +
    'РАЗОМ ДО СПЛАТИ: ' + money_(o.total, settings) + '\n\n' +
    (o.total > 0
      ? 'Що далі: натисніть «Відповісти» — лист піде покупцю (' + o.email + '). Надішліть реквізити, після оплати та отримання скріншота надішліть товар.'
      : 'Замовлення безкоштовне: якщо у всіх товарів у таблиці вказано «Файл», покупець уже отримав матеріали, нічого робити не треба.');
  var html =
    '<h2>Нове замовлення № ' + esc_(o.number) + '</h2>' +
    '<p><b>E-mail покупця:</b> <a href="mailto:' + esc_(o.email) + '">' + esc_(o.email) + '</a><br>' +
    '<b>Телефон:</b> ' + esc_(o.phone || '—') + '<br>' +
    '<b>Коментар:</b> ' + esc_(o.comment || '—') + '</p>' +
    '<table border="1" cellpadding="6" cellspacing="0" style="border-collapse:collapse">' +
    '<tr><th>№</th><th>Товар</th><th>Ціна</th><th>Файл для видачі</th></tr>' + rows.join('') + '</table>' +
    '<p style="font-size:16px"><b>РАЗОМ ДО СПЛАТИ: ' + esc_(money_(o.total, settings)) + '</b></p>' +
    (o.total > 0
      ? '<p>Що далі: натисніть «Відповісти» — лист піде покупцю. Надішліть реквізити, після оплати й отримання скріншота надішліть товар.</p>'
      : '<p>Замовлення безкоштовне: якщо у всіх товарів у таблиці вказано «Файл», покупець уже отримав матеріали, нічого робити не треба.</p>');
  MailApp.sendEmail({
    to: owner,
    replyTo: o.email,
    subject: 'Нове замовлення № ' + o.number + ' — ' + money_(o.total, settings),
    body: text,
    htmlBody: html,
    name: shop,
  });
}

// ───────────────────────── Читання таблиці ─────────────────────────

function ss_() {
  return SPREADSHEET_ID ? SpreadsheetApp.openById(SPREADSHEET_ID) : SpreadsheetApp.getActiveSpreadsheet();
}

function norm_(s) {
  return String(s == null ? '' : s).trim().toLowerCase().replace(/[’ʼ'`]/g, '').replace(/[\s_]+/g, ' ');
}

/** Індекс стовпця, назва якого починається з одного з префіксів (без урахування регістру). */
function col_(headers, prefixes) {
  for (var i = 0; i < headers.length; i++) {
    for (var j = 0; j < prefixes.length; j++) {
      if (headers[i].indexOf(prefixes[j]) === 0) return i;
    }
  }
  return -1;
}

function yes_(v, dflt) {
  var s = norm_(v);
  if (!s) return dflt;
  return ['так', 'yes', 'true', '1', '+', 'y', 'показати'].indexOf(s) >= 0;
}

function num_(v) {
  if (typeof v === 'number') return v;
  var n = parseFloat(String(v == null ? '' : v).replace(/\s/g, '').replace(',', '.'));
  return isFinite(n) ? n : NaN;
}

function readSettings_() {
  var sheet = ss_().getSheetByName(TAB_SETTINGS);
  var out = {};
  if (!sheet) return out;
  sheet.getDataRange().getValues().forEach(function (row) {
    var key = norm_(row[0]).replace(/ /g, '_');
    if (key) out[key] = row[1] == null ? '' : String(row[1]).trim();
  });
  return out;
}

/** Лише те, що можна показувати відвідувачам сайту. */
function publicSettings_(s) {
  return {
    shopName: s['назва_магазину'] || '',
    tagline: s['слоган'] || '',
    contactEmail: s['email_для_звязку'] || '',
    phone: s['телефон'] || '',
    telegram: s['telegram'] || '',
    about: s['про_магазин'] || '',
    afterOrder: s['після_замовлення'] || '',
    ordersEnabled: yes_(s['замовлення_увімкнено'], true),
    currency: s['валюта'] || 'грн',
  };
}

/**
 * Товари. withPrivate=true додає посилання на файл (для листа вам); для сайту воно не віддається.
 * У таблиці товар показується, якщо в стовпці «Показати» стоїть «так» (немає стовпця — показуються всі).
 */
function readProducts_(withPrivate) {
  var sheet = ss_().getSheetByName(TAB_PRODUCTS);
  if (!sheet) throw new Error('Немає аркуша «' + TAB_PRODUCTS + '»');
  var values = sheet.getDataRange().getValues();
  if (values.length < 2) return [];
  var h = values[0].map(norm_);
  var c = {
    id: col_(h, ['id', 'код']),
    title: col_(h, ['назва']),
    category: col_(h, ['категорія']),
    price: col_(h, ['ціна']),
    oldPrice: col_(h, ['стара ціна']),
    short: col_(h, ['короткий']),
    description: col_(h, ['опис']),
    platforms: col_(h, ['платформа']),
    version: col_(h, ['версія']),
    images: col_(h, ['зображення', 'картинк', 'фото']),
    demo: col_(h, ['демо']),
    badge: col_(h, ['мітка']),
    order: col_(h, ['порядок']),
    file: col_(h, ['файл']),
    show: col_(h, ['показати', 'показ']),
  };
  var get = function (row, k) { return c[k] >= 0 ? row[c[k]] : ''; };
  var out = [];
  var seen = {};
  for (var r = 1; r < values.length; r++) {
    var row = values[r];
    var title = String(get(row, 'title') || '').trim();
    var price = num_(get(row, 'price'));
    if (!title || !(price >= 0)) continue;
    if (c.show >= 0 && !yes_(get(row, 'show'), false)) continue;
    var id = String(get(row, 'id') || '').trim() || 'r' + (r + 1);
    if (seen[id]) continue; // однакові id: беремо перший
    seen[id] = true;
    var p = {
      id: id,
      title: title,
      category: String(get(row, 'category') || '').trim(),
      price: price,
      oldPrice: num_(get(row, 'oldPrice')),
      short: String(get(row, 'short') || '').trim(),
      description: String(get(row, 'description') || '').trim(),
      platforms: String(get(row, 'platforms') || '').split(/[,;]+/).map(function (x) { return x.trim(); }).filter(String),
      version: String(get(row, 'version') || '').trim(),
      images: String(get(row, 'images') || '').split(/[\s,;]+/).filter(function (u) { return /^https?:\/\//.test(u); }),
      demo: String(get(row, 'demo') || '').trim(),
      badge: String(get(row, 'badge') || '').trim(),
      order: num_(get(row, 'order')),
    };
    if (!isFinite(p.order)) p.order = 1000 + r;
    if (!isFinite(p.oldPrice)) delete p.oldPrice;
    if (withPrivate) p.file = String(get(row, 'file') || '').trim();
    out.push(p);
  }
  out.sort(function (a, b) { return a.order - b.order; });
  return out;
}

function ordersSheet_() {
  var ss = ss_();
  var sheet = ss.getSheetByName(TAB_ORDERS);
  if (!sheet) {
    sheet = ss.insertSheet(TAB_ORDERS);
    sheet.appendRow(['Номер', 'Дата', 'E-mail', 'Телефон', 'Коментар', 'Товари', 'Сума', 'Статус']);
  }
  return sheet;
}

function nextNumber_() {
  var props = PropertiesService.getScriptProperties();
  var n = (parseInt(props.getProperty('orderCounter'), 10) || 0) + 1;
  props.setProperty('orderCounter', String(n));
  var d = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyMMdd');
  return d + '-' + ('000' + n).slice(-3);
}

// ───────────────────────── Допоміжне ─────────────────────────

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function fail_(code, message) {
  return { ok: false, error: code, message: message };
}

function now_() {
  return Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm');
}

function money_(n, settings) {
  if (n === 0) return 'безкоштовно';
  var parts = (n % 1 ? n.toFixed(2) : String(n)).split('.');
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return parts.join(',') + ' ' + (settings['валюта'] || 'грн');
}

function esc_(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function linkOrText_(u) {
  if (!u) return '<i>не вказано</i>';
  return /^https?:\/\//.test(u) ? '<a href="' + esc_(u) + '">' + esc_(u) + '</a>' : esc_(u);
}
