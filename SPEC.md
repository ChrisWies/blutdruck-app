# Spezifikation: Blutdruck APP (Seniorengerechte PWA)

Extrem leicht bedienbare, seniorengerechte Android-Web-App (Progressive Web App) auf Deutsch als Blutdruck-, Medikamenten- und Befindens-Tagebuch.

---

## Technische Basis & Design-Regeln

- **Tech-Stack:** React, TypeScript, Tailwind CSS, Lucide-Icons, Chart.js oder Recharts für Diagramme, jsPDF für den PDF-Export, PWA-Manifest & Service Worker.
- **Speicherung:** Alle Daten werden lokal im Browser (`localStorage`) gespeichert (kein Login, sofort nutzbar). Zusätzlich ein einfacher Button zum Exportieren/Importieren eines JSON-Backups (mit sanfter Erinnerung alle 14 Tage).
- **Barrierefreiheit & UI:**
  - Heller, kontrastreicher Hintergrund (warmes Papierweiß `#FAF9F6` gegen Blenden am Abend), große dunkle Schrift (`#111827`, mindestens 18px–20px für Texte, 28px+ für Zahlen).
  - Riesige, gut erreichbare Buttons mit klaren Symbolen. Keine verschachtelten Menüs.
- **Navigation:** Unten am Bildschirm eine feste Leiste mit genau 4 großen Tabs:
  1. **Messen**
  2. **Verlauf**
  3. **Medikamente**
  4. **Arzt-Bericht**
- **Sprach-Steuerung:**
  - Web Speech API (`de-DE`) für Spracheingabe (`SpeechRecognition`) und Sprachausgabe (`speechSynthesis`, Sprechgeschwindigkeit `0.9` für ruhige, deutliche Aussprache).
  - Oben rechts ein sichtbarer Schalter **„Stimme: AN / STUMM“** sowie ein Button **„Nochmal vorlesen“** auf jeder Rückmeldekarte.
  - Android-Mikrofon-Timing: `SpeechRecognition` startet erst nach `utterance.onend` (+ ca. 300 ms Pause), damit die App nicht ihre eigene Sprachausgabe aufnimmt.
- **Einstellungen / Angehörigen-Bereich (⚙ oben rechts):**
  - Hinterlegen des Gemini API Keys (für die Foto-Erkennung via `gemini-2.5-flash`), der Notfall-Telefonnummer für den „Angehörigen anrufen“-Button sowie JSON-Backup Export/Import.

---

## Modul 1: Eingabe, Sprach-Dialog & Fehlerkorrektur (Tab „Messen“)

1. **Drei große Eingabe-Buttons für Blutdruck & Puls:**
   - **„Einsprechen“:** Erkennt natürliche Sätze wie *„140 zu 85 Puls 70“*, *„125 80 65“* oder auch Medikamente (*„halbe Morgentablette“*, *„2 Hübe Asthma Spray“*).
   - **„Foto machen“:** Öffnet die Handykamera, fotografiert das LCD-Display des Blutdruckmessgeräts und nutzt die Gemini Vision API (`gemini-2.5-flash`), um Systole, Diastole und Puls zuverlässig vom grauen LCD-Hintergrund auszulesen.
   - **„Eintippen“:** Öffnet ein riesiges Taschenrechner-Tastenfeld (Numpad), das automatisch von Systole → Diastole → Puls weiterspringt.
2. **Freihändige Sprach-Bestätigung („Ja/Nein“-Schleife):**
   - Nach jeder Eingabe (Sprache, Foto oder Tipp) liest die App den erkannten Wert ruhig vor: z. B. *„Ich habe verstanden: Oberer Wert 142, unterer Wert 86, Puls 72. Ist das richtig?“*
   - Unmittelbar nach dem Vorlesen schaltet sich automatisch für 5 Sekunden das Mikrofon auf Empfang (visuell sichtbar durch ein pulsierendes Mikrofon-Symbol).
   - Bei *„Ja“*, *„Stimmt“*, *„Genau“*, *„Richtig“* oder *„Okay“* wird gespeichert. Bei *„Nein“*, *„Falsch“* oder *„Nochmal“* startet die Eingabe neu.
   - Zusätzlich sind immer zwei große Buttons (**„Ja, stimmt“** in Grün / **„Nein, nochmal“** in Rot) sichtbar.
3. **Sofort-Korrektur („Rückgängig“):**
   - Nach jedem Speichern erscheint unten für 10 Sekunden ein gut sichtbarer Balken mit einem großen **„Rückgängig“**-Button, der den letzten Eintrag sofort wieder löscht.

---

## Modul 2: Intelligente Begleitung, Schlummer-Timer, Medikamente & Symptome

