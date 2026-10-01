import { writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { createNewSave } from '@/lib/career/create';
import { buildF1Driver, buildTennisPlayer, buildFootPlayer } from '@/lib/career/identity';
import { generateTennisWorld } from '@/data/demo/tennis';
import { generateFootballWorld } from '@/data/demo/football';
import { Rng } from '@/lib/util/rng';
import type { ControlledManager } from '@/types';

const mgr = (id: string, first: string, last: string): ControlledManager => ({
  id, firstName: first, lastName: last, nationality: 'IT', age: 45, reputation: 55,
  experience: 0, licences: 2,
});

async function main() {
  const seeds: Record<string, any> = {};

  const tp = await createNewSave({
    sport: 'f1', mode: 'f1_team_principal', name: 'Seed F1 TP', difficulty: 'Normale',
    manager: mgr('mgr_f1tp', 'Marco', 'Bosso'), teamId: 'RBR',
  });
  seeds['f1_team_principal'] = tp;

  const dr = await createNewSave({
    sport: 'f1', mode: 'f1_driver', name: 'Seed F1 DR', difficulty: 'Normale',
    driver: buildF1Driver({ packageId: 'aces', difficulty: 'Normale', firstName: 'Alex', lastName: 'Seed', nationality: 'IT' }),
    teamId: 'RBR', replaceSeat: 0,
  });
  seeds['f1_driver'] = dr;

  const tnp = await createNewSave({
    sport: 'tennis', mode: 'tennis_player', name: 'Seed TN PL', difficulty: 'Normale',
    player: buildTennisPlayer({ packageId: 'clayking', difficulty: 'Normale', firstName: 'Luca', lastName: 'Seed', nationality: 'IT' }),
  });
  seeds['tennis_player'] = tnp;

  const tnWorld = generateTennisWorld(new Rng('seed:tnworld'));
  const coach = await createNewSave({
    sport: 'tennis', mode: 'tennis_coach', name: 'Seed TN CO', difficulty: 'Normale',
    manager: mgr('mgr_tnco', 'Anna', 'Coach'),
    playerToCoachId: tnWorld.players[0].id,
  });
  seeds['tennis_coach'] = coach;

  const fbWorld = generateFootballWorld(new Rng('seed:fbworld'), '2026-01-01');
  const fb = await createNewSave({
    sport: 'football', mode: 'football_manager', name: 'Seed FB MG', difficulty: 'Normale',
    manager: mgr('mgr_fbmg', 'Mario', 'Seed'), clubId: fbWorld.clubs[0].id,
  });
  seeds['football_manager'] = fb;

  const fbp = await createNewSave({
    sport: 'football', mode: 'football_player', name: 'Seed FB PL', difficulty: 'Normale',
    player: buildFootPlayer({ packageId: 'wonderkid', difficulty: 'Normale', firstName: 'Luca', lastName: 'Seed', nationality: 'IT' }),
    clubId: fbWorld.clubs[1].id,
  });
  seeds['football_player'] = fbp;

  const out: Record<string, any> = { index: [], saves: {} };
  for (const [k, s] of Object.entries(seeds)) {
    out.index.push({ id: s.id, name: s.name, sport: s.sport, mode: s.mode });
    const raw = JSON.stringify(s);
    const gz = gzipSync(Buffer.from(raw, 'utf8')).toString('base64');
    // same chunking as the app: 1.6M chars per chunk, compressed head
    const parts = Math.ceil(gz.length / 1_600_000);
    const chunks: string[] = [];
    for (let i = 0; i < parts; i++) chunks.push(gz.slice(i * 1_600_000, (i + 1) * 1_600_000));
    out.saves[k] = JSON.stringify({ id: s.id, head: JSON.stringify({ compressed: true, chunks: parts }), chunks });
  }
  writeFileSync('/tmp/seeds.json', JSON.stringify(out));
  console.log('seeded', Object.entries(seeds).map(([k, s]) => `${k}=${(s as any).id}`).join(' '));
}

main();
