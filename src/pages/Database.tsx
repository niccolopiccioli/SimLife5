import { useMemo, useState } from 'react';
import { clsx } from 'clsx';
import { Card, EmptyState } from '@/components/ui/Card';
import { Avatar, Badge } from '@/components/ui/Avatar';
import { Tabs, Modal } from '@/components/ui/Tabs';
import { generateFootballWorld, DEFAULT_SEASON_START } from '@/data/demo/football';
import { generateF1World } from '@/data/demo/f1';
import { generateTennisWorld } from '@/data/demo/tennis';
import { Rng } from '@/lib/util/rng';
import { countryName } from '@/lib/util/format';

function ageAt(birth: string, today: string) {
  const b = new Date(birth + 'T00:00:00Z');
  const t = new Date(today + 'T00:00:00Z');
  let age = t.getUTCFullYear() - b.getUTCFullYear();
  const m = t.getUTCMonth() - b.getUTCMonth();
  if (m < 0 || (m === 0 && t.getUTCDate() < b.getUTCDate())) age -= 1;
  return age;
}

void ageAt;

export default function Database() {
  const [sport, setSport] = useState<'football' | 'f1' | 'tennis'>('football');

  const football = useMemo(() => sport === 'football' ? generateFootballWorld(new Rng('preview:db:fb'), DEFAULT_SEASON_START) : null, [sport]);
  const f1 = useMemo(() => sport === 'f1' ? generateF1World(new Rng('preview:db:f1')) : null, [sport]);
  const tennis = useMemo(() => sport === 'tennis' ? generateTennisWorld(new Rng('preview:db:tn')) : null, [sport]);

  return (
    <div className="min-h-full grid-pattern">
      <div className="max-w-6xl mx-auto px-5 py-8 space-y-4">
      <header className="mb-1">
        <div className="kicker mb-2">Esplora</div>
        <h1 className="page-title text-5xl font-black leading-tight">Database</h1>
      </header>
      <Card title="Browser" subtitle="Esplora i dati demo utilizzati per le nuove carriere">
        <div className="flex flex-wrap gap-2 mb-3">
          {([['football', 'Calcio', '#34d399'], ['f1', 'Formula 1', '#ff4655'], ['tennis', 'Tennis', '#f2c14e']] as const).map(([id, label, color]) => (
            <button
              key={id}
              onClick={() => setSport(id)}
              className={clsx('flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-semibold border transition-colors', sport === id ? 'border-accent/50 bg-accent/10 text-accent' : 'border-line text-ink-muted hover:text-ink hover:bg-bg-elevated')}
            >
              <span className="h-2 w-2 rounded-full" style={{ background: color }} />
              {label}
            </button>
          ))}
        </div>

        {sport === 'football' && football && (
          <Tabs items={[
            { id: 'clubs', label: 'Club', content: <FootballClubsView clubs={football.clubs} competitions={football.competitions} /> },
            { id: 'players', label: 'Top giocatori', content: <TopPlayersView players={football.clubs.flatMap((c: any) => c.players).sort((a: any, b: any) => b.overall - a.overall).slice(0, 80)} /> },
            { id: 'youth', label: 'Giovani', content: <TopPlayersView players={football.youthPool.sort((a: any, b: any) => b.potential - a.potential).slice(0, 30)} /> },
          ]} />
        )}
        {sport === 'f1' && f1 && (
          <Tabs items={[
            { id: 'teams', label: 'Team', content: <F1TeamsView teams={f1.teams} /> },
            { id: 'drivers', label: 'Piloti', content: <F1DriversView teams={f1.teams} /> },
            { id: 'circuits', label: 'Circuiti', content: <F1CircuitsView circuits={f1.circuits} /> },
          ]} />
        )}
        {sport === 'tennis' && tennis && (
          <Tabs items={[
            { id: 'players', label: 'Tennisti', content: <TennisPlayersView players={tennis.players} /> },
            { id: 'tournaments', label: 'Tornei', content: <TennisTournamentsView tournaments={tennis.tournaments} /> },
          ]} />
        )}
      </Card>
    </div>
    </div>
  );
}

