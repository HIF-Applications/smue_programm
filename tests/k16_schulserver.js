// Testklassen für den Schulserver (Beta). Der Server wird je Seite nachgebildet, die Tests brauchen kein Netz.
const fs = require('fs'), path = require('path'), nc = require('crypto');
const C = require('../src/core.js');
const H = require('./hilfsmittel');
const { fall, klasse, basis, kontext, master, warte, pdfText, TMP } = H;

const URL_S = 'https://smue.test';
const HINWEIS = 'Nur zum Ausprobieren. Nicht für echte Tests mit Schülern verwenden.';
const ZU = 'Der Test ist am Schulserver nicht geöffnet.';
const fq = (i, o) => Object.assign({ id: 'q' + i, type: 'text', prompt: 'Frage ' + i, points: 1, accepted: ['ja'], distractors: [], caseSensitive: false, typo: false }, o);
const entwurf = mehr => basis(Object.assign({ bestaetigung: 'server', serverUrl: URL_S, questions: [fq(1), fq(2)] }, mehr || {}));
const zufall = () => Math.random().toString(36).slice(2);
const STICK = { art: 'smue-stick', v: 1, id: nc.randomBytes(16).toString('hex'), schluessel: nc.randomBytes(32).toString('hex'), name: 'Teststick' };

const paar = nc.generateKeyPairSync('ec', { namedCurve: 'P-256' });
const roh = paar.publicKey.export({ format: 'jwk' });
const JWK = { kty: roh.kty, crv: roh.crv, x: roh.x, y: roh.y }, KID = 'testkid0123456789';
const signiere = (text, key) => nc.sign('sha256', Buffer.from(text), { key: key || paar.privateKey, dsaEncoding: 'ieee-p1363' }).toString('base64url');
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type, Authorization', 'Access-Control-Allow-Methods': 'POST, GET, OPTIONS' };
const json = (r, status, d) => r.fulfill({ status, headers: CORS, contentType: 'application/json', body: JSON.stringify(d) });

/* Nachgebildeter Server. S.art: 'ok' | 'weg' | 500 | 'zu' (Zeitfenster) | 'bereits'; S.popup: 'nachricht' | 'still' | 'zu';
   S.status: bestätigt der Status-Abruf? S.fehler: verfälscht die Antwort ('signatur' | 'hash'); S.name: Login-Name */
function server(o) {
  const S = Object.assign({ art: 'ok', popup: 'nachricht', status: true, fehler: '', name: 'Lena Huber', staende: [], abgaben: [], abfragen: 0, antwort: null }, o || {});
  S.bestaetige = b => {
    const nutzlast = JSON.stringify({ v: 1, kid: KID, test: b.test, sitzung: b.sitzung, hash: S.fehler === 'hash' ? '0'.repeat(64) : b.nachricht_hash,
      abgegeben: b.abgegeben, bestaetigt: b.abgegeben + 5000, login: { sub: 's1', name: S.name, kennung: 'l.huber@schule.test' } });
    const fremd = S.fehler === 'signatur' ? nc.generateKeyPairSync('ec', { namedCurve: 'P-256' }).privateKey : undefined;
    return { nutzlast, signatur: signiere(nutzlast, fremd), kid: KID };
  };
  S.an = async ctx => {
    await ctx.route('**/api/v1/**', async r => {
      const q = r.request(), pfad = new URL(q.url()).pathname;
      if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: CORS });
      if (S.art === 'weg') return r.abort();
      if (pfad === '/api/v1/schluessel') return json(r, 200, { kid: KID, jwk: JWK });
      const body = q.method() === 'POST' ? JSON.parse(q.postData()) : null;
      if (S.art === 'zu' && body) { (pfad === '/api/v1/stand' ? S.staende : S.abgaben).push({ body }); return json(r, 403, { fehler: ZU }); }
      if (pfad === '/api/v1/stand') { S.staende.push({ body, auth: q.headers().authorization }); return json(r, 200, { ok: true, neu: true }); }
      if (pfad === '/api/v1/abgabe') {
        S.abgaben.push({ body, auth: q.headers().authorization });
        if (typeof S.art === 'number') return json(r, S.art, { fehler: 'kaputt' });
        S.antwort = S.bestaetige(body);
        if (S.art === 'bereits') return json(r, 409, Object.assign({ fehler: 'schon', bestaetigt: true }, S.antwort));
        return json(r, 200, { ticket: 'ticket-' + S.abgaben.length, bestaetigen_url: URL_S + '/abgabe/bestaetigen?ticket=ticket-' + S.abgaben.length });
      }
      if (pfad === '/api/v1/abgabe/status') { S.abfragen++; return json(r, 200, S.status && S.antwort ? Object.assign({ bestaetigt: true }, S.antwort) : { bestaetigt: false }); }
      return json(r, 404, { fehler: '?' });
    });
    await ctx.route('**/abgabe/bestaetigen**', r => {
      const ticket = new URL(r.request().url()).searchParams.get('ticket');
      const skript = S.popup === 'zu' ? 'window.close()' : S.popup === 'still' ? ''
        : 'window.opener.postMessage(' + JSON.stringify(Object.assign({ art: 'smue-server', ticket }, S.antwort)) + ", '*')";
      return r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><p>Anmeldung</p><script>' + skript + '</script>' });
    });
  };
  return S;
}

