/**
 * Бекенд магазину: Google Apps Script, прив'язаний до вашої Google Таблиці.
 *
 *  GET  ?action=catalog  → товари й публічні налаштування для сайту
 *  GET  ?action=stats    → кількість завантажень кожного товару (лише числа, без даних покупців)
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

var ORDERS_ITEMS_COL = 6; // стовпець F аркуша «Замовлення»: перелік товарів
var STATS_CACHE_KEY = 'stats';
var STATS_CACHE_SEC = 300;

var MAX_ITEMS = 30;
var EMAIL_RE = /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]{2,}$/;

// ───────────────────────── Вхідні точки ─────────────────────────

function doGet(e) {
  try {
    var action = e && e.parameter && e.parameter.action;
    if (action === 'catalog' || !action) {
      return json_({ ok: true, settings: publicSettings_(readSettings_()), products: readProducts_(false) });
    }
    if (action === 'stats') return json_({ ok: true, downloads: downloadStats_() });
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
    cache.remove(STATS_CACHE_KEY); // лічильники завантажень перерахуються з новим замовленням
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

  // Лист покупцю й текст для сторінки «Дякуємо» будуються з одного шаблону
  // (ключ лист_покупцю або лист_безкоштовно на аркуші «Налаштування»).
  var order = { number: number, email: email, phone: phone, comment: comment, items: items, total: total };
  var msg = buyerMessage_(settings, order);
  var buyerMailSent = true;
  try {
    MailApp.sendEmail({
      to: email,
      replyTo: owner,
      subject: msg.subject,
      body: msg.text,
      htmlBody: msg.html,
      name: settings['назва_магазину'] || 'Магазин',
    });
  } catch (err) {
    buyerMailSent = false; // Не критично: покупець бачить ту саму інформацію на сайті
  }
  if (!msg.fromSheet || msg.unknown.length) {
    try {
      MailApp.sendEmail({
        to: owner,
        subject: 'Перевірте шаблон листа покупцю (замовлення № ' + number + ')',
        body: (msg.fromSheet ? '' : 'На аркуші «Налаштування» не знайдено ключ лист_покупцю: покупцю надіслано типовий текст.\n') +
          (msg.unknown.length ? 'У шаблоні є поля, яких немає на аркуші «Налаштування»: {' + msg.unknown.join('}, {') + '}. Додайте рядки з такими ключами.\n' : '') +
          '\nПеревірка: Apps Script → функція testBuyerMail → «Виконати».\n\nТекст, який отримав покупець:\n\n' + msg.text,
        name: settings['назва_магазину'] || 'Магазин',
      });
    } catch (err) { /* не критично */ }
  }

  return {
    ok: true,
    number: number,
    total: total,
    // Адреса власника (ключ email_власника в «Налаштуваннях») для тексту «Що далі».
    // Віддається лише після оформлення замовлення, а не в публічному каталозі.
    ownerEmail: owner,
    // Текст із шаблону, розбитий на частини: між ними сайт вставляє таблицю замовлення
    message: msg.parts,
    buyerMailSent: buyerMailSent,
    items: items.map(function (p) {
      var item = { id: p.id, title: p.title, price: p.price };
      if (p.price === 0 && /^https?:\/\//.test(p.file || '')) item.download = p.file;
      return item;
    }),
  };
}

// ───────────────────────── Лист і повідомлення покупцю ─────────────────────────

var TABLE_MARK_ = '{товари}';

var DEFAULT_BUYER_TEMPLATE_ =
  'Замовлення № {номер}\n' +
  'E-mail покупця: {email}\n' +
  'Телефон: {телефон}\n' +
  'Коментар: {коментар}\n\n' +
  '{товари}\n\n' +
  'РАЗОМ ДО СПЛАТИ: {сума}\n\n' +
  'Що треба зробити:\n' +
  '1. Перерахуйте потрібну суму ({сума}) на картку {картка} (отримувач: {отримувач}).\n' +
  '2. У відповіді на цей лист надішліть скриншот або квитанцію про оплату.\n\n' +
  'Після перевірки оплати я надішлю Вам на електронну пошту ваше замовлення.\n' +
  'Якщо виникнуть запитання — пишіть, із задоволенням допоможу.';

