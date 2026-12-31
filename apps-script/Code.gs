/**
 * RSVP backend for the wedding website (Google Apps Script bound to the "RSVP Mariage" Google Sheet).
 *
 * Setup: see apps-script/README.md
 */

var CONFIG = {
  SITE_URL: 'https://REPLACE-WITH-SITE-URL',
  SENDER_NAME: 'Valentine & Jean-Baptiste',
  SUBJECT: 'Votre réponse à notre mariage',
  REPLY_TO: '', // optional: address where guests' replies should go
  NOTIFY: '',   // optional: address notified of every new response
  DEADLINE: '2027-03-30T23:59:59+02:00',
  RESPONSES_SHEET: 'Réponses',
  SUMMARY_SHEET: 'Synthèse'
};

var HEADERS = [
  'Date', 'Prénom', 'Nom', 'E-mail', 'Adresse', 'Adultes', 'Enfants', 'Bébés', 'Total personnes',
  'Présent', 'Verre d’accueil', 'Cérémonie', 'Vin d’honneur', 'Dîner', 'Brunch',
  'Logement sur place', 'Besoins logement', 'Menu enfant', 'Allergies / régime', 'Chanson'
];

/** Run once from the editor: creates the sheets, headers and the live summary. */
function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(CONFIG.RESPONSES_SHEET) || ss.insertSheet(CONFIG.RESPONSES_SHEET);
  sh.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]).setFontWeight('bold').setBackground('#f2e8d6');
  sh.setFrozenRows(1);

  var sum = ss.getSheetByName(CONFIG.SUMMARY_SHEET) || ss.insertSheet(CONFIG.SUMMARY_SHEET);
  sum.clear();
  var R = "'" + CONFIG.RESPONSES_SHEET + "'!";
  var rows = [
    ['Réponses reçues (foyers)', '=COUNTA(' + R + 'A2:A)'],
    ['Foyers présents', '=COUNTIF(' + R + 'J2:J,"Oui")'],
    ['Foyers absents', '=COUNTIF(' + R + 'J2:J,"Non")'],
    ['Personnes présentes', '=SUMIFS(' + R + 'I2:I,' + R + 'J2:J,"Oui")'],
    ['dont adultes', '=SUMIFS(' + R + 'F2:F,' + R + 'J2:J,"Oui")'],
    ['dont enfants', '=SUMIFS(' + R + 'G2:G,' + R + 'J2:J,"Oui")'],
    ['dont bébés', '=SUMIFS(' + R + 'H2:H,' + R + 'J2:J,"Oui")'],
    ['', ''],
    ['Verre d’accueil (vendredi)', '=SUMIFS(' + R + 'I2:I,' + R + 'K2:K,"Oui")'],
    ['Cérémonie', '=SUMIFS(' + R + 'I2:I,' + R + 'L2:L,"Oui")'],
    ['Vin d’honneur', '=SUMIFS(' + R + 'I2:I,' + R + 'M2:M,"Oui")'],
    ['Dîner', '=SUMIFS(' + R + 'I2:I,' + R + 'N2:N,"Oui")'],
    ['Brunch (dimanche)', '=SUMIFS(' + R + 'I2:I,' + R + 'O2:O,"Oui")'],
    ['', ''],
    ['Personnes logées sur place', '=SUMIFS(' + R + 'I2:I,' + R + 'P2:P,"Oui")'],
    ['Foyers avec menu enfant', '=COUNTIF(' + R + 'R2:R,"Oui")']
  ];
  sum.getRange(1, 1, rows.length, 2).setFormulas(rows);
  sum.getRange(1, 1, rows.length, 1).setFontWeight('bold');
  sum.setColumnWidth(1, 260);
}

function doGet() {
  return json_({ ok: true });
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    var d = JSON.parse(e.postData.contents);

    if (d.website) return json_({ ok: true }); // honeypot: pretend success
    if (new Date() > new Date(CONFIG.DEADLINE)) return json_({ ok: false, error: 'deadline' });

    var r = clean_(d);
    if (!r) return json_({ ok: false, error: 'invalid' });

    var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(CONFIG.RESPONSES_SHEET);
    sh.appendRow([
      new Date(), r.firstName, r.lastName, r.email, r.address, r.adults, r.children, r.babies,
      r.adults + r.children + r.babies, r.present, r.welcome, r.ceremony, r.vin, r.dinner, r.brunch,
      r.lodging, r.needs, r.childMenu, r.allergies, r.song
    ].map(safeCell_));

    try { sendConfirmation_(r); } catch (mailErr) { console.error('mail failed', mailErr); }
    if (CONFIG.NOTIFY) {
      try {
        MailApp.sendEmail(CONFIG.NOTIFY, 'Nouvelle réponse RSVP : ' + r.firstName + ' ' + r.lastName,
          r.present + ' · ' + (r.adults + r.children + r.babies) + ' personne(s)');
      } catch (notifyErr) { console.error('notify failed', notifyErr); }
    }
    return json_({ ok: true });
  } catch (err) {
    console.error(err);
    return json_({ ok: false, error: 'server' });
  } finally {
    lock.releaseLock();
  }
}

