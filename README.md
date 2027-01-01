# Halma-Webseite

Eine responsive, abhängigkeitsfreie Webseite für das klassische Brettspiel **Halma**. Du spielst mit 19 türkisen Steinen gegen den Computer und versuchst, als Erste/r alle Steine im gegenüberliegenden Camp zu sammeln.

## Funktionen

- Vollständiges 16 × 16-Spielfeld mit je 19 Steinen
- Normale Züge in acht Richtungen sowie Einzel- und Mehrfachsprünge
- Sechs Schwierigkeitsstufen: **Sehr einfach, Einfach, Mittel, Schwer, Sehr schwer und Unmöglich**
- KI-Berechnung in einem Web Worker, damit die Oberfläche während langer Suchen bedienbar bleibt
- Aktuelle Siegesserie, persönlicher Rekord und Gesamtbilanz
- Lokale Speicherung von Statistik und Schwierigkeit über `localStorage`
- Responsive Darstellung für Desktop und Smartphone
- Tastaturbedienung, sichtbare legale Zielfelder und verständliche Regeln

## Lokal starten

Voraussetzung ist Node.js 18 oder neuer. Es müssen keine Pakete installiert werden.

```bash
npm run dev
```

Danach die Webseite unter [http://127.0.0.1:3000](http://127.0.0.1:3000) öffnen. Der Server bindet ausschließlich an Loopback.

Alternativ kann der Projektordner von einem beliebigen statischen HTTP-Server bereitgestellt werden. Ein Build-Schritt ist nicht erforderlich; wegen der JavaScript-Module reicht das direkte Öffnen der `index.html` über `file://` nicht aus.

## Prüfen

```bash
npm test
npm run check
```

Die Tests decken Startformation, legale Züge, Mehrfachsprünge, Siegeserkennung, alle KI-Stufen, sofortige Gewinnzüge sowie die Winstreak-Logik ab.

## Regeln

1. Pro Zug bewegst du einen eigenen Stein auf ein freies Nachbarfeld.
2. Du kannst über einen eigenen oder gegnerischen Stein auf das freie Feld direkt dahinter springen.
3. Nach einem Sprung sind weitere Sprünge mit demselben Stein erlaubt; du darfst auch vorzeitig stoppen.
4. Gewonnen hat, wer zuerst alle 19 eigenen Steine in das gegnerische Startcamp gebracht hat.
5. Eine Niederlage setzt die aktuelle Siegesserie zurück. Ein Remis lässt sie bestehen.

Die harte KI verwendet eine zeitbegrenzte iterative Tiefensuche mit Alpha-Beta-Pruning und Stellungsbewertung. **Unmöglich** nutzt die größte Suchtiefe und das längste Zeitbudget; wie bei jedem endlichen Suchverfahren ist damit nicht garantiert, dass die Stufe in jeder Stellung unschlagbar ist.

## Projektstruktur

- `index.html`, `styles.css` – Oberfläche und responsives Design
- `src/halma.js` – Spielbrett, Camps, Zuggenerierung und Siegeserkennung
- `src/ai.js`, `src/ai-worker.js` – Schwierigkeitsstufen und KI-Suche
- `src/stats.js` – Siegesserien und lokale Speicherung
- `src/app.js` – Interaktion und Spielablauf
- `tests/` – automatisierte Tests mit dem Node.js Test Runner
- `server.mjs` – kleiner lokaler Static-Server ohne Abhängigkeiten
