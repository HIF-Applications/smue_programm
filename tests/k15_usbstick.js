// Testklassen für den USB-Stick: Die Lehrkraft bestätigt jede Abgabe mit ihrem Stick, die Quittung liegt auf dem Stick.
const fs = require('fs'), path = require('path');
const C = require('../src/core.js');
const H = require('./hilfsmittel');
const { fall, klasse, basis, kontext, master, warte, protokoll, TMP } = H;

const fq = (i, o) => Object.assign({ id: 'q' + i, type: 'text', prompt: 'Frage ' + i, points: 1, accepted: ['ja'], distractors: [], caseSensitive: false, typo: false }, o);
const entwurf = mehr => basis(Object.assign({ bestaetigung: 'stick', questions: [fq(1), fq(2)] }, mehr || {}));
const zufall = () => Math.random().toString(36).slice(2);
const neuerStick = () => ({ art: 'smue-stick', v: 1, id: require('crypto').randomBytes(16).toString('hex'), schluessel: require('crypto').randomBytes(32).toString('hex'), name: 'Teststick', erstellt: new Date().toISOString() });
const STICK = neuerStick(), FREMD = neuerStick();
const mitStick = (s, mehr) => entwurf(Object.assign({ stickId: s.id, stickPruef: C.stickPruefwert(s.schluessel), stickName: s.name }, mehr || {}));
const metaVon = f => JSON.parse(/<script[^>]*id="smu-meta"[^>]*>([\s\S]*?)<\/script>/.exec(fs.readFileSync(f, 'utf8'))[1]);

// Lehrer-Programm: Datei-Dialoge nachgebildet. Geschriebenes landet in p.geschrieben, gelesen wird p.oeffnet.
async function lehrer(ctx, d) {
  const p = await ctx.newPage(); p.geschrieben = []; p.oeffnet = ''; p.ordner = [];
  await p.exposeFunction('__schreibe', (name, text) => { p.geschrieben.push({ name, text }); });
  await p.exposeFunction('__oeffne', () => p.oeffnet);
  await p.exposeFunction('__ordner', () => p.ordner);
  await p.addInitScript(() => {
    window.showSaveFilePicker = async o => ({ name: o.suggestedName, kind: 'file', createWritable: async () => { let t = ''; return { write: async x => { t += x; }, close: async () => window.__schreibe(o.suggestedName, t) }; } });
    window.showOpenFilePicker = async () => { const t = await window.__oeffne(); return [{ kind: 'file', name: 'x.smuestick', getFile: async () => new File([t], 'x.smuestick') }]; };
    window.showDirectoryPicker = async () => {
      const liste = await window.__ordner();
      return { kind: 'directory', values: () => { let i = 0; return { next: async () => i < liste.length ? { done: false, value: { kind: 'file', name: liste[i].name, getFile: (n => async () => new File([liste[n].text], liste[n].name))(i++) } } : { done: true } }; } };
    };
  });
  await p.goto(H.MASTER);
  if (d) { await p.evaluate(x => localStorage.setItem('smue-master-entwurf', JSON.stringify(x)), d); await p.reload(); }
  return p;
}
const gemerkt = p => p.evaluate(() => JSON.parse(localStorage.getItem('smue-master-entwurf')));

async function beide(ctx, d) {
  const m = await master(ctx, d); const dl = []; m.on('download', x => dl.push(x)); await m.click('#knopf-erzeugen');
  for (let i = 0; i < 200 && dl.length < 2; i++) await warte(50);
  const f = path.join(TMP, zufall() + '.html'), j = f + '.json';
  await dl[0].saveAs(f); await dl[1].saveAs(j);
  const dialog = await m.textContent('#dialog').catch(() => '');
  await m.close();
  return { f, j, K: JSON.parse(fs.readFileSync(j, 'utf8')), dialog };
}

