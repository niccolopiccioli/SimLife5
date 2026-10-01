import { useMemo, useState } from 'react';
import { clsx } from 'clsx';
import type { CSSProperties } from 'react';
import BackButton from '@/components/ui/BackButton';
import { Card, EmptyState } from '@/components/ui/Card';
import { Avatar, Badge } from '@/components/ui/Avatar';
import { Tabs, Modal } from '@/components/ui/Tabs';
import { generateFootballWorld, DEFAULT_SEASON_START } from '@/data/demo/football';
import { generateF1World } from '@/data/demo/f1';
import { generateTennisWorld } from '@/data/demo/tennis';
import { getCircuitPath } from '@/components/live/f1CircuitPaths';
import { Rng } from '@/lib/util/rng';
import { countryName } from '@/lib/util/format';
import { clubLogoSrc, f1LogoSrc, leagueLogoSrc } from '@/data/demo/teamLogos';const ACC = '#c084fc';

function ageAt(birth: string, today: string) {
  const b = new Date(birth + 'T00:00:00Z');
  const t = new Date(today + 'T00:00:00Z');
  let age = t.getUTCFullYear() - b.getUTCFullYear();
  const m = t.getUTCMonth() - b.getUTCMonth();
  if (m < 0 || (m === 0 && t.getUTCDate() < b.getUTCDate())) age -= 1;
  return age;
}

const SPORT_TABS = [
  {
    id: 'football',
    label: 'Calcio',
    sub: 'Club · giocatori · giovani',
    icon: 'https://img.icons8.com/ios-filled/50/football2--v1.png',
    color: '#34d399',
  },
  {
    id: 'f1',
    label: 'Formula 1',
    sub: 'Team · piloti · circuiti',
    icon: 'https://img.icons8.com/ios-filled/50/f1-race-car-side-view.png',
    color: '#ff4655',
  },
  {
    id: 'tennis',
    label: 'Tennis',
    sub: 'Tennisti · tornei',
    icon: 'https://img.icons8.com/ios-filled/50/tennis.png',
    color: '#f2c14e',
  },
] as const;

