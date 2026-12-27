# Dungeon Shop Master · v62 · Kampagnenvergleich vom 27.12.2026

Messbasis [#628](https://github.com/testlearnernord/Dungeon-Shop-Master/pull/628) auf main 6bc3866. Refs #428, #599, #619, #376. Keine Änderungen an Spielverhalten, Ökonomie oder Balancing.

Vier vollständige 100-Tage-Kampagnen und vier Zwischenstände. Die Testumgebung ging während der längeren Läufe offline. Die Tabellen enthalten ausschließlich abgelesene Werte. Die vollständigen Läufe ohne Handel und die kürzeren Handelsläufe haben verschiedene Beobachtungszeiten.

## Vergleich am selben Stichtag

Alle acht Welten haben Tag 21 erreicht. „Tiefe“ ist die tiefste beobachtete Ebene. Bereits zu Beginn können Helden auf Ebene 4 stehen. Die vier Handelsläufe erreichten Ebene 10 spätestens an Tag 7. Die vier Läufe ohne Handel erreichten bis Tag 7 höchstens Ebene 4.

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

**Höchste Prüfpriorität** hat Seed 42 mit Licht und ohne Handel. An Tag 100 waren 19 von 20 Helden auf Ebene 1 mit dem Status exploring und dem Plan stay. Seit Tag 13 gab es keine EP mehr. Nach Tag 20 lagen dennoch 536 Ankünfte und 536 Ladenabgänge ohne Kauf vor. Vor einer Änderung die Zielwahl, das letzte besuchte Feld, die Erreichbarkeit des Ziels und die Erholung nach erfolglosem Einkauf gemeinsam aufzeichnen. Ein bestimmter Fehler im Wegfinder ist noch nicht bewiesen.

## Handel · letzter gesicherter Stand pro Lauf

| Seed | Licht | Tage | Tote | Ø Level | Maximum | Kasse | Umsatz | Heldengold | Angebotsbeobachtungen |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 42 | aus | 49 | 53 | 19,70 | 44 | 0 | 10.136 | 6.462 | 1.873 |
| 42 | an | 39 | 6 | 18,85 | 31 | 1 | 4.524 | 6.194 | 2.098 |
| 7351 | aus | 37 | 2 | 29,55 | 40 | 1 | 6.210 | 8.316 | 4.059 |
| 7351 | an | 38 | 5 | 28,95 | 44 | 0 | 6.681 | 7.686 | 3.811 |

Die Umsatzsummen sind wegen der verschiedenen Laufzeiten nicht direkt vergleichbar. Die Kasse kann nach einem Nullstand wieder Einnahmen erzielen. Angebote können wiederholt vom selben Helden kommen. Der Test lässt sie auslaufen. Kein Schluss auf bezahlte Aufträge.

**Liquidität an Tag 13 bei Seed 7351.** Ohne Licht ergeben 20 Startgold plus 3.288 Umsatz minus 1.258 Großhandel minus 2.050 Ankauf genau 0 Gold. Mit Licht ergeben 20 plus 3.259 minus 1.241 minus 2.038 ebenfalls 0. Die Helden halten 4.116 bzw. 3.956 Gold. Vor Preisänderungen eine kontrollierte Händlervariante mit Ankaufslimit und Reserven für Brot und Heilkräuter gegenüberstellen. Die Einkaufsstrategie ist Teil des Testaufbaus.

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
