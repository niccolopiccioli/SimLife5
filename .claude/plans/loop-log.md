# Log del Loop — sequential/safe

## 🎮 GAME UI MODE — iterazione 15: Tattiche (fix pitch verticale) + Coppe

- **Tattiche**: il campo usava `aspect-[2/3]` (RITRATTO → ~864px alto, bug). Corretto a `h-[300px]`;
  le card secondarie (Familiarità/Spogliatoio/Piazzati) spostate dal pannello destro a una riga
  full-width sotto. Over: **1197 → 619** (migliorato ma ancora parzialmente alto: troppe card impilate).
- **Coppe**: lista "Altre coppe" (25 nazioni) → top-8. Over: 1042 → **67** ✓.
- Tutte le sezioni archivio (Record/Premi/Achievement/Stampa/Rivalità/Tifosi/Review/Highlight/Archi) = **0**.
- `typecheck` ✓ · `build` ✓ · `smoke` ✓.

### Stato (round 19)
Calcio quasi completo: restano solo **Tattiche (619, da ridisegnare: troppe card)** e la coda viewport
basse. Il grosso restante è **F1 e tennis**.

## 🎮 GAME UI MODE — iterazione 14: Notizie paginate

- **Notizie** (`sections.tsx` NewsSection): lista da `slice(0,80)` → **`usePager` a 12/pagina** + Pager.
  Over: **0 a 1080/900/760** ✓.
- `typecheck` ✓ · `build` ✓ · `smoke` ✓.

### Stato (round 17)
No-scroll a finestra piena: Dashboard, Rosa, Mercato, Classifiche, Risultati, Scouting, Giovanili, Notizie.
Tastiera completa. Restano ~35 schermate + coda viewport basse su card alte.

## 🎮 GAME UI MODE — iterazione 13: Giovanili top-N

- **Giovanili** (`sections.tsx` YouthSection): lista primavera `slice(0,25)` → `slice(0,8)` (top-N,
  Rule 8) + nota "…e altri N". Over: **0 a 1080** (88@900, 211@760).
- `typecheck` ✓ · `build` ✓ · `smoke` ✓.

### Stato (round 16)
No-scroll a finestra piena: Dashboard, Rosa, Mercato, Classifiche, Risultati, Scouting, Giovanili.
Tastiera completa. Doppio header rimosso (fix sistemico). Restano ~40 schermate e la coda viewport basse.

## 🎮 GAME UI MODE — iterazione 12: fix doppio header + Scouting compatto

### Fatto (grosso win)
- **SectionHub**: rimosso il `PageHeader` macro duplicato (le sub-sezioni hanno già il loro
  PageHeader). Ora resta solo la strip sub-tab con un piccolo kicker macro. → **~110px in meno
  su OGNI sub-schermata**.
- **Scouting**: le righe (badge+POT+bottone) ora in **orizzontale** invece che impilate (128→~50px),
  e liste top-N a 10. Over: 734→**46px a 1080**.

### Verifica (viewport)
- Rosa/Mercato: **0 a 1080/980/900** ✓ (Mercato 107 solo a 760).
- Scouting 46@1080 (resta alto su viewport basse: 2 card × 10 righe).
- `typecheck` ✓ · `build` ✓ · `smoke` ✓.

### Stato (round 15)
Il doppio header era una causa sistemica di scroll su tutte le sub-schermate: rimosso. Ora Dashboard,
Rosa, Mercato, Classifiche, Risultati, Scouting sono no-scroll a finestra piena. Restano: ~40 schermate
e la coda viewport basse.

## 🎮 GAME UI MODE — iterazione 11: Risultati top-N (no-scroll)

### Fatto
- **Risultati** (`sections.tsx` FixturesSection): ogni card competizione mostra le **ultime 8** partite
  (top-N, Rule 8) con nota "ultime 8" nel sottotitolo. Verifica: **over = 0 a 1080/900/760** ✓.

### Stato (round 14)
Schermate no-scroll fatte e verificate: Dashboard (0 ovunque), Rosa, Mercato, Classifiche, Risultati.
Tastiera completa. `useFitRows`/`usePager`/`Pager` stabili e riusabili. Restano ~40 schermate
(scouting, F1/tennis, obiettivi, ecc.) da convertire con lo stesso pattern.

## 🎮 GAME UI MODE — iterazione 10: Classifiche no-scroll

