# Sports Career Simulator

Deep managerial / sports simulation. 3 sports (Calcio, Formula 1, Tennis), 6 carriere modalità, motors specifici, sistema economico, salvataggi locali.

## Stack
- Vite + React + TypeScript (strict)
- TailwindCSS v3 (dark theme già cablata)
- Zustand per stato globale
- React Router per routing
- Persistenza via localStorage con chunking (saves > 1.5MB automaticamente splittati)
- Zero backend: gira interamente nel browser

## Quick start

```bash
pnpm install       # installerà deps
pnpm dev           # avvia Vite su http://localhost:5173
pnpm typecheck     # tsc in modalità no-emit
pnpm build         # build di produzione in dist/
pnpm tsx --tsconfig tsconfig.app.json scripts/smoke.ts   # smoke test runtime motori
```

## Verifica successive (AGENTS.md per agenti futuri)

Dopo qualsiasi modifica:

1. `pnpm typecheck` — deve completare senza output.
2. `pnpm tsx --tsconfig tsconfig.app.json scripts/smoke.ts` — devono comparire solo ✓.
3. `pnpm build` — deve completare in < 5s senza errori.

## Architettura

```
src/
  config/       costanti centralizzate + preset di difficoltà
  types/        modello di dominio completo (Save, Foot*, F1*, Tennis*)
  data/          generatori di dati demo (football/f1/tennis/sponsors)
  engine/
    common/      time, injuries, news, reputation (multi-sport)
    football/    match + calendario (round-robin, standings, season-end)
    f1/          qualifying + race lap-by-lap + PU allocation + season
    tennis/      point/game/set/match + qualifying + tournament + ranking + season
  lib/
    util/        rng, math, format, date, placeholder SVG
    storage/     save system (localStorage con chunking)
    career/      createNewSave — build del Save da CareerSetup
  store/         Zustand store (active save, settings, save index)
  components/    ui/ (Card/Button/Tabs/Modal/Badge/Avatar), layout/ (CareerShell)
  pages/         Home, NewCareer, Career/{Career, menu, sections}, Settings, Database
scripts/smoke.ts smoke test runtime dei motors
```

## Cosa fa già

- Homepage con lista carriere salvate (continua/duplica/elimina) + sezione "ultime attività".
- Wizard nuova carriera: sport → modalità (6 modalità) → difficoltà → identità → scelta club/team → creazione Save + redirect a carriera.
- Sidebar per modalità (vedi `pages/Career/menu.ts`); topbar con controlli tempo (+1 giorno, +1 settimana, Avanza evento, Simula stagione).
- Dashboard specifica per calcio / F1 / tennis che mostra prossima gara / classifica / statistiche tennista / ultimi risultati / notizie.
- Sectioni collegabili: Rosa, Tattiche, Allenamento, Mercato, Scouting, Giovanili, Staff, Finanze, Sponsor, Calendario, Classifiche, Risultati, Notizie, Storico, Profilo, Contratto, Rivalità, Strategia, Scegli tornei, Tornei, Piloti, Monoposto, R&D, Strutture, Mercato piloti, Impostazioni.
- Motori di simulazione funzionanti (verificati con smoke test):
  - Calcio: simulazione con xG, marcatori, assist, cartellini, sostituzioni, infortuni, voti, forma, morale, fatica; classifica che si aggiorna; round-robin; rigenerazione schedule stagione.
  - Calcio — mondo espanso: 25 nazioni / ~900 club (top division hand-written per ITA/ENG/ESP, resto procedurale), 63 campionati su 2-3 tier con promozioni/retrocessioni a fine stagione (3 per confine), Champions League + Europa League a 32 (bracket single-elim con `CUP_TBD` risolto round per round, tie-break a coin flip), reseed continentale stagionale dalle classifiche D1.
  - F1: qualifica, gara lap-by-lap con degrado gomme, pit stop, meteo, DNF, guasti, incidenti; punti top10 + giro veloce; championship piloti/costruttori.
  - Tennis: punto/game/set/match con superficie + clutch; tie-break; torneo completo seeded; ranking ricalcolato.
