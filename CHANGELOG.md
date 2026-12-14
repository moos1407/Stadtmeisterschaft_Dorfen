# Änderungsprotokoll – Stadtmeisterschaft

## v0.2 (14.12.2026)

### Neu
- **Teilerfaktor je Klasse und Disziplin.** Die Klassentabelle in den Einstellungen hat jetzt pro Disziplin eine Spalte „Teilerfaktor“ (z. B. „Teilerfaktor LG“, „Teilerfaktor LP“). Damit gilt: **Punkte = Teiler / Teilerfaktor + 150 − Ringe**.
  - Voreinstellungen: alle Klassen LG 1,0 und LP 3,2, Klasse HM (mit Hilfsmittel) LG 0,8 und LP 2,4.
  - Eingabe mit Komma (z. B. 3,2) möglich. Bei 0, leer oder ungültig erscheint ein Hinweis, und der alte Wert bleibt.
  - Wird eine Disziplin umbenannt, ziehen die Faktoren mit. Neue Klassen bekommen die Voreinstellung.
- **Bericht „Siegerliste / Ehrungen“** (auch als PDF):
  - Stadtmeister LG und LP (alle Klassen außer HM)
  - Stadtmeister LG und LP mit Hilfsmittel (Klasse HM)
  - die 3 besten Schüler, Jugendschützen und Junioren (Jun I + II) je LG und LP
  - beste Dame und bester Herr je LG und LP (Klassen Her./Dam.)
  - die 3 teilnehmerstärksten Vereine nach Summe der Einlagen (mit Anzahl Schützen und Starts)
  - jüngste und älteste Teilnehmer (nur Schützen mit Ergebnis)
  - Wertung umschaltbar: „Klassen nach Ringen, Stadtmeister nach Punkten“ (Standard), „Alles nach Ringen“ oder „Alles nach Punkten“. Gleichstände werden über 10er und 9er entschieden, Platzgleiche erscheinen gemeinsam.
- **Punkteberechnung per Klick.** In der Liste der erfassten Starts werden die Punkte beim Überfahren mit der Maus hervorgehoben. Ein Klick öffnet ein kleines Fenster mit der Rechnung Schritt für Schritt (Teiler ÷ Faktor, + Wert, − Ringe, gerundetes Ergebnis). Es passt sich an den Hell- und Dunkelmodus an und schließt mit Esc, × oder einem Klick daneben.
- **Excel-Export der Ergebnisse** enthält die zusätzliche Spalte „Teilerfaktor“.
- **Test-Sicherung** `testdaten/Test-Sicherung_Stadtmeisterschaft.json` zum Ausprobieren über „Sicherung laden“: 105 Mitglieder in 7 Vereinen und 128 Starts (pro Verein 8–14 LG und 3–14 LP, teils mit Hilfsmittel, 15 Schuss bis 150 Ringe).
- **Mehrere Klassen im Berichtsfilter.** Das Feld „Klasse“ unter Berichte ist jetzt eine aufklappbare Liste mit Häkchen. Damit lassen sich mehrere Klassen gleichzeitig auswählen, z. B. Jun I und Jun II. „Alle“ setzt die Auswahl zurück.
  - Die gewählten Klassen werden gemeinsam in einer Rangliste gewertet. Das gilt auch bei „Nach Disziplin und Klasse trennen“ in der Ergebnisliste Ringe (Überschrift z. B. „Luftgewehr – Klassen Jun II + Jun I“).
  - Der Berichtskopf und das PDF nennen die gewählten Klassen, z. B. „Klassen Jun II, Jun I“.
  - Die Liste schließt mit Esc oder einem Klick daneben.
- **Warnung bei doppelten Schützen.** Gibt es beim Anlegen schon einen Schützen mit gleichem Vor- und Nachnamen (Groß-/Kleinschreibung und Leerzeichen egal) und gleichem Geburtsdatum, zeigt ein Fenster die vorhandenen Einträge. Mit „Trotzdem anlegen“ wird der Schütze angelegt, mit „Abbrechen“ geht es zurück ins Formular, die Eingaben bleiben erhalten.

### Geändert
- **Punkte werden auf ganze Zahlen gerundet**, überall in der App, in den Berichten und PDFs sowie in der Mannschaftswertung.
- **Beschriftung der Punkteformel** in den Einstellungen: „Adlerserie Punkteformel: Punkte = Teiler / Teilerfaktor + 150 − Ringe“. Die Zahl ändert sich direkt mit, wenn der Wert im Feld darunter geändert wird.
- **Einstellungen neu angeordnet:** Die Klassentabelle steht jetzt vor der Datensicherung und nutzt die volle Breite.
- **Automatische Sicherung nur noch alle 15 Minuten** (vorher 5), und nur, wenn sich etwas geändert hat. Das gilt für die Wiederherstellungspunkte im Browser und für die Sicherungsdatei. Die letzten 12 Versionen bleiben wie bisher erhalten.
- Die Vorschau in der Erfassung zeigt die Rechnung mit dem Teilerfaktor an.
- Das Standardlogo wurde aktualisiert.
- **Heller Modus ist Standard.** Beim ersten Öffnen startet die App immer hell, unabhängig von der Systemeinstellung. Der Umschalter oben rechts merkt sich weiterhin die eigene Wahl.
- **Neue Schützen nur noch über die Seite „Mitglieder“.** Der Button „Neuen Schützen anlegen“ auf der Erfassung-Seite ist entfernt. Wird in der Erfassung ein unbekannter Name oder eine unbekannte Nummer mit Enter bestätigt, erscheint nur noch ein Hinweis, den Schützen unter „Mitglieder“ anzulegen.
- **Verein im Dialog „Mitglied hinzufügen“ als Auswahlliste.** Alle vorhandenen Vereine stehen zur Auswahl. Über „＋ Neuer Verein …“ erscheint ein Eingabefeld für einen neuen Verein. Wird dabei ein vorhandener Verein nur anders geschrieben (Groß-/Kleinschreibung, Leerzeichen), wird die vorhandene Schreibweise übernommen.

### Behoben
- Folgt ein Dialog direkt auf einen anderen, wurde er sofort wieder geschlossen. Das ist behoben.

### Hinweise zum Umstieg von v0.1
- Die App selbst enthält keine Daten und startet leer. Daten, die man schon einmal geladen hat (z. B. die Test-Sicherung), liegen im Browser und bleiben dort, bis man sie unter *Einstellungen → Alles zurücksetzen* löscht.
- Vorhandene Daten und alte Sicherungsdateien lassen sich ohne Umbau weiterverwenden. Fehlende Teilerfaktoren werden beim Laden automatisch mit den Voreinstellungen ergänzt.
- **Achtung:** Durch den Teilerfaktor und die Rundung ändern sich die Punkte bereits erfasster Starts, vor allem in der Luftpistole und in der Klasse HM. Gespeichert werden weiterhin nur Ringe und Teiler, die Punkte werden immer neu berechnet.

## v0.1

Erste Version der Browser-App, nachgebaut aus der Excel-Vorlage: Erfassung, Mitglieder, Berichte (Ringe, Punkte, Teilnehmer, Mannschaft, Einlagen) als PDF, Einstellungen, Datensicherung sowie Hell- und Dunkelmodus.
