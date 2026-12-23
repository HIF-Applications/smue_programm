/* Hilfetexte per Mouse-over: gelten für Maus, Tastatur (Fokus) und Touch (Tippen auf das Fragezeichen). */
(function () {
  'use strict';
  var FIX = {
    'knopf-anleitung': 'Öffnet die Anleitung mit allen Schritten vom ersten Test bis zur Auswertung.',
    'knopf-pruefen': 'Prüft eingesammelte PDFs mit der Kontrolldatei: Wurde etwas verändert? Die Punkte werden dabei selbst nachgerechnet.',
    'knopf-kontrolle': 'Die Datei, die beim Erzeugen automatisch mitgespeichert wurde. Sie endet auf _Kontrolle.json.',
    'knopf-pdf': 'Wähle eine oder mehrere PDFs der Schüler aus. Du kannst auch alle auf einmal markieren.',
    'knopf-quittungen': 'Wähle die Quittungsdateien (.smuequittung) von deinem Stick aus. Ohne passende Quittung gilt eine Abgabe als nicht vor Ort bestätigt.',
    'knopf-quittungen-ordner': 'Wähle den Ordner auf dem Stick oder deine Kopie davon. Alle Quittungen darin werden geladen, Unterordner nicht.',
    bestaetigung: 'Damit gibt es Ergebnis und PDF erst, wenn du am Gerät warst. Mit Lehrer-Code tippst du einen Code ein, den eine Erweiterung oder ein Keylogger mitlesen könnte. Mit USB-Stick wird nichts getippt, dafür speicherst du je Abgabe eine Quittung auf deinen Stick. Beim Schulserver (Beta, nur zum Ausprobieren) melden sich die Schüler selbst mit ihrem Schulkonto an.',
    'server-url': 'Die https-Adresse des Schulservers, zum Beispiel https://smue.meine-schule.at. Beim Erzeugen holt das Programm dort den Schlüssel, dafür braucht es eine Verbindung.',
    'server-rueckfall': 'Womit du bestätigst, wenn der Schulserver bei der Abgabe nicht erreichbar ist: Lehrer-Code eintippen oder USB-Stick anstecken.',
    'knopf-stick-neu': 'Legt eine neue Stick-Datei an, wähle als Ziel deinen USB-Stick. Liegt dort schon eine, nimm „Vorhandenen Stick verwenden“: Überschreibst du sie, lassen sich ältere Schüler-Dateien nicht mehr bestätigen.',
    'knopf-stick-waehlen': 'Wähle die Stick-Datei (.smuestick), die schon auf deinem Stick liegt. Gemerkt werden nur Kennung und Prüfwert, nicht der Schlüssel.',
    'knopf-neu': 'Leert den aktuellen Entwurf. Vorher wirst du noch einmal gefragt.',
    'knopf-laden': 'Lädt einen Entwurf, den du früher als Datei gespeichert hast.',
    'knopf-speichern': 'Speichert alle Fragen und Einstellungen als Datei. In Chrome und Edge wird die geladene Datei überschrieben, bei neuem Titel fragt der Browser nach dem Namen. So kannst du den Test später wiederverwenden oder an Kollegen weitergeben.',
    'knopf-export': 'Speichert den Test als PDF: die Angabe zum Ausdrucken oder ein Lösungsblatt mit Notenschlüssel.',
    'export-angabe': 'Alle Fragen mit Antwortlinien, Kästchen und leeren Tabellen. Ohne Lösungen.',
    'export-loesung': 'Alle Fragen mit den richtigen Antworten in Grün und dem Notenschlüssel, falls eingeschaltet. Nicht an Schüler weitergeben.',
    'knopf-vorschau': 'Zeigt den Test so, wie Schüler ihn sehen. Vollbild und Startcode sind in der Vorschau aus, nichts wird gespeichert.',
    'knopf-erzeugen': 'Erstellt die fertige Datei für die Schüler und die Kontrolldatei. Ist ein Entwurf geöffnet, landen beide in seinem Ordner (Chrome und Edge), sonst im Download-Ordner.',
    'knopf-beispiel-neu': 'Leert den Beispiel-Test, damit du mit deinen eigenen Fragen beginnen kannst.',
    titel: 'Steht groß auf dem Test und im PDF. Pflichtfeld.',
    fach: 'Erscheint über dem Titel und im PDF.',
    klasse: 'Ist die Klasse hier eingetragen, müssen Schüler sie nicht selbst angeben. Leer lassen, wenn der Test für mehrere Klassen gilt.',
    lehrkraft: 'Dein Name für die Kopfzeile und das PDF.',
    minuten: 'Die Zeit läuft ab dem Klick auf „Test starten“. Ist sie um, wird automatisch abgegeben.',
    'misch-fragen': 'Jeder Schüler bekommt die Fragen in anderer Reihenfolge. Das erschwert das Abschauen.',
    einzeln: 'Schüler sehen immer nur eine Frage, Bilder werden größer. Mit „Weiter“ geht es zur nächsten Frage, zurück geht es nicht. So lässt sich ein Probedurchlauf schwer mit dem echten Test abgleichen.',
    'misch-optionen': 'Mischt die Antworten bei Fragen mit einer oder mehreren richtigen Antworten.',
    'knopf-pdf-dazu': 'Fügt ein PDF hinzu, z. B. Datenblatt oder Schaltplan. Schüler öffnen es im Test über „Unterlagen“, ohne das Testfenster zu verlassen. Mehrere PDFs sind möglich.',
    'nur-chrome': 'In Firefox oder Safari lässt sich der Test dann nicht starten, Schüler sehen eine Anleitung zum Öffnen in Chrome oder Edge. Nur dort gibt es die Tastatursperre: Esc beendet das Vollbild nicht sofort, Windows-Taste und Alt+Tab bleiben im Test. Der Safe Exam Browser ist erlaubt.',
    'knopf-auswertung': 'Druckt für jede geprüfte Abgabe alle Fragen mit Antwort, richtiger Lösung und Punkten, je Schüler eine Seite. Das klappt auch, wenn die Schüler nur eine Abgabebestätigung bekommen haben.',
    'pdf-stufe': 'Wer früh abgibt, kann sonst mit dem PDF zeigen, welche Antworten richtig sind. „Ohne Bewertung“ lässt ✓/✗, Punkte je Frage und Lösungen weg. „Nur Abgabebestätigung“ zeigt nur die Gesamtpunkte. Die Antworten stecken in beiden Fällen unsichtbar und signiert im PDF, unter „Abgaben prüfen“ siehst du die Auswertung jeder Frage.',
    ueberspringen: 'Nur bei „Eine Frage pro Seite“. So oft darf ein Schüler im ganzen Test eine Frage ans Ende stellen und später beantworten, Standard 2. Eine Antwort, die er schon eingetragen hat, bleibt erhalten. 0 schaltet das Überspringen ab; der Knopf heißt dann wieder „Weiter“. Jedes Überspringen steht im Protokoll.',
    nurpunkte: 'Nach der Abgabe sieht der Schüler nur Punkte, Prozent und Note, keine Übersicht der Fragen. So kann er die Lösung nicht dem Sitznachbarn zeigen. Das PDF enthält weiterhin alle Antworten für dich.',
    loesungen: 'Zeigt nach der Abgabe und im PDF die richtige Antwort. Schalte das aus, wenn der Test noch in anderen Klassen läuft.',
    'pruef-an': 'Schüler bekommen bei jeder Frage einen Knopf, der zeigt, ob die Antwort stimmt. Die Lösung wird dabei nicht verraten, und die Punkte ändern sich nicht.',
    'pruef-art-gesamt': 'Alle Fragen teilen sich die Anzahl. Bei 2 dürfen Schüler im ganzen Test zweimal prüfen.',
    'pruef-art-frage': 'Jede Frage hat ihre eigene Anzahl. Bei 1 darf jede Frage einmal geprüft werden.',
    'pruef-anzahl': 'Eine ganze Zahl von 1 bis 99. Ist sie aufgebraucht, lässt sich der Knopf nicht mehr klicken. Neu laden ändert daran nichts.',
    aufloesen: 'Schüler bekommen bei jeder Frage einen Knopf „Auflösen“. Er zeigt sofort die richtige Antwort, die Frage bringt dann 0 Punkte. Gut für Übungstests zum Lernen.',
    neustart: 'Nach der Abgabe gibt es den Knopf „Test neu starten“. Schüler können den Test dann ohne Lehrer-PIN beliebig oft wiederholen. Nur für Übungstests.',
    fenster: 'Vermerkt Fensterwechsel, Einfügen, Kopieren, Tastenkürzel, Erweiterungen und lange Pausen mit Uhrzeit. Die Schüler werden vor dem Start darüber informiert.',
    vollbild: 'Der Test füllt den ganzen Bildschirm. Verlässt ein Schüler das Vollbild, verschwinden die Fragen, bis er zurückkehrt.',
    sperre: 'Fragen lassen sich nicht kopieren, Antworten nicht einfügen. Versuche stehen trotzdem im Protokoll.',
    startcode: 'Die Fragen sind verschlüsselt, bis der Code eingegeben wird. Du sagst ihn zu Beginn an. Groß- und Kleinschreibung ist egal.',
    pin: 'Nach der Abgabe ist der Test in diesem Browser gesperrt. Mit der PIN gibst du ihn für die nächste Person frei.',
    noten: 'Zeigt zusätzlich zu den Punkten eine Note von 1 bis 5. Ohne Haken sehen Schüler nur Punkte und Prozent.'
  };
  var SUFFIX = [
    [/-typ$/, 'Bestimmt, wie Schüler antworten und wie kontrolliert wird. Beim Wechsel bleiben Fragetext und Punkte erhalten.'],
    [/-pkt$/, 'Punkte für die ganze Frage, in Schritten von 0,5. Teilpunkte werden auf halbe Punkte gerundet. Volle Punkte gibt es nur, wenn alles stimmt.'],
    [/-text$/, 'Der Text, den Schüler sehen. Zeilenumbrüche bleiben erhalten.'],
    [/-richtig$/, 'Jede Zeile zählt als richtig. Trag hier verschiedene Schreibweisen ein, zum Beispiel „Rad“ und „Fahrrad“. Für Zahlen in Binär oder Hex schreib einen Typ davor: bin:1001000, hex:U+2605, dez:27 oder bytes:E2 86 92. Dann zählt der Wert, nicht die Schreibweise.'],
    [/-bild$/, 'Wähle ein JPG, PNG, GIF oder WebP aus. Es wird verkleinert und direkt in der Schüler-Datei gespeichert. Eine eigene Bilddatei neben der HTML ist nicht nötig, auch nicht beim Kopieren. Pro Frage geht ein Bild.'],
    [/-alt$/, 'Beschreibt das Bild für Schüler mit Sehschwäche. Wird angezeigt, wenn das Bild nicht geladen wird.'],
    [/-bildweg$/, 'Entfernt das Bild aus dieser Frage.'],
    [/-falsch$/, 'Macht aus dem Eingabefeld eine Auswahlliste. Leer lassen, wenn Schüler frei tippen sollen.'],
    [/-gk$/, 'Mit Haken ist „wien“ falsch, wenn „Wien“ erwartet wird.'],
    [/-typo$/, 'Bei Antworten ab 5 Buchstaben zählt ein falscher, fehlender oder zusätzlicher Buchstabe trotzdem als richtig. Bei Rechtschreibtests ausschalten.'],
    [/-wert$/, 'Die richtige Zahl. Komma und Punkt sind beide möglich, Brüche wie 3/4 erkennt die Kontrolle auch bei Schülern. 1.234 zählt als 1234 und als 1,234.'],
    [/-tol$/, 'So weit darf die Antwort abweichen. Bei 0,1 zählt für 5 alles von 4,9 bis 5,1. Leer heißt exakt.'],
    [/-einheit$/, 'Steht neben dem Eingabefeld. Tippt ein Schüler sie mit, stört das die Kontrolle nicht.'],
    [/-spalten$/, 'Anzahl der Spalten, 1 bis 8. Beim Verkleinern gehen die Inhalte der entfernten Spalten verloren.'],
    [/-zeilen$/, 'Anzahl der Zeilen ohne Überschrift, 1 bis 32. Beim Verkleinern gehen die Inhalte der entfernten Zeilen verloren.'],
    [/-wt-n$/, 'Erzeugt eine vollständige Wahrheitstabelle mit allen Kombinationen aus 0 und 1. Die Ergebnis-Spalte füllen Schüler aus. Die bisherige Tabelle wird ersetzt.'],
    [/-wt$/, 'Ersetzt die Tabelle durch eine Wahrheitstabelle. Danach trägst du in der gelben Spalte die Lösungen ein.'],
    [/-typ$/, 'Text vergleicht die Schreibweise. bin, hex und dez vergleichen den Zahlenwert, führende Nullen und 0x sind egal. bytes prüft eine Bytefolge, zum Beispiel UTF-8.'],
    [/-stellen$/, 'Nur bei bin: So viele Stellen muss die Antwort mindestens haben, zum Beispiel 7 für 7 Datenbits. Leer heißt beliebig.'],
    [/-auswahl$/, 'Zum Beispiel 0, 1 oder W, F. Schüler wählen dann in jeder Zelle aus dieser Liste, statt zu tippen. Jede Lösung muss darin vorkommen.'],
    [/^neu-/, 'Fügt am Ende eine neue Frage dieser Art hinzu.']
  ];
  var tip, showT = 0, shownFor = null;

  function textFor(id) {
    if (FIX[id]) return FIX[id];
    for (var i = 0; i < SUFFIX.length; i++) if (SUFFIX[i][0].test(id)) return SUFFIX[i][1];
    return '';
  }
  function hide() { clearTimeout(showT); tip.hidden = true; shownFor = null; }
  function show(el) {
    shownFor = el;
    tip.textContent = el.getAttribute('data-hilfe');
    tip.hidden = false;
    var r = el.getBoundingClientRect(), t = tip.getBoundingClientRect();
    var x = Math.max(8, Math.min(r.left, window.innerWidth - t.width - 8));
    var y = r.bottom + 8;
    if (y + t.height > window.innerHeight - 8) y = Math.max(8, r.top - t.height - 8);
    tip.style.left = x + 'px'; tip.style.top = y + 'px';
  }
  function later(el, ms) { clearTimeout(showT); showT = setTimeout(function () { show(el); }, ms); }
  function target(e) { return e.target && e.target.closest ? e.target.closest('[data-hilfe]') : null; }

  /* Hängt die Hilfe an alle bekannten Eingaben und Knöpfe; wird nach jedem Neuaufbau aufgerufen */
  function apply(root) {
    Array.prototype.forEach.call((root || document).querySelectorAll('[id]'), function (el) {
      var text = textFor(el.id);
      if (!text) return;
      var box = el.closest('.feld, .haken');
      if (el.tagName === 'BUTTON' || !box) { el.setAttribute('data-hilfe', text); return; }
      var host = box.classList.contains('haken') ? box : box.querySelector('label, .etikett');
      if (!host || host.querySelector('.hilfe-zeichen')) return;
      var mark = document.createElement('span');
      mark.className = 'hilfe-zeichen'; mark.textContent = '?'; mark.tabIndex = 0;
      mark.setAttribute('role', 'button'); mark.setAttribute('aria-label', 'Hilfe: ' + text);
      mark.setAttribute('data-hilfe', text);
      host.appendChild(mark);
      box.setAttribute('data-hilfe', text);
    });
  }

  function init() {
    tip = document.createElement('div');
    tip.id = 'hilfe-tip'; tip.className = 'hilfe-tip'; tip.setAttribute('role', 'tooltip'); tip.hidden = true;
    document.body.appendChild(tip);
    document.addEventListener('mouseover', function (e) { var t = target(e); if (t) { if (t !== shownFor) later(t, 300); } else hide(); });
    document.addEventListener('focusin', function (e) { var t = target(e); if (t) later(t, 100); });
    document.addEventListener('focusout', hide);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') hide(); });
    window.addEventListener('scroll', hide, true);
    document.addEventListener('click', function (e) {
      if (e.target.classList && e.target.classList.contains('hilfe-zeichen')) { e.preventDefault(); e.stopPropagation(); show(e.target); }
      else hide();
    }, true);
    apply(document);
    new MutationObserver(function () { apply(document); }).observe(document.body, { childList: true, subtree: true });
  }
  window.SMU_HILFE = { init: init, keys: Object.keys(FIX), textFor: textFor };
})();
