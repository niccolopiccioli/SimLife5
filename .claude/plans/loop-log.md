# Log del Loop — sequential/safe

## ✅ T6 COMPLETATA — Core: avanza evento intelligente (cf85b73, v0.8.20)
Fix bug utente: data ferma su Avanza evento/Stagione. advanceToNextEvent salta gli eventi "di oggi",
F1 nextRaceDate esclude i GP conclusi (niente doppie sim né freeze). Smoke + verifica UI 3 sport.

## ✅ T5 COMPLETATA — Calcio: obiettivi board adattivi (90a7c31, v0.8.19)
adaptBoardObjectives a ~60% del campionato · fiducia +4/-6 · news dedicata · smoke.
Verificato runtime: 'Salvezza tranquilla' → 'Top 4 e Champions' + news + conf aggiornata.

## ✅ T4 COMPLETATA — Calcio: AI mercato intelligente (541631f + b5cff04, v0.8.18)
Finestre rispettate · caccia al potenziale con news · svecchiamento rose · fix filtri venditore (mercato AI era morto).
Verifica runtime: 14 affari in agosto, 0 in marzo. Smoke flaky (lineup) reso deterministico.

## ✅ MILESTONE — 4 pilastri tennis COMPLETATI
- T1 v0.8.15: punti difesi + obblighi + pressione media + AI eventOf (22e15e1)
- T2 v0.8.16: trasferte/carico calendario cablati + UI strategica (ba4dc5a)
- T3 v0.8.17: ranking live per round + proiezione Match Live (a348822)

## Run attuale: 5 iterazioni completate, tutte verdi e committate (v0.8.14 → v0.8.19)
Stop condition raggiunta per questo run (checkpoint di sessione): prossimo run riparte
dal backlog CALCIO (promesse giocatori, gerarchie spogliatoio, eventi random) poi F1.

## ⏸️ Storico
- refactor NewCareer (-1.250 righe form morti, ed943e8); split sections.tsx annullato per regola critica
