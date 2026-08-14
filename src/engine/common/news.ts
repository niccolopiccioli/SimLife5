import type { NewsItem, Save, NotificationItem } from '@/types';
import { uid } from '@/lib/util/id';

/** Lightweight templating + emit helpers. News strings are emitted in IT. */
export function emitNews(
  save: Save,
  headline: string,
  body = '',
  category = 'general',
): void {
  save.news.unshift({
    id: uid('news'), date: save.world.date, sport: save.sport,
    headline, body, category, scope: 'career',
  });
  if (save.news.length > 200) save.news.length = 200;
  // Mirror as a notification so the user sees it in the bell
  const notification: NotificationItem = {
    id: uid('n'), date: save.world.date, category: categoryToNotification(category),
    title: headline, body, read: false,
  };
  save.notifications.unshift(notification);
  if (save.notifications.length > 80) save.notifications.length = 80;
}

function categoryToNotification(c: string): NotificationItem['category'] {
  if (c === 'transfer') return 'market';
  if (c === 'injury') return 'injury';
  if (c === 'finance') return 'finance';
  if (c === 'contract') return 'contract';
  if (c === 'rivalry') return 'rivalry';
  return 'info';
}

export const newsTemplates = {
  wonMatch: (clubName: string, oppName: string, score: string) =>
    `${clubName} batte ${oppName} ${score} e continua la corsa verso il titolo!`,
  drewMatch: (a: string, b: string, score: string) => `Punto a metà: ${a}–${b} ${score}.`,
  lostMatch: (a: string, b: string, score: string) => `Sconfitta amara per ${a}: ${score} contro ${b}.`,
  wonTitle: (name: string) => `Trionfo! ${name} conquista il titolo!`,
  sacked: (manager: string, club: string) => `Esonero clamoroso: ${manager} lasciato andare dal ${club}.`,
  signedPlayer: (player: string, club: string) => `Colpo di mercato: ${player} firma con il ${club}.`,
  injContracReport: (player: string, type: string) => `Infortunio per ${player}: ${type}.`,
  retire: (name: string) => `Fine di un'era: ${name} annuncia il ritiro.`,
  risingTalent: (name: string) => `Talento emergente: ${name} desta scalpore nel settore giovanile.`,
  driverWins: (driver: string, circuit: string) => `${driver} trionfa a ${circuit}!`,
  driverDnf: (driver: string, circuit: string) => `${driver} è costretto al ritiro a ${circuit}.`,
  slam: (player: string, tournament: string) => `${player} vince il ${tournament}!`,
  transferWindow: () => 'Apertura del mercato: le trattative si accendono.',
} as const;