1. **Beruhigende Sprach-Einordnung & Flexible Wiederholungsmessung:**
   - **Grüner Bereich (< 135/85):** Freundliches, ruhiges Lob per Stimme (mehrere abwechslungsreiche Textvarianten).
   - **Erhöhte Werte (>= 140/90) oder sehr niedrige Werte (< 100/60):** Ruhige, nicht-panische Einordnung. Bei erhöhtem Wert fragt die App per Stimme und großen Buttons: *„Dein Wert ist gerade etwas höher. Soll ich dich in 10 Minuten, in 30 Minuten oder in einer Stunde noch einmal ans Nachmessen erinnern?“* (Buttons: **„10 Min.“**, **„30 Min.“**, **„1 Std.“**, **„Heute nicht“**).
   - **Schlummer-Logik bei Erinnerung:** Ziel-Zeitstempel in `localStorage` + Web Notifications API (damit Erinnerungen auch nach Ruhezustand auf Android zuverlässig greifen). Wenn der Timer abläuft, spielt ein sanfter Gong und die App fragt per Stimme: *„Hallo, sollen wir jetzt noch einmal messen?“* Erfolgt innerhalb von 15 Sekunden keine Antwort per Sprache oder Tipp, schlägt die App ruhig vor: *„Kein Problem. Soll ich dich in 30 Minuten noch einmal daran erinnern?“* (bestätigbar mit „Ja“/„Nein“ oder Button; ohne Reaktion beendet sich der Alarm still).
   - **Vorher-Nachher-Vergleich:** Wurde eine Kontrollmessung gemacht und der Wert ist gesunken, lobt die Stimme aktiv (*„Na siehst du, deine Werte haben sich schon wieder schön beruhigt!“*). Ist er noch erhöht, empfiehlt sie ruhig Ruhe und eine weitere Messung in 30 Minuten.
2. **Medikamente & Asthma-Aerosol (Tab „Medikamente“ + Schnellzugriff auf Startseite):**
   - Direkt erreichbares Menü zum Verwalten von festen Medikamenten und Bedarfsmedikamenten (inkl. Darreichungsform: Tabletten oder Aerosol/Spray) sowie einfacher Tages-Checkliste (*„Heute schon genommen?“*).
   - Tabletten-Buttons: **„½ Tablette“**, **„1 Tablette“**, **„1 ½ Tabletten“**, **„2 Tabletten“** (auch per Sprache *„halbe Tablette“* erkennbar).
   - Asthma-Aerosol-Buttons: **„1 Hub“**, **„2 Hübe“**, **„3 Hübe“** (auch per Sprache erkennbar).
   - Jede Medikamenteneinnahme wird per Stimme mit der „Ja/Nein“-Schleife bestätigt (*„Alles klar, 2 Hübe Asthma-Aerosol eingetragen. Ist das richtig?“*).
3. **Befinden & Gesprochenes Symptom-Tagebuch:**
   - Auf der Startseite 3 große Emoji-Buttons: **„Gut“**, **„Geht so“**, **„Unwohl“** (plus optionaler Schalter **„Ruhezustand“ / „Nach Bewegung“**).
   - Tippt man auf „Geht so“ oder „Unwohl“ (oder auf den Button „Kurze Notiz einsprechen“), fragt die App per Stimme: *„Möchtest du kurz erzählen, was los ist? Ich schreibe es für dich auf“* und wandelt die Spracheingabe per Speech-to-Text in eine Textnotiz mit Datum und Uhrzeit um.
   - **Notfall-Komfort:** Nur wenn ein Wert extrem hoch (> 180/110) oder sehr niedrig (< 90/55) ist UND gleichzeitig „Unwohl“ gewählt wurde, erscheint ein großer Button **„Angehörigen anrufen“** (`tel:`-Link zur hinterlegten Telefonnummer).

---

## Modul 3: Verlauf, nachträgliche Korrektur & Arzt-Bericht

1. **Tab „Verlauf“:**
   - Oben 3 große Umschalt-Tabs: **„Tag“** (alle Einzelmessungen des Tages mit Uhrzeit), **„Woche“** (Tages-Durchschnittswerte der letzten 7 Tage) und **„Monat“** (30-Tage-Trend).
   - Balken-/Bereichsdiagramm für Systole und Diastole mit einem sanften grünen Zielbereich (120–135 / 70–85) im Hintergrund sowie einer dünnen Linie für den Puls. Kleine Symbole über den Balken zeigen Tabletten (Pille) und Asthma-Spray (Inhalator).
   - Darunter die chronologische Liste **„Ereignisse & Notizen“** (in Woche/Monat gefiltert auf Auffälligkeiten, Unwohlsein und Notizen).
   - **Nachträgliche Korrektur:** Jeder Eintrag in der Liste hat gut lesbare Buttons zum **„Ändern“** (öffnet Numpad/Mengenwahl) und **„Löschen“** (mit Sicherheitsrückfrage).
2. **Tab „Arzt-Bericht“:**
   - Zeitraum-Auswahl per großen Buttons: **„7 Tage“**, **„30 Tage“** oder **„Eigener Zeitraum“**.
   - Vorschau der Durchschnittswerte (**Morgens/Abends**, automatisch anhand der Uhrzeit vor/ab 14 Uhr zugeordnet), der summierten Medikamente (inkl. getrennter Zählung von ganzen und ½ Tabletten sowie Aerosol-Hüben) und der hervorgehobenen Symptom-Notizen.
   - Großer grüner Button **„PDF-Bericht erstellen & teilen“**, der ein sauberes, druckfertiges PDF generiert und über die Android-Teilen-Funktion (`navigator.share`) oder als Download bereitstellt.