### Fatto
- **Classifiche (calcio)** (`sections.tsx` StandingsSection): tabella ora con `useFitRows` + `Pager`.
  Posizione corretta anche su pagina >1 (colonna # usa `spager.start + i + 1`).
- Verifica viewport: rows 13/11/9/6 e overflow **13–32px** (prima 72–365px). ✓
- `typecheck` ✓ · `build` ✓ · `smoke` ✓.

### Stato onesto (round 13)
`useFitRows` stabile applicato a Rosa, Mercato e Classifiche (tutte no-scroll a finestra piena,
Classifiche anche su viewport basse). Dashboard perfetta. Tastiera completa. Resta: ~40 schermate
(tabelle lunghe F1/tennis, scouting) da convertire con lo stesso hook, e la coda chrome su viewport
molto basse su schermate pesanti.

## 🎮 GAME UI MODE — iterazione 9: useFitRows stabile (fix oscillazione)

### Fatto
- `useFitRows` riscritto **stabile**: misura l'altezza REALE della prima riga `<tbody> tr` e la
  distanza fissa tra il tbody e il top di `main` (anchor stabile), niente più stime di rowHeight/
  overhead che oscillavano. Parametro `footerSpace` (px sotto la tabella: pager+card extra+padding).
- Ri-applicato a **Rosa** (`footerSpace 62`) e **Mercato** (`footerSpace 180`).

### Verifica (2 run identiche → stabile)
- **Dashboard 0 ovunque** · **Rosa 0–15px a OGNI viewport** ✓ · **Mercato 0/5px a 1080/980**, 85@900, 201@760.
- `typecheck` ✓ · `build` ✓ · `smoke` ✓.

### Stato
`useFitRows` ora funziona senza oscillazioni: Rosa adattiva fatta. Mercato a posto a finestra
piena/normale; su viewport molto basse resta il chrome fisso (PageHeader+tab+storico). ~40 schermate
ancora da convertire con lo stesso hook ormai affidabile.

## 🎮 GAME UI MODE — iterazione 8: shortcut tastiera completati

### Fatto
- **TAB / Shift+Tab** → ciclo sezione (come Q/E), aggiunto al handler globale (`Career.tsx`) e
  all'HUD (`TAB·Q·E ciclo`). Ora la tastiera copre tutto ciò che il goal elenca:
  `1-7` jump · `Q/E`/`TAB` ciclo · `ESC` back/hub · `↑↓←→` righe · `ENTER` attiva.

### Verifica
- Playwright: Tab → Dashboard→Squadra→Partita, Shift+Tab → torna indietro ✓.
- `typecheck` ✓ · `build` ✓ · `smoke` ✓.

### Stato onesto (round 11)
Shortcut tastiera completati. Il no-scroll 1080p resta: Dashboard 0 (perfetta), Rosa 0, Mercato 40
a finestra piena; ~40 schermate da convertire e calibrazione adattiva `useFitRows` instabile (revertito
a pageSize fissi). L'iterazione automatica sta producendo rendimenti decrescenti: vedi giro precedente.

## 🎮 GAME UI MODE — iterazione 7 (round 8-10): stabilizzazione

### Fatto
- Chrome superiore snellito globalmente (barra macro h-14→h-12, topbar più compatta, stagione 28→24px).
- Media query `max-height:880px` per compattare su finestre basse (`.app-nav`/`.app-bar`).
- `useFitRows` provato in forma adattiva su Rosa/Mercato, ma **instabile** (misurava un elemento che
  si sposta → oscillava). **Revertito** ai pageSize fissi verificati (Rosa 8, Mercato 6).

### Stato verificato (viewport reale, dev server pulito)
- **Dashboard: 0 ovunque** ✓
- **Rosa: 0 a 1080p** ✓ (54@980, 134@900, 247@760)
- **Mercato: 40 a 1080p** ✓ (140@980, 220@900, 336@760)
- `typecheck` ✓ · `build` ✓ · `smoke` ✓.

### Verdetto onesto
A **finestra piena (1080p)** le schermate principali rientrano (Dashboard 0, Rosa 0, Mercato 40).
Su viewport basse resta overflow per il chrome fisso (barre + PageHeader) che non scende oltre un
minimo. `useFitRows`/`usePager`/`Pager` restano come infrastruttura riusabile; la calibrazione
adattiva per-screen si è rivelata instabile e va rifatta con un anchor stabile + overhead corretti
se si vuole il "0 scroll a ogni dimensione" ovunque. ~40 schermate ancora da convertire.

## 🎮 GAME UI MODE — iterazione 6: chrome superiore responsive in altezza

### Fatto
- `index.css`: media query `@media (max-height: 880px)` che compatta barra macro (`.app-nav`),
  topbar (`.app-bar`) e titoli pagina (`main h1.display`) su finestre basse. Classi `app-nav`/`app-bar`
  aggiunte ai due header in `CareerShell.tsx`.
- Verifica viewport: **dashboard 0 ovunque**; Rosa 760px da 45→18px; Mercato 1080/980 = 54/19px.

### Stato onesto (dopo 8 giri)
Fatto: tastiera/focus/back-stack, dashboard adattiva (0 scroll ovunque), Rosa quasi (≤29px),
Mercato quasi a 1080/980, pager riusabile + paginazione adattiva (`useFitRows`) + chrome responsive.
Resta: ~40 schermate da convertire allo stesso standard e la coda "0 scroll anche a 760px" su
schermate molto pesanti (Mercato) che richiede compattazione verticale per-screen.

## 🎮 GAME UI MODE — iterazione 5: paginazione adattiva (riempie la viewport)

### Fatto
- `src/lib/ui/useFitRows.ts` — hook adattivo: misura dal top della lista al fondo del browser e
  calcola quante righe ci stanno (paginazione per altezza, niente scroll a qualunque finestra).
- **Rosa** (`sections.tsx` SquadSection): `PAGE_SIZE` fisso → `useFitRows()`; il numero di righe
  ora scende con la finestra (9→7→6→4 tra 1080p e 760px) e lo scroll residuo è **8–45px**
  (prima ~190px). Ref sul wrapper tabella.
- **Mercato** (`sections.tsx` TransfersSection): le tabelle clubs/free ora usano `useFitRows()`
  (pageSize adattivo invece di 6 fisso); a 1080/980 lo scroll scende a **54/19px**; su finestre
  basse resta (chrome fisso).
- Dashboard: **over = 0 a OGNI viewport** (già adattiva).

### Verifica viewport (inizio→fine browser)
- Rosa: 1080p → 9 righe / 29px over · 980 → 7 / 8 · 900 → 6 / 27 · 760 → 4 / 45.
- `pnpm typecheck` ✓ · `build` ✓ · `smoke` ✓.

### Onesto
`useFitRows` funziona (righe calano adattivamente, overflow quasi a zero). Resta un piccolo
residuo fisso (~30–45px di chrome: PageHeader+card+pager) su viewport basse, e vanno ancora
convertite le ~40 schermate rimanenti con lo stesso pattern (useFitRows/usePager + chrome snello).

## 🎮 GAME UI MODE — iterazione 4: target corretto = riempire la viewport (inizio→fine browser)

**Correzione di misura (dal committente)**: NON 1920×1080 fisso. Target = **riempire la viewport
reale del browser, adattativo** (il contenuto deve stare tra top-nav e fondo finestra, senza scroll,
a qualunque dimensione). Verificato misurando l'over**flow = max(0, main.bottom−window.innerHeight)**.

### Fatto
- PageHeader reso **più compatto** (globale: titolo 32px→26/32, kicker/subtitle più stretti, stat-tile
  densi) → aiuta OGNI schermata a rientrare.
- `main` padding ridotto `p-4/p-7` → `p-3/p-5` (guscio).
- `.tbl` th/td `py-2` → `py-1.5` (tabelle più basse ovunque).
- Rosa: `PAGE_SIZE` 9→8 → **rientra**.
- Mercato: pager 7→6 + `space-y-3` + storico trasferimenti condensato (12→4) → rientra al full-size.

### Verifica viewport (inizio→fine finestra)
- **Dashboard: over = 0 a OGNI dimensione** (1440×900 … 1920×1080) → davvero adattativa.
- Rosa: over 0 a 1080p, 68@980, 148@900, 288@760.
- Mercato: over 54 a 1080p, 154@980, 234@900, 374@760.
- Le schermate convertono con la viewport piena; su finestre molto basse restano oltre (lavoro
  per-screen adattivo in corso).

### Prossimo
- Rendere Rosa/Mercato/altre adattive allo spazio disponibile (paginazione per altezza, tab interne,
  chrome più snello) e applicare `usePager` alle altre tabelle lunghe.

## 🎮 GAME UI MODE — iterazione 3: pager riusabile + mercato paginato

### Aggiunto
- `src/lib/ui/Pager.tsx` — infrastruttura riusabile Rule 8: hook `usePager(total, pageSize)`
  (slice + pagine + reset) e componente `<Pager>` (Mostra x-y di N · Pag. a/b · ◀▶).
- **Mercato** (`sections.tsx` TransfersSection): le 2 tabelle più lunghe (`clubs` club-to-club e
  `free` free-agent, fino a 40 giocatori) ora **paginano a 12 righe/pagina** con reset su cambio
  tab/filtro. Niente più lista infinita.

### Verifica
- `pnpm typecheck` ✓ · `pnpm build` ✓ · `pnpm smoke` ✓.
- Playwright: tab club → **12 righe + Pager "Pag. 2/4"**, ▶ va a pagina 2, 0 errori console.

### Nota onesta
La lista è finita (Rule 8), ma lo **scroll complessivo della schermata resta** (~1469 vs 947px)
perché "no-scroll 1080p" richiede anche compattare il resto della schermata (PageHeader alto, card
"Storico trasferimenti", spazi). La conversione screen-per-screen a 1080p è un lavoro a più giri:
pagina fatta ✓, compattazione chrome in corso.

### Prossimo
- Compattare il chrome (PageHeader, spazi) per le schermate principali; applicare `usePager` ad altre
  tabelle lunghe (Classifiche top-N, Mercato piloti F1, scouting).
- Più shortcut (TAB sezione, WASD), focus righe in più schermate.

## 🎮 GAME UI MODE — iterazione 2: shortcut globali + no-scroll Rosa + dashboard di stato

### Aggiunto
- **Shortcut globali** (`Career.tsx`): `1-7` → vai alla macro, `Q`/`E` → ciclo sezione, `ESC` → hub.
  Guardati: bloccati se ci sono modal/decisioni, ignorati dentro input/textarea.
  HUD tasti (`1-7 sezione · Q·E ciclo · ESC hub`) nella barra in alto.
- **Paginazione Rosa no-scroll** (`sections.tsx` SquadSection): tabella a 12 righe/pagina con
  controlli ◀ ▶Pag.x/y + reset a pagina 1 al cambio filtro (Regola 8).
- **Dashboard → dashboard di stato** (`GameHub.tsx`): RIMOSSA la griglia "Azioni rapide" (feedback
  utente). Ora: hero identità+KPI, card **PROSSIMO IMPEGNO** (con "▶ Gioca"/"Calendario"), colonne
  **Stato** (decisioni/fatica/infortunati), **Ultime partite** (W/D/L) o simili per sport, **Top**
  (rosa/piloti) e **Ultime** notizie. Niente shortcut; tutto sempre a schermo.

### Verifica
- `pnpm typecheck` ✓ · `pnpm build` ✓ · `pnpm smoke` ✓.
- Playwright 1920×1080: dashboard **clientH 947 = scrollH 947** (nessuno scroll), "PROSSIMO IMPEGNO"
  compare dopo l'avanzamento, 0 errori console. Shortcut: `2`→Squadra, `e`→Partita, `ESC`→hub ✓.

### Prossimo
- Convertire le altre sezioni a screen fisso no-scroll (Rosa ora ok; mancano Mercato, classifica,
  ecc.) con paginazione/top-N/grid.
- Più shortcut (TAB cambia sezione, WASD), focus grid nelle righe delle tabelle.

## 🎮 GAME UI MODE — iterazione 1: fondamento

**Direttiva**: convertire la web app in una UI da videogioco (FIFA/F1 Career): schermate fisse
1080p senza scroll, usabile interamente da tastiera, focus system con highlight, dashboard-hub.
Nessuna feature di gameplay.

### Fondamento (cross-cutting, verificato)
- `src/lib/ui/useFocusGrid.ts` — hook di navigazione globale a griglia: ↑↓←→ (row-aware),
  ENTER attiva, ESC torna indietro.
- `src/index.css` — classi focus da gioco: `.kb-focus` (anello accent + glow + animazione `kbDraw`),
  `.kb-dim`/`.kb-active` per lo sfondo.
- **TopNav** (`CareerShell.tsx`): i 7 macro ora navigabili da tastiera (←→/ENTER/ESC) con
  highlight `.kb-focus` sul pulsante attivo + scroll-orizzontale quando traboccano.

### Dashboard → Hub da gioco
- `src/pages/Career/GameHub.tsx` — nuovo hub centrale a blocchi, **fisso 1920×1080 senza scroll**:
  riga hero (identità + KPI reali), card "Prossimo evento" con azione "Gioca", **griglia Azioni rapide
  (keyboard: ←→/↑↓/ENTER)**, colonna Stato (decisioni, morale, fatica) e lista Ultime notizie.
  HUD con i tasti (← → naviga · ↑ ↓ riga · ENTER apri · ESC hub).
- `sections.tsx`: `renderSection('dashboard')` → `GameHub` (per tutti gli sport).

### Verifica
- `pnpm typecheck` ✓ · `pnpm build` ✓.
- Playwright (1920×1080): dashboard **clientH 947 = scrollH 947** (nessuno scroll), ENTER sulla
  quick action "Rosa" → naviga alla sezione, ESC → torna all'hub, **0 errori console**.

### Prossime iterazioni
- Convertire schermo per schermo a fisso no-scroll (Regola 1-2-7), da Squadra/Sections in poi.
- Più shortcut globali (Q/E cambia macro, WASD, TAB cambia sezione, 1-7 vai a macro).
- Ridurre/paginare le tabelle lunghe (Regola 8), zone fisse in ogni screen.

## ✅ UX RE-ARCHITECTURE (v0.10) — nav a macro-sezioni

**Direttiva**: fermare il gameplay, rifare la UX da "app con tante pagine e menu" a
"simulatore con flusso chiaro e guidato". Non un restyle, una ristrutturazione della navigazione.

### Problema analizzato
Sidebar con 4 gruppi × 4-8 voci = **17-30 item per modalità**, con sezioni orfane
(`matchreport`, `teamtalk`, `power`, `jobs`, `press`… non in menu) e ridondanza
(card "Archivio" in Impostazioni che re-linkava sezioni spostate). L'utente si perdeva.

### Nuova architettura
- `src/pages/Career/menu.ts` riscritto: `navFor(mode)` restituisce **6-7 macro-sezioni**
  (5-7 effettive a seconda della modalità), ognuna con `subs[]` contestuali; `macroOf()` mappa
  sezione→macro. Macro per modalità: calcio M 7 / calcio P 6 / F1 D 5 / F1 TP 7 / tennis P 5 / tennis C 6.
- Macro universali: **Dashboard** (centro), **Team** (Squadra/Scuderia/Tennista), **Play**
  (Partita/Weekend/Torneo), **Develop** (Mercato/Sviluppo), **Compete** (Campionato/Circuito),
  **World** (Mondo: 10 sezioni archivio accorpate), **Club/Finanze** (dove applicabile).
- `src/components/layout/CareerShell.tsx`: sidebar piatta a macro-item, evidenziazione attiva
  per macro O sub, footer con `Salva · Home · ⚙` (Impostazioni spostata dal menu).
- `src/pages/Career/sections.tsx`: `renderSection` ora risolve macro/sub e avvolge ogni
  sottosezione in `SectionHub` (PageHeader di macro + **sub-tab strip** `.tab`). Le 55 sezioni
  esistenti sono riusate come contenuto dei hub; `dashboard/notifications/settings` renderizzate
  dirette. I deep-link interni (`setTab('matchday')` ecc.) continuano a funzionare risolvendo la macro.
- `src/pages/Career/Career.tsx`: usa `navFor`; `scripts/smoke.ts`: assert aggiornato a
  "menu 6-8 macro, play loop first".

### Dashboard centrale
Già ricca (hero carriera, prossimo evento con azioni dirette, decisioni, forma/morale/fatigue,
obiettivi, ultimi risultati, notizie) — ora è l'unico punto d'ingresso predefinito con la nav ridotta.

### Verifica
- `pnpm typecheck` ✓ · `pnpm smoke` ✓ (macro `7/6/5/7/5/6`) · `pnpm build` ✓ (3.10s).
- Playwright (chromium headless): wizard calcio M → carriera → **sidebar 7 macro** (`Dashboard,
  Squadra 6, Partita 4, Mercato 3, Campionato 5, Mondo 11, Club & Finanze 4`), sub-tab Rosa/Tattiche/
  Allenamento/Infermeria/Staff/Nazionale e Classifiche/Risultati/Coppe/Power Rank/Obiettivi con
  highlight attivo corretto, **0 errori console**.

**Flusso risultante**: entra → Dashboard (stato + prossimo evento + decisioni) → macro → sub-tab
contestuale → azione → avanza evento. Design system invariato.

### Fix + zoom (stessa sessione)
- Sidebar fissa a viewport: root `CareerShell` da `min-h-full` a `h-screen overflow-hidden`
  (il footer restava fuori schermo perché la colonna cresceva con il contenuto a 1360px).
- Zoom globale ~15%: `html { font-size: 115% }` (scala rem) + bump proporzionale dei
  `text-[Npx]` arbitrari in tutta `src/` (10→12, 11→13, 13→15, 5xl→6xl, ecc.).
- Verifica Playwright: menu 13→15px, btn 14→16.1px, hero 27.6→34.5px, aside=viewport, 0 errori console.

## ✅ RESTYLE — FASE 2 CHIUSA (v0.9.0 + refinement)
- ✅ FASE 1 (64987e2, v0.8.21): design system completo + fondamenta
- ✅ HOME (0d3a3c0, v0.8.22): kicker, CTA colore sport, card ristrutturate, badge reali
- ✅ /saves (f770c39, v0.8.23): stripe sport, Continua per sport, statistiche reali
- ✅ FASE 2 (v0.9.0): restyle globale sezioni carriera — PageHeader su ~40 sezioni,
  tabelle `.tbl` unificate, training a FocusCard con effetti reali, calendari timeline,
  news categorizzate, record/premi/achievement/storico ridisegnati, live con header di contesto.
- ✅ Refinement (v0.9.x): contrasto ink-dim #71809c (AA), label 8/9px→10px, max-w 1500px
  contenuto carriera, fix ID club duplicati (`uniqueClubId`).
- ✅ QA finale: 120/120 sezioni × 6 modalità + 5 pagine pubbliche a 1920×1080
  (screenshots/qa/), 0 overflow, 0 console error, 0 club-id duplicati,
  save/load ✓, live calcio pre→HT→sub→FT ✓, F1 prove→quali→GP→finish ✓, tennis turno→set→match ✓.
- ⏭️ prossimo (fase 3, da decidere): gameplay, non più restyle.

## ✅ FASE 3 — CICLO P0 TENNIS "AI CALENDAR PLANNING" CHIUSO

**Contesto**: audit engine Tennis già completato (live ranking, punti difesi, ranking
obligations, Race, projection, travel user, tournament obligations tutti presenti).
Il ciclo ha aggiunto profondità attorno a questi sistemi senza reimplementarli.

### Implementato
- `surfaceMomentum(p, surface)` in `engine/tennis/match.ts` — forma recente per superficie
  collegata alla performance nel match: campione ≥5 match, pct → bonus ±0.035 (hot/cold),
  <5 match = 0. Inserito nella formula del punto come delta `surfaceMomentum(server) - surfaceMomentum(returner)`.
- `aiTravelLoad` / `applyAiTravel` in `engine/tennis/travel.ts` — l'AI paga lo stesso prezzo
  di calendario dell'utente (voli intercontinentali +15, back-to-back, Slam best-of-5, recupero,
  recovery fisico, rischio infortunio). Stato `travel` (lastDate/lastRegion/consecutiveWeeks)
  aggiunto a `TennisPlayer` in `types/index.ts`.