var DEFAULT_FREE_TEMPLATE_ =
  'Замовлення № {номер}\n' +
  'E-mail покупця: {email}\n\n' +
  '{товари}\n\n' +
  'Матеріали безкоштовні, оплачувати нічого не потрібно. Завантажити їх можна за посиланнями в таблиці.\n' +
  'Якщо виникнуть запитання — пишіть, із задоволенням допоможу.';

/**
 * Текст для покупця з шаблону на аркуші «Налаштування».
 * У шаблоні можна писати {номер}, {email}, {телефон}, {коментар}, {товари} (таблиця), {сума},
 * а також {будь-який_ключ} з аркуша «Налаштування», наприклад {картка}, {отримувач}, {банк}.
 */
function buyerMessage_(settings, o) {
  var free = o.total === 0;
  // Реквізити (лист_покупцю) показуємо лише тоді, коли в замовленні є платний товар.
  // Для повністю безкоштовного замовлення — лист_безкоштовно або типовий текст без оплати.
  var tpl = free ? (settings['лист_безкоштовно'] || DEFAULT_FREE_TEMPLATE_) : (settings['лист_покупцю'] || DEFAULT_BUYER_TEMPLATE_);
  var vars = {
    'номер': o.number,
    'email': o.email,
    'телефон': o.phone || '—',
    'коментар': o.comment || '—',
    'сума': money_(o.total, settings),
  };
  var fill = function (str) {
    return String(str).replace(/\{([^{}\n]{1,60})\}/g, function (all, name) {
      var key = norm_(name).replace(/ /g, '_');
      if (key === 'товари') return all;
      if (Object.prototype.hasOwnProperty.call(vars, key)) return vars[key];
      if (Object.prototype.hasOwnProperty.call(settings, key)) return settings[key];
      return all; // невідоме поле лишаємо як є, щоб помилку в шаблоні було видно
    });
  };
  var body = fill(tpl).replace(/\{\s*товари\s*\}/gi, TABLE_MARK_);
  var parts = body.split(TABLE_MARK_);

  // Текст для сайту: свій шаблон (текст_на_сайті) або той самий текст листа,
  // де «цей лист» замінено на «лист, який ми надіслали на …».
  var siteTpl = free ? settings['текст_на_сайті_безкоштовно'] : settings['текст_на_сайті'];
  var siteBody = siteTpl ? fill(siteTpl).replace(/\{\s*товари\s*\}/gi, TABLE_MARK_) : body;
  if (!siteTpl) {
    var mailRef = 'лист, який ми надіслали на ' + o.email;
    siteBody = siteBody
      .replace(/відповід[іь]\s+на\s+цей\s+лист(?=(\s*[.,;:!?)])?)/gi, function (m, punct) {
        return m.replace(/цей\s+лист/i, mailRef + (punct ? '' : ','));
      })
      .replace(/(в|у)\s+цьому\s+листі/gi, 'у листі, який ми надіслали на ' + o.email);
  }

  // Поля з фігурними дужками, яких немає на аркуші «Налаштування»
  var unknown = [];
  (tpl + '\n' + (siteTpl || '')).replace(/\{([^{}\n]{1,60})\}/g, function (all, name) {
    var key = norm_(name).replace(/ /g, '_');
    if (key !== 'товари' && !vars.hasOwnProperty(key) && !settings.hasOwnProperty(key) && unknown.indexOf(name) < 0) unknown.push(name);
    return all;
  });

  var fileText = function (p) {
    var auto = p.price === 0 && /^https?:\/\//.test(p.file || '');
    if (auto) return p.file;
    return p.price > 0 ? 'після оплати' : 'надішлемо листом';
  };
  var tableText = o.items.map(function (p, i) {
    return (i + 1) + '. ' + p.title + ' — ' + money_(p.price, settings) + ' — ' + fileText(p);
  }).join('\n');
  var tableHtml =
    '<table border="1" cellpadding="6" cellspacing="0" style="border-collapse:collapse">' +
    '<tr><th>№</th><th>Товар</th><th>Ціна</th><th>Файл для видачі</th></tr>' +
    o.items.map(function (p, i) {
      var f = fileText(p);
      return '<tr><td>' + (i + 1) + '</td><td>' + esc_(p.title) + '</td><td style="text-align:right;white-space:nowrap">' +
        esc_(money_(p.price, settings)) + '</td><td>' +
        (/^https?:\/\//.test(f) ? '<a href="' + esc_(f) + '">Завантажити</a>' : esc_(f)) + '</td></tr>';
    }).join('') + '</table>';

  var subjectTpl = settings['тема_листа'] || (settings['назва_магазину'] || 'Магазин') + ': замовлення № {номер}';
  return {
    subject: fill(subjectTpl).replace(/\{\s*товари\s*\}/gi, ''),
    text: parts.join(tableText),
    html: '<div style="font-size:15px;line-height:1.5">' +
      parts.map(function (t) { return esc_(t).replace(/\n/g, '<br>'); }).join(tableHtml) + '</div>',
    parts: siteBody.split(TABLE_MARK_),
    unknown: unknown,
    fromSheet: free || !!settings['лист_покупцю'],
  };
}