// Schüler-Gerät mit nachgebildeten Dialogen. g.stick = Inhalt der gewählten Datei (null = Abbruch), g.quittungen = Geschriebenes.
async function geraet(f, o) {
  o = o || {};
  const ctx = await kontext(), g = { ctx, stick: JSON.stringify(STICK), speichern: 'ok', quittungen: [], dialoge: [], pdfs: 0 };
  await ctx.exposeFunction('__stickLesen', () => g.stick);
  await ctx.exposeFunction('__dialog', () => g.speichern);
  await ctx.exposeFunction('__quittung', q => { g.quittungen.push(q); });
  await ctx.exposeFunction('__opt', x => { g.dialoge.push(x); });
  await ctx.addInitScript(ohne => {
    if (ohne) { window.showOpenFilePicker = undefined; window.showSaveFilePicker = undefined; return; }
    const abbruch = () => { throw new DOMException('abgebrochen', 'AbortError'); };
    let stickHandle = null;
    window.showOpenFilePicker = async o => {
      await window.__opt({ art: 'oeffnen', endung: Object.values(o.types[0].accept)[0][0] });
      const t = await window.__stickLesen(); if (t === null) abbruch();
      stickHandle = { kind: 'file', name: 'Smue-Lehrer-Stick.smuestick', getFile: async () => new File([t], 'Smue-Lehrer-Stick.smuestick') };
      return [stickHandle];
    };
    window.showSaveFilePicker = async o => {
      await window.__opt({ art: 'speichern', name: o.suggestedName, imStickOrdner: o.startIn === stickHandle && !!stickHandle, endung: Object.values(o.types[0].accept)[0][0] });
      const wie = await window.__dialog(); if (wie === 'abbruch') abbruch();
      return { kind: 'file', name: o.suggestedName, createWritable: async () => { if (wie === 'fehler') throw new DOMException('weg', 'NotFoundError'); let t = ''; return { write: async x => { t += x; }, close: async () => window.__quittung({ name: o.suggestedName, text: t }) }; } };
    };
    window.showDirectoryPicker = async () => { throw new Error('Die Schüler-Seite darf keinen Ordner verlangen'); };
  }, !!o.ohnePicker);
  g.s = await H.schueler(ctx, f, o.vor || 'Lena', o.nach || 'Huber');
  g.s.on('download', () => g.pdfs++);
  return g;
}
async function abgeben(s) {
  await s.fill('section[data-nr="1"] input', 'ja');
  await s.locator('.leiste button').click(); await s.click('#jetzt-abgeben');
}
async function bestaetigen(g) {
  await g.s.click('#stick-bestaetigen'); await g.s.waitForSelector('#quittung-speichern', { state: 'visible', timeout: 5000 });
  const dl = g.s.waitForEvent('download', { timeout: 15000 });
  await g.s.click('#quittung-speichern');
  const d = await dl; const f = path.join(TMP, zufall() + '.pdf'); await d.saveAs(f);
  return f;
}
const lies = f => new Uint8Array(fs.readFileSync(f));
function pruefdaten(bytes) {
  const p = C.pruefStelle(bytes); let t = '';
  for (let i = p.payloadAt; i < p.sigFileAt - 1; i++) t += String.fromCharCode(bytes[i]);
  return JSON.parse(C.textB64(t.slice(0, t.lastIndexOf(':'))));
}
function neuSigniert(bytes, P, secret) {
  const p = C.pruefStelle(bytes), a = p.payloadAt - 'SMUPRUEF1:'.length, ende = p.end + ':SMUENDE'.length;
  const b64 = C.b64Text(JSON.stringify(P)), block = Buffer.from(C.pruefBlock(b64, C.hmac(secret, b64)), 'latin1');
  return C.siegeln(new Uint8Array(Buffer.concat([Buffer.from(bytes.slice(0, a)), block, Buffer.from(bytes.slice(ende))])), secret);
}
const zurDatei = (name, text) => { const d = fs.mkdtempSync(path.join(TMP, 'q-')), f = path.join(d, name); fs.writeFileSync(f, text); return f; };

