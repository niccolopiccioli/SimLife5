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

  const activeSports = new Set(saves.map(s => s.sport));
  const activeModes = new Set(saves.map(s => s.mode));

  async function handleImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await importSaveFromFile(file);
      refresh();
    } catch {
      alert('File non valido o danneggiato.');
    }
    if (fileRef.current) fileRef.current.value = '';
  }

  return (
    <div className="min-h-full grid-pattern">
      <div className="max-w-5xl mx-auto px-5 py-10 space-y-8">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="kicker mb-1">Gestione salvataggi</div>
            <h1 className="display text-4xl font-black uppercase leading-tight">Le tue carriere</h1>
            <p className="text-xs text-ink-dim mt-1">{filtered.length} salvataggi · import/export JSON · duplica ed elimina</p>
          </div>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={() => fileRef.current?.click()}>📥 Importa JSON</Button>
            <Button variant="primary" onClick={() => navigate('/new')}>+ Nuova carriera</Button>
          </div>
          <input ref={fileRef} type="file" accept=".json" className="hidden" onChange={handleImport} />
        </header>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5">
            {SPORT_FILTERS.map(f => (
              <button
                key={f.value}
                onClick={() => setSportFilter(f.value)}
                className={clsx(
                  'px-3 py-1.5 rounded-full text-xs font-bold border transition-colors duration-150',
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
            className="input max-w-[240px] py-2 text-xs"
            placeholder="Cerca per nome…"
            value={query}
            onChange={e => setQuery(e.target.value)}
          />
        </div>

        {filtered.length === 0 ? (
          <Card>
            <EmptyState
              title={saves.length === 0 ? 'Nessuna carriera' : 'Nessun risultato'}
              hint={saves.length === 0 ? 'Inizia con «Nuova carriera».' : 'Prova a cambiare filtro o ricerca.'}
              action={saves.length === 0 ? <Button onClick={() => navigate('/new')}>Crea carriera</Button> : undefined}
            />
          </Card>
        ) : (
          <Card>
            <ul className="divide-y divide-line-soft">
              {filtered.map(s => (
                <li key={s.id} className="relative flex items-center gap-4 py-3.5 pl-4 hover:bg-bg-elevated/40 transition-colors duration-150">
                  <span className="absolute left-0 top-4 bottom-4 w-[3px] rounded-full" style={{ background: sportColor[s.sport] }} />
                  <Avatar kind="club" seed={s.id} label={s.name.slice(0, 2).toUpperCase()} size={44} ring={s.thumbnailColor} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold truncate">{s.name}</span>
                      <SportBadge sport={s.sport as 'football' | 'f1' | 'tennis'} />
                      <Badge tone="soft">{modeLabel(s.mode)}</Badge>
                      {s.controlledEntityName && <Badge tone="brand">{s.controlledEntityName}</Badge>}
                    </div>
                    <div className="text-xs text-ink-muted mt-1 flex items-center gap-3 flex-wrap tabular-nums">
                      <span>{s.controlledName}</span>
                      <span className="text-ink-dim">·</span>
                      <span>Stagione {s.season}</span>
                      <span className="text-ink-dim">·</span>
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
                    <Button sport={s.sport as 'football' | 'f1' | 'tennis'} variant="primary" onClick={() => { loadActive(s.id); navigate(`/career/${s.id}`); }}>
                      Continua →
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        )}

        <Card kicker="Statistiche" title="I tuoi salvataggi">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Stat label="Carriere" value={saves.length} accent="brand" />
            <Stat label="Sport attivi" value={activeSports.size} accent="ok" />
            <Stat label="Modalità usate" value={activeModes.size} />
            <Stat label="Ultimo aggiornamento" value={saves.length > 0 ? dateLabel(saves[0].updatedAt.slice(0, 10)) : '—'} />
          </div>
        </Card>
      </div>
    </div>
  );
}
