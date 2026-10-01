# SBS — Step by Step: come si usa SimLife5

Guida completa a ogni schermata e a ogni flusso del sito, nell'ordine in cui li incontri.

> Tutto gira nel browser, nessun backend. I salvataggi sono locali (localStorage con chunking).

---

## 1. HOME (`/`)

È la prima pagina che vedi aprendo il sito.

### Cosa vedi
- **Header** in alto: logo **SC**, link **HOME · CARRIERE · DATABASE** e l'icona delle impostazioni.
- **Titolo gigante**: «GESTISCI. COMPETI. VINCI. PUNTO.» con sottotitolo che spiega
  i 3 sport, le 6 modalità, mercato e salvataggi locali.
- Se hai almeno una carriera: due bottoni principali:
  - **▶ Continua: [nome] · Stagione N** → riapre l'ultima carriera giocata e ti porta dentro.
  - **Tutte le carriere** → pagina completa dei salvataggi.

### Ultime carriere
Sotto l'header, fino a **4 card** delle carriere più recenti. Ogni card mostra:
```
Nome carriera                    [Badge sport: Calcio / Formula 1 / Tennis]
niccolò piccioli · Bayern München · S2
2027-09-19 · aggiornato 14 ago 2026
```
Cliccando una card entri direttamente in quella carriera.

### Scegli uno sport
Tre grandi card animate — **Calcio**, **Formula 1**, **Tennis** — con la dicitura
«Ogni disciplina include due modalità di carriera». Il click porta al **wizard
nuova carriera** già sullo sport scelto (step 2).

### Cosa puoi fare
Striscia di feature: Mercato · Carriera giocatore · Gare lap-by-lap · Calendario ATP
e simili, come vetrina delle meccaniche.

### In fondo
- Link al **Database** globale (browser di tutto il mondo di gioco senza carriera attiva).

---

## 2. TUTTE LE CARRIERE (`/saves`)

Elenco completo delle carriere salvate. Per ognuna:
- **Continua →** riapre la carriera.
- **Duplica** crea una copia esatta del salvataggio (per provare strade alternative).
- **Elimina** rimuove il salvataggio (con conferma).
- Barra di ricerca per nome.
- **📥 Importa JSON** e **📤 Esporta JSON**: i salvataggi si portano fuori e dentro
  il gioco come file (utile per backup o condivisione).

---

## 3. NUOVA CARRIERA (`/new`) — il wizard in 4 passi

Il percorso completo: **Sport → Modalità → Profilo → Destino**. Lo stepper in alto
mostra i 4 passi; i passi già completati sono cliccabili per tornare indietro.

### Step 1 — Scegli lo sport
Tre card (Calcio / Formula 1 / Tennis). Al click si apre un **modal di dettaglio**
con descrizione lunga dello sport e l'elenco delle due modalità → bottone
**«Conferma e Prosegui»** (oppure ✕ per annullare).

### Step 2 — Scegli la modalità (2 per sport)
| Sport | Modalità |
|---|---|
| ⚽ Calcio | **Allenatore** (gestisci rosa, tattica, mercato) · **Giocatore** (vivi la carriera di un calciatore) |
| 🏎️ Formula 1 | **Pilota** (corri, gestisci gomme e strategia) · **Team Principal** (sviluppa la monoposto, budget, piloti) |
| 🎾 Tennis | **Giocatore** (scala il ranking ATP) · **Coach** (guida un tennista) |

Anche qui ogni modalità apre un modal di dettaglio → **«Conferma [modalità]»**.

### Step 3 — Profilo (identità del personaggio)
Un'unica schermata, con contenuti diversi per modalità:

1. **Difficoltà** — 4 preset (Arcade / Normale / Realistico / Hardcore).
   Ogni preset cambia: punti attributo (36/26/18/12), forza IA, infortuni,
   realismo economico, crescita giovani, casualità.
2. **Percorso d'origine** — pacchetto identità (es. «Promessa giovanile»,
   «Ex giocatore pro», «Analista tattica»…) con reputazione e bias di partenza.