function FootballClubsView({ clubs, competitions }: { clubs: any[]; competitions: any[] }) {
  const [q, setQ] = useState('');
  const [league, setLeague] = useState('');
  const [selectedClub, setSelectedClub] = useState<any>(null);

  const leagueOpts = useMemo(() => {
    const names = competitions
      .filter((c: any) => c.kind === 'league')
      .map((c: any) => c.name)
      .sort();
    return [...new Set(names)];
  }, [competitions]);

  const clubLeagueMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const c of competitions) {
      if (c.kind !== 'league') continue;
      for (const cid of c.clubs) map[cid] = c.name;
    }
    return map;
  }, [competitions]);

  const filtered = clubs.filter((c: any) =>
    (q ? c.name.toLowerCase().includes(q.toLowerCase()) : true) &&
    (league ? clubLeagueMap[c.id] === league : true),
  );
  const list = filtered.slice().sort((a: any, b: any) => b.reputation - a.reputation).slice(0, 250);

  return (
    <div>
      <div className="flex flex-wrap items-end gap-2 mb-3">
        <input className="input max-w-[220px] text-xs" placeholder="Cerca club…" value={q} onChange={e => setQ(e.target.value)} />
        <select className="input max-w-[200px] text-xs" value={league} onChange={e => setLeague(e.target.value)}>
          <option value="">Tutti i campionati</option>
          {leagueOpts.map(n => <option key={n} value={n}>{n}</option>)}
        </select>
      </div>
      <p className="text-xs text-ink-muted mb-3">{list.length} club trovati</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
        {list.map((c: any) => (
          <button
            key={c.id}
            onClick={() => setSelectedClub(c)}
            className="card-soft p-3 text-left w-full hover:scale-[1.01] transition-all cursor-pointer"
          >
            <div className="flex items-center gap-2">
              <Avatar kind="club" seed={c.id} label={c.shortName} size={32} ring={c.color} />
              <div>
                <div className="font-medium text-sm">{c.name}</div>
                <div className="text-xs text-ink-muted">Rep. {c.reputation} · Budget {Math.round(c.budget / 1_000_000)}mln</div>
                <div className="text-xs text-ink-muted">{c.country} · Tier {c.tier}</div>
              </div>
            </div>
          </button>
        ))}
      </div>

      <Modal open={!!selectedClub} onClose={() => setSelectedClub(null)} title={selectedClub?.name} size="lg">
        {selectedClub && (
          <div>
            <div className="flex flex-wrap gap-x-5 gap-y-2 mb-5">
              <ClubMeta label="Stadio" value={`${selectedClub.stadium} (${(selectedClub.stadiumCapacity ?? 0).toLocaleString()} posti)`} />
              <ClubMeta label="Nazione" value={selectedClub.country} />
              <ClubMeta label="Tier" value={String(selectedClub.tier)} />
              <ClubMeta label="Reputazione" value={String(selectedClub.reputation)} />
              <ClubMeta label="Budget" value={`${Math.round(selectedClub.budget / 1_000_000)}mln`} />
              <ClubMeta label="Colore" value={
                <span className="inline-flex items-center gap-1">
                  <span className="h-3 w-3 rounded-full" style={{ background: selectedClub.color }} />
                  {selectedClub.color}
                </span>
              } />
            </div>
            <div className="label">Rosa ({selectedClub.players?.length ?? 0} giocatori)</div>
            <div className="max-h-[320px] overflow-y-auto">
              <table className="w-full text-sm">
                <thead className="text-left sticky top-0 bg-bg-card">
                  <tr className="border-b border-line-soft">
                    <th className="py-2 pr-2 font-medium text-ink-muted text-xs">Nome</th>
                    <th className="py-2 pr-2 font-medium text-ink-muted text-xs">Ruolo</th>
                    <th className="py-2 pr-2 font-medium text-ink-muted text-xs text-right">Età</th>
                    <th className="py-2 font-medium text-ink-muted text-xs text-right">OVR</th>
                  </tr>
                </thead>
                <tbody>
                  {((selectedClub.players as any[]) || [])
                    .sort((a: any, b: any) => b.overall - a.overall)
                    .map((p: any) => (
                      <tr key={p.id} className="border-b border-line-soft/50">
                        <td className="py-1.5 pr-2">{p.firstName} {p.lastName}</td>
                        <td className="py-1.5 pr-2 text-ink-muted">{p.position}</td>
                        <td className="py-1.5 pr-2 text-right text-ink-muted tabular-nums">{p.age}</td>
                        <td className="py-1.5 text-right tabular-nums font-medium">{p.overall}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

function ClubMeta({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <div className="label">{label}</div>
      <div className="text-sm">{value}</div>
    </div>
  );
}

function TopPlayersView({ players }: { players: any[] }) {
  const [q, setQ] = useState('');
  const list = players.filter((p: any) => `${p.firstName} ${p.lastName}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <div>
      <input className="input mb-3" placeholder="Cerca nome…" value={q} onChange={e => setQ(e.target.value)} />
      <ul className="space-y-1 text-sm">
        {list.map((p: any) => (
          <li key={p.id} className="flex items-center justify-between border-b border-line-soft py-1.5">
            <span>{p.firstName} {p.lastName} ({p.position})</span>
            <span className="flex gap-2"><Badge tone="brand">OVR {p.overall}</Badge><Badge tone="soft">POT {p.potential}</Badge></span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function F1TeamsView({ teams }: { teams: any[] }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
      {teams.map((t: any) => (
        <div key={t.id} className="card-soft p-3">
          <div className="flex items-center gap-2">
            <Avatar kind="team" seed={t.id} label={t.shortName} size={44} ring={t.color} src={t.logo_url} />
            <div><div className="font-medium text-sm">{t.name}</div><div className="text-xs text-ink-muted">Rep. {t.reputation} · Perf. {t.car.performance}</div></div>
          </div>
        </div>
      ))}
    </div>
  );
}

function F1DriversView({ teams }: { teams: any[] }) {
  const drivers = teams.flatMap((t: any) => t.drivers).sort((a: any, b: any) => (b.skills.pureSpeed + b.skills.qualifying) - (a.skills.pureSpeed + a.skills.qualifying));
  return (
    <ul className="space-y-1 text-sm">
      {drivers.map((d: any) => (
        <li key={d.id} className="flex items-center justify-between border-b border-line-soft py-1.5">
          <span>#{d.number} {d.firstName} {d.lastName} ({countryName(d.nationality)})</span>
          <Badge tone="brand">Vel {d.skills.pureSpeed}</Badge>
        </li>
      ))}
    </ul>
  );
}

function F1CircuitsView({ circuits }: { circuits: any[] }) {
  return (
    <ul className="space-y-1 text-sm">
      {circuits.map((c: any) => (
        <li key={c.id} className="flex items-center justify-between border-b border-line-soft py-1.5">
          <span>{c.name}</span>
          <span className="text-xs text-ink-muted">{c.country} · {c.laps} giri</span>
        </li>
      ))}
    </ul>
  );
}

function TennisPlayersView({ players }: { players: any[] }) {
  const [q, setQ] = useState('');
  const list = players.filter((p: any) => `${p.firstName} ${p.lastName}`.toLowerCase().includes(q.toLowerCase())).slice(0, 100);
  return (
    <div>
      <input className="input mb-3" placeholder="Cerca nome…" value={q} onChange={e => setQ(e.target.value)} />
      <ul className="space-y-1 text-sm">
        {list.map((p: any) => (
          <li key={p.id} className="flex items-center justify-between border-b border-line-soft py-1.5">
            <span>#{p.ranking} {p.firstName} {p.lastName} ({countryName(p.nationality)})</span>
            <Badge tone="brand">OVR {p.overall}</Badge>
          </li>
        ))}
      </ul>
    </div>
  );
}

function TennisTournamentsView({ tournaments }: { tournaments: any[] }) {
  return (
    <ul className="space-y-1 text-sm">
      {tournaments.map((t: any) => (
        <li key={t.id} className="flex items-center justify-between border-b border-line-soft py-1.5">
          <span>{t.name}</span>
          <span className="flex gap-1"><Badge tone="soft">{t.category === 'grand_slam' ? 'Grand Slam' : t.category === 'atp1000' ? 'Masters 1000' : t.category === 'atp500' ? 'ATP 500' : t.category === 'atp250' ? 'ATP 250' : t.category === 'finals' ? 'Finals' : t.category === 'team_cup' ? 'Team' : t.category}</Badge><Badge tone="soft">{t.surface === 'hard' ? (t.indoor ? 'Indoor' : 'Hard') : t.surface === 'clay' ? 'Terra' : 'Erba'}</Badge></span>
        </li>
      ))}
    </ul>
  );
}
