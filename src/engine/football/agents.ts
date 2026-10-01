/**
 * Transfer agents and multi-year contract clauses (sell-on, buyback, release).
 */
import type { Save, FootPlayer } from '@/types';
import { uid } from '@/lib/util/id';
import { Rng } from '@/lib/util/rng';
import { NAME_POOLS, pickFirstName, pickLastName } from '@/data/names';
import { clamp } from '@/lib/util/math';

export interface AgentProfile {
  id: string;
  name: string;
  nationality: string;
  greed: number;       // 0..1 fee appetite
  influence: number;   // 0..100 negotiation power
  specialty: 'stars' | 'youth' | 'veterans' | 'all';
}

export interface ContractClauses {
  years: number;
  wage: number;
  releaseClause?: number;
  sellOnPct?: number;      // % of future sale to seller
  buybackFee?: number;     // optional buyback for selling club
  signingBonus?: number;
  appearanceBonus?: number;
  goalBonus?: number;
  agentFee?: number;
}

export interface NegotiatedDeal {
  playerId: string;
  agent: AgentProfile;
  clauses: ContractClauses;
  totalCost: number; // bid + agent + signing
  playerHappiness: number; // 0..100 acceptance likelihood
}

const AGENTS_FLAG = 'agent_pool_json';
const CLAUSES_FLAG = 'player_clauses_json';

export function getAgentPool(save: Save): AgentProfile[] {
  try {
    const raw = save.flags[AGENTS_FLAG];
    if (typeof raw === 'string') return JSON.parse(raw);
  } catch { /* ignore */ }
  return [];
}

export function ensureAgents(save: Save, rng: Rng): AgentProfile[] {
  let pool = getAgentPool(save);
  if (pool.length >= 8) return pool;
  const nats = ['IT', 'ES', 'GB', 'BR', 'FR', 'DE', 'PT', 'AR'];
  const specs: AgentProfile['specialty'][] = ['stars', 'youth', 'veterans', 'all'];
  pool = Array.from({ length: 10 }, (_, i) => {
    const nat = nats[i % nats.length];
    const names = NAME_POOLS[nat] ?? NAME_POOLS.WORLD;
    return {
      id: uid('ag'),
      name: `${pickFirstName(rng, names)} ${pickLastName(rng, names)}`,
      nationality: nat,
      greed: rng.float(0.25, 0.85),
      influence: rng.int(40, 95),
      specialty: rng.pick(specs),
    };
  });
  save.flags[AGENTS_FLAG] = JSON.stringify(pool);
  return pool;
}

export function agentForPlayer(save: Save, player: FootPlayer, rng: Rng): AgentProfile {
  const pool = ensureAgents(save, rng);
  const age = Math.max(16, Math.min(40, Number(save.world.date.slice(0, 4)) - Number(player.birthDate.slice(0, 4))));
  let preferred: AgentProfile['specialty'] = 'all';
  if (player.overall >= 82) preferred = 'stars';
  else if (age <= 21) preferred = 'youth';
  else if (age >= 32) preferred = 'veterans';
  const match = pool.filter(a => a.specialty === preferred || a.specialty === 'all');
  return rng.pick(match.length ? match : pool);
}

export function getPlayerClauses(save: Save): Record<string, ContractClauses> {
  try {
    const raw = save.flags[CLAUSES_FLAG];
    if (typeof raw === 'string') return JSON.parse(raw);
  } catch { /* ignore */ }
  return {};
}

export function setPlayerClauses(save: Save, map: Record<string, ContractClauses>): void {
  save.flags[CLAUSES_FLAG] = JSON.stringify(map);
}

export function storeClauses(save: Save, playerId: string, clauses: ContractClauses): void {
  const map = getPlayerClauses(save);
  map[playerId] = clauses;
  setPlayerClauses(save, map);
}

/**
 * Build a full multi-year package for a bid. Agent greed inflates fees;
 * influence shifts player happiness.
 */
export function negotiatePackage(
  save: Save,
  player: FootPlayer,
  bid: number,
  wageOffer: number,
  years: number,
  rng: Rng,
  opts?: { releaseClause?: number; sellOnPct?: number; buybackFee?: number },
): NegotiatedDeal {
  const agent = agentForPlayer(save, player, rng);
  const yearsClamped = clamp(years, 1, 5);
  const signingBonus = Math.round(wageOffer * (0.15 + agent.greed * 0.25));
  const agentFee = Math.round(bid * (0.04 + agent.greed * 0.08) + wageOffer * 0.05);
  const releaseClause = opts?.releaseClause
    ?? Math.round(player.value * (2.2 + (player.overall >= 80 ? 0.8 : 0) + agent.greed * 0.5));
  const sellOnPct = opts?.sellOnPct ?? (player.potential - player.overall >= 8 ? rng.int(10, 20) : rng.int(5, 12));
  const buybackFee = opts?.buybackFee;
  const appearanceBonus = Math.round(wageOffer * 0.002);
  const goalBonus = ['ST', 'CF', 'LW', 'RW', 'CAM'].includes(player.position)
    ? Math.round(wageOffer * 0.004) : 0;

  const clauses: ContractClauses = {
    years: yearsClamped,
    wage: wageOffer,
    releaseClause,
    sellOnPct,
    buybackFee,
    signingBonus,
    appearanceBonus,
    goalBonus,
    agentFee,
  };

  const totalCost = bid + agentFee + signingBonus;
  // Happiness: wage vs market, years, agent influence, bid respect
  const wageRatio = wageOffer / Math.max(1, player.wage);
  const bidRatio = bid / Math.max(1, player.value);
  let happy = 45
    + clamp(wageRatio - 1, -0.3, 0.6) * 40
    + clamp(bidRatio - 0.9, -0.4, 0.5) * 25
    + (agent.influence - 50) * 0.15
    + yearsClamped * 2
    - agent.greed * 10;
  happy = clamp(Math.round(happy), 10, 98);

  return { playerId: player.id, agent, clauses, totalCost, playerHappiness: happy };
}

export function clauseSummary(c: ContractClauses): string {
  const parts = [
    `${c.years}a`,
    `wage ${Math.round(c.wage / 1000)}k`,
  ];
  if (c.releaseClause) parts.push(`clausola ${(c.releaseClause / 1e6).toFixed(1)}M`);
  if (c.sellOnPct) parts.push(`sell-on ${c.sellOnPct}%`);
  if (c.buybackFee) parts.push(`buyback ${(c.buybackFee / 1e6).toFixed(1)}M`);
  if (c.agentFee) parts.push(`agente ${(c.agentFee / 1000).toFixed(0)}k`);
  if (c.signingBonus) parts.push(`premio firma ${(c.signingBonus / 1000).toFixed(0)}k`);
  return parts.join(' · ');
}
