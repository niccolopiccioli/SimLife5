# Log del Loop — sequential/safe

## ⏸️ PAUSATO dall'utente (2026-08-14, metà ciclo 1)

## Ciclo 1 — Organizzazione e restyle codice (in corso, interrotto in punto sicuro)
- 2026-08-14 · analisi: priorità utente → riorganizzare il codice ("è un casino il tutto")
- ✅ `NewCareer.tsx`: rimossi 1.250 righe di vecchi form wizard morti (3645 → 2395), puliti import orfani, typecheck verde — COMMITTATO
- ⏳ `sections.tsx` (4.494 righe monolitico): split in `src/pages/Career/sections/` per dominio
  (index+helpers, dashboard, squad, market, competitions, economy, career, f1, tennis, live, misc)
  - Fatto: analisi simboli→modulo e usi cross-block (`/tmp/opencode/analyze_split.py`, report in `/tmp/opencode/split_report.json`)
  - Da fare: generare i 12 file, barrel `sections.tsx`, typecheck iterativo, smoke+build, commit

## Checklist cicli futuri
- [ ] Split sections.tsx (riprendere da sopra)
- [ ] Allenamento individuale FM (feature ad alto valore individuata nel ciclo 1)
