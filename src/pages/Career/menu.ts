import type { CareerMode } from '@/types';

export interface NavSub { id: string; label: string; }
export interface NavMacro {
  id: string;
  label: string;
  icon: string;
  kicker: string;
  subtitle: string;
  subs: NavSub[];
}

const WORLD_SUBS: NavSub[] = [
  { id: 'news', label: 'Notizie' },
  { id: 'press', label: 'Stampa' },
  { id: 'rivalry', label: 'Rivalità' },
  { id: 'records', label: 'Record' },
  { id: 'awards', label: 'Premi' },
  { id: 'achievements', label: 'Achievement' },
  { id: 'history', label: 'Storico' },
  { id: 'seasonreview', label: 'Review' },
  { id: 'highlights', label: 'Highlight' },
  { id: 'story', label: 'Archi' },
];

const DASHBOARD: NavMacro = {
  id: 'dashboard', label: 'Dashboard', icon: 'https://img.icons8.com/ios-filled/50/dashboard.png',
  kicker: 'Centro comando',
  subtitle: 'Stato, prossimo impegno, decisioni e obiettivi in un colpo d\'occhio.',
  subs: [],
};

export function navFor(mode: CareerMode): NavMacro[] {
  switch (mode) {
    case 'football_manager': return [
      DASHBOARD,
      {
        id: 'team', label: 'Squadra', icon: 'https://img.icons8.com/ios-filled/50/football2--v1.png', kicker: 'Squadra',
        subtitle: 'Rosa, tattica, allenamento e condizioni dei giocatori.',
        subs: [
          { id: 'squad', label: 'Rosa' },
          { id: 'tactics', label: 'Tattiche' },
          { id: 'training', label: 'Allenamento' },
          { id: 'medical', label: 'Infermeria' },
          { id: 'staff', label: 'Staff' },
          { id: 'national', label: 'Nazionale' },
        ],
      },
      {
        id: 'play', label: 'Partita', icon: 'https://img.icons8.com/ios-filled/50/play.png', kicker: 'Giornata',
        subtitle: 'Preparazione, spogliatoio e Match Day live.',
        subs: [
          { id: 'matchday', label: 'Match Day' },
          { id: 'prematch', label: 'Pre-partita' },
          { id: 'briefing', label: 'Briefing' },
          { id: 'teamtalk', label: 'Spogliatoio' },
        ],
      },
      {
        id: 'develop', label: 'Mercato', icon: 'https://img.icons8.com/ios-filled/50/exchange.png', kicker: 'Mercato & sviluppo',
        subtitle: 'Trasferimenti, scouting e settore giovanile.',
        subs: [
          { id: 'transfers', label: 'Mercato' },
          { id: 'scouting', label: 'Scouting' },
          { id: 'youth', label: 'Giovanili' },
        ],
      },
      {
        id: 'compete', label: 'Campionato', icon: 'https://img.icons8.com/ios-filled/50/trophy.png', kicker: 'Competizioni',
        subtitle: 'Classifiche, risultati, coppe e obiettivi di stagione.',
        subs: [
          { id: 'standings', label: 'Classifiche' },
          { id: 'fixtures', label: 'Risultati' },
          { id: 'cups', label: 'Coppe' },
          { id: 'power', label: 'Power Rank' },
          { id: 'objectives', label: 'Obiettivi' },
        ],
      },
      {
        id: 'world', label: 'Mondo', icon: 'https://img.icons8.com/ios-filled/50/news.png', kicker: 'Mondo',
        subtitle: 'Notizie, tifosi e archivio della carriera.',
        subs: [
          { id: 'fans', label: 'Tifosi' },
          ...WORLD_SUBS,
        ],
      },
      {
        id: 'club', label: 'Club & Finanze', icon: 'https://img.icons8.com/ios-filled/50/wallet.png', kicker: 'Club',
        subtitle: 'Economia, sponsor, strutture e mercato del lavoro.',
        subs: [
          { id: 'finances', label: 'Finanze' },
          { id: 'sponsors', label: 'Sponsor' },
          { id: 'clubfacilities', label: 'Strutture' },
          { id: 'jobs', label: 'Lavoro' },
        ],
      },
    ];
    case 'football_player': return [
      DASHBOARD,
      {
        id: 'team', label: 'Carriera', icon: 'https://img.icons8.com/ios-filled/50/football2--v1.png', kicker: 'La tua carriera',
        subtitle: 'Profilo, crescita, contratto e nazionale.',
        subs: [
          { id: 'profile', label: 'Profilo' },
          { id: 'mycareer', label: 'La mia carriera' },
          { id: 'contract', label: 'Contratto' },
          { id: 'national', label: 'Nazionale' },
        ],
      },
      {
        id: 'play', label: 'Partita', icon: 'https://img.icons8.com/ios-filled/50/play.png', kicker: 'Giornata',
        subtitle: 'Allenamento, pre-partita e Match Day live.',
        subs: [
          { id: 'matchday', label: 'Match Day' },
          { id: 'prematch', label: 'Pre-partita' },
          { id: 'training', label: 'Allenamento' },
        ],
      },
      {
        id: 'develop', label: 'Mercato', icon: 'https://img.icons8.com/ios-filled/50/exchange.png', kicker: 'Mercato',
        subtitle: 'Il tuo futuro in altre squadre.',
        subs: [{ id: 'transfers', label: 'Mercato' }],
      },
      {
        id: 'compete', label: 'Campionato', icon: 'https://img.icons8.com/ios-filled/50/trophy.png', kicker: 'Competizioni',
        subtitle: 'Classifiche, risultati e coppe.',
        subs: [
          { id: 'standings', label: 'Classifiche' },
          { id: 'fixtures', label: 'Risultati' },
          { id: 'cups', label: 'Coppe' },
        ],
      },
      {
        id: 'world', label: 'Mondo', icon: 'https://img.icons8.com/ios-filled/50/news.png', kicker: 'Mondo',
        subtitle: 'Notizie e archivio della carriera.',
        subs: WORLD_SUBS,
      },
    ];
    case 'f1_driver': return [
      DASHBOARD,
      {
        id: 'team', label: 'Pilota', icon: 'https://img.icons8.com/ios-filled/50/f1-race-car-side-view.png', kicker: 'Il pilota',
        subtitle: 'Profilo, contratto e sponsor.',
        subs: [
          { id: 'profile', label: 'Profilo' },
          { id: 'contract', label: 'Contratto' },
          { id: 'sponsors', label: 'Sponsor' },
        ],
      },
      {
        id: 'play', label: 'Weekend', icon: 'https://img.icons8.com/ios-filled/50/play.png', kicker: 'Gran Premio',
        subtitle: 'Race weekend, strategia e unità motrice.',
        subs: [
          { id: 'raceday', label: 'Race Weekend' },
          { id: 'strategy', label: 'Strategia' },
          { id: 'powerunit', label: 'Unità motrice' },
          { id: 'training', label: 'Allenamento' },
        ],
      },
      {
        id: 'compete', label: 'Campionato', icon: 'https://img.icons8.com/ios-filled/50/trophy.png', kicker: 'Competizioni',
        subtitle: 'Classifiche, calendario e piste.',
        subs: [
          { id: 'standings', label: 'Classifiche' },
          { id: 'calendar', label: 'Calendario' },
          { id: 'tracks', label: 'Piste' },
          { id: 'results', label: 'Risultati' },
        ],
      },
      {
        id: 'world', label: 'Mondo', icon: 'https://img.icons8.com/ios-filled/50/news.png', kicker: 'Mondo',
        subtitle: 'Briefing, notizie e archivio.',
        subs: [
          { id: 'briefing', label: 'Briefing' },
          ...WORLD_SUBS,
        ],
      },
    ];
    case 'f1_team_principal': return [
      DASHBOARD,
      {
        id: 'team', label: 'Scuderia', icon: 'https://img.icons8.com/ios-filled/50/f1-race-car-side-view.png', kicker: 'Scuderia',
        subtitle: 'Piloti, monoposto e staff.',
        subs: [
          { id: 'drivers', label: 'Piloti' },
          { id: 'car', label: 'Monoposto' },
          { id: 'staff', label: 'Staff' },
        ],
      },
      {
        id: 'play', label: 'Weekend', icon: 'https://img.icons8.com/ios-filled/50/play.png', kicker: 'Gran Premio',
        subtitle: 'Race weekend, strategia e unità motrice.',
        subs: [
          { id: 'raceday', label: 'Race Weekend' },
          { id: 'strategy', label: 'Strategia' },
          { id: 'powerunit', label: 'Unità motrice' },
        ],
      },
      {
        id: 'develop', label: 'Sviluppo', icon: 'https://img.icons8.com/ios-filled/50/engineering.png', kicker: 'Sviluppo',
        subtitle: 'R&D, academy e mercato piloti.',
        subs: [
          { id: 'rnd', label: 'R&D' },
          { id: 'academy', label: 'Academy' },
          { id: 'market', label: 'Mercato piloti' },
        ],
      },
      {
        id: 'compete', label: 'Campionato', icon: 'https://img.icons8.com/ios-filled/50/trophy.png', kicker: 'Competizioni',
        subtitle: 'Classifiche, calendario, piste e obiettivi.',
        subs: [
          { id: 'standings', label: 'Classifiche' },
          { id: 'calendar', label: 'Calendario' },
          { id: 'tracks', label: 'Piste' },
          { id: 'results', label: 'Risultati' },
          { id: 'objectives', label: 'Obiettivi' },
        ],
      },
      {
        id: 'world', label: 'Mondo', icon: 'https://img.icons8.com/ios-filled/50/news.png', kicker: 'Mondo',
        subtitle: 'Briefing, notizie e archivio.',
        subs: [
          { id: 'briefing', label: 'Briefing' },
          ...WORLD_SUBS,
        ],
      },
      {
        id: 'club', label: 'Finanze', icon: 'https://img.icons8.com/ios-filled/50/wallet.png', kicker: 'Finanze',
        subtitle: 'Bilancio, sponsor e strutture.',
        subs: [
          { id: 'finances', label: 'Finanze' },
          { id: 'sponsors', label: 'Sponsor' },
          { id: 'facilities', label: 'Strutture' },
        ],
      },
    ];
    case 'tennis_player': return [
      DASHBOARD,
      {
        id: 'team', label: 'Tennista', icon: 'https://img.icons8.com/ios-filled/50/tennis.png', kicker: 'Il tennista',
        subtitle: 'Profilo, allenamento, staff e contratto.',
        subs: [
          { id: 'profile', label: 'Profilo' },
          { id: 'training', label: 'Allenamento' },
          { id: 'staff', label: 'Staff' },
          { id: 'contract', label: 'Contratto' },
          { id: 'sponsors', label: 'Sponsor' },
        ],
      },
      {
        id: 'play', label: 'Torneo', icon: 'https://img.icons8.com/ios-filled/50/play.png', kicker: 'Il tuo torneo',
        subtitle: 'Scelta tornei, briefing e Match Live.',
        subs: [
          { id: 'schedule', label: 'Scegli tornei' },
          { id: 'matchday', label: 'Match Live' },
          { id: 'briefing', label: 'Briefing' },
        ],
      },
      {
        id: 'compete', label: 'Circuito', icon: 'https://img.icons8.com/ios-filled/50/trophy.png', kicker: 'Circuito ATP',
        subtitle: 'Ranking, Race, calendario e risultati.',
        subs: [
          { id: 'standings', label: 'Ranking' },
          { id: 'race', label: 'Race Finals' },
          { id: 'calendar', label: 'Calendario' },
          { id: 'tournaments', label: 'Tornei' },
        ],
      },
      {
        id: 'world', label: 'Mondo', icon: 'https://img.icons8.com/ios-filled/50/news.png', kicker: 'Mondo',
        subtitle: 'Notizie, rivalità e archivio.',
        subs: WORLD_SUBS,
      },
    ];
    case 'tennis_coach': return [
      DASHBOARD,
      {
        id: 'team', label: 'Tennista', icon: 'https://img.icons8.com/ios-filled/50/tennis.png', kicker: 'Il tuo tennista',
        subtitle: 'Profilo del giocatore, staff e allenamento.',
        subs: [
          { id: 'profile', label: 'Tennista' },
          { id: 'training', label: 'Allenamento' },
          { id: 'staff', label: 'Staff' },
        ],
      },
      {
        id: 'play', label: 'Torneo', icon: 'https://img.icons8.com/ios-filled/50/play.png', kicker: 'Il torneo',
        subtitle: 'Calendario tornei e Match Live.',
        subs: [
          { id: 'schedule', label: 'Calendario tornei' },
          { id: 'matchday', label: 'Match Live' },
        ],
      },
      {
        id: 'compete', label: 'Circuito', icon: 'https://img.icons8.com/ios-filled/50/trophy.png', kicker: 'Circuito ATP',
        subtitle: 'Ranking e risultati tornei.',
        subs: [
          { id: 'standings', label: 'Ranking' },
          { id: 'tournaments', label: 'Tornei' },
        ],
      },
      {
        id: 'club', label: 'Finanze', icon: 'https://img.icons8.com/ios-filled/50/wallet.png', kicker: 'Finanze',
        subtitle: 'Bilancio e sponsor.',
        subs: [
          { id: 'finances', label: 'Finanze' },
          { id: 'sponsors', label: 'Sponsor' },
        ],
      },
      {
        id: 'world', label: 'Mondo', icon: 'https://img.icons8.com/ios-filled/50/news.png', kicker: 'Mondo',
        subtitle: 'Notizie e archivio.',
        subs: WORLD_SUBS,
      },
    ];
  }
}

export function macroOf(mode: CareerMode, sectionId: string): NavMacro | undefined {
  if (sectionId === 'dashboard') return DASHBOARD;
  return navFor(mode).find(m => m.subs.some(s => s.id === sectionId));
}