3. **Anagrafica & attributi** — nome, cognome, nazione (+ numero per il pilota,
   + scelta del tennista per il coach). Sotto: **budget punti attributo** da
   distribuire con +/− sulle skill specifiche della modalità (velocità/tiro/passaggio
   per il calciatore, puro speed/gara per il pilota, dritto/servizio per il tennista…).
   Il bottone **Bilancia** distribuisce da solo i punti rimanenti.
4. **Anteprima** a destra con le statistiche risultanti.

Il bottone **«Continua → scegli destinazione»** si abilita solo con nome, cognome
e punti tutti spesi (badge «Pronto»).

### Step 4 — Destino (scegli dove inizi)
- **Calcio**: prima **«Scegli la Nazione»** (carosello con le 25 nazioni), poi
  **«Scegli il Club»** (carosello dei club con reputazione e budget).
- **F1**: **«Scegli la scuderia»** — carosello 3D dei 10 team; per il pilota segue
  la scelta del sedile (sostituisci un pilota).
- **Tennis**: riepilogo di debutto (il tennista parte dal ranking 256 con wild card;
  il coach vede la card del tennista scelto).

Bottone finale **«Crea carriera →»** (calcio: «📝 Firma il contratto e inizia carriera»).
Il mondo viene generato (per il calcio: ~900 club e 7.500+ giocatori) e vieni
portato dentro la carriera.

---

## 4. DENTRO LA CARRIERA (`/career/:id`)

Layout comune a tutti gli sport:

- **Sidebar sinistra**: logo sport (Club / Paddock / Tour), menu a sezioni,
  in fondo la card del personaggio (nome + ruolo) con bottoni **Salva** e **Home**.
- **Topbar**: stagione corrente `#N`, data (giorno + settimana), badge
  «N novità» (notifiche) e «N decisioni», e i controlli tempo:
  - **+1 Giorno** — avanza un giorno (simula eventi del giorno).
  - **+1 Settimana** — avanza 7 giorni (matchday, gare, tornei).
  - **Avanza evento** — salta al prossimo impegno (partita / GP / torneo).
    Se sei già su un evento, salta a quello dopo.
  - **Stagione** — simula tutta la stagione fino alla successiva (con conferma).
- **Decisioni pendenti**: quando ci sono, i controlli tempo si bloccano finché
  non rispondi (rinnovi, offerte, conferenze). Il badge mostra quante sono.
- Dopo ogni avanzamento appare un **riepilogo** con i titoli della settimana
  (risultati, infortuni, mercato) chiudibile con ✕.

### ⚽ CALCIO — Allenatore

**Settimana**
- **Dashboard**: prossima partita, posizione in classifica, forma/morale della rosa,
  decisioni in sospeso, ultime notizie.
- **Match Day**: la partita live. Bottone **▶ Gioca Match Day** → partita
  minute-step con campo visivo, xG, possesso, tiri e telecronaca. All'intervallo:
  aggiusta tattica e fai **sostituzioni nominative (max 3)**. A fine partita il
  risultato entra in classifica.
- **Pre-partita**: report sull'avversario (forma, minacce, pronostico, consigli tattici).
- **Rosa**: tutti i giocatori con OVR, POT, età, forma, morale, fatica; scheda
  dettagliata di ogni giocatore (clicca).
- **Tattiche**: formazione (moduli), stile, capitano/vice (leadership), set piece
  (routine corner/punizioni, enfasi), familiarità tattica del modulo.
- **Allenamento**: focus settimanale della squadra (recupero, intensità, tattica,
  tecnica, fisico, difesa, attacco, possesso).

**Club**
- **Mercato**: offerte in entrata/uscita, giocatori in vendita, svincolati,
  **bid e controfferte** con clausole (release, sell-on, buyback), prestiti in/out.
  Funziona solo nelle **finestre** (estate inverno e luglio-agosto).
