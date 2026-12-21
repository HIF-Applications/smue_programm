// Testklasse für den Abgabe-Code: Die Lehrkraft bestätigt jede Abgabe am Platz, der Code ist der Signaturschlüssel
const fs = require('fs'), path = require('path'), nc = require('crypto');
const C = require('../src/core.js');
const H = require('./hilfsmittel');
const { fall, klasse, basis, kontext, master, schueler, warte, TMP } = H;
const fq = o => Object.assign({ id: 'q1', type: 'text', prompt: 'Frage', points: 1, accepted: ['a'], distractors: [], caseSensitive: false, typo: false }, o);
const ref = (code, salt, n) => nc.pbkdf2Sync(C.codeNorm(code), Buffer.from(salt, 'hex'), n, 32, 'sha256').toString('hex');
const CODE = 'K7MQ-4TXR';
const mitCode = mehr => basis(Object.assign({ abgabeAn: true, abgabeCode: CODE, questions: [fq()] }, mehr || {}));

// Erzeugt Test und Kontrolldatei
async function paar(ctx, entwurf) {
  const m = await master(ctx, entwurf); const dl = [];
  m.on('download', d => dl.push(d));
  await m.click('#knopf-erzeugen');
  for (let i = 0; i < 100 && dl.length < 2; i++) await warte(50);
  const html = path.join(TMP, Math.random().toString(36).slice(2) + '.html'), json = html.replace('.html', '.json');
  await dl[0].saveAs(html); await dl[1].saveAs(json);
  const dialog = await m.locator('#dialog').textContent().catch(() => '');
  await m.close();
  return { html, json, k: JSON.parse(fs.readFileSync(json, 'utf8')), dialog };
}
const meta = html => JSON.parse(/<script type="application\/json" id="smu-meta">([\s\S]*?)<\/script>/.exec(fs.readFileSync(html, 'utf8'))[1]);
// Schüler startet, antwortet, gibt ab; liefert Seite und Kontext (eigenes Profil je Abgabe)
async function abgegeben(a) {
  const c = await kontext(); const s = await schueler(c, a.html); await s.fill('#a-q1', 'a');
  await s.locator('.leiste button').click(); await s.click('#jetzt-abgeben'); await warte(400);
  s.ctx = c; return s;
}
async function bestaetigen(s, code) {
  const dl = s.waitForEvent('download', { timeout: 15000 }).catch(() => null);
  await s.fill('#abgabe-code', code); await s.click('#abgabe-ok');
  const d = await dl; if (!d) return null;
  const f = path.join(TMP, Math.random().toString(36).slice(2) + '.pdf'); await d.saveAs(f); return f;
}
const pruef = (pdf, k) => C.pruefen(new Uint8Array(fs.readFileSync(pdf)), k);

