import type { CareerMode } from '@/types';

export interface MenuItem { id: string; label: string; icon: string; }
export interface MenuSection { title: string; items: MenuItem[]; }

const COMMON_BUDGET: MenuItem[] = [
  { id: 'finances', label: 'Finanze', icon: '€' },
  { id: 'sponsors', label: 'Sponsor', icon: '⋊' },
  { id: 'calendar', label: 'Calendario', icon: '🗓' },
  { id: 'news', label: 'Notizie', icon: '📰' },
  { id: 'press', label: 'Stampa', icon: '🎤' },
  { id: 'notifications', label: 'Notifiche', icon: '🔔' },
  { id: 'records', label: 'Record', icon: '★' },
  { id: 'awards', label: 'Premi', icon: '🎖' },
  { id: 'achievements', label: 'Achievement', icon: '🏅' },
  { id: 'history', label: 'Storico', icon: '⌚' },
  { id: 'settings', label: 'Impostazioni', icon: '⚙' },
];

export function menuFor(mode: CareerMode): MenuSection[] {
  switch (mode) {
    case 'football_manager': return [
      { title: 'Settimana', items: [
        { id: 'dashboard', label: 'Dashboard', icon: '◐' },
        { id: 'matchday', label: 'Match Day', icon: '▶' },
        { id: 'prematch', label: 'Pre-partita', icon: '🎯' },
        { id: 'squad', label: 'Rosa', icon: '⚽' },
        { id: 'tactics', label: 'Tattiche', icon: '⊞' },
        { id: 'training', label: 'Allenamento', icon: '⛷' },
      ] },
      { title: 'Club', items: [
        { id: 'transfers', label: 'Mercato', icon: '↔' },
        { id: 'scouting', label: 'Scouting', icon: '⚲' },
        { id: 'youth', label: 'Giovanili', icon: '✦' },
        { id: 'staff', label: 'Staff', icon: '⏉' },
        { id: 'medical', label: 'Infermeria', icon: '✚' },
        { id: 'fans', label: 'Tifosi', icon: '♪' },
        { id: 'national', label: 'Nazionale', icon: '⚑' },
      ] },
      { title: 'Campionato', items: [
        { id: 'standings', label: 'Classifiche', icon: '⌅' },
        { id: 'fixtures', label: 'Risultati', icon: '⌂' },
        { id: 'cups', label: 'Coppe', icon: '◆' },
        { id: 'objectives', label: 'Obiettivi', icon: '◎' },
      ] },
      { title: 'Ufficio', items: [
        { id: 'briefing', label: 'Briefing', icon: '✉' },
        { id: 'finances', label: 'Finanze', icon: '€' },
        { id: 'news', label: 'Notizie', icon: '📰' },
        { id: 'seasonreview', label: 'Review', icon: '🎬' },
        { id: 'settings', label: 'Altro', icon: '⚙' },
      ] },
    ];
    case 'football_player': return [
      { title: 'Settimana', items: [
        { id: 'dashboard', label: 'Dashboard', icon: '◐' },
        { id: 'matchday', label: 'Match Day', icon: '▶' },
        { id: 'prematch', label: 'Pre-partita', icon: '🎯' },
        { id: 'training', label: 'Allenamento', icon: '⛷' },
        { id: 'mycareer', label: 'La mia carriera', icon: '★' },
        { id: 'national', label: 'Nazionale', icon: '⚑' },
      ] },
      { title: 'Carriera', items: [
        { id: 'profile', label: 'Profilo', icon: '▦' },
        { id: 'contract', label: 'Contratto', icon: '◫' },
        { id: 'transfers', label: 'Mercato', icon: '↔' },
        { id: 'rivalry', label: 'Rivalità', icon: '⚔' },
      ] },
      { title: 'Campionato', items: [
        { id: 'standings', label: 'Classifiche', icon: '⌅' },
        { id: 'fixtures', label: 'Risultati', icon: '⌂' },
        { id: 'cups', label: 'Coppe', icon: '◆' },
      ] },
      { title: 'Ufficio', items: [
        { id: 'news', label: 'Notizie', icon: '📰' },
        { id: 'seasonreview', label: 'Review', icon: '🎬' },
        { id: 'settings', label: 'Altro', icon: '⚙' },
      ] },
    ];
    case 'f1_driver': return [
      { title: 'Pista', items: [
        { id: 'dashboard', label: 'Paddock', icon: '◐' },
        { id: 'raceday', label: 'Race Weekend', icon: '▶' },
        { id: 'strategy', label: 'Strategia', icon: '⊞' },
        { id: 'powerunit', label: 'Unità motrice', icon: '⚡' },
        { id: 'training', label: 'Allenamento', icon: '⛷' },
        { id: 'profile', label: 'Profilo', icon: '▦' },
      ] },
      { title: 'Carriera', items: [
        { id: 'contract', label: 'Contratto', icon: '◫' },
        { id: 'sponsors', label: 'Sponsor', icon: '⋊' },
        { id: 'rivalry', label: 'Rivalità', icon: '⚔' },
      ] },
      { title: 'Campionato', items: [
        { id: 'standings', label: 'Classifiche', icon: '⌅' },
        { id: 'calendar', label: 'Calendario', icon: '🗓' },
        { id: 'tracks', label: 'Piste', icon: '⬡' },
        { id: 'results', label: 'Risultati', icon: '⌂' },
      ] },
      { title: 'Ufficio', items: [
        { id: 'briefing', label: 'Briefing', icon: '✉' },
        { id: 'news', label: 'Notizie', icon: '📰' },
        { id: 'settings', label: 'Altro', icon: '⚙' },
      ] },
    ];
    case 'f1_team_principal': return [
      { title: 'Pista', items: [
        { id: 'dashboard', label: 'Paddock', icon: '◐' },
        { id: 'raceday', label: 'Race Weekend', icon: '▶' },
        { id: 'strategy', label: 'Strategia', icon: '⊞' },
        { id: 'drivers', label: 'Piloti', icon: '🏎' },
        { id: 'car', label: 'Monoposto', icon: '⊞' },
        { id: 'powerunit', label: 'Unità motrice', icon: '⚡' },
        { id: 'rnd', label: 'R&D', icon: '⚗' },
      ] },
      { title: 'Scuderia', items: [
        { id: 'staff', label: 'Staff', icon: '⏉' },
        { id: 'academy', label: 'Academy', icon: '✦' },
        { id: 'finances', label: 'Finanze', icon: '€' },
        { id: 'market', label: 'Mercato piloti', icon: '↔' },
      ] },
      { title: 'Campionato', items: [
        { id: 'standings', label: 'Classifiche', icon: '⌅' },
        { id: 'calendar', label: 'Calendario', icon: '🗓' },
        { id: 'tracks', label: 'Piste', icon: '⬡' },
        { id: 'results', label: 'Risultati', icon: '⌂' },
        { id: 'objectives', label: 'Obiettivi', icon: '◎' },
      ] },
      { title: 'Ufficio', items: [
        { id: 'briefing', label: 'Briefing', icon: '✉' },
        { id: 'news', label: 'Notizie', icon: '📰' },
        { id: 'settings', label: 'Altro', icon: '⚙' },
      ] },
    ];
    case 'tennis_player': return [
      { title: 'Tennista', items: [
        { id: 'dashboard', label: 'Dashboard', icon: '◐' },
        { id: 'briefing', label: 'Briefing', icon: '✉' },
        { id: 'matchday', label: 'Match Live', icon: '▶' },
        { id: 'profile', label: 'Profilo', icon: '▦' },
        { id: 'training', label: 'Allenamento', icon: '⛷' },
        { id: 'schedule', label: 'Scegli tornei', icon: '🗓' },
      ] },
      { title: 'Carriera', items: [
        { id: 'contract', label: 'Contratto', icon: '◫' },
        { id: 'sponsors', label: 'Sponsor', icon: '⋊' },
        { id: 'staff', label: 'Staff', icon: '⏉' },
        { id: 'rivalry', label: 'Rivalità', icon: '⚔' },
      ] },
      { title: 'Circuito', items: [
        { id: 'standings', label: 'Ranking', icon: '⌅' },
        { id: 'race', label: 'Race Finals', icon: '🏁' },
        { id: 'calendar', label: 'Calendario', icon: '🗓' },
        { id: 'tournaments', label: 'Tornei', icon: '⌂' },
      ] },
      { title: 'Generale', items: [
        { id: 'story', label: 'Archi narrativi', icon: '📖' },
        { id: 'highlights', label: 'Highlight', icon: '✦' },
        { id: 'seasonreview', label: 'Review stagione', icon: '🎬' },
        ...COMMON_BUDGET.filter(i => !['finances', 'sponsors', 'calendar'].includes(i.id)),
      ] },
    ];
    case 'tennis_coach': return [
      { title: 'Coach', items: [
        { id: 'dashboard', label: 'Dashboard', icon: '◐' },
        { id: 'matchday', label: 'Match Live', icon: '▶' },
        { id: 'profile', label: 'Tennista', icon: '▦' },
        { id: 'training', label: 'Allenamento', icon: '⛷' },
        { id: 'schedule', label: 'Calendario tornei', icon: '🗓' },
      ] },
      { title: 'Carriera', items: [
        { id: 'staff', label: 'Staff', icon: '⏉' },
        { id: 'finances', label: 'Finanze', icon: '€' },
        { id: 'sponsors', label: 'Sponsor', icon: '⋊' },
      ] },
      { title: 'Circuito', items: [
        { id: 'standings', label: 'Ranking', icon: '⌅' },
        { id: 'tournaments', label: 'Tornei', icon: '⌂' },
      ] },
      { title: 'Generale', items: COMMON_BUDGET },
    ];
  }
}