# Loop Sequenziale — SimLife5

**Creato**: 2026-08-14 · **Pattern**: `sequential` · **Mode**: `safe` · **Riavvio**: 2026-08-14

## Obiettivo del loop

Ad ogni ciclo, in autonomia:

1. Analizzare lo stato attuale del progetto (README, AGENTS.md, codice).
2. Individuare la feature o il miglioramento a più alto valore **in questo momento**.
3. Implementarlo **completamente** (engine + tipi + UI + integrazione), senza placeholder.
4. Mantenere i gate verdi e aggiornare la documentazione.

Priorità: profondità di simulazione → decision making → integrazione tra sistemi.
Vietato: feature decorative, ridondanti, o duplicati di funzionalità esistenti.

## Backlog (dal committente)

- **TENNIS (priorità alta)**: punti difesi anno su anno, ranking live nei tornei, obblighi ranking
  (top player → Masters/Slam), bye nei Masters, AI che pianifica la stagione, picchi forma per Slam,
  pressione mediatica top player, entry list/qualificazioni realistiche, seed automatici
- **CALCIO**: AI mercato (budget/ruolo), promesse giocatori, gerarchie spogliatoio, obiettivi adattivi,
  scouting con incertezza reale, eventi random (crisi, streak)
- **F1**: undercut/overcut, affidabilità vs performance, safety car credibile, meteo variabile,
  qualifica con errori pilota, mercato piloti con contratti/clausole
- **SISTEMI GLOBALI**: collegamenti forma/fatica/morale/risultati, eventi narrativi, reputazione globale,
  sponsor con richieste, decisioni con conseguenze a lungo termine, milestone carriera, legacy
- **UX/CORE**: riduzione click, feedback visivo decisioni, tooltip dinamici, schermate informative
- **TECNICO**: refactor duplicati, separazione engine/UI, performance sim, ottimizzazione save, test motori

Regola: sempre il miglior rapporto impatto/complessità, feature per feature, completa e funzionante.

## ⚠️ Regola critica di selezione (dal committente)

**NON** scegliere task puramente tecnici o refactor se esistono ancora miglioramenti di
gameplay ad alto impatto (soprattutto tennis). Task tecnici SOLO se:
- bloccano una feature di gameplay, oppure
- migliorano direttamente la performance della simulazione, oppure
- riducono complessità che impedisce nuove feature.

Altrimenti priorità assoluta a: 1) sistemi di simulazione · 2) AI decisionale · 3) integrazione tra sistemi.

> Lo split di sections.tsx è stato annullato (refactor puro): ripreso solo se diventa bloccante.

## Lavoro in corso

**RESTYLE COMPLETO (nuova direttiva 2026-08-14).** Ordine rigido:

- **FASE 1** (una volta): design system completo — palette, tipografia, spaziature, componenti
  base, stati UI, tema dark, principio visivo (dashboard sportiva data-driven). Vietato
  iniziare schermate prima della FASE 1.
- **FASE 2** (una schermata per ciclo): HOME → /saves → wizard → layout carriera
  (sidebar+topbar) → tennis → calcio → F1 → database → settings.

Regole: ridisegno completo per schermata, niente componenti legacy mescolati, struttura
logica SBS invariata, solo dati reali, coerenza globale, ogni sport con identità propria.
Dopo ogni ciclo: gate + README (versione, schermata, impatto UX) + commit atomico.

Storico: run autonomo T1-T6 completate (v0.8.15→v0.8.20); loop precedente annullato dalla presente direttiva.

## Strategia branch

- Branch: `main`, commit diretto, **un commit atomico per iterazione**.
- Nessun force-push, nessun amend dopo push.

## Gate di qualità (obbligatori prima di ogni commit)

```bash
pnpm typecheck                                    # zero output
pnpm tsx --tsconfig tsconfig.app.json scripts/smoke.ts   # solo ✓
pnpm build                                        # < 5s, zero errori
```

Hooks: `ECC_HOOK_PROFILE` non impostato → nessun profilo hook attivo. I tre gate manuali
sopra sostituiscono gli hook e vanno eseguiti SEMPRE.

## Modello

Tier unico: `deepseek-v4-pro` per analisi, implementazione e review (nessuna strategia multi-tier configurata).

## Checklist per iterazione

1. **Analisi** — gap a più alto valore (simulazione/realismo/integrazione/UX). Verifica con grep che la feature non esista già.
2. **Implementazione** — engine in `src/engine/`, tipi in `src/types/`, UI in `src/pages/Career/sections.tsx` + menu se serve. Niente commenti garden-variety.
3. **Gate** — typecheck → smoke → build. Se un gate fallisce: fix prima di proseguire.
4. **Docs** — README (sezione vX o feature list) e AGENTS.md (changelog versione) coerenti.
5. **Commit** — messaggio atomico descrittivo in stile repo.

## Stop condition (esplicita)

- **Max 10 iterazioni** per run, oppure
- 2 iterazioni consecutive con gate rossi non risolti, oppure
- comando utente `/loop-stop` o interrupt, oppure
- backlog esaurito (nessuna modifica di valore individuata).

## Monitoraggio

```bash
git log --oneline -5        # ultime iterazioni
pnpm typecheck              # gate rapido
# log del loop: .claude/plans/loop-log.md (aggiornato ad ogni ciclo)
```
