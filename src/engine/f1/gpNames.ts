/**
 * Official Grand Prix titles, independent from the venue / circuit map name.
 */
import { resolveCircuitKey } from '@/components/live/f1CircuitPaths';

const OFFICIAL: Record<string, string> = {
  melbourne: 'Australian Grand Prix',
  shanghai: 'Chinese Grand Prix',
  suzuka: 'Japanese Grand Prix',
  miami: 'Miami Grand Prix',
  canada: 'Canadian Grand Prix',
  monaco: 'Monaco Grand Prix',
  catalunya: 'Barcelona-Catalunya Grand Prix',
  redbullring: 'Austrian Grand Prix',
  silverstone: 'British Grand Prix',
  spa: 'Belgian Grand Prix',
  hungaroring: 'Hungarian Grand Prix',
  zandvoort: 'Dutch Grand Prix',
  monza: 'Italian Grand Prix',
  madrid: 'Spanish Grand Prix',
  baku: 'Azerbaijan Grand Prix',
  singapore: 'Singapore Grand Prix',
  cota: 'United States Grand Prix',
  mexico: 'Mexico City Grand Prix',
  interlagos: 'São Paulo Grand Prix',
  vegas: 'Las Vegas Grand Prix',
  qatar: 'Qatar Grand Prix',
  yasmarina: 'Abu Dhabi Grand Prix',
  bahrain: 'Bahrain Grand Prix',
  jeddah: 'Saudi Arabian Grand Prix',
};

/** Preferred championship order. */
export const GP_CALENDAR_ORDER = [
  'melbourne', 'shanghai', 'suzuka', 'bahrain', 'jeddah', 'miami',
  'monaco', 'canada', 'catalunya', 'redbullring', 'silverstone',
  'spa', 'hungaroring', 'zandvoort', 'monza', 'madrid',
  'baku', 'singapore', 'cota', 'mexico', 'interlagos', 'vegas', 'qatar', 'yasmarina',
];

export function officialGpName(circuit: { name: string; country: string; gpName?: string }): string {
  if (circuit.gpName) return circuit.gpName;
  const key = resolveCircuitKey(circuit.name, circuit.country);
  return OFFICIAL[key] ?? circuit.name;
}