// Erzeugt im Lehrer-Programm; liefert die Downloads nach Namen
async function erzeugen(d, S, anzahl) {
  const ctx = await kontext(); S = S || server(); await S.an(ctx);
  const m = await master(ctx, d); const dl = []; m.on('download', x => dl.push(x)); await m.click('#knopf-erzeugen');
  for (let i = 0; i < 200 && dl.length < (anzahl || 3); i++) await warte(50);
  await warte(300);
  const dateien = [];
  for (const x of dl) { const f = path.join(TMP, zufall() + '-' + x.suggestedFilename()); await x.saveAs(f); dateien.push({ name: x.suggestedFilename(), f }); }
  const dialog = await m.textContent('#dialog').catch(() => ''), meldung = await m.textContent('#meldung').catch(() => '');
  await ctx.close();
  const nach = e => dateien.find(x => x.name.endsWith(e));
  return { dateien, dialog, meldung, f: (nach('.html') || {}).f, j: (nach('_Kontrolle.json') || {}).f, a: nach('.smue-server.json') };
}
const metaVon = f => JSON.parse(/<script[^>]*id="smu-meta"[^>]*>([\s\S]*?)<\/script>/.exec(fs.readFileSync(f, 'utf8'))[1]);
const liesJson = f => JSON.parse(fs.readFileSync(f, 'utf8'));