- Time engine centralizzato che smista sugli sport-specific managers e chiude la stagione (roll season-end con nuova stagione).
- News generate dinamicamente dai risultati delle simulazioni (marcatori, vittorie, infortuni, titoli).
- Gestione save completa con chunking automatico e autosave completo (toggle in Settings). Il mondo calcio ora pesa ~7-9MB di JSON (906 club, ~7.500 giocatori) → ~5 chunk; entro la quota Chrome/Firefox, stretto su Safari.
- Database browser globale (Calcio/F1/Tennis) disponibile senza carriera attiva.

## Completato in v0.2

- Sistema contrattuale (rinnovi, controfferte, decisioni bloccanti) — `engine/common/contracts.ts`
- Sponsor marketplace con obiettivi e bonus stagionali — `economy.ts` + UI
- World AI a fine stagione (sviluppo, trasferimenti IA, board confidence) — `worldAi.ts`
- Talenti stagionali (youth football / rookies F1 / challenger tennis) — `talents.ts`
- Rivalità esplicite (derby, ranking, H2H) — `rivalries.ts`
- Grafici Recharts (finanze, forma, classifica) — `components/ui/Charts.tsx`
- Record persistenti per carriera — `records.ts` + sezione Hall of Fame
- Curve carriera età/fase (youth→veteran) — `development.ts`
- Import/Export JSON (Saves + Impostazioni carriera)
- Notifiche con segna-come-letto + modal decisioni
- R&D F1 a coda con settimane e rischio fallimento — `engine/f1/rnd.ts`
- Strategia F1 per pilota persistita in `flags.strategy_<driverId>`
- Achievement system (12 badge) — `achievements.ts`
- Economia mensile (stipendi, sponsor, matchday)

## Completato in v0.3

- Trasferimenti club-to-club con bid / controfferta / cessioni — `engine/football/transfers.ts`
- Conferenze stampa (tonalità confident/humble/fiery/diplomatic) — `engine/common/press.ts`
- Cronache / highlight reel partite e GP — `engine/common/matchReport.ts`
- Premi di fine stagione — `engine/common/awards.ts`
- Staff tennis assumente (coach, fisio, mental, analyst) — `engine/common/tennisStaff.ts`
- Profilo con grafici OVR / punti / ranking multi-stagione
- Record e premi calcolati PRIMA del reset stats a fine stagione

## Completato in v0.4

- Match Day live (1° tempo → HT tattico → 2° tempo) — `engine/football/liveMatch.ts`
- Fix `roundsRemaining` leghe + season-end più coerente
- Infermeria (cure intensive, riposo fatica) — `medical.ts`
- Scouting fog-of-war + crediti report — `scouting.ts`
- Tracker obiettivi board/carriera — `objectives.ts`

## Completato in v0.5

- F1 Race Weekend live (quali → strategia → gara) — `engine/f1/raceWeekend.ts`
- Tennis Match Live set-per-set — `engine/tennis/liveMatch.ts`
- Mercato lavoro allenatori/TP (offerte e cambio club) — `engine/common/jobs.ts`
- Share card carriera (JSON + testo clipboard) — `lib/career/share.ts`
- Rosa con scheda giocatore dettagliata (modal)
- Home con ultime carriere + feature strip

## Completato in v0.6

- Campo tattico visuale + Auto XI per formazione — `engine/football/lineup.ts`
- Sostituzioni nominative all'intervallo (max 3) + telecronaca colorata — `liveMatch.ts`
- Briefing settimanale multi-sport — `engine/common/weeklyBrief.ts`
- Pre-partita (forma, H2H, minacce, pronostico, tips) — `engine/football/prematch.ts`
- Media Power Ranking campionato — `engine/football/powerRankings.ts`
- Mercato staff calcio/F1 (assumi/licenzia + effetti weekly) — `engine/common/clubStaff.ts`
- Prestiti giovanili con crescita OVR e richiamo — `engine/football/youth.ts`
- Menu: Briefing, Pre-partita, Power Rank