export default function Database() {
  const [sport, setSport] = useState<'football' | 'f1' | 'tennis'>('football');

  const football = useMemo(() => sport === 'football' ? generateFootballWorld(new Rng('preview:db:fb'), DEFAULT_SEASON_START) : null, [sport]);
  const f1 = useMemo(() => sport === 'f1' ? generateF1World(new Rng('preview:db:f1')) : null, [sport]);
  const tennis = useMemo(() => sport === 'tennis' ? generateTennisWorld(new Rng('preview:db:tn')) : null, [sport]);

  const stats = useMemo(() => {
    if (sport === 'football' && football) {
      const leagues = football.competitions.filter((c: any) => c.kind === 'league').length;
      const cups = football.competitions.filter((c: any) => c.kind === 'cup').length;
      return {
        kpis: [
          { l: 'Club', v: `${football.clubs.length}`, u: '', accent: '#34d399', hint: `${leagues} campionati` },
          { l: 'Campionati', v: `${leagues}`, u: '', accent: '#60a5fa', hint: 'Su 2-3 tier' },
          { l: 'Coppe', v: `${cups}`, u: '', accent: '#c084fc', hint: 'Nazionali + continentali' },
          { l: 'Nazioni', v: '25', u: '', accent: '#f2c14e', hint: 'Mondo generato' },
        ],
        panelBig: `${football.clubs.length}`,
        panelSub: 'club nel mondo',
        panelRowL: 'Campionati',
        panelRowV: `${leagues}`,
      };
    }
    if (sport === 'f1' && f1) {
      const drivers = f1.teams.flatMap((t: any) => t.drivers);
      const avgPerf = Math.round(f1.teams.reduce((s: number, t: any) => s + (t.car?.performance ?? 0), 0) / Math.max(1, f1.teams.length));
      return {
        kpis: [
          { l: 'Team', v: `${f1.teams.length}`, u: '', accent: '#ff4655', hint: 'Scuderie in griglia' },
          { l: 'Piloti', v: `${drivers.length}`, u: '', accent: '#60a5fa', hint: 'Sedili titolari' },
          { l: 'Circuiti', v: `${f1.circuits.length}`, u: '', accent: '#f2c14e', hint: 'Calendario mondiale' },
          { l: 'Performance media', v: `${avgPerf}`, u: 'OVR', accent: '#c084fc', hint: 'Monoposto' },
        ],
        panelBig: `${f1.teams.length}`,
        panelSub: 'team in griglia',
        panelRowL: 'Piloti',
        panelRowV: `${drivers.length}`,
      };
    }
    if (sport === 'tennis' && tennis) {
      const slams = tennis.tournaments.filter((t: any) => t.category === 'grand_slam').length;
      const masters = tennis.tournaments.filter((t: any) => t.category === 'atp1000').length;
      return {
        kpis: [
          { l: 'Tennisti', v: `${tennis.players.length}`, u: '', accent: '#f2c14e', hint: 'Circuito ATP' },
          { l: 'Tornei', v: `${tennis.tournaments.length}`, u: '', accent: '#60a5fa', hint: 'Calendario 2026' },
          { l: 'Slam', v: `${slams}`, u: '', accent: '#34d399', hint: 'Prove maggiori' },
          { l: 'Masters 1000', v: `${masters}`, u: '', accent: '#c084fc', hint: 'Tappe premium' },
        ],
        panelBig: `${tennis.players.length}`,
        panelSub: 'tennisti nel circuito',
        panelRowL: 'Tornei',
        panelRowV: `${tennis.tournaments.length}`,
      };
    }
    return { kpis: [], panelBig: '—', panelSub: '', panelRowL: '', panelRowV: '' };
  }, [sport, football, f1, tennis]);

  const activeTab = SPORT_TABS.find(t => t.id === sport)!;

  return (
    <div className="h-dvh overflow-y-auto grid-pattern flex flex-col" style={{ '--sport': '192 132 252' } as CSSProperties}>
      {/* Sticky mini toolbar */}
      <div className="sticky top-0 z-30 px-4 sm:px-6 md:px-8 py-3 backdrop-blur-md bg-bg/80 border-b border-white/5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <BackButton to="/" />
            <span className="text-[12px] font-bold uppercase tracking-[0.18em] text-ink-dim">Esplora</span>
          </div>
          <span className="text-[12px] font-black uppercase tracking-[0.14em] px-2 py-1 rounded-full border" style={{ color: activeTab.color, borderColor: `${activeTab.color}44`, backgroundColor: `${activeTab.color}12` }}>
            {activeTab.label}
          </span>
        </div>
      </div>

      {/* HERO */}
      <section
        className="relative overflow-hidden border-b animate-rise shrink-0"
        style={{ borderColor: `${ACC}35`, boxShadow: `0 40px 100px -48px ${ACC}aa, inset 0 1px 0 rgba(255,255,255,0.06)` }}
      >
        <div className="absolute inset-0" style={{ background: `radial-gradient(1000px 420px at 12% -10%, ${ACC}40, transparent 55%), radial-gradient(800px 360px at 90% 110%, ${ACC}18, transparent 50%), linear-gradient(160deg, #0c1018 0%, #090c12 50%, #07090e 100%)` }} />
        <div className="absolute inset-0 opacity-[0.06] grid-pattern pointer-events-none" />
        <div className="absolute -right-8 top-0 bottom-0 w-[42%] opacity-[0.14] pointer-events-none" style={{ background: `repeating-linear-gradient(-16deg, transparent, transparent 16px, ${ACC} 16px, ${ACC} 17px)` }} />
        <div className="absolute left-0 top-0 bottom-0 w-1.5" style={{ background: `linear-gradient(180deg, ${ACC}, ${ACC}33)` }} />
        <div className="absolute bottom-0 left-0 right-0 h-px" style={{ background: `linear-gradient(90deg, transparent, ${ACC}, transparent)` }} />

        <div className="relative px-4 md:px-8 py-10 md:py-14">
          <div className="flex flex-col xl:flex-row xl:items-center gap-8 xl:gap-14">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 mb-3">
                <span className="text-[12px] font-black uppercase tracking-[0.22em] px-3 py-1.5 rounded-full border" style={{ color: ACC, borderColor: `${ACC}55`, backgroundColor: `${ACC}14` }}>
                  Dati demo
                </span>
                <span className="text-[12px] font-bold uppercase tracking-wider text-ink-dim px-2.5 py-1.5 rounded-full border border-line bg-bg/40">
                  {activeTab.label}
                </span>
              </div>
              <h2 className="display text-4xl sm:text-5xl md:text-6xl font-black tracking-tight leading-[0.98] text-slate-50">
                Database
              </h2>
              <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
                <span className="text-slate-300">Club, piloti, tennisti, tornei e circuiti usati per generare nuove carriere.</span>
              </div>
              <p className="mt-5 text-base text-slate-300/90 max-w-2xl leading-relaxed">
                Tocca una scheda per aprire la scheda dettaglio. I numeri sotto sono calcolati sul mondo generato in questo momento.
              </p>
            </div>

            <div className="xl:w-[300px] shrink-0 rounded-2xl border border-white/10 bg-black/40 backdrop-blur-md p-5 flex flex-col gap-4" style={{ borderColor: `${ACC}40` }}>
              <div className="text-[12px] font-bold uppercase tracking-[0.2em] text-ink-dim">Mondo attivo</div>
              <div>
                <div className="display text-5xl font-black tabular-nums text-slate-50 leading-none">{stats.panelBig}</div>
                <div className="text-base font-bold mt-1.5" style={{ color: activeTab.color }}>{stats.panelSub}</div>
              </div>
              <div className="h-px w-full bg-gradient-to-r from-transparent via-white/20 to-transparent" />
              <div className="rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-3 flex items-center justify-between">
                <div className="text-[12px] font-bold uppercase tracking-[0.16em] text-ink-dim">{stats.panelRowL}</div>
                <div className="display text-lg font-black tabular-nums text-slate-100">{stats.panelRowV}</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* KPI STRIP */}
      <section className="grid grid-cols-2 lg:grid-cols-4 border-b border-line">
        {stats.kpis.map((k, i) => (
          <div
            key={k.l}
            className={clsx(
              'group relative flex flex-col gap-2 bg-bg-card/90 px-5 py-6 md:px-7 md:py-7 min-h-[132px] hover:bg-bg-elevated/50 transition-colors duration-300 border-line',
              'border-b lg:border-b-0',
              i % 2 === 0 ? 'border-r' : '',
              i < 3 ? 'lg:border-r' : 'lg:border-r-0',
            )}
          >
            <div className="absolute inset-x-0 top-0 h-[2px] pointer-events-none" style={{ background: `linear-gradient(90deg, transparent, ${k.accent}, transparent)` }} />
            <div className="absolute -right-8 -top-8 h-28 w-28 rounded-full blur-2xl opacity-25 pointer-events-none group-hover:opacity-40 transition-opacity" style={{ background: k.accent }} />
            <div className="relative text-[12px] font-bold uppercase tracking-[0.18em] text-ink-dim">{k.l}</div>
            <div className="relative flex items-baseline gap-1.5 flex-wrap">
              <span className="display text-4xl md:text-5xl font-black tabular-nums leading-none" style={{ color: k.accent }}>{k.v}</span>
              {k.u && <span className="text-xs font-bold text-slate-500">{k.u}</span>}
            </div>
            <div className="relative mt-auto pt-1 text-[13px] leading-snug text-slate-400">{k.hint}</div>
          </div>
        ))}
      </section>

      {/* CONTENUTO */}
      <div className="px-4 md:px-8 py-8 md:py-10 space-y-5">
        <div>
          <div className="kicker mb-3">Disciplina</div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {SPORT_TABS.map(t => {
              const active = sport === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setSport(t.id)}
                  className={clsx(
                    'group relative overflow-hidden rounded-xl border bg-bg-card text-left transition-all duration-200 hover:-translate-y-0.5',
                    active ? 'border-transparent' : 'border-line hover:border-white/15',
                  )}
                  style={active ? { borderColor: `${t.color}66`, background: `linear-gradient(135deg, ${t.color}1f, transparent 60%)`, boxShadow: `0 12px 32px -16px ${t.color}66` } : undefined}
                >
                  <div className="absolute inset-x-0 top-0 h-[2px] opacity-70" style={{ background: `linear-gradient(90deg, transparent, ${t.color}, transparent)` }} />
                  <div className="flex items-center gap-3 px-4 py-3">
                    <span className="h-11 w-11 shrink-0 rounded-xl grid place-items-center border transition-transform duration-200 group-hover:scale-105" style={{ backgroundColor: `${t.color}12`, borderColor: `${t.color}40` }}>
                      <img src={t.icon} alt={t.label} className="w-6 h-6 brightness-0 invert" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="display font-bold tracking-tight block leading-tight">{t.label}</span>
                      <span className="block text-xs text-ink-muted truncate mt-0.5">{t.sub}</span>
                    </span>
                    {active && (
                      <span className="shrink-0 h-6 w-6 rounded-full grid place-items-center text-xs font-black" style={{ backgroundColor: t.color, color: '#0a0a0f' }}>✓</span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <div className="kicker mb-3">Browser · {activeTab.label}</div>
          {sport === 'football' && football ? (
            <Card>
              <div className="p-4">
                <FootballClubsView clubs={football.clubs} competitions={football.competitions} />
              </div>
            </Card>
          ) : sport === 'f1' && f1 ? (
            <Card>
              <Tabs items={[
                { id: 'teams', label: 'Team', content: <F1TeamsView teams={f1.teams} /> },
                { id: 'drivers', label: 'Piloti', content: <F1DriversView teams={f1.teams} /> },
                { id: 'circuits', label: 'Circuiti', content: <F1CircuitsView circuits={f1.circuits} /> },
              ]} />
            </Card>
          ) : sport === 'tennis' && tennis ? (
            <Card>
              <Tabs items={[
                { id: 'players', label: 'Tennisti', content: <TennisPlayersView players={tennis.players} /> },
                { id: 'tournaments', label: 'Tornei', content: <TennisTournamentsView tournaments={tennis.tournaments} /> },
              ]} />
            </Card>
          ) : (
            <Card><EmptyState title="Caricamento…" hint="Generazione dati demo in corso." /></Card>
          )}
        </div>
      </div>
    </div>
  );
}

function flagEmoji(iso: string): string {
  if (!/^[A-Za-z]{2}$/.test(iso)) return '🏳';
  return String.fromCodePoint(...iso.toUpperCase().split('').map(c => 127397 + c.charCodeAt(0)));
}

function FootballClubsView({ clubs, competitions }: { clubs: any[]; competitions: any[] }) {
  const [q, setQ] = useState('');
  const [nation, setNation] = useState('');
  const [leagueId, setLeagueId] = useState('');
  const [selectedClub, setSelectedClub] = useState<any>(null);

  const leagues = useMemo(() => competitions.filter((c: any) => c.kind === 'league'), [competitions]);

  const nations = useMemo(() => {
    const byIso = new Map<string, { clubs: number; leagues: number; rep: number }>();
    for (const c of clubs) {
      const e = byIso.get(c.country) ?? { clubs: 0, leagues: 0, rep: 0 };
      e.clubs += 1; e.rep += c.reputation ?? 0;
      byIso.set(c.country, e);
    }
    for (const l of leagues) {
      if (!l.country) continue;
      const e = byIso.get(l.country) ?? { clubs: 0, leagues: 0, rep: 0 };
      e.leagues += 1;
      byIso.set(l.country, e);
    }
    return [...byIso.entries()]
      .map(([iso, s]) => ({ iso, ...s, avg: s.clubs ? Math.round(s.rep / s.clubs) : 0 }))
      .sort((a, b) => b.avg - a.avg || b.clubs - a.clubs);
  }, [clubs, leagues]);

  const nationLeagues = useMemo(() => {
    if (!nation) return [];
    return leagues.filter((l: any) => l.country === nation).sort((a: any, b: any) => (a.tier ?? 9) - (b.tier ?? 9));
  }, [leagues, nation]);

  const pickNation = (iso: string) => {
    if (iso === nation) { setNation(''); setLeagueId(''); return; }
    setNation(iso);
    setLeagueId('');
  };

  const searching = q.trim().length > 0;
  const leagueNameOf = (club: any): string => leagues.find((l: any) => l.id === club.league)?.name ?? '';

  const visible = useMemo(() => {
    let list = clubs;
    if (searching) {
      const needle = q.trim().toLowerCase();
      list = list.filter((c: any) => c.name.toLowerCase().includes(needle));
    } else {
      if (nation) list = list.filter((c: any) => c.country === nation);
      if (leagueId) list = list.filter((c: any) => c.league === leagueId);
    }
    return list.slice().sort((a: any, b: any) => b.reputation - a.reputation);
  }, [clubs, nation, leagueId, q, searching]);

  return (
    <div>
      <div className="flex flex-wrap items-end gap-2 mb-4">
        <input className="input max-w-[220px] text-xs" placeholder="Cerca club in tutto il mondo…" value={q} onChange={e => setQ(e.target.value)} />
        {nation && !searching && (
          <button className="btn-ghost text-xs" onClick={() => { setNation(''); setLeagueId(''); }}>← Tutte le nazioni</button>
        )}
      </div>

      {!searching && nation && (
        <nav className="flex items-center gap-1.5 text-sm mb-4 flex-wrap">
          <button className="text-ink-muted hover:text-ink transition-colors font-bold" onClick={() => { setNation(''); setLeagueId(''); }}>
            Nazioni
          </button>
          <span className="text-ink-muted">›</span>
          <button
            className={clsx('font-bold transition-colors', leagueId ? 'text-ink-muted hover:text-ink' : 'text-slate-100')}
            onClick={() => setLeagueId('')}
          >
            {flagEmoji(nation)} {countryName(nation)}
          </button>
          {leagueId && (
            <>
              <span className="text-ink-muted">›</span>
              <span className="text-slate-100 font-bold">{leagues.find((l: any) => l.id === leagueId)?.name ?? ''}</span>
            </>
          )}
        </nav>
      )}

      {!searching && !nation && (
        <>
          <div className="label mb-2">Nazione ({nations.length})</div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 mb-4">
            {nations.map(n => {
              const active = nation === n.iso;
              return (
                <button
                  key={n.iso}
                  onClick={() => pickNation(n.iso)}
                  className={clsx(
                    'flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-all hover:-translate-y-0.5',
                    active ? 'border-emerald-400/60 bg-emerald-400/10' : 'border-line-soft bg-bg-card hover:border-white/15',
                  )}
                >
                  <span className="text-2xl leading-none">{flagEmoji(n.iso)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-bold truncate">{countryName(n.iso)}</span>
                    <span className="block text-[11px] text-ink-muted tabular-nums">{n.clubs} club · {n.leagues} leghe</span>
                  </span>
                  {active && <span className="text-emerald-300 text-sm font-black">✓</span>}
                </button>
              );
            })}
          </div>
        </>
      )}

      {!searching && nation && !leagueId && (
        <>
          <div className="label mb-2">Leghe · {countryName(nation)} ({nationLeagues.length})</div>
          <div className="flex gap-3 mb-4 overflow-x-auto snap-x pb-1" style={{ scrollbarWidth: 'thin' }}>
                {nationLeagues.map((l: any) => {
                  const lc = clubs.filter((c: any) => c.league === l.id).sort((a: any, b: any) => b.reputation - a.reputation);
                  const avg = lc.length ? Math.round(lc.reduce((s: number, c: any) => s + (c.reputation ?? 0), 0) / lc.length) : 0;
                  const logo = leagueLogoSrc(l.id);
                  return (
                    <button
                      key={l.id}
                      onClick={() => setLeagueId(l.id)}
                      className="group card-soft p-6 text-left border border-line-soft hover:border-emerald-400/50 hover:-translate-y-0.5 transition-all cursor-pointer overflow-hidden snap-start shrink-0 w-[320px] md:w-[360px]"
                    >
                      <div className="flex items-center gap-4">
                        {logo ? (
                          <img src={logo} alt={l.name} className="h-20 w-20 object-contain drop-shadow-[0_4px_12px_rgba(0,0,0,0.5)] shrink-0" draggable={false} />
                        ) : (
                          <span className="h-20 w-20 rounded-2xl grid place-items-center display text-2xl font-black border border-white/10 bg-white/5 text-slate-200 shrink-0">
                            {l.name.slice(0, 2).toUpperCase()}
                          </span>
                        )}
                        <span className="min-w-0 flex-1">
                          <span className="display text-xl font-black tracking-tight truncate block">{l.name}</span>
                          <span className="inline-block mt-1 text-[11px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full border border-emerald-400/40 text-emerald-200 bg-emerald-400/10 tabular-nums">T{l.tier}</span>
                          <span className="block mt-1.5 text-xs text-ink-muted tabular-nums">{lc.length} squadre · rep. media {avg}</span>
                        </span>
                      </div>
                      <div className="mt-4 pt-3 border-t border-line-soft flex items-center gap-3">
                        {lc.slice(0, 3).map((c: any) => {
                          const badge = clubLogoSrc(c.name);
                          return (
                            <span key={c.id} className="flex items-center gap-1.5 min-w-0">
                              {badge ? (
                                <img src={badge} alt={c.name} className="h-8 w-8 object-contain shrink-0" draggable={false} />
                              ) : (
                                <span className="h-8 w-8 rounded-lg grid place-items-center text-[10px] font-black border border-white/10 bg-white/5 text-slate-200 shrink-0">
                                  {c.shortName?.slice(0, 3).toUpperCase()}
                                </span>
                              )}
                              <span className="text-xs text-slate-300 truncate">{c.name}</span>
                            </span>
                          );
                        })}
                      </div>
                    </button>
                  );
                })}
          </div>
        </>
      )}

      <p className="text-xs text-ink-muted mb-3 tabular-nums">
        {searching
          ? `${visible.length} club trovati in tutto il mondo`
          : nation && leagueId
            ? `${visible.length} squadre · ${leagues.find((l: any) => l.id === leagueId)?.name ?? ''}`
            : nation
              ? `${nationLeagues.length} leghe · ${countryName(nation)}`
              : 'Seleziona una nazione per esplorare leghe e squadre'}
      </p>
      {(searching || (nation && leagueId)) && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {visible.map((c: any) => (
            <button
              key={c.id}
              onClick={() => setSelectedClub(c)}
              className="group relative card-soft p-4 text-left w-full border border-line-soft hover:border-white/15 hover:-translate-y-0.5 transition-all cursor-pointer overflow-hidden"
            >
              <span className="absolute inset-x-0 top-0 h-px opacity-0 group-hover:opacity-100 transition-opacity" style={{ background: `linear-gradient(90deg, transparent, ${c.color}88, transparent)` }} />
              <div className="flex items-center gap-3">
                <Avatar kind="club" seed={c.id} label={c.shortName} size={40} ring={c.color} src={clubLogoSrc(c.name)} />
                <div className="min-w-0">
                  <div className="font-bold text-sm truncate">{c.name}</div>
                  <div className="text-xs text-ink-muted tabular-nums">Rep. {c.reputation} · Budget {Math.round(c.budget / 1_000_000)}mln</div>
                  <div className="text-xs text-ink-muted truncate">{flagEmoji(c.country)} {countryName(c.country)}{searching && leagueNameOf(c) ? ` · ${leagueNameOf(c)}` : ''}</div>
                </div>
              </div>
            </button>
          ))}
        </div>
      )}

      <Modal open={!!selectedClub} onClose={() => setSelectedClub(null)} title={selectedClub?.name} size="lg">
        {selectedClub && (
          <div>
            <div className="flex flex-wrap gap-x-5 gap-y-2 mb-5">
              <ClubMeta label="Stadio" value={`${selectedClub.stadium} (${(selectedClub.stadiumCapacity ?? 0).toLocaleString()} posti)`} />
              <ClubMeta label="Nazione" value={`${flagEmoji(selectedClub.country)} ${countryName(selectedClub.country)}`} />
              <ClubMeta label="Campionato" value={leagueNameOf(selectedClub)} />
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
                        <td className="py-1.5 pr-2 text-right text-ink-muted tabular-nums">{p.birthDate ? ageAt(p.birthDate, DEFAULT_SEASON_START) : '—'}</td>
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

function F1TeamsView({ teams }: { teams: any[] }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
      {teams.map((t: any) => (
        <div key={t.id} className="group relative card-soft p-4 border border-line-soft hover:border-white/15 hover:-translate-y-0.5 transition-all overflow-hidden">
          <span className="absolute inset-x-0 top-0 h-px opacity-0 group-hover:opacity-100 transition-opacity" style={{ background: `linear-gradient(90deg, transparent, ${t.color}88, transparent)` }} />
          <div className="flex items-center gap-3">
            <span className={clsx('shrink-0 rounded-lg px-2 py-1', t.logoOnLight && 'bg-slate-100/95')}>
              <Avatar kind="team" seed={t.id} label={t.shortName} size={44} ring={t.color} src={t.logo_url ?? f1LogoSrc(t.short)} />
            </span>
            <div className="min-w-0"><div className="font-bold text-sm truncate">{t.name}</div><div className="text-xs text-ink-muted tabular-nums">Rep. {t.reputation} · Perf. {t.car.performance}</div></div>
          </div>
        </div>
      ))}
    </div>
  );
}

function F1DriversView({ teams }: { teams: any[] }) {
  const drivers = teams
    .flatMap((t: any) => t.drivers.map((d: any) => ({ ...d, team: t })))
    .sort((a: any, b: any) => (b.skills.pureSpeed + b.skills.qualifying) - (a.skills.pureSpeed + a.skills.qualifying));
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
      {drivers.map((d: any) => {
        const ovr = Math.round((d.skills.pureSpeed + d.skills.qualifying + d.skills.race) / 3);
        return (
          <div key={d.id} className="group relative card-soft p-4 border border-line-soft hover:border-white/15 hover:-translate-y-0.5 transition-all overflow-hidden">
            <span className="absolute inset-x-0 top-0 h-px opacity-0 group-hover:opacity-100 transition-opacity" style={{ background: `linear-gradient(90deg, transparent, ${d.team.color}88, transparent)` }} />
            <div className="flex items-center gap-3">
              <span className={clsx('shrink-0 rounded-lg px-2 py-1', d.team.logoOnLight && 'bg-slate-100/95')}>
                <Avatar kind="team" seed={d.team.id} label={d.team.shortName} size={44} ring={d.team.color} src={d.team.logo_url ?? f1LogoSrc(d.team.short)} />
              </span>
              <div className="min-w-0">
                <div className="font-bold text-sm truncate">#{d.number} {d.firstName} {d.lastName}</div>
                <div className="text-xs text-ink-muted truncate">{d.team.name} · {countryName(d.nationality)}</div>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              <Badge tone="brand">Vel {d.skills.pureSpeed}</Badge>
              <Badge tone="soft">OVR {ovr}</Badge>
              <Badge tone="soft">Qlf {d.skills.qualifying}</Badge>
            </div>
          </div>
        );
      })}
    </div>
  );
}

const F1_TYPE_IT: Record<string, string> = { street: 'Città', permanent: 'Pista', hybrid: 'Ibrido' };

function F1CircuitsView({ circuits }: { circuits: any[] }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
      {circuits.map((c: any, i: number) => {
        const def = getCircuitPath(c.name, c.country, c.type);
        const headline = (c.gpName ?? c.name).replace(/\s+Grand Prix$/i, '').trim();
        return (
          <div key={c.id} className="group relative card-soft border border-line-soft hover:border-white/15 hover:-translate-y-0.5 transition-all overflow-hidden">
            <span className="absolute inset-x-0 top-0 h-px opacity-0 group-hover:opacity-100 transition-opacity z-10" style={{ background: 'linear-gradient(90deg, transparent, #ff465588, transparent)' }} />
            <div className="relative h-36 overflow-hidden bg-black/50 border-b border-white/5">
              <svg viewBox="0 0 500 500" className="h-full w-full" preserveAspectRatio="xMidYMid meet">
                <path d={def.d} fill="none" stroke="#141820" strokeWidth="30" strokeLinejoin="round" strokeLinecap="round" />
                <path d={def.d} fill="none" stroke="#ff4655" strokeWidth="11" strokeLinejoin="round" strokeLinecap="round" opacity="0.9" />
              </svg>
              <span className="absolute top-2 left-2 display text-[12px] font-black tabular-nums tracking-[0.14em] px-1.5 py-0.5 rounded-md bg-black/60 border border-white/10 text-white/70">
                R{String(i + 1).padStart(2, '0')}
              </span>
              <span className="absolute top-2 right-2 text-[10px] font-black uppercase tracking-[0.14em] px-1.5 py-0.5 rounded-md bg-black/60 border border-white/10 text-white/60">
                {F1_TYPE_IT[c.type] ?? c.type}
              </span>
            </div>
            <div className="p-4">
              <div className="font-bold text-sm truncate">{headline}</div>
              <div className="text-xs text-ink-muted truncate mt-0.5">{c.name} · {c.country}</div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <Badge tone="soft">{c.laps} giri</Badge>
                <Badge tone="soft">{c.lengthKm} km</Badge>
                <Badge tone="soft">{(c.laps * c.lengthKm).toFixed(1)} km gara</Badge>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

const TN_SURF: Record<string, { a: string; b: string; alley: string; line: string; label: string }> = {
  clay: { a: '#c45a28', b: '#a8441c', alley: '#8f3616', line: '#f4efe4', label: 'Terra' },
  grass: { a: '#4a8f3c', b: '#3b7630', alley: '#2f5f26', line: '#f7f7f2', label: 'Erba' },
  hard: { a: '#2b6bc4', b: '#2157a3', alley: '#1a4584', line: '#f4f7fb', label: 'Cemento' },
};

const TN_CAT: Record<string, string> = {
  grand_slam: 'Grand Slam', atp1000: 'Masters 1000', atp500: 'ATP 500', atp250: 'ATP 250',
  finals: 'Finals', challenger: 'Challenger', itf: 'ITF', team_cup: 'Team',
};

function MiniCourt({ surface }: { surface: string }) {
  const pal = TN_SURF[surface] ?? TN_SURF.hard;
  return (
    <svg viewBox="0 0 220 440" className="h-full w-full" preserveAspectRatio="xMidYMid meet">
      <rect x="0" y="0" width="220" height="440" fill={pal.alley} />
      <rect x="25" y="20" width="170" height="400" fill={pal.b} stroke={pal.line} strokeWidth="4" />
      <line x1="42" y1="20" x2="42" y2="420" stroke={pal.line} strokeWidth="3" />
      <line x1="178" y1="20" x2="178" y2="420" stroke={pal.line} strokeWidth="3" />
      <line x1="25" y1="120" x2="195" y2="120" stroke={pal.line} strokeWidth="3" />
      <line x1="25" y1="320" x2="195" y2="320" stroke={pal.line} strokeWidth="3" />
      <line x1="110" y1="120" x2="110" y2="320" stroke={pal.line} strokeWidth="3" />
      <line x1="18" y1="220" x2="202" y2="220" stroke={pal.line} strokeWidth="7" />
    </svg>
  );
}

function TennisPlayersView({ players }: { players: any[] }) {
  const [q, setQ] = useState('');
  const list = players.filter((p: any) => `${p.firstName} ${p.lastName}`.toLowerCase().includes(q.toLowerCase())).slice(0, 100);
  return (
    <div>
      <input className="input mb-3" placeholder="Cerca nome…" value={q} onChange={e => setQ(e.target.value)} />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
        {list.map((p: any) => (
          <div key={p.id} className="group relative card-soft p-4 border border-line-soft hover:border-white/15 hover:-translate-y-0.5 transition-all overflow-hidden">
            <span className="absolute inset-x-0 top-0 h-px opacity-0 group-hover:opacity-100 transition-opacity" style={{ background: 'linear-gradient(90deg, transparent, #f2c14e88, transparent)' }} />
            <div className="flex items-center gap-3">
              <Avatar kind="person" seed={p.id} label={p.lastName} size={44} ring="#f2c14e" />
              <div className="min-w-0">
                <div className="font-bold text-sm truncate">#{p.ranking} {p.firstName} {p.lastName}</div>
                <div className="text-xs text-ink-muted truncate">{countryName(p.nationality)} · {p.titles} titoli · {p.slams} slam</div>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              <Badge tone="brand">OVR {p.overall}</Badge>
              <Badge tone="soft">{(p.rankingPoints ?? 0).toLocaleString()} pt</Badge>
              {p.bestRanking != null && <Badge tone="soft">Best #{p.bestRanking}</Badge>}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function TennisTournamentsView({ tournaments }: { tournaments: any[] }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
      {tournaments.map((t: any) => {
        const pal = TN_SURF[t.surface] ?? TN_SURF.hard;
        return (
          <div key={t.id} className="group relative card-soft border border-line-soft hover:border-white/15 hover:-translate-y-0.5 transition-all overflow-hidden">
            <span className="absolute inset-x-0 top-0 h-px opacity-0 group-hover:opacity-100 transition-opacity z-10" style={{ background: 'linear-gradient(90deg, transparent, #f2c14e88, transparent)' }} />
            <div className="relative h-36 overflow-hidden border-b border-white/5" style={{ background: pal.a }}>
              <MiniCourt surface={t.surface} />
              <span className="absolute top-2 left-2 text-[10px] font-black uppercase tracking-[0.14em] px-1.5 py-0.5 rounded-md bg-black/60 border border-white/10 text-white/75">
                {TN_CAT[t.category] ?? t.category}
              </span>
              <span className="absolute top-2 right-2 text-[10px] font-black uppercase tracking-[0.14em] px-1.5 py-0.5 rounded-md bg-black/60 border border-white/10 text-white/60">
                {t.indoor ? 'Indoor' : pal.label}
              </span>
            </div>
            <div className="p-4">
              <div className="font-bold text-sm truncate">{t.name}</div>
              <div className="text-xs text-ink-muted truncate mt-0.5">{t.city} · {t.country}</div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <Badge tone="brand">{t.points} pt</Badge>
                <Badge tone="soft">Tabellone {t.drawSize}</Badge>
                <Badge tone="soft">Best of {t.bestOf}</Badge>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