/**
 * ПЕРЕВІРКА ШАБЛОНУ. Відкрийте Apps Script, виберіть угорі функцію testBuyerMail і натисніть «Виконати».
 * На email_власника прийде приклад листа покупцю, а в «Журналі виконання» буде видно текст листа й сайту.
 */
function testBuyerMail() {
  var settings = readSettings_();
  var owner = String(settings['email_власника'] || '').trim();
  var items = readProducts_(true).filter(function (p) { return p.price > 0; }).slice(0, 2);
  if (!items.length) items = [{ id: 'test', title: 'Тестовий товар', price: 100, file: '' }];
  var total = 0;
  items.forEach(function (p) { total += p.price; });
  var msg = buyerMessage_(settings, { number: 'ТЕСТ-001', email: owner || 'buyer@example.com', phone: '', comment: '', items: items, total: total });
  Logger.log('Шаблон з таблиці: ' + (msg.fromSheet ? 'так' : 'НІ, ключ лист_покупцю не знайдено — використано типовий текст'));
  Logger.log('Ключі на аркуші «Налаштування»: ' + Object.keys(settings).join(', '));
  if (msg.unknown.length) Logger.log('УВАГА: у шаблоні є поля, яких немає на аркуші: {' + msg.unknown.join('}, {') + '}');
  Logger.log('───── ЛИСТ ─────\n' + msg.text);
  Logger.log('───── САЙТ ─────\n' + msg.parts.join('[таблиця]'));
  if (EMAIL_RE.test(owner)) {
    MailApp.sendEmail({ to: owner, subject: '[ТЕСТ] ' + msg.subject, body: msg.text, htmlBody: msg.html, name: settings['назва_магазину'] || 'Магазин' });
    Logger.log('Тестовий лист надіслано на ' + owner);
  }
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
      ? 'Що далі: покупець уже отримав реквізити (шаблон «лист_покупцю»). Коли він надішле скріншот оплати, надішліть товар на ' + o.email + '.'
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
      ? '<p>Що далі: покупець уже отримав реквізити (шаблон «лист_покупцю»). Коли він надішле скріншот оплати, натисніть «Відповісти» й надішліть товар.</p>'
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
  // Рядок із порожнім ключем, але із заповненим значенням, продовжує попереднє значення.
  // Так шаблон листа можна писати і в одній клітинці, і в кількох рядках стовпця B
  // (Google Таблиця розбиває вставлений багаторядковий текст на окремі рядки).
  var last = '';
  sheet.getDataRange().getDisplayValues().forEach(function (row) {
    var key = norm_(row[0]).replace(/ /g, '_');
    var val = row[1] == null ? '' : String(row[1]).replace(/\s+$/, '');
    if (key) {
      out[key] = val.trim();
      last = key;
    } else if (last && row.length > 1) {
      out[last] += '\n' + val;
    }
  });
  Object.keys(out).forEach(function (k) { out[k] = String(out[k]).replace(/\n+$/, ''); });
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
      // Мітки через кому або крапку з комою: «Новинка; 7 клас; Фізика»
      tags: String(get(row, 'badge') || '').split(/[,;\n]+/).map(function (x) { return x.trim(); }).filter(String),
      order: num_(get(row, 'order')),
      row: r + 1, // номер рядка: що нижче, то новіший товар
    };
    if (!isFinite(p.order)) delete p.order;
    if (!isFinite(p.oldPrice)) delete p.oldPrice;
    if (withPrivate) p.file = String(get(row, 'file') || '').trim();
    out.push(p);
  }
  // Спершу закріплені числом у «Порядок», далі від нових (нижніх рядків) до старих
  out.sort(function (a, b) {
    var ao = a.order !== undefined, bo = b.order !== undefined;
    if (ao && bo && a.order !== b.order) return a.order - b.order;
    if (ao !== bo) return ao ? -1 : 1;
    return b.row - a.row;
  });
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