module.exports = async function () {
  klasse('AC1 Abgabe-Code und Schlüssel');
  await fall('ÄK-AC01', '100 Codes: Form XXXX-XXXX, nur Zeichen ohne I, L, O, 0, 1', 'true', async () => {
    const r = Array.from({ length: 100 }, () => C.abgabeCodeNeu());
    return String(r.every(c => /^[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}$/.test(c)) && new Set(r).size === 100);
  });
  await fall('ÄK-AC02', 'Schlüssel gleich PBKDF2-SHA256 von Node (600 000 Runden)', 'true', async () => {
    const salt = nc.randomBytes(16).toString('hex'); return String(await C.abgabeSchluessel(CODE, salt, C.ABGABE_RUNDEN) === ref(CODE, salt, C.ABGABE_RUNDEN));
  });
  await fall('ÄK-AC03', 'Ersatz ohne Browser-Krypto rechnet gleich', 'true', async () => {
    const salt = nc.randomBytes(16).toString('hex'); return String(C.hex(C.pbkdf2Js(C.utf8('ABCDEFGH'), Buffer.from(salt, 'hex'), 3000)) === ref('ABCDEFGH', salt, 3000));
  });
  await fall('GW-AC01', 'Klein, ohne Bindestrich, mit Leerzeichen: gleicher Schlüssel', 'true', async () => {
    const salt = '00'.repeat(16); const a = await C.abgabeSchluessel(CODE, salt, 1000), b = await C.abgabeSchluessel(' k7mq 4txr ', salt, 1000); return String(a === b);
  });
  await fall('ÄK-AC04', 'Eingabe dauert in der Lehrer-Rolle unter 2 s (Browser-Krypto)', 'true', async () => {
    const t = Date.now(); await C.abgabeSchluessel(CODE, '11'.repeat(16), C.ABGABE_RUNDEN); return String(Date.now() - t < 2000);
  });

  const ctx = await kontext();
  klasse('AC2 Einstellung im Master');
  await fall('ÄK-AC05', 'Einschalten erzeugt einen Code, er bleibt nach Neuladen', 'true|true', async () => {
    const p = await master(ctx, basis()); await p.check('#abgabe-an'); const c = await p.textContent('#abgabe-code-anzeige');
    await p.reload(); await warte(100); const c2 = await p.textContent('#abgabe-code-anzeige'); await p.close();
    return [/^[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(c), c === c2].join('|');
  });
  await fall('ÄK-AC06', '„Neuer Code“ ersetzt den Code', 'true', async () => {
    const p = await master(ctx, mitCode()); await p.click('#abgabe-code-neu'); const c = await p.textContent('#abgabe-code-anzeige'); await p.close(); return String(c !== CODE);
  });
  await fall('ÄK-AC07', 'Standard: Option aus', 'false', async () => { const p = await master(ctx, basis()); const r = await p.isChecked('#abgabe-an'); await p.close(); return String(r); });
  const a = await paar(ctx, mitCode());
  await fall('ÄK-AC08', 'Code steht nicht in der Schüler-Datei, auch kein Signaturschlüssel', 'true', async () => {
    const t = fs.readFileSync(a.html, 'utf8'); const m = meta(a.html);
    const data = C.unseal(/id="smu-data"[^>]*>([\s\S]*?)<\/script>/.exec(t)[1].trim(), m.id, '');
    return String(!t.includes(CODE) && !t.includes('K7MQ4TXR') && !t.includes(a.k.secret) && data.secret === '' && m.abgabe.runden === 600000);
  });
  await fall('ÄK-AC09', 'Kontrolldatei: Schlüssel ist aus Code und Salz abgeleitet', 'true', async () => String(a.k.secret === ref(CODE, a.k.abgabe.salt, a.k.abgabe.runden) && a.k.abgabe.code === CODE && a.k.abgabe.salt === meta(a.html).abgabe.salt));
  await fall('ÄK-AC10', 'Jede Schüler-Datei bekommt ein eigenes Salz', 'true', async () => { const b = await paar(ctx, mitCode()); return String(b.k.abgabe.salt !== a.k.abgabe.salt && b.k.secret !== a.k.secret); });
  await fall('ÄK-AC11', 'Dialog nach dem Erzeugen nennt den Abgabe-Code', 'true', async () => String(a.dialog.includes('Abgabe-Code') && a.dialog.includes(CODE)));

  klasse('AC3 Abgabe am Platz');
  await fall('ÄK-AC12', 'Nach der Abgabe kein PDF, sondern das Code-Feld', 'kein PDF|Feld', async () => {
    const c = await kontext(); const s = await schueler(c, a.html); await s.fill('#a-q1', 'a');
    let pdf = false; s.on('download', () => { pdf = true; });
    await s.locator('.leiste button').click(); await s.click('#jetzt-abgeben'); await warte(1200);
    const r = (pdf ? 'PDF' : 'kein PDF') + '|' + (await s.locator('#abgabe-code').isVisible() ? 'Feld' : 'kein Feld'); await c.close(); return r;
  });
  await fall('ÄK-AC13', 'Falscher Code: Meldung, kein PDF', 'Dieser Code stimmt nicht.|kein PDF', async () => {
    const s = await abgegeben(a); const f = await Promise.race([bestaetigen(s, 'AAAA-BBBB'), warte(3000).then(() => null)]);
    await s.waitForSelector('#abgabe-fehler:not(:empty)', { timeout: 5000 }); const r = await s.textContent('#abgabe-fehler') + '|' + (f ? 'PDF' : 'kein PDF'); await s.ctx.close(); return r;
  });
  await fall('ÄK-AC14', 'Richtiger Code (klein, ohne Bindestrich): PDF ist echt', 'echt|1 von 1', async () => {
    const s = await abgegeben(a); const f = await bestaetigen(s, 'k7mq4txr'); await s.ctx.close();
    const r = pruef(f, a.k); return r.status + '|' + r.earned + ' von ' + r.max;
  });
  await fall('ÄK-AC15', 'Nach der Bestätigung: Code-Feld leer und weg, PDF nochmal ohne Code', 'true|true', async () => {
    const s = await abgegeben(a); await bestaetigen(s, CODE);
    const weg = !(await s.locator('#abgabe-code').count());
    const dl = s.waitForEvent('download', { timeout: 8000 }).catch(() => null); await s.click('#pdf-holen'); const d = await dl;
    await s.ctx.close(); return [weg, !!d].join('|');
  });
  await fall('ÄK-AC16', 'Nach Neuladen: Code nötig, Hinweis „schon bestätigt“, wieder echt', 'true|echt', async () => {
    const s = await abgegeben(a); await bestaetigen(s, CODE); await s.reload(); await warte(400);
    const hinweis = /schon bestätigt/.test(await s.textContent('.abgabe-form')); const f = await bestaetigen(s, CODE); await s.ctx.close();
    return [hinweis, pruef(f, a.k).status].join('|');
  });
  await fall('ÄK-AC17', 'Zeit abgelaufen: Code-Feld statt PDF', 'Feld', async () => {
    const b = await paar(ctx, mitCode({ minutes: 1 })); const c = await kontext(); const s = await c.newPage(); await s.clock.install();
    await s.goto('file://' + b.html); await s.fill('#vorname', 'Lena'); await s.fill('#nachname', 'Huber'); await s.click('button[type=submit]');
    await s.waitForSelector('.uhr'); await s.clock.fastForward('01:05'); await warte(800); const r = await s.locator('#abgabe-code').isVisible() ? 'Feld' : 'kein Feld'; await c.close(); return r;
  });

  klasse('AC4 Fälschung');
  const s0 = await abgegeben(a); const echt = await bestaetigen(s0, CODE); await s0.ctx.close();
  await fall('ÄK-AC18', 'Prüfen mit Schlüssel aus anderem Code: verändert', 'veraendert', async () => pruef(echt, Object.assign({}, a.k, { secret: ref('AAAABBBB', a.k.abgabe.salt, 1000) })).status);
  await fall('ÄK-AC19', 'Neu signiert mit allem, was in der Schüler-Datei steht: verändert', 'veraendert', async () => {
    // Angreifer kennt nur die Schüler-Datei: dort ist der alte Schlüssel leer
    const b = new Uint8Array(fs.readFileSync(echt)); const p = C.pruefStelle(b); b.set(C.utf8('0'.repeat(64)), p.sigFileAt);
    const g = C.siegeln(b, ''); const f = path.join(TMP, 'faelschung.pdf'); fs.writeFileSync(f, g); return pruef(f, a.k).status;
  });
  await fall('ÄK-AC20', 'Ohne Option: PDF kommt wie bisher sofort und ist echt', 'echt', async () => {
    const b = await paar(ctx, basis({ questions: [fq()] })); const c = await kontext(); const s = await schueler(c, b.html); await s.fill('#a-q1', 'a');
    const r = await H.abgeben(s); await c.close(); return pruef(r.pdf, b.k).status;
  });
  await fall('ÄK-AC21', 'Vorschau fragt keinen Code ab', 'false', async () => {
    const p = await master(ctx, mitCode()); await p.click('#knopf-vorschau'); await warte(300);
    const f = p.frameLocator('#vorschau iframe'); await f.locator('#vorname').fill('A'); await f.locator('#nachname').fill('B'); await f.locator('button[type=submit]').click(); await warte(300);
    await f.locator('#a-q1').fill('a'); await f.locator('.leiste button').click(); await f.locator('#jetzt-abgeben').click(); await warte(600);
    const r = await f.locator('#abgabe-code').count() > 0; await p.close(); return String(r);
  });
  await ctx.close();
};