async function geraet(f, o) {
  const ctx = await kontext(), S = server(o);
  await S.an(ctx);
  await ctx.addInitScript(stick => {
    window.showOpenFilePicker = async () => [{ kind: 'file', name: 'x.smuestick', getFile: async () => new File([stick], 'x.smuestick') }];
    window.showSaveFilePicker = async o => ({ name: o.suggestedName, createWritable: async () => ({ write: async t => { window.__quittung = t; }, close: async () => {} }) });
  }, JSON.stringify(STICK));
  const s = await H.schueler(ctx, f);
  const g = { ctx, S, s, pdfs: [] };
  s.on('download', d => g.pdfs.push(d));
  return g;
}
async function abgeben(s) {
  await s.fill('section[data-nr="1"] input', 'ja');
  await s.locator('.leiste button').click(); await s.click('#jetzt-abgeben');
}
async function pdfVon(g) {
  for (let i = 0; i < 200 && !g.pdfs.length; i++) await warte(50);
  if (!g.pdfs.length) throw new Error('kein PDF');
  const f = path.join(TMP, zufall() + '.pdf'); await g.pdfs[0].saveAs(f); return f;
}
async function bestaetigen(g) { await g.s.click('#server-bestaetigen'); return pdfVon(g); }
const lies = f => new Uint8Array(fs.readFileSync(f));
function neuSigniert(bytes, P, secret) {
  const p = C.pruefStelle(bytes), a = p.payloadAt - 'SMUPRUEF1:'.length, ende = p.end + ':SMUENDE'.length;
  const b64 = C.b64Text(JSON.stringify(P)), block = Buffer.from(C.pruefBlock(b64, C.hmac(secret, b64)), 'latin1');
  return C.siegeln(new Uint8Array(Buffer.concat([Buffer.from(bytes.slice(0, a)), block, Buffer.from(bytes.slice(ende))])), secret);
}
async function pruefe(bytes, K) { return C.pruefen(bytes, K, await C.serverPruefen(C.pruefDaten(bytes), K)); }
async function statusNach(g, muster) {
  await g.s.waitForFunction(m => new RegExp(m).test(document.getElementById('server-status').textContent), muster, { timeout: 15000 });
  return g.s.textContent('#server-status');
}
// Prüfen im Lehrer-Programm: Status und Text der ersten Zeile
async function imProgramm(j, pdf) {
  const ctx = await kontext(), p = await master(ctx, basis()); await p.click('#knopf-pruefen');
  await p.setInputFiles('#datei-kontrolle', j);
  await p.waitForFunction(() => /^Geladen/.test(document.getElementById('pruef-kontrolle').textContent), null, { timeout: 15000 });
  await p.setInputFiles('#datei-abgaben', pdf);
  await p.waitForSelector('#pruef-liste tbody tr', { timeout: 5000 });
  const r = { status: await p.textContent('#pruef-liste tbody tr .status'), text: await p.textContent('#pruef-liste tbody tr') };
  await ctx.close(); return r;
}

