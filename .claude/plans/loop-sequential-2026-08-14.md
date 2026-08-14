# Loop Sequenziale — SimLife5

**Creato**: 2026-08-14 · **Pattern**: `sequential` · **Mode**: `safe`

## Obiettivo del loop

Ad ogni ciclo, in autonomia:

1. Analizzare lo stato attuale del progetto (README, AGENTS.md, codice).
2. Individuare la feature o il miglioramento a più alto valore **in questo momento**.
3. Implementarlo **completamente** (engine + tipi + UI + integrazione), senza placeholder.
4. Mantenere i gate verdi e aggiornare la documentazione.

Priorità: profondità di simulazione → realismo → interazioni tra sistemi → qualità UX.
Vietato: feature decorative, ridondanti, o duplicati di funzionalità esistenti.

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