## Completato in v0.7

- Agenti + clausole multi-anno (release, sell-on, buyback, premio firma, fee agente) — `engine/football/agents.ts` + transfers
- Finestre di mercato estate/inverno — `engine/football/transferWindow.ts`
- Tifosi & boardroom (sentiment, attendance, crisi panchina) — `engine/common/fans.ts`
- Season Review cinematografica + archivio — `engine/common/seasonReview.ts`
- Vault highlight carriera — `engine/common/highlights.ts`
- Sostituzioni nominative anche nel 2° tempo (tra gli step)
- Match Day minute-step con pitch live (già v0.6+)

## Completato in v0.8

- Infrastrutture club calcio (stadio/training/youth/medical/scouting) — `clubFacilities.ts`
- Discorso pre-gara (5 toni, morale/forma/aggressività) — `teamTalk.ts`
- Carriera giocatore approfondita (focus crescita, obiettivi, richiesta cessione) — `playerCareer.ts`
- Archi narrativi dinamici — `storyArc.ts`
- Tennis Race to Finals — `engine/tennis/race.ts`
- F1 Junior Academy (sviluppo + promozione sedile) — `engine/f1/academy.ts`
- Risoluzione offerte trasferimento outbound per football_player

## Completato in v0.8.2

- Coppe nazionali per 25 nazioni + extra time/rigori + sezione Coppe — `cup.ts` + `cupTrack.ts` + `calendar.ts`

## Completato in v0.8.3

- Capitano / vice-capitano: leadership, coesione, boost XI, tick morale — `engine/football/leadership.ts`

## Completato in v0.8.4

- F1 prove libere + setup carico/bilanciamento (effetto su quali/gara) — `engine/f1/setup.ts` + `raceWeekend.ts`

## Completato in v0.8.5

- Prestiti prima squadra (in/out, fee, richiamo, tick) — `engine/football/loans.ts`

## Completato in v0.8.6

- Coaching tennis dal box (piani, visite, effetto game) — `engine/tennis/coaching.ts` + liveMatch

## Completato in v0.8.7

- Familiarità tattica modulo/stile (drop al cambio, tick training, boost XI) — `engine/football/familiarity.ts`

## Completato in v0.8.8

- Calendario tennis ATP 2026 ufficiale (date, categorie, eventi paralleli) — `data/demo/tennis.ts`

## Completato in v0.8.9

- Qualificazioni tennis: taglio tabellone, draw Q, wildcard, lucky loser — `engine/tennis/qualifying.ts` + liveMatch + schedule

## Completato in v0.8.10

- Tabellone tennis live persistente + campo broadcast — `engine/tennis` + TennisCourt

## Completato in v0.8.11

- Allocazione PU F1 (ICE/ERS/cambio, usura, ricambi, penalità griglia) — `engine/f1/powerUnit.ts`

## Completato in v0.8.12

