# Stadtmeisterschaft_Dorfen
Überarbeitung der Excel-Datei für die Auswertungen der Schießergebnisse. Läuft im Browser auf jedem Betriebssystem

## Benutzung
`Stadtmeisterschaft.html` per Doppelklick öffnen (Chrome, Edge, Firefox oder Safari). Keine Installation, kein Internet nötig.

- **Mitglieder**: Import aus CSV oder Excel (Spalten Schützennummer, Vorname, Nachname, Geburtsdatum, Geschlecht, Verein; die Zuordnung der Spalten ist im Import-Dialog änderbar).
- **Erfassung**: Schütze per Ausweisnummer oder Name suchen, Disziplin, Kartennr., Ringe, Teiler, 10er, 9er eintragen, Enter speichert. Die Klasse wird aus dem Geburtsjahr berechnet. Punkte = Teiler / Teilerfaktor + 150 − Ringe (Teilerfaktor je Klasse und Disziplin), auf ganze Punkte gerundet. Das Schloss-Symbol sperrt einen Start gegen Änderungen (wie „Kartenschutz“ in der Excel).
- **Berichte** (alle als PDF): Ergebnisliste Ringe, Ergebnisliste Punkte, Teilnehmerübersicht, Mannschaftswertung, Einlagen/Kasse, Siegerliste/Ehrungen (Stadtmeister LG/LP und mit Hilfsmittel, je 3 beste Schüler/Jugend/Junioren, beste Dame/Herr, 3 stärkste Vereine nach Einlagen, jüngste/älteste Teilnehmer); filterbar nach Disziplin, Klasse (auch mehrere Klassen gemeinsam), M/W, Verein.
- **Einstellungen**: Titel, Jahr, Logo, Disziplinen, Klassen (Altersgrenzen, Einlage, Teilerfaktor je Disziplin: Standard 1,0, LP 3,2, Klasse HM: LP 2,4 / LG 0,8), Datensicherung (automatisch alle 15 Minuten). Die Vereinsliste ergibt sich aus der Mitgliederliste.

Die Daten werden im Browser gespeichert (pro Browser und Rechner). Unter *Einstellungen → Sicherung speichern* regelmäßig eine Sicherungsdatei anlegen; mit *Sicherung laden* kann man sie auch auf einem anderen Rechner oder Browser wieder einspielen.

## Entwicklung
Quellen in `entwicklung/src`, Bibliotheken (SheetJS, jsPDF, jsPDF-AutoTable) in `entwicklung/lib`.
Neu bauen mit `python3 entwicklung/build.py Stadtmeisterschaft.html`.