// ───────────────────────── Лічильники завантажень ─────────────────────────

/**
 * Скільки разів замовляли кожен товар: { id: кількість }.
 * Рахується за стовпцем F аркуша «Замовлення». На сайт ідуть лише підсумкові числа
 * для товарів, які показуються в каталозі: ні покупці, ні замовлення не розкриваються.
 */
function downloadStats_() {
  var cache = CacheService.getScriptCache();
  var saved = cache.get(STATS_CACHE_KEY);
  if (saved) return JSON.parse(saved);

  var sheet = ss_().getSheetByName(TAB_ORDERS);
  var last = sheet ? sheet.getLastRow() : 0;
  var cells = last > 1
    ? sheet.getRange(2, ORDERS_ITEMS_COL, last - 1, 1).getDisplayValues().map(function (r) { return r[0]; })
    : [];
  var counts = countDownloads_(cells, readProducts_(false));
  try {
    cache.put(STATS_CACHE_KEY, JSON.stringify(counts), STATS_CACHE_SEC);
  } catch (err) { /* завеликий обсяг для кешу: рахуватимемо щоразу */ }
  return counts;
}

/** cells — вміст клітинок стовпця F, products — товари каталогу. */
function countDownloads_(cells, products) {
  var counts = {};
  var byTitle = {};
  products.forEach(function (p) {
    counts[p.id] = 0;
    var key = 't:' + norm_(p.title);
    (byTitle[key] = byTitle[key] || []).push(p);
  });
  cells.forEach(function (cell) {
    var seen = {}; // один товар в одному замовленні рахуємо один раз
    orderedItems_(cell, byTitle).forEach(function (item) {
      var same = byTitle['t:' + norm_(item.title)];
      if (!same) return; // товар перейменовано, приховано або видалено
      // Кілька товарів з однаковою назвою розрізняємо за ціною
      var p = same.filter(function (x) { return x.price === item.price; })[0] || same[0];
      if (seen['i:' + p.id]) return;
      seen['i:' + p.id] = true;
      counts[p.id]++;
    });
  });
  return counts;
}

/**
 * Розбирає клітинку виду «Назва (100 грн); Інша назва (безкоштовно)» на [{ title, price }].
 * Товар закінчується ціною в дужках, тож у самій назві можуть бути і дужки, і крапка з комою.
 * Рядки, вписані вручну без цін, діляться за крапкою з комою або новим рядком.
 */
function orderedItems_(cell, byTitle) {
  var out = [];
  var add = function (text, price) {
    text = text.trim();
    if (!text) return;
    if (byTitle['t:' + norm_(text)] || !/[;\n]/.test(text)) {
      out.push({ title: text, price: price });
      return;
    }
    text.split(/[;\n]+/).forEach(function (t) { out.push({ title: t.trim(), price: price }); });
  };
  var re = /\(\s*(безкоштовно|\d[\d\s]*(?:[.,]\d+)?)[^()\d;]*\)[ \t]*(?:;|\n|$)/gi;
  var text = String(cell == null ? '' : cell);
  var ends = [];
  var m;
  while ((m = re.exec(text))) {
    ends.push({ at: m.index, next: re.lastIndex, price: /^б/i.test(m[1]) ? 0 : num_(m[1]) });
  }
  ends.push({ at: text.length, next: text.length, price: NaN }); // залишок без ціни
  var from = 0;
  for (var i = 0; i < ends.length; i++) {
    // «(7 клас);» усередині назви схоже на ціну, тому шукаємо найдовший збіг із назвою з каталогу
    for (var j = ends.length - 1; j > i; j--) {
      if (byTitle['t:' + norm_(text.slice(from, ends[j].at))]) break;
    }
    i = j;
    add(text.slice(from, ends[i].at), ends[i].price);
    from = ends[i].next;
  }
  return out;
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