- Ordini di scuderia F1 (hold / prefer #1, radio, morale) — `engine/f1/teamOrders.ts`

## Completato in v0.8.13

- Nazionali calcio: finestre FIFA, convocazioni, caps, assenze — `engine/football/internationals.ts`

## Completato in v0.8.23

- Restyle /saves: header con kicker + CTA nuova carriera, righe con stripe sport, Continua nel colore dello sport, statistiche reali (sport/modalità attive, ultimo aggiornamento) — `pages/Saves.tsx`

## Completato in v0.8.22

- Restyle HOME: sezioni con kicker, CTA col colore sport dell'ultima carriera, card carriere ristrutturate, badge dati reali, rimozione animazioni decorative — `pages/Home.tsx`

## Completato in v0.8.21

- Design system v2 (FASE 1 restyle): `DESIGN_SYSTEM.md` + token palette/typography/spacing/stati
- Fondamenta applicate: index.css riscritto (layer base/components, chip con dot, btn-primary a contrasto, focus-visible), tailwind config aggiornata, Stat con delta ↑↓, Card con kicker
- Restyle progressivo schermate (FASE 2) in corso: HOME → /saves → wizard → layout → tennis → calcio → F1 → database → settings

## Completato in v0.8.20

- Avanza evento intelligente: se sei già su un evento salta al prossimo futuro (niente più +1 giorno sprecati) — `advanceToNextEvent`
- F1: `nextRaceDate` salta i GP già nei risultati (fix date congelate + doppie simulazioni post-weekend)
- Smoke test: advanceToNextEvent calcio/F1 + skip gare concluse

## Completato in v0.8.19

- Obiettivi board adattivi: a metà stagione l'obiettivo nazionale si adegua alla classifica — `objectives.ts` `adaptBoardObjectives` + `adaptGoalFromPosition`, agganciato in `tickWorldWeekly`
- Fiducia dirigenza: +4 se l'obiettivo sale, -6 se declassato a salvezza, news dedicata
- Smoke test: adattamento obiettivi per posizione (vetta/metà/salvezza)

## Completato in v0.8.18

- AI mercato: finestre rispettate (gen/lug-ago), caccia al potenziale con news, svecchiamento rose — `worldAi.ts`
- Fix filtri venditore (`>16` → `>13`): il mercato AI era di fatto morto, ora gira davvero
- Smoke test: finestre aperte/chiuse + svecchiamento rose

## Completato in v0.8.17

- Ranking live: ricalcolo a ogni round dei tornei simulati — `simulateTournament`
- Proiezione ranking in Match Live: posizione attuale + "Vinci → ~#N" prima di ogni turno — `projectedRank`
- Smoke test: projectedRank (proiezione vittoria + zero extra)

## Completato in v0.8.16

- Trasferte cablate nella simulazione: `applyTravel` chiamato nel weekly sim e nei match live — voli, back-to-back e Slam costano fatica e rischio infortunio
- Scegli tornei mostra per evento: costo fatica previsto, rischio infortunio, skill superficie
- Header stato atleta (fatica, superficie migliore, forma) nella scelta tornei
- Smoke test: previewTravel/applyTravel/bestSurface

## Completato in v0.8.15

- Punti difesi anno su anno (scadenza 52 settimane a ogni edizione, anche se salti il torneo) — `engine/tennis/tournament.ts` + `engine/common/time.ts`
- Obblighi ranking top-30 (Slam/Masters) e top-8 (Finals) con UI bloccata — `isMandatoryEntry`
- Scelta tornei strategica: badge "Difendi N pt", totale in scadenza, riepilogo nel Ranking
- Pressione mediatica se salti tornei con punti difesi (reputazione, fiducia, news) — `applySkipPressure`
- AI pianificazione stagione: nei conflitti settimanali sceglie l'evento con più punti difesi — `simulateTennisRange`
- Punti qualificazione unificati sulla chiave del torneo (eliminato drift `_qr`)

## Completato in v0.8.14

- Condizioni campo tennis (indoor/vento/caldo/umido/pioggia) — `engine/tennis/conditions.ts`

## Roadmap futura (nice-to-have)

- Cloud sync opzionale.
- Modalità multiplayer / leghe online.
- Editor database club custom.

## Note

- Tutti gli avatar/loghi sono placeholder SVG generati deterministicamente (vedi `lib/util/placeholder.ts`) — non dipendiamo da asset binari esterni. Sostituibili con asset locali (`/public/...`) cambiando le funzioni del modulo.
- Lo style di codice: niente commenti garden-variety, solo docstring sui file/policy. Seguito "no comments unless asked".
- Tutta la logica di simulazione è nei engines/, separata dai componenti grafici. I componenti chiamano direttamente gli engine e packetizzano i risultati.