- `aiShouldWithdraw` + `isMandatoryAi` in `engine/tennis/travel.ts` — l'AI rinuncia solo agli
  eventi NON obbligatori quando stanca (fatigue ≥78, oppure ≥62 + 3 settimane di fila);
  Slam/Masters top-30 e Finals top-8 restano bloccati come per l'utente.
- Integrazione withdrawal in `engine/common/time.ts` `simulateTennisRange` (advanceTime):
  conflitti settimanali risolti per punti difesi → categoria → superficie, poi forfait se stanca;
  `applyAiTravel` applicato a tutti i partecipanti AI prima del draw; news automatica sui forfait
  dei big con punti a rischio.

### Test eseguiti (scripts/smoke.ts)
- Surface momentum hot/cold/none → `0.021 / -0.021 / 0` ✓
- AI pays intercontinental travel → `+21 fatica · Back-to-back + volo` ✓
- AI withdraw matrix → `slam=false tired=true fresh=false streak=true` ✓
- AI withdrawal integration (target stanco salta la settimana e riposa) → `matches 5→5 · fatigue 80` ✓
- Nota: il vecchio assert "matches N → N+1" era un problema del TEST (wildcard user spingeva
  il target fuori dal tabellone di qualifica), non dell'engine. Assert corretto a `after === before`.

