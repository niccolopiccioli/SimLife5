import type { Sponsor } from '@/types';
import { uid } from '@/lib/util/id';
import { badgeDataUri } from '@/lib/util/placeholder';

const SECTORS = ['tech','automotive','apparel','energy','banking','insurance','food','telecom','aviation','beverage'] as const;

const NAMES: Record<Sponsor['sector'], string> = {
  tech: 'Nuvola Systems',
  automotive: 'Veloci Motori',
  apparel: 'Vestire Brands',
  energy: 'Vitae Energia',
  banking: 'Banca Unitiva',
  insurance: 'Assicurare Gruppo',
  food: 'Pianeta Foods',
  telecom: 'Connexia Telecom',
  aviation: 'Aurora Airlines',
  beverage: 'Bevi Fresco',
};

const ALT_NAMES: Record<Sponsor['sector'], string> = {
  tech: 'PixelForge',
  automotive: 'Sport Auto Group',
  apparel: 'Performance Athletics',
  energy: 'Helios Power',
  banking: 'Credito Solidale',
  insurance: 'Protezione+',
  food: 'Mangia Bene',
  telecom: 'FibraMax',
  aviation: 'Skylink',
  beverage: 'Idralia Acqua',
};

const OBJECTIVES: Record<Sponsor['sector'], string[]> = {
  tech: ['Vincere almeno 5 partite / gare / match a stagione', 'Mantenere reputazione ≥ 75'],
  automotive: ['Raggiungere il podio 5 volte', 'Classifica finale top 3'],
  apparel: ['Presenza sui social costante', 'Squadra / pilota / giocatore in buono stato di forma'],
  energy: ['Risultato finale stagionale positivo', 'Nessuna squalifica'],
  banking: ['Bilancio in attivo a fine stagione', 'Reputazione stabile'],
  insurance: ['Nessun infortunio grave superiore a 30 giorni'],
  food: ['Vincere uno Slam / GP / Match clou'],
  telecom: ['Presenza stabile in classifica alta'],
  aviation: ['Media spettatori / seguito elevata'],
  beverage: ['Vincere un titolo'],
};

export function generateSponsorCatalog(): Sponsor[] {
  const out: Sponsor[] = [];
  for (const sector of SECTORS) {
    out.push({
      id: uid('spo'), name: NAMES[sector], sector, logo_url: badgeDataUri('spo:' + sector, sector.slice(0, 2).toUpperCase()),
      baseValuePerYear: 1_500_000 + Math.round(Math.random() * 6_000_000),
      durationYears: [1, 2, 2, 3, 4][Math.floor(Math.random() * 5)] as number,
      objectives: OBJECTIVES[sector].slice(),
      bonusTargets: [
        { label: 'Vittoria del titolo', reward: 600_000 },
        { label: 'Top 3 finale', reward: 250_000 },
        { label: 'Stagione senza scarsi risultati', reward: 150_000 },
      ],
    });
    out.push({
      id: uid('spo'), name: ALT_NAMES[sector], sector, logo_url: badgeDataUri('spo:' + sector + '2', sector.slice(0, 2).toUpperCase()),
      baseValuePerYear: 800_000 + Math.round(Math.random() * 4_000_000),
      durationYears: [1, 2, 3][Math.floor(Math.random() * 3)] as number,
      objectives: OBJECTIVES[sector].slice(),
      bonusTargets: [
        { label: 'Vittoria importante', reward: 200_000 },
        { label: 'Networking stagionale', reward: 80_000 },
      ],
    });
  }
  return out;
}