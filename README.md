# Stadtmeisterschaft_Dorfen
Überarbeitung der Excel-Datei für die Auswertungen der Schießergebnisse. Läuft im Browser auf jedem Betriebssystem

## Benutzung
`Stadtmeisterschaft.html` per Doppelklick öffnen (Chrome, Edge, Firefox oder Safari). Keine Installation, kein Internet nötig.

- **Mitglieder**: Import aus CSV oder Excel (Spalten Schützennummer, Vorname, Nachname, Geburtsdatum, Geschlecht, Verein; die Zuordnung der Spalten ist im Import-Dialog änderbar).
- **Erfassung**: Schütze per Ausweisnummer oder Name suchen, Disziplin, Kartennr., Ringe, Teiler, 10er, 9er eintragen, Enter speichert. Die Klasse wird aus dem Geburtsjahr berechnet. Punkte = Teiler + 150 − Ringe. Das Schloss-Symbol sperrt einen Start gegen Änderungen (wie „Kartenschutz“ in der Excel).
- **Berichte** (alle als PDF): Ergebnisliste Ringe, Ergebnisliste Punkte, Teilnehmerübersicht, Mannschaftswertung, Einlagen/Kasse; filterbar nach Disziplin, Klasse, M/W, Verein.
- **Einstellungen**: Titel, Jahr, Logo, Disziplinen, Klassen (Altersgrenzen, Einlage), Datensicherung (automatisch alle 5 Minuten). Die Vereinsliste ergibt sich aus der Mitgliederliste.

Die Daten werden im Browser gespeichert (pro Browser und Rechner). Unter *Einstellungen → Sicherung speichern* regelmäßig eine Sicherungsdatei anlegen; mit *Sicherung laden* kann man sie auch auf einem anderen Rechner oder Browser wieder einspielen.

## Entwicklung
Quellen in `entwicklung/src`, Bibliotheken (SheetJS, jsPDF, jsPDF-AutoTable) in `entwicklung/lib`.
Neu bauen mit `python3 entwicklung/build.py Stadtmeisterschaft.html`.