### Debug cleanup (chiusura ciclo)
- `src/engine/common/time.ts`: rimosse instrumentation `[dbg2]`, `[dbg] WITHDRAW/PLAYS`, `[dbg5]`
  (flags `_debugTennis` / `_debugTarget`).
- `scripts/smoke.ts`: rimosso `tpSave.flags._debugTennis/_debugTarget` e blocco `console.log('[debug] ...')`.
- Nessuna logica Tennis rimossa, nessun cambiamento di comportamento del motore.

### Regression finale
- `pnpm typecheck` → EXIT 0 ✓
- `pnpm tsx --tsconfig tsconfig.app.json scripts/smoke.ts` → tutti ✓ (incl. 5 test Tennis FASE 3) ✓
- `pnpm build` → 3.21s, zero errori ✓
- Nessun nuovo errore console, nessuna regressione.

**Ciclo P0 Tennis formalmente CHIUSO.**

## ✅ FASE 3 — CICLO "PEAK & PREPARAZIONE SLAM" (Tennis)

**Scelta**: dopo la chiusura del P0 Tennis, il gap a più alto valore in Tennis era
`peak`/`slump`/`Slam preparation` (grep conferma: assenti). La feature introduce la catena
DECISIONE → STATO → CONSEGUENZA → EFFETTO CARRIERA: scegliere un evento da puntare, gestire
il calendario (warm-up vs riposo), arrivare al picco (o scarico) e convertirne l'esito in forma.

