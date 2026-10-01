# SimLife5 — Design System v2

Principio visivo: **dashboard sportiva moderna, data-driven, dark-first**.
Niente effetto "gioco mobile casual": i dati dominano, il colore è funzionale,
la gerarchia è esplicita (dato importante → contesto → micro-info).

---

## 1. Palette

### Neutri (livelli di profondità)
| Token | Valore | Uso |
|---|---|---|
| `bg` | `#05070d` | sfondo app |
| `bg-soft` | `#0a0e17` | sezioni interne, card morbide |
| `bg-card` | `#0d1220` | card strutturate |
| `bg-elevated` | `#131a2b` | tile, hover, pannelli alzati |
| `bg-sunken` | `#080b12` | input, aree "scavate" |
| `line` | `#1e2739` | bordi netti |
| `line-soft` | `#151d2c` | divisori leggeri |

### Testo (ink)
| Token | Valore | Uso |
|---|---|---|
| `ink` | `#eef2f9` | testo principale |
| `ink-muted` | `#9aa7bc` | secondario |
| `ink-dim` | `#606d85` | micro-label, metadati |

### Funzionali (solo per significato, mai decorativi)
| Token | Valore | Significato |
|---|---|---|
| `ok` | `#22c55e` | positivo, crescita, on-track |
| `warn` | `#f59e0b` | attenzione, rischio, punti in scadenza |
| `bad` | `#ef4444` | negativo, crisi, infortunio |
| `info` | `#38bdf8` | informativo, neutro-attivo |
| `gold` | `#f5c451` | premi, Slam, obblighi |

### Identità per sport (`--acc` / `--acc-deep`)
| Sport | Accent | Deep |
|---|---|---|
| ⚽ Calcio | `#34d399` | `#10b981` |
| 🏎️ F1 | `#ff4655` | `#c7192a` |
| 🎾 Tennis | `#f2c14e` | `#c79628` |

Regola: l'accent compare solo dove c'è **azione o identità** (CTA primari, elementi attivi,
la squadra/giocatore controllato). Mai come sfondo decorativo di intere sezioni.

---

## 2. Tipografia

- **Display** (Barlow Condensed): titoli e numeri grandi — uppercase, tracking largo.
- **Text** (Inter): corpo e lettura.
- **Mono/data** (JetBrains Mono, `tabular-nums`): punteggi, date, ranking, tabelle.

### Scala gerarchica
| Ruolo | Specifiche | Esempio |
|---|---|---|
| Display XL | 40-64 / black / uppercase / -0.02em | titolo pagina |
| Display L | 24-32 / black | titolo sezione card |
| Display M | 20-22 / semibold / tabular | valori Stat |
| Title | 15 / semibold | titolo card |
| Body | 14 / normal | testo |
| Body S | 13 / normal | righe lista |
| Micro | 11 / normal | metadati |
| Label | 10 / semibold / uppercase / +0.16em | etichette kicker, intestazioni colonne |

---

## 3. Spaziature (scala 4px)

`4 · 6 · 8 · 12 · 16 · 20 · 24 · 32 · 40 · 48`

- Padding card: 16-20; padding tile: 12; gap griglie: 12-16; gap sezioni: 24-32.
- Densità massima: 2 righe info per 48px — mai più caos di così.

---

## 4. Componenti base

### Card
- Superficie `bg-card`, bordo `line`, raggio 16px, ombra leggera + highlight superiore 1px.
- Header: kicker (10px uppercase) → titolo display 15-17 → sottotitolo micro.
- Azioni in header a destra; contenuto in padding 16.
- Variante `flat`: `bg-soft`, bordo `line-soft`, senza ombra.

### Button
- Varianti: **primary** (accent, testo scuro su emerald/gold, bianco su F1), **subtle**
  (bg-elevated), **ghost** (bordo), **danger** (bad/15).
- Raggio 10-12px, padding 10/20, font semibold 13-14.
- Stati: hover = +8% luminosità + bordo più chiaro; active = scale(0.98);
  disabled = opacity 0.4 + no-pointer; **focus-visible = ring 2px accent, offset 2px**.

### Badge
- Pill 6-10px padding, 11px, semibold, uppercase micro.
- Tono = colore di significato: `soft, brand, ok, warn, bad, gold, info`.
- Con **punto indicatore** (dot) per i toni funzionali: `ok ·` `warn ·` `bad ·`.
- Uso: Difendi N pt (warn), Obbligatorio (gold), LIVE (bad pulsante), Convocato (ok).

### Stat
- Tile: bg-elevated, bordo line-soft, raggio 10-12, label micro uppercase → valore
  display 20-22 tabular → sub micro.
- **Delta opzionale**: freccia ↑ verde / ↓ rossa accanto al valore (dati reali).

### ProgressBar
- Track 6px bg-sunken; barra accent/ok/warn/bad/gold con transizione 300ms.

### Input / Select
- bg-sunken, bordo line, raggio 10, padding 10-12.
- Focus: bordo accent + ring 1px accent/40.
- Placeholder ink-dim.

### Tooltip
- Native `title` per micro-spiegazioni; tooltip custom solo se il dato lo richiede.

### Tabs / Menu sidebar
- Tab attiva: accent/10 + testo accent; idle: ink-muted con hover bg-elevated.
- Menu item attivo: accent/12 + barra laterale 2px accent.

### EmptyState
- Centrato, icona dim, titolo body, hint micro, azione opzionale.

### PageHeader
- Intestazione di pagina obbligatoria per ogni sezione: kicker accent con barra → titolo
  display 26-32 uppercase → subtitle 13px → KPI tiles opzionali + azioni a destra.
- Risponde a: dove sono, cosa guardo, cosa è importante, cosa posso fare.

### Tabelle dati (`.tbl`)
- Un unico linguaggio per tutte le tabelle: header sticky uppercase micro, numeri
  right-aligned `tbl-num`/`tbl-center` con tabular-nums, hover riga, riga utente `tbl-mine`
  (sfondo accent + barra laterale), ultima riga senza bordo.

### Timeline (`.tl-*`)
- Nodi `.tl-node` (done/now/next) + connettore verticale `.tl-connector` per calendari,
  storico carriera e archivio stagioni.

### FocusCard (allenamento)
- Card selezionabile con titolo display, descrizione e chip effetti reali
  (delta attributo/fatica presi da `engine/common/training.ts`, mai inventati).

### Form chip (`.form-chip`)
- W/D/L colorati (ok/neutro/bad) per serie di risultati ovunque servano.

### Feedback azioni
- Ogni mutazione → toast (già esistente) + transizioni 150-300ms su hover/active.

---

## 5. Stati globali

| Stato | Regola |
|---|---|
| Hover | bg-elevated o bordo più chiaro, transizione 150ms |
| Active | scale(0.98) su bottoni/tile cliccabili |
| Disabled | opacity 0.4, cursor not-allowed |
| Focus-visible | ring 2px rgb(var(--acc)), offset 2px — SEMPRE |

---

## 6. Temi

- Dark-first obbligatorio (il progetto è dark): mai superfici chiare estese.
- Identità sportiva: `--acc` cambia per sport (Calcio/F1/Tennis) via `[data-sport]`;
  lo sport colora CTA, elementi attivi e glow — non lo sfondo.

---

## 7. Regole di contenuto (data-driven)

- Ogni badge/indicatore è collegato a dati reali: punti difesi, fatica, forma, ranking,
  risultati, finestre di mercato. Vietati dati fake o elementi solo estetici.
- I numeri importanti usano tabular-nums e font display; mai nascosti in testi lunghi.
- ↑ verde / ↓ rosso per ogni variazione mostrata.
