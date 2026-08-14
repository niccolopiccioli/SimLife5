# Log del Loop — sequential/safe

## Ciclo T1 — Punti da difendere (tennis) · in corso
- ✅ engine: isMandatoryEntry (top30→Slam/Masters, top8→Finals) + totalPointsToDefend
- ✅ UI: Scegli tornei (badge Difendi pt / Obbligatorio / summary) + Ranking riepilogo
- ✅ liveMatch: Q points unificati sulla chiave t.id (no drift _qr)
- 🔄 da fare: scadenza punti partecipanti-aware in simulateTennisRange + pressione mediatica skip + AI eventOf (punti difesi)
- ⏳ gate + README v0.8.15 + commit

## ⏸️ PAUSATO dall'utente (2026-08-14, metà ciclo 1 refactor)
- NewCareer.tsx: -1.250 righe form morti, committato (ed943e8)
- split sections.tsx annullato per regola critica (gameplay first)