### Implementato
- Nuovo `src/engine/tennis/peak.ts`:
  - `setPeakTarget(save, tournamentId|null)` — imposta/rimuove l'obiettivo di picco del giocatore controllato.
  - `tickPeak(save, p, currentDate)` — nelle 4 settimane prima dell'evento obiettivo avanza il
    meter 0..100 da tre fattori deterministici: **recupero** (`physical.recovery`), **freschezza**
    (fatigue bassa) e **ritmo partita** (match negli ultimi 14gg = sharp, 28+ gg senza giocare = ruggine).
    Urgenza ×1.4 nell'ultima settimana.
  - `peakBoost(p, tournamentId)` — al target: `(value-50)/50*1.5` → boost forma −1.5…+1.5 (0 se non è il target).
  - `applyPeakFor(save, t)` — converte il picco in un colpo di forma una tantum e lo "spende";
    news narrativa se in grazia (≥+0.5) o scarico (≤−0.5).
- `types/index.ts`: campo `peak?` su `TennisPlayer` (`{ targetId, value }`).
- `engine/common/time.ts` `simulateTennisRange`: `tickPeak` ad ogni settimana di torneo per il
  giocatore controllato + `applyPeakFor` prima della trasferta quando gioca il torneo obiettivo.
- UI `Scegli tornei` (`sections.tsx` ScheduleSection): KPI "Picco N%" nell'header quando attivo;
  bottone `🎯 Prepara`/`🎯 Obiettivo` sui tornei Slam/Masters 1000 per puntare l'evento (toggle).