module.exports = async function () {
  const ctx = await kontext();

  klasse('S1 Stick im Lehrer-Programm einrichten');
  await fall('ÄK-S01', 'Ohne Stick wird keine Schüler-Datei erzeugt', 'true', async () => {
    const p = await lehrer(ctx, entwurf()); await p.click('#knopf-erzeugen');
    const t = await p.textContent('#dialog'); await p.close(); return String(t.includes('Richte zuerst einen USB-Stick ein.'));
  });
  await fall('ÄK-S02', 'Stick einrichten: Datei mit Kennung und Schlüssel', 'Smue-Lehrer-Stick.smuestick|smue-stick|1|32|64|true|true', async () => {
    const p = await lehrer(ctx, entwurf()); await p.click('#knopf-stick-neu'); await warte(300);
    const g = p.geschrieben[0], s = JSON.parse(g.text); await p.close();
    return [g.name, s.art, s.v, s.id.length, s.schluessel.length, !!s.name, !isNaN(Date.parse(s.erstellt))].join('|');
  });
  await fall('ÄK-S03', 'Der Entwurf merkt Kennung und Prüfwert, nie den Schlüssel, die Anzeige nennt den Stick', 'true|true|false|true', async () => {
    const p = await lehrer(ctx, entwurf()); await p.click('#knopf-stick-neu'); await p.waitForFunction(() => /^Stick:/.test(document.getElementById('stick-status').textContent));
    const s = JSON.parse(p.geschrieben[0].text), d = await gemerkt(p), alles = await p.evaluate(() => JSON.stringify(localStorage));
    const anzeige = await p.textContent('#stick-status'); await p.close();
    return [d.stickId === s.id, d.stickPruef === C.sha256hex('smue-stick:' + s.schluessel), alles.includes(s.schluessel), anzeige.includes(s.id.slice(0, 8))].join('|');
  });
  await fall('ÄK-S04', 'Vorhandenen Stick verwenden', 'true|false', async () => {
    const p = await lehrer(ctx, entwurf()); p.oeffnet = JSON.stringify(STICK); await p.click('#knopf-stick-waehlen'); await warte(300);
    const d = await gemerkt(p), alles = await p.evaluate(() => JSON.stringify(localStorage)); await p.close();
    return (d.stickId === STICK.id && d.stickPruef === C.stickPruefwert(STICK.schluessel)) + '|' + alles.includes(STICK.schluessel);
  });
  await fall('GW-S01', 'Falsche Datei als Stick: Meldung, nichts gemerkt', 'true|', async () => {
    const p = await lehrer(ctx, entwurf()); p.oeffnet = '{"art":"smue-kontrolle"}'; await p.click('#knopf-stick-waehlen'); await warte(300);
    const r = /keine Stick-Datei/.test(await p.textContent('#meldung')) + '|' + ((await gemerkt(p)).stickId || ''); await p.close(); return r;
  });
  await fall('ÄK-S05', 'Alter Entwurf mit lehrercode: true ist „Mit Lehrer-Code“', 'true', async () => {
    const d = basis({ lehrercode: true }); const p = await master(ctx, d); const r = await p.isChecked('#bestaetigung-code'); await p.close(); return String(r);
  });
  await fall('GW-S02', 'Entwurf ohne Angabe: keine Bestätigung', 'true', async () => {
    const p = await master(ctx, basis()); const r = await p.isChecked('#bestaetigung-keine'); await p.close(); return String(r);
  });
  await fall('ÄK-S06', 'Vorschau kommt ohne Bestätigung aus', '0|1', async () => {
    const p = await master(ctx, mitStick(STICK)); await p.click('#knopf-vorschau');
    const f = p.frameLocator('#vorschau iframe');
    await f.locator('#vorname').fill('A'); await f.locator('#nachname').fill('B'); await f.locator('button[type=submit]').click();
    await f.locator('.leiste button').click(); await f.locator('#jetzt-abgeben').click();
    await f.locator('.ergebnis').waitFor({ timeout: 5000 });
    const r = await f.locator('#stick-bestaetigen').count() + '|' + await f.locator('.ergebnis').count(); await p.close(); return r;
  });
  /* Ohne Klick öffnet sich kein Dialog. Die Optionen prüft der Browser vorher: Falsche Endungen ergäben TypeError. */
  await fall('GW-S03', 'Die Datei-Dialoge des Browsers nehmen die Dateiendungen an', 'false|false|TypeError', async () => {
    const p = await ctx.newPage(); await p.goto(H.MASTER);
    const r = await p.evaluate(async () => {
      const t = e => [{ description: 'x', accept: { 'application/octet-stream': [e] } }];
      const name = f => f().then(() => 'offen', x => x.name);
      return [await name(() => window.showOpenFilePicker({ types: t('.smuestick'), id: 'smue-stick' })) === 'TypeError',
        await name(() => window.showSaveFilePicker({ types: t('.smuequittung') })) === 'TypeError', await name(() => window.showSaveFilePicker({ types: t('ohnepunkt') }))].join('|');
    });
    await p.close(); return r;
  });

  const T = await beide(ctx, mitStick(STICK));

  klasse('S2 Schüler-Datei und Kontrolldatei');
  await fall('ÄK-S07', 'Schüler-Datei enthält den Schlüssel nicht, nur Kennung und Prüfwert', 'false|true|true|', async () => {
    const html = fs.readFileSync(T.f, 'utf8'), m = metaVon(T.f);
    return [html.includes(STICK.schluessel), m.stick.id === STICK.id, m.stick.pruef === C.stickPruefwert(STICK.schluessel), m.lc].join('|');
  });
  await fall('ÄK-S08', 'Kontrolldatei nennt nur die Kennung, der Dialog weist auf Chrome oder Edge hin', '{"id":"' + STICK.id + '"}|false||true', async () =>
    [JSON.stringify(T.K.stick), fs.readFileSync(T.j, 'utf8').includes(STICK.schluessel), T.K.abgabecode, /Chrome oder Edge/.test(T.dialog) && T.dialog.includes('Teststick')].join('|'));

  klasse('S3 Bestätigen am Schüler-Gerät');
  await fall('ÄK-S09', 'Nach dem Abgeben: Bestätigungsseite, kein Ergebnis, kein PDF, kein Eingabefeld', '1|false|0|0|0', async () => {
    const g = await geraet(T.f); await abgeben(g.s); await warte(1500);
    const r = [await g.s.locator('#stick-bestaetigen').count(), await g.s.locator('#quittung-speichern').isVisible(), await g.s.locator('.ergebnis').count(), g.pdfs, await g.s.locator('#bestaetigen input').count()].join('|');
    await g.ctx.close(); return r;
  });
  await fall('ÄK-S10', 'Falscher Stick: Meldung, Protokoll, kein Speichern-Knopf', 'Das ist nicht der Stick für diesen Test.|stick|false|0', async () => {
    const g = await geraet(T.f); await abgeben(g.s); g.stick = JSON.stringify(FREMD);
    await g.s.click('#stick-bestaetigen'); await g.s.waitForFunction(() => document.getElementById('stick-fehler').textContent);
    const log = await protokoll(g.s);
    const r = [await g.s.textContent('#stick-fehler'), log.filter(e => e.kind === 'stick').map(e => e.kind).join(), await g.s.locator('#quittung-speichern').isVisible(), await g.s.locator('.ergebnis').count()].join('|');
    await g.ctx.close(); return r;
  });
  await fall('GW-S04', 'Richtige Kennung, falscher Schlüssel: abgelehnt', 'Das ist nicht der Stick für diesen Test.', async () => {
    const g = await geraet(T.f); await abgeben(g.s); g.stick = JSON.stringify(Object.assign({}, STICK, { schluessel: FREMD.schluessel }));
    await g.s.click('#stick-bestaetigen'); await g.s.waitForFunction(() => document.getElementById('stick-fehler').textContent);
    const r = await g.s.textContent('#stick-fehler'); await g.ctx.close(); return r;
  });
  await fall('ÄK-S11', 'Beide Dialoge abgebrochen oder Schreiben gescheitert: bleibt auf der Seite', '|||Die Quittung konnte nicht gespeichert werden. Steckt der Stick noch?|0|0', async () => {
    const g = await geraet(T.f); await abgeben(g.s);
    g.stick = null; await g.s.click('#stick-bestaetigen'); await warte(300);
    const a = await g.s.textContent('#stick-fehler');
    g.stick = JSON.stringify(STICK); await g.s.click('#stick-bestaetigen'); await g.s.waitForSelector('#quittung-speichern', { state: 'visible' });
    g.speichern = 'abbruch'; await g.s.click('#quittung-speichern'); await warte(300);
    const b = await g.s.textContent('#stick-fehler');
    g.speichern = 'fehler'; await g.s.click('#quittung-speichern'); await warte(300);
    const c = await g.s.textContent('#stick-fehler');
    const r = [a, b, '', c, await g.s.locator('.ergebnis').count(), g.quittungen.length].join('|'); await g.ctx.close(); return r;
  });
  let pdf, quittung;
  await fall('ÄK-S12', 'Richtiger Stick: Quittung in den Stick-Ordner, dann Ergebnis und PDF', 'true|true|true|1|0', async () => {
    const g = await geraet(T.f); await abgeben(g.s); pdf = await bestaetigen(g);
    quittung = g.quittungen[0];
    const sp = g.dialoge.find(x => x.art === 'speichern');
    const r = [g.quittungen.length === 1, /^Huber_Lena_\d{6}\.smuequittung$/.test(sp.name), sp.imStickOrdner && sp.endung === '.smuequittung', await g.s.locator('.ergebnis').count(), await g.s.locator('#stick-bestaetigen').count()].join('|');
    const gespeichert = await g.s.evaluate(() => JSON.stringify(localStorage));
    if (gespeichert.includes(STICK.schluessel)) throw new Error('Schlüssel im Browser-Speicher');
    await g.ctx.close(); return r;
  });
  await fall('ÄK-S13', 'Quittung: Inhalt passt zu den Prüfdaten im PDF', 'true|true|true|true|true|true', async () => {
    const q = JSON.parse(quittung.text), P = pruefdaten(lies(pdf));
    return [q.art === 'smue-quittung' && q.v === 1 && q.stick === STICK.id && q.test === T.K.id,
      q.first === 'Lena' && q.last === 'Huber' && q.cls === P.cls && q.submittedAt === P.submittedAt,
      q.at >= q.submittedAt && P.stick.at === q.at && P.stick.id === STICK.id,
      q.hash === C.sha256hex(C.stickNachricht(P)) && q.hash === P.stick.hash,
      q.mac === C.hmac(STICK.schluessel, q.hash),
      !fs.readFileSync(pdf, 'latin1').includes(STICK.schluessel) && !JSON.stringify(P).includes(STICK.schluessel)].join('|');
  });
  await fall('ÄK-S14', 'Neu laden auf der Bestätigungsseite: bleibt dort', '1|0', async () => {
    const g = await geraet(T.f); await abgeben(g.s);
    await g.s.click('#stick-bestaetigen'); await g.s.waitForSelector('#quittung-speichern', { state: 'visible' });
    await g.s.reload(); await warte(300);
    const r = await g.s.locator('#stick-bestaetigen').count() + '|' + await g.s.locator('.ergebnis').count(); await g.ctx.close(); return r;
  });
  await fall('ÄK-S15', 'Zeit abgelaufen: automatisch abgegeben, dann Bestätigungsseite', '1|automatisch', async () => {
    const g = await geraet(T.f); await g.s.evaluate(() => window.__uhr(11 * 60000));
    await g.s.waitForSelector('#stick-bestaetigen', { timeout: 5000 });
    const r = '1|' + (/automatisch/.test(await g.s.textContent('#bestaetigen')) ? 'automatisch' : 'nein'); await g.ctx.close(); return r;
  });
  await fall('ÄK-S16', 'Ohne Datei-Dialoge (Firefox): Hinweis, kein Weiterkommen', 'Bestätigen mit USB-Stick geht nur in Chrome oder Edge.|0|0', async () => {
    const g = await geraet(T.f, { ohnePicker: true }); await abgeben(g.s); await warte(500);
    const r = [await g.s.textContent('#stick-fehler'), await g.s.locator('#stick-bestaetigen').count(), await g.s.locator('.ergebnis').count()].join('|'); await g.ctx.close(); return r;
  });

  klasse('S4 Abgaben prüfen');
  const Q = JSON.parse(quittung.text);
  const mit = q => Object.assign(JSON.parse(JSON.stringify(T.K)), { quittungen: q });
  const urteil = (bytes, K) => { const r = C.pruefen(bytes, K); return r.status + '|' + r.hinweise.join(' '); };
  await fall('ÄK-S17', 'Mit Quittung: echt und bestätigt, auch wenn sie doppelt vorliegt', 'echt||true', async () => {
    const r = C.pruefen(lies(pdf), mit([Q, Q])); return r.status + '|' + r.hinweise.join(' ') + '|' + (r.bestaetigt === Q.at);
  });
  await fall('ÄK-S18', 'Ohne geladene Quittungen: nicht als echt, Hinweis, nicht bestätigt', 'unbestaetigt|Quittungen vom Stick laden, um die Bestätigung zu prüfen.|undefined', async () => {
    const r = C.pruefen(lies(pdf), mit(undefined)); return r.status + '|' + r.hinweise.join(' ') + '|' + r.bestaetigt;
  });
  await fall('ÄK-S19', 'Quittung fehlt: verändert', 'veraendert|Keine Quittung auf dem Stick: Die Abgabe wurde nicht vor Ort bestätigt.', async () =>
    urteil(lies(pdf), mit([Object.assign({}, Q, { hash: '0'.repeat(64) })])));
  const geaendert = fn => { const b = lies(pdf), P = pruefdaten(b); fn(P); return neuSigniert(b, P, T.K.secret); };
  const faelschen = P => { P.answers.q2 = 'ja'; P.shown.earned = 2; P.shown.pct = 100; };
  await fall('ÄK-S20', 'Antwort geändert und neu signiert: verändert', 'veraendert|Die Bestätigung passt nicht zu dieser Abgabe.', async () =>
    urteil(geaendert(faelschen), mit([Q])));
  await fall('ÄK-S21', 'Antwort und Fingerabdruck geändert: die Quittung fehlt', 'veraendert|Keine Quittung auf dem Stick: Die Abgabe wurde nicht vor Ort bestätigt.', async () =>
    urteil(geaendert(P => { faelschen(P); P.stick.hash = C.sha256hex(C.stickNachricht(P)); }), mit([Q])));
  await fall('ÄK-S22', 'Bestätigung entfernt: verändert', 'veraendert|Die Abgabe wurde nicht mit dem USB-Stick bestätigt.', async () =>
    urteil(geaendert(P => { delete P.stick; }), mit([Q])));
  await fall('GW-S05', 'Bestätigung vor der Abgabe: verändert', 'veraendert|Die Bestätigung liegt vor der Abgabe.', async () => {
    let q; const b = geaendert(P => { P.stick.at = P.submittedAt - 1; P.stick.hash = C.sha256hex(C.stickNachricht(P)); q = Object.assign({}, Q, { hash: P.stick.hash }); });
    return urteil(b, mit([q]));
  });
  await fall('ÄK-S23', 'Im Lehrer-Programm: erst Hinweis, nach dem Laden der Quittungen bestätigt, Quittung ohne PDF gelistet', 'true|echt|Mit USB-Stick bestätigt um |1|true|0', async () => {
    const p = await master(ctx, basis()); await p.click('#knopf-pruefen');
    await p.setInputFiles('#datei-kontrolle', T.j);
    await p.waitForFunction(() => /^Geladen/.test(document.getElementById('pruef-kontrolle').textContent));
    await p.setInputFiles('#datei-abgaben', pdf);
    await p.waitForSelector('#pruef-liste tbody tr', { timeout: 5000 });
    const vorher = /Quittungen vom Stick laden/.test(await p.textContent('#pruef-liste tbody tr'));
    const fehlt = Object.assign({}, Q, { first: 'Max', last: 'Muster', hash: 'a'.repeat(64) }), anderer = Object.assign({}, Q, { test: 'x', hash: 'b'.repeat(64) });
    await p.setInputFiles('#datei-quittungen', [zurDatei('a.smuequittung', quittung.text), zurDatei('b.smuequittung', JSON.stringify(fehlt)), zurDatei('c.smuequittung', JSON.stringify(anderer))]);
    await p.waitForSelector('#pruef-liste .bestaetigt', { timeout: 5000 });
    const li = p.locator('#quittungen-ohne-pdf li');
    const r = [vorher, await p.textContent('#pruef-liste tbody tr .status'), (await p.textContent('#pruef-liste tbody tr .bestaetigt')).slice(0, 27),
      await li.count(), /Quittung ohne PDF: Max Muster/.test(await li.first().textContent()), /Quittungen vom Stick laden, um/.test(await p.textContent('#pruef-liste tbody tr')) ? 1 : 0].join('|');
    await p.close(); return r;
  });
  await fall('ÄK-S24', 'Stick-Ordner wählen: alle Quittungen darin werden gelesen', 'echt|1|2 Quittungen geladen.', async () => {
    const p = await lehrer(ctx, basis()); await p.click('#knopf-pruefen');
    await p.setInputFiles('#datei-kontrolle', T.j);
    await p.waitForFunction(() => /^Geladen/.test(document.getElementById('pruef-kontrolle').textContent));
    p.ordner = [quittung, { name: 'x.smuequittung', text: JSON.stringify(Object.assign({}, Q, { hash: 'c'.repeat(64) })) }, { name: 'Smue-Lehrer-Stick.smuestick', text: JSON.stringify(STICK) }];
    await p.click('#knopf-quittungen-ordner'); await p.waitForFunction(() => /geladen\.$/.test(document.getElementById('pruef-quittungen').textContent));
    await p.setInputFiles('#datei-abgaben', pdf);
    await p.waitForSelector('#pruef-liste .bestaetigt', { timeout: 5000 });
    const r = [await p.textContent('#pruef-liste tbody tr .status'), await p.locator('#quittungen-ohne-pdf li').count(), await p.textContent('#pruef-quittungen')].join('|');
    await p.close(); return r;
  });
  await ctx.close();
};

if (require.main === module) (async () => { await H.start(); await module.exports(); await H.stop(); })();
