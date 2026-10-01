import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import BackButton from '@/components/ui/BackButton';

const GOLD = '#f2c14e';

const TOC = [
  { id: 'sport', n: '01', label: 'I tre sport' },
  { id: 'modi', n: '02', label: 'Le sei modalità' },
  { id: 'loop', n: '03', label: 'Il loop di gioco' },
  { id: 'motori', n: '04', label: 'Motori di simulazione' },
  { id: 'live', n: '05', label: 'Il live' },
  { id: 'mercato', n: '06', label: 'Mercato' },
  { id: 'crescita', n: '07', label: 'Crescita e strutture' },
  { id: 'economia', n: '08', label: 'Economia' },
  { id: 'pressione', n: '09', label: 'Pressione e media' },
  { id: 'stagione', n: '10', label: 'Fine stagione' },
  { id: 'dati', n: '11', label: 'Salvataggi e dati' },
  { id: 'faq', n: '12', label: 'Domande frequenti' },
];

function Chapter({ id, n, kicker, title, intro, accent, children }: {
  id: string; n: string; kicker: string; title: string; intro: string; accent: string; children: React.ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-24 relative overflow-hidden rounded-2xl border border-line bg-bg-card/80">
      <span className="absolute inset-x-0 top-0 h-[2px]" style={{ background: `linear-gradient(90deg, transparent, ${accent}, transparent)` }} />
      <span className="pointer-events-none absolute -top-6 right-3 display font-black text-[7rem] leading-none opacity-[0.07] select-none tabular-nums">{n}</span>
      <div className="p-6 md:p-9">
        <div className="flex items-center gap-3 mb-2">
          <span className="display font-black tabular-nums text-sm px-2.5 py-1 rounded-lg border" style={{ color: accent, borderColor: `${accent}55`, backgroundColor: `${accent}12` }}>{n}</span>
          <span className="text-[12px] font-black uppercase tracking-[0.22em]" style={{ color: accent }}>{kicker}</span>
        </div>
        <h3 className="display text-2xl md:text-3xl font-black tracking-tight text-slate-50">{title}</h3>
        <p className="mt-2 text-[15px] leading-relaxed text-slate-300/90 max-w-3xl">{intro}</p>
        <div className="mt-6">{children}</div>
      </div>
    </section>
  );
}

function Card3({ color, title, sub, points }: { color: string; title: string; sub: string; points: string[] }) {
  return (
    <div className="group relative card-soft p-5 border border-line-soft hover:border-white/15 transition-all overflow-hidden">
      <span className="absolute inset-x-0 top-0 h-[2px] opacity-70" style={{ background: `linear-gradient(90deg, transparent, ${color}, transparent)` }} />
      <div className="flex items-center gap-2.5 mb-1">
        <span className="h-2.5 w-2.5 rounded-full" style={{ background: color, boxShadow: `0 0 12px ${color}` }} />
        <div className="display font-black text-lg text-slate-50">{title}</div>
      </div>
      <div className="text-[13px] text-ink-muted mb-3">{sub}</div>
      <ul className="space-y-1.5 text-sm text-slate-300">
        {points.map(p => (
          <li key={p} className="flex gap-2"><span style={{ color }}>▸</span><span>{p}</span></li>
        ))}
      </ul>
    </div>
  );
}

function Step({ i, title, text, last }: { i: string; title: string; text: string; last?: boolean }) {
  return (
    <div className="relative pl-10 pb-6 last:pb-0">
      {!last && <span className="absolute left-[13px] top-8 bottom-0 w-px bg-gradient-to-b from-white/25 to-transparent" />}
      <span className="absolute left-0 top-1 h-7 w-7 rounded-full grid place-items-center display text-xs font-black border border-white/15 bg-bg-elevated text-slate-100 tabular-nums">{i}</span>
      <div className="font-bold text-slate-100">{title}</div>
      <div className="text-sm text-slate-400 leading-relaxed mt-0.5 max-w-2xl">{text}</div>
    </div>
  );
}

function Faq({ q, a }: { q: string; a: string }) {
  return (
    <details className="group rounded-xl border border-line-soft bg-bg-elevated/40 open:bg-bg-elevated/70 transition-colors">
      <summary className="cursor-pointer list-none flex items-center justify-between gap-3 px-4 py-3.5 font-bold text-[15px] text-slate-100 [&::-webkit-details-marker]:hidden">
        {q}
        <span className="shrink-0 h-6 w-6 rounded-full border border-white/15 grid place-items-center text-xs text-ink-muted group-open:rotate-45 transition-transform">+</span>
      </summary>
      <p className="px-4 pb-4 text-sm leading-relaxed text-slate-400">{a}</p>
    </details>
  );
}