- **Scouting**: rete scout con **crediti report** — i giocatori non osservati
  mostrano solo stime (fog-of-war); spendi un credito per svelare OVR/POT reali.
- **Giovanili**: primavera, promozioni in prima squadra, prestiti per crescere, richiamo.
- **Staff**: assumi/licenzia collaboratori (assistente, fitness, preparatore portieri,
  scout, analista, fisio, responsabile youth) — i livelli dello staff fanno la differenza.
- **Infermeria**: infortunati con giorni di recupero, cure intensive, riposo per i più stanchi.
- **Tifosi**: sentiment, riempimento stadio, umore del board (sotto 25 scatta la crisi panchina).
- **Nazionale**: finestre FIFA, convocati del tuo club, presenze/gol.

**Campionato**
- **Classifiche**: la tua lega (e altre leghe) con punti, GF/GS, forma.
- **Risultati**: calendario risultati della stagione.
- **Coppe**: Champions League, Europa League, coppa nazionale con tabelloni e percorsi.
- **Obiettivi**: obiettivi del board con progresso. **A metà stagione il board
  li adatta alla tua classifica** (news + fiducia su/giù).

**Ufficio**
- **Briefing**: riepilogo settimanale (prossima gara, forma recente, fiducia dirigenza).
- **Finanze**: saldo, stipendi, sponsor, incassi matchday, grafici.
- **Notizie**: feed notizie generate dalle simulazioni.
- **Review**: rivista cinematografica di fine stagione (genera/aggiorna).
- **Altro**: impostazioni della carriera, import/export, notifiche, record, premi, achievement, storico.

### 👟 CALCIO — Giocatore
- **Dashboard**: prossima partita, la tua forma/morale, classifica, notizie.
- **Match Day**: come sopra, ma giochi la tua partita.
- **Pre-partita**: report del tuo match.
- **Allenamento**: focus individuale (recupero, attacco, tecnica, fisico, difesa).
- **La mia carriera**: OVR, POT, felicità, media heat, **focus di crescita**,
  obiettivi personali, richiesta di cessione.
- **Nazionale**: convocazioni, presenze, gol con la tua nazionale.
- **Profilo**: statistiche, skill, superfici/posizioni, grafici.
- **Contratto**: stipendio, durata, clausole, rinnovi (decisioni).
- **Mercato**: offerte per te da altri club — accetta o resta.
- **Rivalità**: H2H con gli avversari (derby, marcatori).
- Classifiche / Risultati / Coppe / Notizie / Review / Altro: come sopra.

### 🏎️ FORMULA 1 — Pilota
- **Paddock**: prossimo GP, classifica piloti e costruttori, ultimi risultati, notizie.
- **Race Weekend**: il weekend live — **Apri weekend** → prove libere (setup carico/
  bilanciamento) → qualifiche Q1/Q2/Q3 → Sprint (dove previsto) → **Via al GP**
  con gara lap-by-lap (degrado gomme, pit stop, meteo, DNF). Autoplay o manuale.
- **Strategia**: piano gara (numero soste, gomma di partenza, finestra pit,
  aggressività, rischio, fuel/ERS mode) — persistente per GP.
- **Unità motrice**: allocazione componenti PU (ICE, ERS, cambio), usura, ricambi,
  penalità in griglia.
- **Allenamento**: focus pilota (simulatore, fitness, gomme, partenze, recupero).
- **Profilo**: skill (puro speed, qualifica, gara, gestione gomme…), forma, morale.
- **Contratto**: rinnovi e offerte da altre scuderie.
- **Sponsor**: accordi personali con obiettivi e bonus.
- **Rivalità**: H2H piloti.
- **Classifiche / Calendario / Piste / Risultati / Briefing / Notizie / Altro**.