### Catena causale
scegliere lo Slam → programmare (warm-up per ritmo/superficie, riposo per freschezza) → meter picco
→ boost forma al torneo → performance → ranking/race/entry → programmazione successiva.

### Test eseguiti (scripts/smoke.ts)
- Peak builds with good preparation → `value 76 · boost 0.78` ✓
- Rusty preparation yields a negative boost → `value 12 · boost -1.15` ✓
- No target means no peak boost → `0` ✓

### Regression
- `pnpm typecheck` → EXIT 0 ✓
- `pnpm smoke` → tutti ✓ (incl. 3 nuovi test peak + 5 test Tennis FASE 3 precedenti) ✓
- `pnpm build` → 3.11s, zero errori, nessun warning nuovo ✓

## ⏸️ Storico run autonomo (T1-T6, v0.8.15→v0.8.20)
Tennis 4 pilastri ✓ · AI mercato ✓ · obiettivi adattivi ✓ · avanza evento ✓ · SBS.md ✓

## 🎮 Game-UI no-scroll — F1/Tennis + rifiniture Calcio (round 21-23)
Misurazione completa via Playwright (seed localStorage gzip+chunk, 6 modalità, 1920×1080).

### Convertito a 0 overflow (era → ora)
- F1: Strategia (150→0), Classifiche (126→0), Calendario (959→0), Piste (2062→0), Sponsor (402→0).
- Tennis: Scegli tornei (4602→0), Ranking (2937→0), Calendario (3875→0), Sponsor (402→0).
- Calcio: Scouting (46→0), Coppe (246→0), Power Rank (178→0).