function clean_(d) {
  var s = function (v, max) { return String(v == null ? '' : v).trim().slice(0, max); };
  var n = function (v, min) { var x = parseInt(v, 10); return isNaN(x) ? min : Math.min(Math.max(x, min), 20); };
  var yn = function (v) { return v === 'Oui' ? 'Oui' : 'Non'; };
  var r = {
    firstName: s(d.firstName, 80), lastName: s(d.lastName, 80), email: s(d.email, 160), address: s(d.address, 300),
    adults: n(d.adults, 0), children: n(d.children, 0), babies: n(d.babies, 0),
    present: yn(d.present), welcome: yn(d.welcome), ceremony: yn(d.ceremony), vin: yn(d.vin),
    dinner: yn(d.dinner), brunch: yn(d.brunch), lodging: yn(d.lodging), needs: s(d.needs, 500),
    childMenu: yn(d.childMenu), allergies: s(d.allergies, 600), song: s(d.song, 200)
  };
  if (!r.firstName || !r.lastName || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.email)) return null;
  if (r.adults + r.children + r.babies < 1) return null;
  if (r.present === 'Non') {
    r.welcome = r.ceremony = r.vin = r.dinner = r.brunch = r.lodging = r.childMenu = 'Non';
    r.needs = r.allergies = r.song = '';
  }
  return r;
}

// stop spreadsheet formula injection from guest-provided text
function safeCell_(v) {
  return typeof v === 'string' && /^[=+\-@]/.test(v) ? "'" + v : v;
}

function esc_(v) {
  return String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function sendConfirmation_(r) {
  var present = r.present === 'Oui';
  var people = r.adults + ' adulte(s)' + (r.children ? ', ' + r.children + ' enfant(s)' : '') + (r.babies ? ', ' + r.babies + ' bébé(s)' : '');
  var evts = [['welcome', 'Verre d’accueil, vendredi dès 18h'], ['ceremony', 'Cérémonie à la Mairie, samedi 15h (à confirmer)'],
    ['vin', 'Vin d’honneur, samedi 17h (à confirmer)'], ['dinner', 'Dîner, samedi 20h30'], ['brunch', 'Brunch, dimanche de 10h à 14h']];
  var chosen = evts.filter(function (e) { return r[e[0]] === 'Oui'; }).map(function (e) { return '<li>' + e[1] + '</li>'; }).join('');

  var recap = '<p><b>Votre réponse :</b> ' + esc_(r.firstName) + ' ' + esc_(r.lastName) + ' · ' + people + '</p>';
  if (present) {
    recap += '<p><b>Vous serez présents à :</b></p><ul>' + (chosen || '<li>—</li>') + '</ul>' +
      '<p><b>Logement sur place :</b> ' + r.lodging + (r.needs ? ' (' + esc_(r.needs) + ')' : '') + '</p>' +
      (r.childMenu === 'Oui' ? '<p><b>Menu enfant :</b> oui</p>' : '') +
      (r.allergies ? '<p><b>Allergies / régime :</b> ' + esc_(r.allergies) + '</p>' : '') +
      (r.song ? '<p><b>Votre chanson :</b> ' + esc_(r.song) + '</p>' : '');
  } else {
    recap += '<p>Nous sommes désolés de ne pas vous compter parmi nous, et merci de nous avoir répondu.</p>';
  }

  var html = '<div style="font-family:Georgia,serif;color:#16285f;max-width:560px;margin:auto;background:#fbf6ec;padding:32px;border-radius:16px">' +
    '<p style="letter-spacing:.3em;text-transform:uppercase;font-size:12px;text-align:center;color:#6f7a55">Nous nous marions</p>' +
    '<h1 style="font-weight:500;text-align:center;font-size:34px;line-height:1.1;margin:10px 0">Valentine &amp; Jean-Baptiste</h1>' +
    '<p style="text-align:center;font-style:italic;font-size:20px;margin:0 0 24px">24 · 25 · 26 septembre 2027 · Marseille</p>' +
    '<p>Merci pour votre réponse, elle est bien enregistrée.</p>' + recap +
    '<hr style="border:0;border-top:1px solid #d9c9a8;margin:24px 0">' +
    '<p><b>Le programme du week-end</b></p>' +
    '<p><b>Vendredi</b> · dès 18h, accueil et dîner au château du Bois Luzy<br>' +
    '<b>Samedi</b> · cérémonie à la Mairie (15h, à confirmer), vin d’honneur (17h, à confirmer), dîner à 20h30, soirée jusqu’à 2h<br>' +
    '<b>Dimanche</b> · brunch de 10h à 14h</p>' +
    '<p style="text-align:center;margin-top:24px"><a href="' + CONFIG.SITE_URL + '" style="background:#1f3a8a;color:#fff;padding:12px 26px;border-radius:999px;text-decoration:none;font-family:Arial,sans-serif;font-size:13px;letter-spacing:.1em">VOIR LE SITE</a></p>' +
    '<p style="text-align:center;font-size:13px;color:#4b5a8f;margin-top:24px">Un changement ? Répondez simplement à cet e-mail.</p></div>';

  var opts = { to: r.email, subject: CONFIG.SUBJECT, htmlBody: html, name: CONFIG.SENDER_NAME };
  if (CONFIG.REPLY_TO) opts.replyTo = CONFIG.REPLY_TO;
  MailApp.sendEmail(opts);
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