### 👔 FORMULA 1 — Team Principal
- **Paddock / Race Weekend / Strategia / Unità motrice**: come sopra, ma su tutta la scuderia.
- **Piloti**: gestisci i tuoi due piloti (forma, fiducia, ordini di scuderia hold / prefer #1).
- **Monoposto**: specifiche della macchina (motore, aero, telaio, affidabilità…).
- **R&D**: sviluppo a coda — scegli upgrade (aero, motore…) con costo, settimane e
  **rischio di fallimento**.
- **Staff**: ingegneri con livelli.
- **Academy**: junior academy — sviluppa talenti e promuovili sul sedile.
- **Finanze**: budget scuderia.
- **Mercato piloti**: sostituisci un pilota con gli svincolati.
- Classifiche / Calendario / Piste / Risultati / Obiettivi / Briefing / Notizie / Altro.

### 🎾 TENNIS — Giocatore
- **Dashboard**: prossimo torneo, ranking, punti da difendere, forma, notizie.
- **Briefing**: riepilogo settimanale del circuito.
- **Match Live**: il match game-by-game (ace, break, doppi falli) con campo
  broadcast. Prima di ogni turno vedi **Ranking live #N** e la proiezione
  **«Vinci → ~#M»**. **Coaching dal box** con piani (aggressivo, costante…).
- **Profilo**: skill tecniche/fisiche/mentali, superfici, ranking storico.
- **Allenamento**: focus settimanale (servizio, risposta, resistenza, mentale, recupero).
- **Scegli tornei**: il calendario con per ogni evento: punti **da difendere**,
  stato **Obbligatorio** (top 30 → Slam/Masters, top 8 → Finals), costo **fatica
  trasferta**, rischio infortunio, la tua **skill sulla superficie**. Iscriviti/salta.
  Saltare un torneo con punti difesi = li perdi + **pressione mediatica**.
- **Contratto / Sponsor / Staff** (coach, fisio, mental, analyst) / **Rivalità**.
- **Ranking**: classifica ATP con il tuo riepilogo (punti, da difendere, race).
- **Race Finals**: corsa alle ATP Finals (top 8).
- **Calendario ATP 2026** ufficiale · **Tornei**: tabelloni e vincitori.
- **Archi narrativi**: storie dinamiche che evolvono coi tuoi risultati.
- **Highlight**: momenti memorabili (titoli, rimonte).
- **Review stagione / Stampa** (conferenze con 4 toni: confident, humble, fiery,
  diplomatic) / **Notifiche / Record / Premi / Achievement / Storico / Impostazioni**.

### 🧢 TENNIS — Coach
- Come il tennista, ma al posto del giocatore gestisci **il tuo assistito**:
  - **Tennista**: profilo completo del giocatore che alleni.
  - **Calendario tornei**: pianificazione stagionale per lui.
  - **Staff**: assumi il team (coach principale, fisio, mentale, analista, preparatore).
  - **Finanze**: cassa del team.
  - Match Live con coaching dal box potenziato (piani e visite).
  - Stampa, Notifiche, Record, Premi, Achievement, Storico, Impostazioni.

---

## 4.5 PREVIEW — Centro di comando / menu macro (`/preview`)

Una pagina **demo/navigazione** che mostra le 6 macro della carriera calcio —
**Dashboard · Carriera · Partita · Mercato · Campionato · Mondo** — impacchettate
in riquadri su un reticolo 2×2, divise in **3 pagine a piena schermata**. Il suo
scopo è duplice: vetrina delle macro e navigazione rapida verso la carriera vera.

### Come funziona il caricamento
- Aprendo `/preview` il sistema cerca **l'ultima carriera di calcio** salvata
  (lista salvataggi, sport `football`) e la carica al volo.
- Se non esiste nessuna carriera di calcio compare il messaggio
  «Nessuna carriera di calcio trovata. Creane una da "Nuova carriera".».
- Durante il caricamento vedi «Caricamento carriera…».
- I dati mostrati nei riquadri sono **reali**: vengono letti dal salvataggio
  (classifica, prossima partita, mercato, notizie, sentiment tifosi, budget…).

### Layout della pagina
La pagina è **bloccata all'altezza del viewport**: niente scroll verticale,
si cambia soltanto pagina. È divisa in 3 zone fisse:

1. **Barra superiore** (sotto la navbar di sito): a sinistra il link **← Home**;
   a destra avatar del club (o del giocatore), badge col nome della squadra
   (`Inter`) e badge `Stagione 1 · 01 ago 2026`.
2. **Intestazione di sezione**: kicker `Preview · Menu macro`, titolo
   **«Centro di comando»** e sottotitolo «Tocca un riquadro per aprire la
   sezione · muoviti con le frecce ← →».
3. **Area principale**: il pager dei riquadri, che riempie tutta l'altezza
   rimanente dello schermo.

### Il reticolo 2×2
Ogni pagina è una griglia di 2 colonne × 2 righe. **Un blocco vale il 50% della
larghezza e il 50% dell'altezza** della pagina. I riquadri (tile) occupano uno
o più blocchi:

| Span | Dimensione |
|---|---|
| `1×1` | un quarto di schermo (50% × 50%) |
| `1×2` | metà larghezza, tutta l'altezza (da cima a fondo) |
| `2×1` | tutta la larghezza, metà altezza (da destra a sinistra) |
| `2×2` | l'intera schermata |

### Navigazione tra le pagine
- **Frecce a schermo**: pulsanti circolari **‹** e **›** ai lati, centrati
  verticalmente. La freccia è disabilitata (opacità ridotta) ai bordi: non puoi
  andare prima della pagina 1 né oltre la pagina 3.
- **Tastiera**: i tasti **←** e **→** cambiano pagina (esclusi mentre digiti in
  un campo di testo).
- **Puntini indicatore**: in basso al centro, 3 pallini — quello della pagina
  corrente è allungato e nel colore accent. Cliccandoli salti alla pagina.
- **Contatore** `1/3` accanto ai pallini con la pagina corrente.
- La transizione tra le pagine è un'animazione orizzontale (~300 ms).

### Pagina 1 — Dashboard (riquadro `2×2`, schermo intero)
Struttura interna, dall'alto in basso:

- **Header della card** (2 zone):
  - **Sinistra**: avatar (persona per la modalità Giocatore, stemma per
    l'Allenatore) + riga kicker `Dashboard` + **nome** + riga ruolo
    (`INT · Serie A · Stagione 1`; per il giocatore es. `RW · Bundesliga`).
  - **Destra**: due **pillole** con label + valore colorato:
    - `Morale` (percentuale rosa; per il giocatore la tua morale) — verde ≥75,
      ambra ≥55, rossa sotto.
    - `Board` (fiducia dirigenza; per il giocatore `Forma`, con segno `+`).
- **Griglia 4 statistiche** (box orizzontali compatti):
  - Allenatore: **Punti · GF-GS · Board · Pos** (con `#`).
  - Giocatore: **OVR · Gol · Pres · Voto medio**.
- **Match bar** (in fondo, 3 zone):
  - **Sinistra**: data + giorno (`01 AGO 2026 · SAB`) e sopra la competizione
    (`Serie A`).
  - **Centro**: `Casa vs AC Monza` (o `Trasferta vs …`).
  - **Destra**: pulsante primario **▶ Match Day** — cliccandolo salti dritto al
    Match Day della carriera (niente azione sulla dashboard).
- In coda al riquadro il link `Apri la dashboard`.

### Pagina 2 — Carriera · Partita · Mercato

**Card Carriera** (`1×2`, metà larghezza, tutta l'altezza) — per l'Allenatore
`Rosa & tattiche` (per il Giocatore `Carriera`):
- **Top**: titolo + contatori rapidi `Titolari` / `Riserve`.
- **Middle**: riquadro dati **Stipendio · Scadenza** (Giocatore) oppure
  **Stipendi · Budget** (Allenatore) — es. `1.4 mln €/sett` e `165 mln €`.
- **Bottom**: link rapido **▶ Apri rosa**.

**Card Partita** (`1×1`, in alto a destra):
- **Top**: badge di stato **IN CASA** (verde) / **IN TRASFERTA** (ambra).
- **Middle**: `Casa vs AC Monza` + riga competizione e forma recente
  (`Serie A · V V N`; se non hai ancora giocato: `nessuna gara giocata`).
- **Bottom**: link rapido **▶ Vai al campo**.

**Card Mercato** (`1×1`, in basso a destra):
- **Top**: badge stato finestra **APERTO** (verde) / **CHIUSO** (rosso).
- **Middle** (layout 2 colonne):
  - `Offerte` — numero di offerte ricevute.
  - `Budget` — budget trasferimenti (Allenatore) o `Clausola` (Giocatore).
- **Bottom**: link rapido **▶ Vai al mercato**.

### Pagina 3 — Campionato · Mondo (entrambe `2×1`, tutta larghezza)

**Card Campionato** (in alto):
- **Header**: nome lega (`Serie A`) + sottotitolo con le coppe attive
  (`2 coppe attive · Power #1`, il ranking media nazionale).
- **Tabella classifica** con colonne allineate:
  `#` | `CLUB` | `PG` | `DR` | `PTS` — prime 4 squadre; la riga della tua
  squadra è evidenziata nel colore accent.
- **Footer**: link **▶ Vedi classifica**.

**Card Mondo & Notizie** (in basso):
- **Header**: titolo `Notizie & stampa` + sottotitolo sentiment
  (`65% sentiment · Soddisfatti`).
- **Body** (layout 2 colonne):
  - **Sinistra (80%)**: tag/categoria della notizia principale (es. `Carriera`,
    `Risultato`, `Giovanili`…) + il titolo della notizia.
  - **Destra (20%)**: stato della stampa (`Stampa: In attesa` / `Stampa: —`).
- **Footer**: link **▶ Esplora il mondo**.

### Click sui riquadri
Cliccando un riquadro apri la **macro corrispondente dentro la carriera vera**:
il salvataggio diventa attivo e si naviga su `/career/:id?tab=<macro>`, con la
sezione già aperta:
- Dashboard → `?tab=dashboard`
- Carriera → `?tab=team`
- Partita → `?tab=play` (o **▶ Match Day** dalla pagina 1)
- Mercato → `?tab=develop`
- Campionato → `?tab=compete`
- Mondo → `?tab=world`

### Modalità Giocatore vs Allenatore
Gli stessi riquadri si adattano alla modalità attiva della carriera:
- Dashboard: statistiche OVR/Gol/Pres/Voto e pillole Morale/Forma del giocatore.
- Carriera: dati del **contratto reale** (Stipendio settimanale, Scadenza).
- Mercato: al posto del budget la **clausola di rilascio** del giocatore.

---

## 5. DATABASE (`/database`)

Browser globale del mondo di gioco, **senza carriera attiva**:
- **Calcio**: tutti i club (filtro per nazione/lega, ricerca) e i giocatori (filtro
  per posizione, OVR/POT ordinabili).
- **F1**: scuderie, piloti, circuiti.
- **Tennis**: giocatori con ranking e superfici.

Utile per esplorare il mondo prima di iniziare o per pianificare una carriera.

---

## 6. IMPOSTAZIONI (`/settings`)

- **Autosave**: salva automaticamente dopo ogni azione (toggle).
- **Importa / Esporta impostazioni** e gestione salvataggi.

---

## 7. Flussi trasversali

- **Notifiche**: badge «N novità» in topbar → sezione Notifiche con segna-come-letto.
- **Decisioni**: rinnovi di contratto, offerte di mercato, conferenze stampa in
  sospeso appaiono come decisioni bloccanti con opzioni (accetta/rifiuta/tono).
- **Salvataggi**: il bottone **Salva** nel footer della sidebar salva subito;
  l'autosave lo fa da solo se attivo. Tutto finisce in localStorage (con chunking
  per i mondi grandi).
- **Share card**: dalla sezione Altro puoi esportare la tua carriera come
  immagine/testo da condividere.