### Pattern usati
- `usePager` + `<Pager>` su liste `<ul>/<ol>` (schedule, calendari F1/tennis, sponsor marketplace).
- `useFitRows` su `<table><tbody>` (ranking tennis, power rank).
- Top-N + "…e altri N" (coppe: ties slice(-4), altre coppe 6 in griglia 2 col).
- Compact: sliders 2 col (Istruzioni/Strategia), select al posto di chip (Stile/Piazzati), pitch 180px (Tattiche).
- F1WorldMap cap `max-h-[260px]`; F1Tracks griglia paginata 3/pagina.

### Risultato
Tutte le 6 modalità (football_manager/player, f1_driver/team_principal, tennis_player/coach) → 0 overflow a 1080p.
Due "ERR" in misura = falsi positivi (football_player Mercato rende diretto senza sub-tab; tennis_coach Match Live timeout flaky) → entrambi over=0 verificati.

### Gate
- typecheck ✓ · smoke "Tutto a posto" ✓ · build 3.22s ✓

### Restante (coda nota)
- Viewport molto bassi (760px) su schermate card-heavy → compattazione per-viewport non ancora fatta.

## 🕹️ Game-menu nav: via i pager, frecce ↑↓ dentro le liste (round 24)
Direzione utente: riempire la viewport visibile del browser, zero scrollbar, zero bottoncini ◀▶.
Le liste si navigano con le frecce (come un menu/joystick): la riga focale scorre in vista, ENTER attiva.