export default function Guida() {
  return (
    <div className="h-dvh overflow-y-auto grid-pattern flex flex-col" style={{ '--sport': '242 193 78' } as CSSProperties}>
      <div className="sticky top-0 z-30 px-4 sm:px-6 md:px-8 py-3 backdrop-blur-md bg-bg/80 border-b border-white/5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <BackButton to="/" />
            <span className="text-[12px] font-bold uppercase tracking-[0.18em] text-ink-dim">Guida completa</span>
          </div>
          <span className="text-[12px] font-black uppercase tracking-[0.14em] px-2 py-1 rounded-full border" style={{ color: GOLD, borderColor: `${GOLD}44`, backgroundColor: `${GOLD}12` }}>
            Come funziona
          </span>
        </div>
      </div>

      <section className="relative overflow-hidden border-b shrink-0" style={{ borderColor: `${GOLD}35`, boxShadow: `0 40px 100px -48px ${GOLD}aa, inset 0 1px 0 rgba(255,255,255,0.06)` }}>
        <div className="absolute inset-0" style={{ background: `radial-gradient(1000px 420px at 12% -10%, ${GOLD}40, transparent 55%), radial-gradient(800px 360px at 90% 110%, ${GOLD}18, transparent 50%), linear-gradient(160deg, #0c1018 0%, #090c12 50%, #07090e 100%)` }} />
        <div className="absolute inset-0 opacity-[0.06] grid-pattern pointer-events-none" />
        <div className="absolute left-0 top-0 bottom-0 w-1.5" style={{ background: `linear-gradient(180deg, ${GOLD}, ${GOLD}33)` }} />
        <div className="relative px-4 md:px-8 py-12 md:py-16 max-w-5xl">
          <div className="kicker mb-3" style={{ color: GOLD }}>Sports Career Simulator · la guida definitiva</div>
          <h2 className="display text-4xl sm:text-5xl md:text-6xl font-black tracking-tight leading-[0.98] text-slate-50">
            Ogni cosa,<br />spiegata <span style={{ color: GOLD }}>bene.</span>
          </h2>
          <p className="mt-4 text-base md:text-lg text-slate-300/90 max-w-2xl leading-relaxed">
            Come si gioca, cosa simulano i motori, come funzionano mercato, live, economia e pressioni:
            dodici capitoli per padroneggiare Calcio, Formula 1 e Tennis.
          </p>
          <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm tabular-nums">
            {[['3', 'sport'], ['6', 'modalità'], ['918', 'club'], ['25', 'nazioni'], ['63', 'campionati']].map(([v, l]) => (
              <span key={l} className="flex items-baseline gap-1.5">
                <span className="display text-2xl font-black" style={{ color: GOLD }}>{v}</span>
                <span className="text-ink-muted text-[13px]">{l}</span>
              </span>
            ))}
          </div>
          <div className="mt-7 flex flex-wrap gap-2.5">
            <Link to="/new" className="btn-primary">+ Nuova carriera</Link>
            <Link to="/database" className="btn-ghost">Apri il database</Link>
          </div>
        </div>
      </section>

      <div className="px-4 md:px-8 py-8 md:py-10">
        <div className="grid gap-6 xl:grid-cols-[220px_minmax(0,1fr)] max-w-6xl mx-auto items-start">
          <aside className="hidden xl:block sticky top-20 rounded-2xl border border-line bg-bg-card/70 p-4">
            <div className="label mb-3 px-1">Indice</div>
            <nav className="space-y-0.5">
              {TOC.map(t => (
                <a key={t.id} href={`#${t.id}`} className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-[13px] text-ink-muted hover:text-slate-100 hover:bg-white/5 transition-colors">
                  <span className="display text-[11px] font-black tabular-nums" style={{ color: GOLD }}>{t.n}</span>
                  {t.label}
                </a>
              ))}
            </nav>
          </aside>

          <div className="space-y-5 min-w-0">
            <div className="xl:hidden flex flex-wrap gap-1.5">
              {TOC.map(t => (
                <a key={t.id} href={`#${t.id}`} className="text-[12px] font-bold px-2.5 py-1.5 rounded-full border border-line-soft text-ink-muted hover:text-slate-100 hover:border-white/20 transition-colors">
                  {t.n} · {t.label}
                </a>
              ))}
            </div>

            <Chapter id="sport" n="01" kicker="Il mondo" title="Tre sport, un solo manager: tu" accent="#34d399"
              intro="Ogni sport ha un mondo generato proceduralmente, un motore di simulazione dedicato e una dashboard su misura. I nomi di club e giocatori delle leghe principali sono reali (stagione 2025/26), il resto è generato in modo deterministico.">
              <div className="grid gap-2.5 md:grid-cols-3">
                <Card3 color="#34d399" title="Calcio" sub="25 nazioni · 63 campionati · 918 club" points={[
                  'Serie A, Premier, Liga e Bundesliga con rose reali 2025/26',
                  'Promozioni, retrocessioni, Champions ed Europa League',
                  'Coppe nazionali per ogni paese',
                ]} />
                <Card3 color="#ff4655" title="Formula 1" sub="Griglia completa · 20 piloti" points={[
                  'Qualifiche, sprint, gara giro dopo giro con pit e meteo',
                  'Power unit, setup, ordini di scuderia, R&D e academy',
                  'Campionato piloti e costruttori',
                ]} />
                <Card3 color="#f2c14e" title="Tennis" sub="Circuito ATP · calendario 2026" points={[
                  'Punto dopo punto: superfici, condizioni meteo, clutch',
                  'Qualificazioni, lucky loser, Race to Finals',
                  'Fatica, viaggi, tornei obbligatori per i top-30',
                ]} />
              </div>
            </Chapter>

            <Chapter id="modi" n="02" kicker="Carriera" title="Sei modalità, sei vite diverse" accent="#c084fc"
              intro="La modalità decide chi sei nel mondo: chi prende le decisioni, cosa vedi e cosa puoi toccare. Si sceglie nel wizard insieme a sport, difficoltà e identità.">
              <div className="grid gap-2.5 md:grid-cols-2">
                <Card3 color="#34d399" title="Allenatore calcio" sub="Club · tattica · mercato" points={[
                  'Formazione, tattiche, allenamento e gestione rosa',
                  'Mercato in entrata e uscita, prestiti, giovanili',
                  'Board, tifosi e stampa ti giudicano ogni settimana',
                ]} />
                <Card3 color="#34d399" title="Calciatore" sub="Un uomo · una carriera" points={[
                  'Focus di crescita, obiettivi personali, forma e morale',
                  'Chiedi la cessione, rinnova, diventa capitano',
                  'Convocazioni in nazionale, caps e grandi tornei',
                ]} />
                <Card3 color="#ff4655" title="Team Principal F1" sub="Scuderia · budget · strategia" points={[
                  'Sviluppo monoposto, R&D a coda, gestione power unit',
                  'Mercato piloti, academy, ordini di scuderia',
                  'Strategia di gara auto per ogni pilota',
                ]} />
                <Card3 color="#ff4655" title="Pilota F1" sub="Casco · setup · weekend" points={[
                  'Prove libere, assetto carico/bilanciamento, qualifica',
                  'Vivi ogni GP dal vivo, giro dopo giro',
                  'Reputazione, morale e mercato dei sedili',
                ]} />
                <Card3 color="#f2c14e" title="Tennista" sub="Tour · ranking · slam" points={[
                  'Scegli i tornei, gestisci fatica e viaggi intercontinentali',
                  'Match live set dopo set, coaching dal box',
                  'Difendi i punti anno su anno, punta alle Finals',
                ]} />
                <Card3 color="#f2c14e" title="Coach tennis" sub="Box · staff · talento" points={[
                  'Allena un tennista del circuito: piani e visite tecniche',
                  'Staff dedicato: preparatore, fisio, mental coach, analyst',
                  'Costruisci il campione stagione dopo stagione',
                ]} />
              </div>
            </Chapter>

            <Chapter id="loop" n="03" kicker="Gameplay" title="Il loop di gioco, settimana dopo settimana" accent="#60a5fa"
              intro="Una carriera è un ciclo continuo: leggi, decidi, simuli, reagisci. I controlli tempo sono sempre nella topbar.">
              <div>
                <Step i="1" title="Dashboard" text="Il tuo quartier generale: prossimo impegno, classifica, forma, ultime notizie e il briefing settimanale con cosa conta davvero adesso." />
                <Step i="2" title="Prepara" text="Pre-partita nel calcio (forma, H2H, minacce, pronostico), setup nelle prove libere in F1, scelta dei tornei nel tennis. Chi prepara bene, vince più spesso." />
                <Step i="3" title="Avanza il tempo" text="+1 giorno, +1 settimana, salta al prossimo evento o simula l'intera stagione. Il mondo intorno a te gioca sempre, anche senza di te." />
                <Step i="4" title="Vivi l'evento" text="Partite, GP e match si possono giocare dal vivo con decisioni in tempo reale — o simulare in un click se hai fretta." />
                <Step i="5" title="Reagisci" text="Infortuni, offerte di mercato, crisi di spogliatoio, stampa: le notifiche ti chiamano alle decisioni che contano." />
                <Step i="6" title="Cresci" text="Allenamento, R&D, giovanili, sponsor e strutture trasformano i risultati di oggi nel vantaggio di domani." last />
              </div>
            </Chapter>

            <Chapter id="motori" n="04" kicker="Simulazione" title="Motori che non tirano dadi: simulano" accent="#34d399"
              intro="Ogni risultato nasce da attributi, forma, morale, fatica, tattiche e contesto — mai da un numero a caso. Ecco cosa gira sotto il cofano.">
              <div className="overflow-x-auto rounded-xl border border-line-soft">
                <table className="tbl w-full text-sm">
                  <thead><tr><th>Sport</th><th>Cosa simula</th><th>Dettagli</th></tr></thead>
                  <tbody>
                    <tr><td className="font-bold" style={{ color: '#34d399' }}>Calcio</td><td>Partita con xG</td><td>Marcatori, assist, cartellini, sostituzioni, infortuni, voti, forma, morale, fatica, familiarità col modulo</td></tr>
                    <tr><td className="font-bold" style={{ color: '#ff4655' }}>Formula 1</td><td>Qualifica + gara lap-by-lap</td><td>Degrado gomme, pit stop, meteo, DNF, guasti, incidenti, punti top-10 e giro veloce</td></tr>
                    <tr><td className="font-bold" style={{ color: '#f2c14e' }}>Tennis</td><td>Punto · game · set · match</td><td>Superficie, condizioni (vento, caldo, indoor), clutch nei momenti decisivi, tie-break</td></tr>
                  </tbody>
                </table>
              </div>
            </Chapter>

            <Chapter id="live" n="05" kicker="Adrenalina" title="Il live: tre sport, tre spettacoli" accent="#ff4655"
              intro="Il cuore del gioco. Quando conta davvero, scendi in campo (o in pit-lane, o a bordo campo) e decidi mentre succede.">
              <div className="grid gap-2.5 md:grid-cols-3">
                <Card3 color="#34d499" title="Match Day calcio" sub="1° tempo → intervallo → 2° tempo" points={[
                  'Telecronaca colorata e campo con azioni live',
                  'Sostituzioni nominative e cambi tattici a metà gara',
                  'Discorso pre-gara: 5 toni, morale e aggressività',
                ]} />
                <Card3 color="#ff4655" title="Race Weekend F1" sub="Prove → qualifica → strategia → gara" points={[
                  'Setup di assetto da affinare nelle libere',
                  'Strategia gomme e soste, meteo che cambia tutto',
                  'Ordini di scuderia via radio, morale dei piloti',
                ]} />
                <Card3 color="#f2c14e" title="Match tennis live" sub="Set dopo set, game dopo game" points={[
                  'Tabellone persistente e campo broadcast',
                  'Coaching dal box: piani e visite tecniche',
                  'Proiezione ranking: “vinci e sali alla posizione N”',
                ]} />
              </div>
            </Chapter>

            <Chapter id="mercato" n="06" kicker="Trattative" title="Mercato: l'altro campionato" accent="#f2c14e"
              intro="Comprare è facile. Comprare bene, al prezzo giusto, nella finestra giusta, è un'arte. E vendere al momento giusto lo è ancora di più.">
              <div className="grid gap-2.5 md:grid-cols-2">
                <Card3 color="#f2c14e" title="Calcio" sub="Bid · controfferte · clausole" points={[
                  'Offerte e controfferte club-to-club, finestre estate/inverno',
                  'Agenti, fee, premi alla firma, sell-on e buy-back',
                  'Prestiti in/out con fee e richiamo, scouting con report a crediti',
                ]} />
                <Card3 color="#ff4655" title="F1 e Tennis" sub="Sedili · staff · programmazione" points={[
                  'Mercato piloti: sedili liberi, academy e promozioni interne',
                  'Staff cacciabile e assumibile in tutti gli sport',
                  'Nel tennis il “mercato” è il calendario: dove giochi decide la stagione',
                ]} />
              </div>
            </Chapter>

            <Chapter id="crescita" n="07" kicker="Progetto" title="Si vince oggi costruendo domani" accent="#60a5fa"
              intro="I campioni non nascono: si allenano, si curano, si proteggono. Ogni sport ha la sua filiera del talento.">
              <div className="grid gap-2.5 md:grid-cols-3">
                <Card3 color="#60a5fa" title="Allenamento" sub="Focus reali, effetti reali" points={[
                  'Piani per reparto e per atleta: attributi, fatica, morale',
                  'Infermeria: cure intensive e gestione dei carichi',
                  'Familiarità tattica: modulo e stile si imparano col tempo',
                ]} />
                <Card3 color="#60a5fa" title="Vivaio" sub="Giovanili · scouting · prestiti" points={[
                  'Giovanili con prestiti formativi e richiamo in rosa',
                  'Scouting fog-of-war: i report costano, i fenomeni si nascondono',
                  'Talenti stagionali in ogni sport, ogni anno',
                ]} />
                <Card3 color="#60a5fa" title="Strutture" sub="Stadio · R&D · box" points={[
                  'Club: stadio, centro sportivo, settore giovanile, scouting',
                  'F1: fabbrica, galleria del vento, R&D a coda con rischio fallimento',
                  'Tennis: team dal box, preparazione atletica e viaggi',
                ]} />
              </div>
            </Chapter>

            <Chapter id="economia" n="08" kicker="Conti" title="L'economia: niente soldi, niente sogni" accent="#34d399"
              intro="Ogni mese il club tira le somme: stipendi escono, sponsor e botteghino entrano. Il budget mercato è ciò che resta — spendilo con testa.">
              <div className="overflow-x-auto rounded-xl border border-line-soft">
                <table className="tbl w-full text-sm">
                  <thead><tr><th>Voce</th><th>Segno</th><th>Da cosa dipende</th></tr></thead>
                  <tbody>
                    <tr><td>Stipendi</td><td style={{ color: '#ff4655' }}>− uscita</td><td>Overall, età e lunghezza dei contratti della rosa</td></tr>
                    <tr><td>Sponsor</td><td style={{ color: '#34d399' }}>+ entrata</td><td>Contratti con obiettivi: vinci e incassa i bonus</td></tr>
                    <tr><td>Matchday</td><td style={{ color: '#34d399' }}>+ entrata</td><td>Stadio, prezzi, sentiment dei tifosi, risultati</td></tr>
                    <tr><td>Mercato</td><td>±</td><td>Cartellini, fee agenti, prestiti: il saldo fa il budget</td></tr>
                  </tbody>
                </table>
              </div>
            </Chapter>

            <Chapter id="pressione" n="09" kicker="Fuori dal campo" title="Tutti ti guardano. Tutti ti giudicano." accent="#fb7185"
              intro="Board, tifosi e giornalisti hanno memoria e umore. Ignorarli è il modo più veloce per perdere anche quello che succede in campo.">
              <div className="grid gap-2.5 md:grid-cols-2">
                <Card3 color="#fb7185" title="Board e tifosi" sub="Fiducia · obiettivi · sentiment" points={[
                  'Obiettivi stagionali che si adattano alla classifica',
                  'Fiducia della dirigenza: sali, o la panchina trema',
                  'Tifosi: sentiment, presenze allo stadio, derby sentitissimi',
                ]} />
                <Card3 color="#fb7185" title="Media e spogliatoio" sub="Stampa · rivalità · leadership" points={[
                  'Conferenze stampa in 4 toni: ogni parola pesa',
                  'Rivalità esplicite, derby e testa-a-testa in classifica',
                  'Capitano, vice e coesione: lo spogliatoio è un organismo',
                ]} />
              </div>
            </Chapter>

            <Chapter id="stagione" n="10" kicker="Gran finale" title="Fine stagione: gloria e verdetti" accent="#f2c14e"
              intro="L'ultima giornata non è la fine: è il momento in cui la stagione diventa storia — premi, record, promozioni e la review cinematografica.">
              <div className="grid gap-2.5 md:grid-cols-3">
                <Card3 color="#f2c14e" title="Premi" sub="Chi ha brillato" points={['Premi di fine stagione per i migliori', 'Capocannonieri, MVP e menzioni d’onore', 'Cerimonia dedicata con card oro']} />
                <Card3 color="#f2c14e" title="Record" sub="Hall of Fame personale" points={['Record persistenti per ogni carriera', 'Vault degli highlight: rivivi i momenti top', 'Archi narrativi che si chiudono in bellezza']} />
                <Card3 color="#f2c14e" title="Nuova stagione" sub="Si ricomincia da capo" points={['Promozioni e retrocessioni in tutto il mondo', 'Reseed delle coppe continentali', 'World AI: rivali che comprano, cedono e crescono']} />
              </div>
            </Chapter>

            <Chapter id="dati" n="11" kicker="Tecnica" title="I tuoi dati restano tuoi" accent="#94a3b8"
              intro="Zero account, zero cloud, zero attese: tutto gira nel browser e i salvataggi vivono nel tuo dispositivo.">
              <div className="grid gap-2.5 md:grid-cols-2">
                <Card3 color="#94a3b8" title="Salvataggi locali" sub="localStorage + chunking" points={[
                  'Autosave completo attivabile nelle impostazioni',
                  'Mondi grandi splittati in chunk: continua, duplica, elimina',
                  'Import/export JSON: porta le carriere dove vuoi',
                ]} />
                <Card3 color="#94a3b8" title="Database aperto" sub="Esplora senza giocare" points={[
                  'Browser per nazione → lega → squadra, con rose reali',
                  'Top giocatori, giovani, team F1, circuito ATP',
                  'Share card: la tua carriera in un testo da incollare',
                ]} />
              </div>
            </Chapter>

            <Chapter id="faq" n="12" kicker="Dubbi" title="Domande frequenti" accent="#c084fc"
              intro="Le risposte brevi alle domande che tutti fanno prima di iniziare.">
              <div className="space-y-2">
                <Faq q="Devo conoscere il calcio (o la F1, o il tennis) per giocare?" a="No. Il briefing settimanale, il pre-partita e i consigli contestuali ti dicono sempre cosa conta. Puoi simulare tutto e decidere solo il mercato, oppure vivere ogni evento dal vivo: il gioco si adatta al tuo stile." />
                <Faq q="Quanto dura una carriera?" a="Quanto vuoi: puoi simulare intere stagioni in pochi click o giocare settimana per settimana per anni. Non c'è un limite di stagioni e il mondo continua a evolversi con promozioni, trasferimenti AI e nuovi talenti." />
                <Faq q="I nomi di club e giocatori sono veri?" a="Nelle leghe principali sì: club reali e rose della stagione 2025/26 per Serie A, Premier League, Liga, Bundesliga e Ligue 1. Il resto del mondo (25 nazioni, oltre 900 club) è generato proceduralmente con nomi reali mischiati." />
                <Faq q="Posso perdere il lavoro?" a="Sì, ed è parte del gioco: se la fiducia della dirigenza crolla puoi essere esonerato, ma il mercato lavoro allenatori ti rimette in pista con nuove offerte. Occhio a obiettivi, tifosi e stampa." />
                <Faq q="I salvataggi sono al sicuro?" a="Vivono nel localStorage del tuo browser con autosave e chunking automatico. Consiglio: esporta il JSON delle carriere a cui tieni di più, così le puoi reimportare ovunque." />
                <Faq q="Funziona offline? Costa qualcosa?" a="Dopo il primo caricamento gira interamente nel browser, senza backend e senza costi. È un progetto locale: tuo, gratis, per sempre." />
              </div>
            </Chapter>

            <section className="relative overflow-hidden rounded-2xl border p-8 md:p-12 text-center" style={{ borderColor: `${GOLD}44`, background: `radial-gradient(600px 260px at 50% 0%, ${GOLD}22, transparent 60%), linear-gradient(160deg, #0c1018, #07090e)` }}>
              <div className="kicker mb-3" style={{ color: GOLD }}>Adesso tocca a te</div>
              <h3 className="display text-3xl md:text-4xl font-black tracking-tight text-slate-50">Scegli il tuo sport.<br />Scrivi la tua storia.</h3>
              <div className="mt-6 flex flex-wrap justify-center gap-2.5">
                <Link to="/new" className="btn-primary">+ Nuova carriera</Link>
                <Link to="/database" className="btn-ghost">Esplora il database</Link>
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
