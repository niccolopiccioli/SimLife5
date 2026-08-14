import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { clsx } from 'clsx';
import { Card, EmptyState, Stat } from '@/components/ui/Card';
import { Avatar, Badge, SportBadge } from '@/components/ui/Avatar';
import Button from '@/components/ui/Button';
import { dateLabel } from '@/lib/util/date';
import { importSaveFromFile } from '@/lib/storage/save';
import { useGameStore } from '@/store/useGameStore';

const modeLabel = (m: string) =>
  m === 'football_manager' ? 'Allenatore' :
  m === 'football_player' ? 'Giocatore' :
  m === 'f1_driver' ? 'Pilota' :
  m === 'f1_team_principal' ? 'Team Principal' :
  m === 'tennis_player' ? 'Giocatore' :
  m === 'tennis_coach' ? 'Coach' : m;

const sportColor: Record<string, string> = { football: '#34d399', f1: '#ff4655', tennis: '#f2c14e' };
const SPORT_FILTERS = [
  { value: '', label: 'Tutti' },
  { value: 'football', label: 'Calcio' },
  { value: 'f1', label: 'Formula 1' },
  { value: 'tennis', label: 'Tennis' },
] as const;

export default function Saves() {
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);
  const saves = useGameStore(s => s.saveIndex);
  const refresh = useGameStore(s => s.refreshSaveIndex);
  const removeSave = useGameStore(s => s.removeSave);
  const duplicate = useGameStore(s => s.duplicate);
  const loadActive = useGameStore(s => s.loadActive);

  const [sportFilter, setSportFilter] = useState('');
  const [query, setQuery] = useState('');

  const filtered = saves
    .filter(s => !sportFilter || s.sport === sportFilter)
    .filter(s => !query || s.name.toLowerCase().includes(query.toLowerCase()));

  async function handleImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await importSaveFromFile(file);
      refresh();
    } catch (err) {
      alert('File non valido o danneggiato.');
    }
    if (fileRef.current) fileRef.current.value = '';
  }

  return (
    <div className="min-h-full grid-pattern">
      <div className="max-w-5xl mx-auto px-5 py-8 space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="kicker mb-1">Gestione</div>
          <h1 className="page-title text-5xl font-black leading-tight">Le tue carriere</h1>
          <p className="text-sm text-ink-muted mt-1">{filtered.length} salvataggi</p>
        </div>
        <Button variant="ghost" onClick={() => fileRef.current?.click()}>📥 Importa JSON</Button>
        <input ref={fileRef} type="file" accept=".json" className="hidden" onChange={handleImport} />
      </header>

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1.5">
          {SPORT_FILTERS.map(f => (
            <button
              key={f.value}
              onClick={() => setSportFilter(f.value)}
              className={clsx(
                'px-3 py-1.5 rounded-full text-xs font-medium border transition-colors',
                sportFilter === f.value
                  ? 'border-accent/40 bg-accent/10 text-accent'
                  : 'border-line text-ink-muted hover:text-ink hover:bg-bg-elevated',
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
        <input
          className="input max-w-[240px] text-xs"
          placeholder="Cerca per nome…"
          value={query}
          onChange={e => setQuery(e.target.value)}
        />
      </div>

      {filtered.length === 0 ? (
        <Card>
          <EmptyState
            title={saves.length === 0 ? 'Nessuna carriera' : 'Nessun risultato'}
            hint={saves.length === 0 ? 'Inizia dal pulsante «Nuova carriera» nella Home.' : 'Prova a cambiare filtro o ricerca.'}
            action={saves.length === 0 ? <Button onClick={() => navigate('/new')}>Crea carriera</Button> : undefined}
          />
        </Card>
      ) : (
        <Card>
          <ul className="divide-y divide-line-soft">
            {filtered.map(s => (
              <li key={s.id} className="relative flex items-center gap-4 py-3.5 pl-4">
                <span className="absolute left-0 top-4 bottom-4 w-[3px] rounded-full" style={{ background: sportColor[s.sport] }} />
                <Avatar kind="club" seed={s.id} label={s.name.slice(0, 2).toUpperCase()} size={48} ring={s.thumbnailColor} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold truncate">{s.name}</span>
                    <SportBadge sport={s.sport} />
                    <Badge tone="soft">{modeLabel(s.mode)}</Badge>
                    {s.controlledEntityName && <Badge tone="brand">{s.controlledEntityName}</Badge>}
                  </div>
                  <div className="text-xs text-ink-muted mt-1 flex items-center gap-3 flex-wrap tabular-nums">
                    <span>{s.controlledName}</span>
                    <span>·</span>
                    <span>Stagione {s.season}</span>
                    <span>·</span>
                    <span>{dateLabel(s.dateLabel)}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Button variant="subtle" onClick={() => duplicate(s.id)}>Duplica</Button>
                  <Button variant="danger" onClick={() => {
                    if (window.confirm(`Eliminare definitivamente la carriera "${s.name}"?`)) {
                      removeSave(s.id);
                    }
                  }}>Elimina</Button>
                  <Button variant="primary" onClick={() => { loadActive(s.id); navigate(`/career/${s.id}`); }}>Continua →</Button>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card title="Attività">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Stat label="Carriere" value={saves.length} />
          <Stat label="Modalità" value={6} />
          <Stat label="Sport" value={3} accent="ok" />
          <Stat label="Ultima partita" value={saves.length > 0 ? dateLabel(saves[0].dateLabel) : '—'} />
        </div>
      </Card>
    </div>
    </div>
  );
}