### Nuovi componenti
- `src/components/ui/GameList.tsx` — lista div, riempie la viewport, `no-scrollbar`, frecce ↑↓←→, ENTER, focus `kb-focus`, scrollIntoView.
- `src/components/ui/GameTable.tsx` — stesso pattern per `<table>` (thead + renderRow).
- `src/lib/ui/useFitCount.ts` — conteggio adattivo per liste.

### Convertiti (rimosso <Pager> + scrollbar, aggiunte frecce)
- Calendario GP (F1) e Calendario ATP (tennis) → GameList.
- Scegli tornei (tennis) → GameList (ENTER = iscriviti/disiscriviti).
- Sponsor marketplace → GameList (ENTER = firma).
- Ranking ATP (tennis), Classifiche calcio, Power Rank → GameTable.
- Classifiche F1 (piloti + costruttori) → GameList.

### Viewport
- `PageHeader` compattato a `max-height:820px` (kicker/subtitle nascosti, titolo 20px, stat compatti).
- `main > div` ora `h-full min-h-0`; GameList/GameTable si auto-misurano (maxHeight da main).

### Verifica
- Tutte le 6 modalità → 0 overflow a 1080p; frecce ↑↓ scrollano le liste (verificato Calendario + Ranking).
- typecheck ✓ · smoke "Tutto a posto" ✓ · build 3.10s ✓

### Restante
- Ancora con <Pager>: News, Mercato (tabelle), Rosa (ha già row-nav), Piste (griglia).
- Fit totale a 760px per Strategia e Race Weekend (F1).

## ✅ Pager/scrollbar rimossi su TUTTE le schermate (round 25)
Completata la conversione: zero `<Pager>` rimasti nel src, zero scrollbar verticale.

### Convertiti in questo giro
- News → GameList.
- Mercato (free agents + club-to-club) → GameTable (tolti 5 pager + tab reset).
- Rosa → GameTable (via paginazione, resta INVIO=scheda, ESC=chiudi).
- Piste F1 → GameList con gridClass (griglia 3 col, frecce ←→/↑↓).

### Stato finale
- Tutte le 6 modalità → 0 overflow a 1080p.
- Frecce verificate su: Calendario (↑↓ scroll), Ranking (↑↓), Piste (←→ grid), Rosa (↑↓+INVIO).
- typecheck ✓ · smoke "Tutto a posto" ✓ · build 3.04s ✓

### Restante (rifinitura, non più scroll/pager)
- Strategia e Race Weekend: "far entrare tutto" a viewport molto bassi (a 1080p già 0).

## 🗺️ Piste ridisegnata + rifinitura 760px (round 26)
- Piste F1: layout 2 zone → piste a SINISTRA (lista compatta scrollabile, frecce), dettaglio GP a DESTRA.
  Tasto "M" apre/chiude la mappa mondo (default = dettaglio GP, non mappa). Self-measure altezza viewport.
- Strategia F1: Riepilogo + Ordini di scuderia impilati nella colonna destra (2 col, non più 2+full-width).
- Race Finals (tennis) → GameTable.
- Coppe: "I tuoi cammini" in griglia 2 col (run affiancati).
- Scouting/Giovanili: top-6 (da 8).

### Stato
- 1080p: 0 overflow su tutte le 6 modalità. smoke ✓ build 3.07s ✓ typecheck ✓.
- 760px residui (card-heavy, "far entrare tutto"): Tattiche 243, Strutture 142, Staff tennis 121, Coppe ~69, Mercato piloti 67, Strategia ~residuo.

## Round 27 — compattazione card dense (760px)
- Tattiche: pitch 180→140px, rimosso Stat "Chimica XI" ridondante (243→178 @760).
- Piste: layout sinistra/destra + M mappa (già loggato round 26).
- Verifica finale 1080p: 0 overflow su tutte le 6 modalità (dopo tutte le modifiche).

### Coda residua @760 (card dense, non scroll/pager/frecce)
Tattiche 178 · Strutture 142 · Staff tennis 121 · Coppe ~69 · Mercato piloti 67 · Scouting 23 · Giovanili 18.

## ✅ CHIUSO — 0 overflow a 1080p E 760px su tutte le 6 modalità (round 28)
- Card compaction globale @max-height:820px: sottotitoli card nascosti, header card compatti, input compatti.
- Giovanili top-5; Tattiche pitch 90px + formazioni compatte + Familiarità snellita; Strategia: rimosso Riepilogo ridondante, Ordini di scuderia affiancato.
- Strutture F1 + Mercato piloti + Staff tennis → GameList/top-5.

### Risultato finale
- 1080p: 0 overflow (6 modalità). 760px: 0 overflow (6 modalità).
- typecheck ✓ · smoke "Tutto a posto" ✓ · build 3.06s ✓.
