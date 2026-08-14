/**
 * Reference F1 quali / race lap times (seconds) by circuit name.
 * Used so 1× playback and the engine sit near real-world pace.
 */
import type { F1Circuit } from '@/types';

export const CIRCUIT_PACE: Record<string, { quali: number; race: number }> = {
  'Melbourne Park': { quali: 79.4, race: 84.0 },
  'Shanghai International': { quali: 92.2, race: 97.0 },
  'Suzuka International': { quali: 88.4, race: 93.0 },
  'Miami International Autodrome': { quali: 86.4, race: 91.0 },
  'Gilles Villeneuve': { quali: 70.6, race: 75.0 },
  'Monte Carlo': { quali: 72.2, race: 76.5 },
  'Catalunya': { quali: 83.4, race: 88.0 },
  'Red Bull Ring': { quali: 62.6, race: 67.0 },
  'Silverstone': { quali: 85.4, race: 90.0 },
  'Spa-Francorchamps': { quali: 103.2, race: 108.0 },
  'Hungaroring': { quali: 77.4, race: 82.0 },
  'Zandvoort': { quali: 69.6, race: 74.0 },
  'Monza': { quali: 78.4, race: 83.0 },
  'IFEMA Madrid': { quali: 85.4, race: 90.0 },
  'Baku City': { quali: 100.2, race: 105.0 },
  'Marina Bay': { quali: 98.8, race: 103.5 },
  'Circuit of the Americas': { quali: 93.4, race: 98.0 },
  'Hermanos Rodríguez': { quali: 75.4, race: 80.0 },
  'Interlagos': { quali: 67.6, race: 72.0 },
  'Las Vegas Strip': { quali: 90.4, race: 95.0 },
  'Lusail International': { quali: 81.4, race: 86.0 },
  'Yas Marina': { quali: 85.4, race: 90.0 },
  'Bahrain International': { quali: 89.4, race: 94.2 },
  'Jeddah Corniche': { quali: 87.6, race: 92.4 },
};

export function circuitPace(circuit: Pick<F1Circuit, 'name' | 'lengthKm'>): { quali: number; race: number } {
  const hit = CIRCUIT_PACE[circuit.name];
  if (hit) return hit;
  const quali = 20 + Math.max(2.4, circuit.lengthKm) * 13.1;
  return { quali, race: quali + 4.8 };
}