module.exports = async function () {
  klasse('V1 Schulserver im Lehrer-Programm');
  await fall('ÄK-V01', 'Einstellung „Schulserver (Beta)“ mit Hinweis, Standard-Rückfall Lehrer-Code', 'true|true|true', async () => {
    const ctx = await kontext(), p = await master(ctx, basis({ bestaetigung: 'server' }));
    const r = [/Schulserver \(Beta\)/.test(await p.textContent('#bestaetigung')), (await p.textContent('#server-beta')).includes(HINWEIS), await p.isChecked('#server-rueckfall-code')].join('|');
    await ctx.close(); return r;
  });
  await fall('GW-V01', 'Adresse fehlt oder ist kein https: nichts wird erzeugt', 'true|true|0', async () => {
    const aus = []; let dl = 0;
    for (const url of ['', 'http://smue.test']) {
      const ctx = await kontext(), p = await master(ctx, entwurf({ serverUrl: url })); p.on('download', () => dl++);
      await p.click('#knopf-erzeugen'); aus.push(/Schulservers/.test(await p.textContent('#dialog'))); await ctx.close();
    }
    return aus.join('|') + '|' + dl;
  });
  await fall('ÄK-V02', 'Server nicht erreichbar: Meldung, keine Datei', '0|Der Schulserver ist nicht erreichbar. Ohne seinen Schlüssel lässt sich die Schüler-Datei nicht erzeugen.', async () => {
    const r = await erzeugen(entwurf(), server({ art: 'weg' }), 1); return r.dateien.length + '|' + r.meldung;
  });
  const T = await erzeugen(entwurf({ serverUrl: URL_S + '/' }));
  const K = liesJson(T.j), M = metaVon(T.f);
  await fall('ÄK-V03', 'Drei Dateien, Anmeldedatei genau im Format des Servers', '3|art,v,test,titel,klasse,minuten,token|smue-server-anmeldung|1|true|Grenztest|1A|10|true', async () => {
    const a = liesJson(T.a.f);
    return [T.dateien.length, Object.keys(a).join(), a.art, a.v, a.test === K.id && a.test === M.id, a.titel, a.klasse, a.minuten, /^[A-Za-z0-9_-]{43}$/.test(a.token)].join('|');
  });
  await fall('ÄK-V04', 'Schüler-Datei: URL ohne Schrägstrich, Token, Schlüssel, Rückfall; Kontrolldatei ohne Token', 'true|true|true|true|true|false', async () => {
    const a = liesJson(T.a.f);
    return [M.server.url === URL_S, M.server.token === a.token, M.server.jwk.x === JWK.x && M.server.kid === KID && M.server.rueckfall === 'code',
      !!M.lc.pruef && !!K.abgabecode, K.server.url === URL_S && K.server.jwk.y === JWK.y && K.server.kid === KID, JSON.stringify(K).includes(a.token)].join('|');
  });
  await fall('ÄK-V05', 'Dialog: Beta-Hinweis, Hochladen und Öffnen, Lehrer-Code', 'true|true|true|true', async () =>
    [T.dialog.includes(HINWEIS), T.dialog.includes('Lade die Server-Anmeldedatei in der Lehrer-Oberfläche des Schulservers hoch, bevor der Test beginnt.'), T.dialog.includes('Öffne den Test zu Beginn der Stunde in der Lehrer-Oberfläche des Schulservers.'), T.dialog.includes(K.abgabecode)].join('|'));
  await fall('ÄK-V06', 'Vorschau ohne Server und ohne Bestätigung', '0|0|1', async () => {
    const ctx = await kontext(); let n = 0; await ctx.route('**/api/v1/**', r => { n++; r.abort(); });
    const p = await master(ctx, entwurf()); await p.click('#knopf-vorschau');
    const f = p.frameLocator('#vorschau iframe');
    await f.locator('#vorname').fill('A'); await f.locator('#nachname').fill('B'); await f.locator('button[type=submit]').click();
    await f.locator('section[data-nr="1"] input').fill('ja'); await f.locator('section[data-nr="2"] input').fill('ja');
    await f.locator('.leiste button').click(); await f.locator('#jetzt-abgeben').click();
    await f.locator('.ergebnis').waitFor({ timeout: 5000 });
    const r = n + '|' + await f.locator('#server-bestaetigen').count() + '|' + await f.locator('.ergebnis').count(); await ctx.close(); return r;
  });

  klasse('V2 Zwischenstände');
  await fall('ÄK-V07', 'Alle Fragen untereinander: Stand beim Wechsel, Body und Token stimmen, keine Dublette', '1|true|1|ja|1|2', async () => {
    const g = await geraet(T.f);
    await g.s.fill('section[data-nr="1"] input', 'ja'); await g.s.focus('section[data-nr="2"] input'); await warte(500);
    const x = g.S.staende[0], b = x.body;
    const gut = x.auth === 'Bearer ' + M.server.token && b.test === M.id && /^[A-Za-z0-9_-]{22}$/.test(b.sitzung) && b.vorname === 'Lena' && b.nachname === 'Huber' && b.klasse === '1A' && Array.isArray(b.daten.log) && b.daten.at > 0;
    await g.s.focus('section[data-nr="1"] input'); await g.s.focus('section[data-nr="2"] input'); await warte(500);
    const ohne = g.S.staende.length;
    await g.s.fill('section[data-nr="2"] input', 'nein'); await g.s.focus('section[data-nr="1"] input'); await warte(500);
    const r = [ohne, gut, b.frage, b.daten.answers.q1, 1, g.S.staende.length].join('|'); await g.ctx.close(); return r;
  });
  const einzeln = await erzeugen(entwurf({ single: true }));
  await fall('ÄK-V08', 'Eine Frage pro Seite: Stand beim Weitergehen', '1|1|ja', async () => {
    const g = await geraet(einzeln.f);
    await g.s.fill('section input[type=text]', 'ja'); await g.s.click('#weiter'); await g.s.click('#weiter'); await warte(500);
    const r = [g.S.staende.length, g.S.staende[0].body.frage, g.S.staende[0].body.daten.answers.q1].join('|'); await g.ctx.close(); return r;
  });

  klasse('V3 Abgabe bestätigen');
  let pdf, sitzung;
  await fall('ÄK-V09', 'Bestätigung per Nachricht aus dem Fenster: Ergebnis, PDF, Prüfdaten mit server', 'true|1|true|true|true', async () => {
    const g = await geraet(T.f, { status: false }); await abgeben(g.s);
    const vorher = await g.s.locator('.ergebnis').count();
    pdf = await bestaetigen(g);
    const P = C.pruefDaten(lies(pdf)), b = g.S.abgaben[0].body; sitzung = b.sitzung;
    const r = [vorher === 0, await g.s.locator('.ergebnis').count(), P.server.kid === KID && P.serverSitzung === b.sitzung && !P.serverRueckfall,
      b.nachricht_hash === C.sha256hex(C.serverNachricht(P)) && b.abgegeben === P.submittedAt && b.daten.answers.q1 === 'ja', /vom Schulserver/.test(pdfText(pdf))].join('|');
    await g.ctx.close(); return r;
  });
  await fall('ÄK-V10', 'Nur Nachfragen beim Server (keine Nachricht)', '1|true', async () => {
    const g = await geraet(T.f, { popup: 'still' }); await abgeben(g.s); await bestaetigen(g);
    const r = await g.s.locator('.ergebnis').count() + '|' + (g.S.abfragen > 0); await g.ctx.close(); return r;
  });
  await fall('ÄK-V11', 'Schon bestätigt (409 mit Signatur) wird übernommen', '1', async () => {
    const g = await geraet(T.f, { art: 'bereits' }); await abgeben(g.s); await bestaetigen(g);
    const r = String(await g.s.locator('.ergebnis').count()); await g.ctx.close(); return r;
  });
  for (const [id, fehler, titel] of [['ÄK-V12', 'signatur', 'Falsche Signatur'], ['ÄK-V13', 'hash', 'Falscher Fingerabdruck in der Nutzlast']]) {
    await fall(id, titel + ': Meldung, nichts übernommen, Rückfall angeboten', 'true|0|1|false', async () => {
      const g = await geraet(T.f, { fehler }); await abgeben(g.s); await g.s.click('#server-bestaetigen');
      const t = await statusNach(g, 'ungültig');
      const gemerkt = await g.s.evaluate(i => !!JSON.parse(localStorage['smue:' + i]).server, M.id);
      const r = [t.startsWith('Die Bestätigung vom Schulserver ist ungültig.'), await g.s.locator('.ergebnis').count(), await g.s.locator('#lehrer-code').count(), gemerkt].join('|');
      await g.ctx.close(); return r;
    });
  }
  await fall('ÄK-V14', 'Fenster ohne Ergebnis geschlossen: nach etwa 3 s der Rückfall', 'true|1', async () => {
    const g = await geraet(T.f, { popup: 'zu', status: false }); await abgeben(g.s); await g.s.click('#server-bestaetigen');
    const t = await statusNach(g, 'nicht erreichbar');
    const r = /mit dem Lehrer-Code/.test(t) + '|' + await g.s.locator('#lehrer-code').count(); await g.ctx.close(); return r;
  });
  let rueck;
  await fall('ÄK-V15', 'Server nicht erreichbar: Meldung, Neuladen bleibt, Lehrer-Code bestätigt', 'Der Schulserver ist nicht erreichbar. Ruf deine Lehrkraft: Sie bestätigt die Abgabe mit dem Lehrer-Code.|Nochmal mit Schulkonto versuchen|1|1|true', async () => {
    const g = await geraet(T.f); g.S.art = 'weg'; await abgeben(g.s); await g.s.click('#server-bestaetigen');
    const t = await statusNach(g, 'nicht erreichbar'), knopf = await g.s.textContent('#server-bestaetigen');
    await g.s.reload(); await g.s.waitForSelector('#lehrer-code');
    const nachLaden = await g.s.locator('#server-bestaetigen').count();
    await g.s.fill('#lehrer-code', K.abgabecode); await g.s.click('#code-bestaetigen');
    rueck = await pdfVon(g);
    const P = C.pruefDaten(lies(rueck));
    const r = [t, knopf, nachLaden, await g.s.locator('.ergebnis').count(), P.serverRueckfall === true && !P.server && P.log.some(e => e.kind === 'server')].join('|');
    await g.ctx.close(); return r;
  });
  await fall('ÄK-V16', 'Fehler 500, dann nochmal mit Schulkonto: bestätigt', '1|1', async () => {
    const g = await geraet(T.f, { art: 500 }); await abgeben(g.s); await g.s.click('#server-bestaetigen'); await statusNach(g, 'nicht erreichbar');
    g.S.art = 'ok'; await bestaetigen(g);
    const r = await g.s.locator('.ergebnis').count() + '|' + g.pdfs.length; await g.ctx.close(); return r;
  });
  const mitStick = await erzeugen(entwurf({ serverRueckfall: 'stick', stickId: STICK.id, stickPruef: C.stickPruefwert(STICK.schluessel) }));
  await fall('ÄK-V17', 'Rückfall USB-Stick: Meldung, Quittung, Prüfen mit Hinweis Rückfall', 'true|true|echt|true', async () => {
    const g = await geraet(mitStick.f, { art: 500 }); await abgeben(g.s); await g.s.click('#server-bestaetigen');
    const t = await statusNach(g, 'nicht erreichbar');
    await g.s.click('#stick-bestaetigen'); await g.s.click('#quittung-speichern');
    const f = await pdfVon(g), q = await g.s.evaluate(() => window.__quittung);
    const k = liesJson(mitStick.j); k.quittungen = [C.quittungLesen(q)];
    const p = await pruefe(lies(f), k);
    const r = [/mit ihrem USB-Stick/.test(t), !!metaVon(mitStick.f).stick && !metaVon(mitStick.f).lc, p.status, p.hinweise.includes('Rückfall: ohne Schulserver bestätigt.')].join('|');
    await g.ctx.close(); return r;
  });

  await fall('ÄK-V24', 'Test nicht geöffnet (403): Text des Servers, auch nach Neuladen, Rückfall nutzbar', 'true|true|1|true|true', async () => {
    const g = await geraet(T.f, { art: 'zu' });
    await g.s.fill('section[data-nr="1"] input', 'ja'); await g.s.focus('section[data-nr="2"] input'); await warte(500);
    await abgeben(g.s);
    const still = !(await g.s.textContent('body')).includes(ZU);
    await g.s.click('#server-bestaetigen');
    const soll = ZU + ' Ruf deine Lehrkraft: Sie bestätigt die Abgabe mit dem Lehrer-Code.';
    const erst = await statusNach(g, 'nicht geöffnet') === soll;
    await g.s.reload(); await g.s.waitForSelector('#lehrer-code');
    const geladen = await g.s.textContent('#server-status') === soll;
    await g.s.fill('#lehrer-code', K.abgabecode); await g.s.click('#code-bestaetigen'); await pdfVon(g);
    const r = [still, erst, await g.s.locator('.ergebnis').count(), geladen, g.S.staende.length > 0].join('|');
    await g.ctx.close(); return r;
  });

  klasse('V4 Abgaben prüfen');
  const b = () => lies(pdf);
  await fall('ÄK-V18', 'Gültige Signatur: echt, Anzeige mit Login', 'echt|true|false', async () => {
    const r = await imProgramm(T.j, pdf);
    return [r.status, /Vom Schulserver bestätigt um .+ als Lena Huber \(l\.huber@schule\.test\)/.test(r.text), /Rückfall|Angemeldet als/.test(r.text)].join('|');
  });
  await fall('ÄK-V19', 'Rückfall Lehrer-Code: echt mit Hinweis', 'echt|true', async () => {
    const r = await imProgramm(T.j, rueck); return r.status + '|' + (r.text.includes('Mit Lehrer-Code bestätigt um') && r.text.includes('Rückfall: ohne Schulserver bestätigt.'));
  });
  await fall('ÄK-V20', 'Anderer Name im Login: Hinweis, Status bleibt', 'echt|true', async () => {
    const g = await geraet(T.f, { name: 'Max Muster' }); g.S.bestaetigeAlt = g.S.bestaetige;
    g.S.bestaetige = x => { const a = g.S.bestaetigeAlt(x), n = JSON.parse(a.nutzlast); n.login.kennung = 'm.muster@schule.test'; const t = JSON.stringify(n); return { nutzlast: t, signatur: signiere(t), kid: KID }; };
    await abgeben(g.s); const f = await bestaetigen(g); await g.ctx.close();
    const p = await pruefe(lies(f), liesJson(T.j)); return p.status + '|' + p.hinweise.includes('Angemeldet als Max Muster, eingetragen ist Lena Huber.');
  });
  await fall('GW-V02', 'Namensvergleich wie im Server: Umlaute, Reihenfolge, zweiter Vorname', 'false|false|true', async () =>
    [C.nameWeichtAb('Jürgen', 'Groß', 'Gross Juergen Karl', ''), C.nameWeichtAb('Lena', 'Huber', '', 'lena.huber@x'), C.nameWeichtAb('Lena', 'Huber', 'Lena Maier', 'lena.maier@x')].join('|'));
  const falsch = 'veraendert|Die Bestätigung vom Schulserver passt nicht zu dieser Abgabe.';
  await fall('ÄK-V21', 'Antwort geändert und mit dem Schlüssel der Schüler-Datei neu signiert', falsch, async () => {
    const P = C.pruefDaten(b()); P.answers.q2 = 'ja'; P.shown = { earned: 2, max: 2, pct: 100 };
    const p = await pruefe(neuSigniert(b(), P, K.secret), liesJson(T.j)); return p.status + '|' + p.hinweise.join(' ');
  });
  await fall('GW-V03', 'Unverändert neu signiert: weiterhin echt', 'echt', async () => (await pruefe(neuSigniert(b(), C.pruefDaten(b()), K.secret), liesJson(T.j))).status);
  await fall('ÄK-V22', 'Signatur mit fremdem Schlüssel', falsch, async () => {
    const P = C.pruefDaten(b()); P.server.signatur = signiere(P.server.nutzlast, nc.generateKeyPairSync('ec', { namedCurve: 'P-256' }).privateKey);
    const p = await pruefe(neuSigniert(b(), P, K.secret), liesJson(T.j)); return p.status + '|' + p.hinweise.join(' ');
  });
  await fall('ÄK-V23', 'Bestätigung entfernt: verändert', 'veraendert|Die Abgabe wurde weder mit dem Schulserver noch als Rückfall mit dem Lehrer-Code bestätigt.', async () => {
    const P = C.pruefDaten(b()); delete P.server;
    const k = liesJson(T.j); k.lcSchluessel = await C.lcSchluessel(k.abgabecode, k.lcSalz, k.lcRunden);
    const p = await pruefe(neuSigniert(b(), P, K.secret), k); return p.status + '|' + p.hinweise.join(' ');
  });
};

if (require.main === module) (async () => { await H.start(); await module.exports(); await H.stop(); process.exit(H.ergebnisse.some(x => x.status !== 'bestanden') ? 1 : 0); })();
