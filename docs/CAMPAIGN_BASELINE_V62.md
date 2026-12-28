# Dungeon Shop Master · v62 · Kampagnenvergleich vom 27.12.2026

Messbasis [#628](https://github.com/testlearnernord/Dungeon-Shop-Master/pull/628) auf main 6bc3866. Refs #428, #599, #619, #376. Keine Änderungen an Spielverhalten, Ökonomie oder Balancing.

Acht vollständige 100-Tage-Kampagnen, zwei Seeds, je vier Kombinationen. Alle vier Handelsläufe wurden nach Ausfall der ersten Testumgebung von Tag 1 an in [GitHub Actions #365](https://github.com/testlearnernord/Dungeon-Shop-Master/actions/runs/52079457897) wiederholt. Kasse, Heldengold und Angebotszahl stimmen jeweils am letzten lokal abgelesenen Tag überein. Alle vier Jobs und die 34 Diagnosetests bestanden. Recovery update (2026-12-28): the original workspace became available again. All four no-service raw reports and all four storefront raw reports were recovered and validated (100 days, correct seed/mode/light, no recorded failures). The original measurements below are unchanged. The full raw archive is retained in the owner's project workspace; the committed CSV and JSON remain the compact baseline.

**Dringendster Befund** ist ein Stillstand trotz erfolgreichem Handel und besiegtem Boss. In Seed 42 mit Licht und Handel bleiben alle erfassten Heldenwerte von Tag 69 bis 100 identisch. In 31 Tagen kamen genau 31 neue Ereignisse hinzu, ausschließlich Tageswechsel. Der zweite Befund betrifft die Kasse. An 182 von 200 Tagesabschlüssen zwischen Tag 51 und 100 lagen maximal fünf Gold in der Kasse. Die beiden Befunde getrennt reproduzieren, bevor Preise, Prioritäten oder Kampfwerte geändert werden.

[Messpunkte als CSV](campaign-v62-storefront.csv) · [Endstände und Rollen als JSON](campaign-v62-final.json) · Die vier vollständigen Handelsarchive mit Tageswerten und Kampagnenberichten liegen im verlinkten Workflow mit 14 Tagen Aufbewahrung.

## Vergleich am selben Stichtag

„Tiefe“ ist die tiefste beobachtete Ebene. Bereits zu Beginn können Helden auf Ebene 4 stehen. Alle vier Handelsläufe erreichten Ebene 10 spätestens an Tag 7. Die vier Läufe ohne Handel erreichten bis Tag 7 höchstens Ebene 4.

| Seed | Laden | Licht | Erste Räumung Ebene 10 | Tote an Tag 7 | Kasse an Tag 7 |
|---|---|---|---:|---:|---:|
| 42 | aus | aus | keine bis Tag 100 | — | 20 |
| 42 | aus | an | keine bis Tag 100 | — | 20 |
| 42 | an | aus | Tag 33 | 8 | 261 |
| 42 | an | an | Tag 8 | 1 | 220 |
| 7351 | aus | aus | keine bis Tag 100 | — | 20 |
| 7351 | aus | an | keine bis Tag 100 | — | 20 |
| 7351 | an | aus | Tag 6 | 2 | 279 |
| 7351 | an | an | Tag 6 | 1 | 248 |

Bei Seed 42 mit Handel ohne Licht starben bis Tag 33 insgesamt 51 Helden, davon 33 am Troll, 17 im normalen Kampf und einer an einer Falle. Der Troll sammelte 3.300 EP. Mit Licht war der Troll bereits an Tag 8 besiegt, ohne eigene Kills. Zwei Seeds reichen nicht für eine allgemeine Aussage über Licht. Eine einzelne frühe Änderung kann weit auseinanderlaufende Folgeentscheidungen auslösen.

## Ohne Handel nach 100 Tagen

| Seed | Licht | Starthelden übrig | Tote | Ø Level lebend | Maximum lebend | Tiefe | Letzte EP | Gold lebend | Normale Kämpfe | Siege | Rückzüge | Niederlagen |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 42 | aus | 6 | 6 | 17,45 | 79 | 8 | 100 | 8.763 | 1.814 | 1.794 | 14 | 6 |
| 42 | an | 8 | 4 | 2,35 | 6 | 4 | 13 | 735 | 145 | 123 | 19 | 3 |
| 7351 | aus | 9 | 2 | 3,65 | 12 | 4 | 42 | 938 | 274 | 265 | 7 | 2 |
| 7351 | an | 7 | 4 | 7,80 | 53 | 4 | 100 | 1.607 | 618 | 610 | 6 | 2 |

Die Auswertung entfernt Mehrfachaufzeichnungen desselben Gruppenkampfs. Tote können auch durch Fallen entstehen. Die Startgruppe zählt zehn Personen, täglich kommen bis zu zwei neue Helden bis zur Obergrenze von 20 aktiven Helden. Überleben allein kann Stillstand verbergen.

| Seed | Licht | Schritte zwischen Nachbarfeldern | Wiederholte Umkehr | Anteil | Höchstes beobachtetes Ghulevel |
|---|---|---:|---:|---:|---:|
| 42 | aus | 271.930 | 104.887 | 38,6 % | 3 |
| 42 | an | 878.291 | 855.081 | 97,4 % | 2 |
| 7351 | aus | 792.865 | 763.713 | 96,3 % | 2 |
| 7351 | an | 836.623 | 795.965 | 95,1 % | 2 |

Die Messung zählt ab A–B–A–B alle weiteren direkt aufeinanderfolgenden Umkehrschritte. Sie vergleicht Positionen im Abstand von 50 Ticks auf derselben Ebene außerhalb von Kämpfen und Leichensuche. Der Anteil bezieht sich auf Schritte, nicht auf Helden oder Zeit. Ghule werden alle 200 Ticks anhand der im Rudel gespeicherten EP pro Kämpferplatz erfasst. Kurzlebige Spitzen sind möglich.

Ein weiterer reproduzierbarer Fall ist Seed 42 mit Licht und ohne Handel. An Tag 100 waren 19 von 20 Helden auf Ebene 1 mit dem Status exploring und dem Plan stay. Seit Tag 13 gab es keine EP mehr. Nach Tag 20 lagen dennoch 536 Ankünfte und 536 Ladenabgänge ohne Kauf vor. Vor einer Änderung die Zielwahl, das letzte besuchte Feld, die Erreichbarkeit des Ziels und die Erholung nach erfolglosem Einkauf gemeinsam aufzeichnen. Ein bestimmter Fehler im Wegfinder ist noch nicht bewiesen.

## Handel nach 100 Tagen

| Seed | Licht | Tote | Starthelden übrig | Ø Level | Maximum lebend | Auf Ebene 9 | Normale Kämpfe | Siege | Rückzüge | Niederlagen | Letzte EP |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 42 | aus | 59 | 0 | 36,35 | 80 | 9 | 4.809 | 4.588 | 199 | 22 | 100 |
| 42 | an | 6 | 8 | 22,60 | 46 | 18 | 1.610 | 1.576 | 29 | 5 | 68 |
| 7351 | aus | 5 | 8 | 54,15 | 95 | 13 | 3.326 | 3.289 | 32 | 5 | 100 |
| 7351 | an | 6 | 6 | 61,45 | 102 | 13 | 3.957 | 3.852 | 99 | 6 | 100 |

In allen acht Welten lebten am Ende 20 Helden. Der tägliche Zuzug verdeckt die Unterschiede. Alle 31 beobachteten Bossversuche waren Zweiergruppen. Bei Seed 42 ohne Licht folgten auf 27 erfolglose Versuche ein Sieg von Heiler und Tank. In den anderen drei Läufen gewann jeweils ein Team aus DPS und Heiler beim ersten Versuch. Hohe Endlevel können lange nach dem Sieg entstehen.

| Seed | Licht | Wiederholte Umkehr / Nachbarschritte | Anteil | Waffen / Rüstungen bei 20 Lebenden | Mit Brot / Heilung | Mitgeführte Funde |
|---|---|---:|---:|---:|---:|---:|
| 42 | aus | 356.384 / 825.370 | 43,2 % | 20 / 20 | 18 / 13 | 1.154 |
| 42 | an | 808.865 / 987.617 | 81,9 % | 19 / 19 | 19 / 18 | 610 |
| 7351 | aus | 522.473 / 893.804 | 58,5 % | 20 / 20 | 5 / 8 | 1.523 |
| 7351 | an | 423.318 / 839.374 | 50,4 % | 20 / 20 | 17 / 13 | 1.828 |

**Reproduktion für Ebene 9.** Seed 42, forge, kindle-shortcut. Letzter EP-Zuwachs an Tag 68. An allen 32 Tagesständen ab Tag 69 sind 18 Helden auf Ebene 9, einer auf 7 und einer auf 1. 19 Pläne lauten stay, einer descend. Bei denselben 20 Helden ändern sich weder Ebene, Status, HP, EP, Gold noch die erfassten Ausrüstungsnamen und Vorräte. Die Ereigniszahl steigt von 21.359 auf 21.390. Die Zähler für Kämpfe, Käufe und Besuche bleiben unverändert. Die Rudel bewegen sich weiter, an Tag 100 gab es 8.798 ROAMING-Stichproben. Das belegt keine eingefrorene Uhr. Genaue Koordinaten und Ziele nach der Bossräumung müssen gesondert geprüft werden.

## Kasse, Versorgung und Schmiede

| Seed | Licht | Umsatz | Davon Brot + Heilkräuter | Großhandel | Ankauf | Kasse | Tage mit höchstens 5 Gold ab Tag 51 | Gold lebender Helden | Erz / Kohle / Leder |
|---|---|---:|---:|---:|---:|---:|---:|---:|---|
| 42 | aus | 13.835 | 9.666 | 5.489 | 8.366 | 0 | 43 / 50 | 11.929 | 1.718 / 747 / 665 |
| 42 | an | 5.128 | 3.820 | 2.131 | 3.014 | 3 | 49 / 50 | 7.004 | 607 / 286 / 238 |
| 7351 | aus | 10.868 | 9.494 | 4.988 | 5.900 | 0 | 47 / 50 | 14.315 | 1.277 / 551 / 494 |
| 7351 | an | 12.032 | 10.686 | 5.584 | 6.464 | 4 | 43 / 50 | 16.732 | 1.447 / 645 / 502 |

Alle 391 erfassten Kassenstände stimmen mit 20 Startgold plus Umsatz minus Großhandel und Ankauf überein. Keine gemeldeten Checkout-Fehler. Die Kasse kann nach einem Nullstand wieder Einnahmen erzielen. Eine niedrige Kasse ist kein Verlustnachweis, weil Waren und Material weiter im Besitz des Ladens bleiben. Die Einkaufsstrategie ist Teil des Testaufbaus. Vor Preisänderungen eine kontrollierte Variante mit Ankaufslimit und Reserven für Brot und Heilkräuter gegenüberstellen.

| Seed | Licht | Bezahlte Besuche | Ohne Kauf | Hergestellt / T2 verkauft | Prognosen | Angebotsbeobachtungen | Anderer Korb | Zu wenig Gold für Premium |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| 42 | aus | 1.696 | 1.133 | 132 / 128 | 8.567 | 4.956 | 1.477 | 24 |
| 42 | an | 719 | 621 | 45 / 41 | 4.479 | 3.653 | 654 | 7 |
| 7351 | aus | 1.833 | 1.864 | 45 / 41 | 13.189 | 9.949 | 1.751 | 7 |
| 7351 | an | 2.030 | 1.822 | 45 / 41 | 13.073 | 8.965 | 1.963 | 5 |

Die Prognosen zählen Entscheidungen im Testintervall. Angebote können wiederholt vom selben Helden kommen. Der Test lässt Sonderaufträge auslaufen. Aus diesen Zahlen lassen sich weder eindeutige Kunden noch eine Abschlussquote ableiten. Weitere Kategorien im JSON umfassen fehlenden Premiumbedarf und andere vorrangige Wünsche. Eine Gegenprobe mit tatsächlicher Auftragsannahme fehlt für den 100-Tage-Vergleich.

## Datenformat

Die CSV nutzt die letzte im minutengenauen Joblog sichtbare Tageszeile je Spieltag. Frühe Tage ohne Protokollzeile wurden ausgelassen. Es fehlen bei Seed 42 ohne Licht Tag 1, 4 und 18, mit Licht Tag 1 und 3, bei Seed 7351 jeweils Tag 1 und 4. Alle Werte ab Tag 19 liegen vor. Die vollständigen Tageszeilen stehen in den vier Jobarchiven. Gold, Besucher, Kämpfe, Aufträge und Verkäufe sind kumuliert, Bestände und Bevölkerung Momentaufnahmen. Die Rudelstichproben zählen pro Tag und Rudel. Die Heldenfelder in day100.heroes enthalten der Reihe nach ID, Rolle, Level, EP, Gold, HP, Status, Ebene, Waffe, Rüstung, Brot und Heilvorrat. Für Kampfzahlen ausschließlich encounters und outcomes der Endberichte verwenden. Ein einzelnes Gruppengefecht kann in mehreren persönlichen Aufzeichnungen vorkommen.

## Kontrollierte Kämpfe

20.520 Einzelkämpfe mit dem Produktionsmotor an echten Standorten auf Ebene 1–9, vier Seeds, drei Rollen, fünf Leveln, drei HP-Stufen und zwei Heilvorräten. T0 ohne Waffe und Rüstung, T1 und T2 jeweils vollständig ausgerüstet. Die Spitze der Rudelgröße hängt von der Ebene ab. Innerhalb einer Zeile sind die Ausrüstungsbedingungen vergleichbar.

| Gegner | T0 Siege | T1 Siege | T2 Siege |
|---|---:|---:|---:|
| 1 Ghul | 2.689 / 3.240 | 3.183 / 3.240 | 3.240 / 3.240 |
| 2 Ghule | 727 / 2.880 | 2.248 / 2.880 | 2.810 / 2.880 |
| 3 Ghule | 5 / 720 | 95 / 720 | 547 / 720 |

In 1.536 kontrollierten Trollkämpfen gewannen Zweiergruppen 37/288 mit T1 und 170/288 mit T2. Dreiergruppen gewannen 327/480 mit T1 und 471/480 mit T2. Gezielt variierte Fälle sind keine Prognose für die Häufigkeit im laufenden Spiel. Die Kampagne mit 33 Bossopfern verdient einen Abgleich mit den tatsächlichen Eintrittswerten und dem Trolllevel.

## Tettel im Browser

Chromium mit Software-Rendering, Seed 7351 und identischem Anfangsbestand. Die ursprünglichen Zeitlimits des Drei-Fenster-Tests liefen nach 1.593 bzw. 1.680 von 1.800 Ticks ab. Für den Vergleich wurde die bestehende Testdatei lokal mit einem zusammenhängenden Fenster von 3.600 Ticks und längerem Echtzeitlimit ausgeführt. Beide Varianten bestanden die Bestands- und Verkaufsprüfungen. Kein Tageswechsel und keine Aussage über 100 Tage Mitarbeiterleistung.

| Priorität | Ticks | Laufanteil | Einheiten verkauft | Umsatz | Maximale Schlange | Abgänge ohne Kauf |
|---|---:|---:|---:|---:|---:|---:|
| Kasse | 3.607 | 80,5 % | 9 | 44 | 2 | 0 |
| Auffüllen | 3.604 | 74,1 % | 11 | 52 | 3 | 0 |

## Reproduktion

Node 24.24.0, je Kombination ein leeres Ausgabeverzeichnis. Die automatisierte Bedienung prüft alle 200 Ticks Waren, kauft Funde, füllt Regale und schmiedet Standardware. Keine Kredite. Der unbewirtschaftete Laden bedient keine Kunden. Die Lichtvariante setzt zu Beginn bis zu drei regulär bezahlte Lichtquellen auf Ebene 3. Keine weiteren Kräfte. Die Stichproben zur Heldenbewegung erfolgen alle 50 Ticks.

```bash
root="$PWD"
for seed in 42 7351; do
  for mode in absent forge; do
    for light in passive kindle-shortcut; do
      dir="$root/measurement-$seed-$mode-$light"
      mkdir "$dir" || exit 1
      (cd "$dir" && AUDIT_DAYS=100 AUDIT_SEED="$seed" AUDIT_MODES="$mode" \
        AUDIT_GALLERY_TREATMENTS="$light" AUDIT_COMMISSION_DEMAND=1 \
        AUDIT_PROGRESSION_LOOP=1 AUDIT_PULSE=1 \
        node --max-old-space-size=6144 "$root/tools/analysis/gameplay-100day-audit.mjs")
    done
  done
done
node tools/analysis/ordinary-combat-matrix.mjs > matrix.json
node tools/analysis/boss-readiness-matrix.mjs > boss.json
```
