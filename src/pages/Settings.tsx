import type { DifficultyPreset } from '@/types';
import { useGameStore } from '@/store/useGameStore';
import { Card } from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import { clsx } from 'clsx';

const DIFFICULTIES: DifficultyPreset[] = ['Arcade', 'Normale', 'Realistico', 'Hardcore'];

export default function Settings() {
  const settings = useGameStore(s => s.settings);
  const persist = useGameStore(s => s.persistSettings);

  return (
    <div className="max-w-3xl mx-auto px-5 py-8 space-y-4">
      <header className="mb-4">
        <div className="kicker mb-2">Preferenze</div>
        <h1 className="display text-3xl font-bold leading-tight">Impostazioni</h1>
      </header>
      <Card title="Impostazioni globali" subtitle="Si applicano alle nuove carriere">
        <div className="space-y-2">
          {DIFFICULTIES.map(d => (
            <button key={d} className={clsx('w-full text-left p-3 rounded-lg border flex items-center justify-between transition-colors', settings.difficulty === d ? 'border-accent/50 bg-accent/10' : 'border-line hover:bg-bg-elevated')} onClick={() => useGameStore.setState(s => ({ settings: { ...s.settings, difficulty: d } }))}>
              <div><div className="font-medium">{d}</div></div>
              {settings.difficulty === d && <span className="text-accent">✓</span>}
            </button>
          ))}
        </div>
        <div className="flex items-center justify-between mt-4 p-3 rounded-lg bg-bg-elevated">
          <div><div className="text-sm font-medium">Autosave</div><div className="text-xs text-ink-muted">Salva automaticamente dopo ogni azione</div></div>
          <Toggle value={settings.autosave} onChange={v => useGameStore.setState(s => ({ settings: { ...s.settings, autosave: v } }))} />
        </div>
        <div className="mt-4 flex justify-end"><Button onClick={persist}>Salva impostazioni</Button></div>
      </Card>

      <Card title="Sistema">
        <div className="space-y-0.5">
          <InfoRow label="Build" value="0.8.14" />
          <InfoRow label="Salvataggio" value="Locale · localStorage con chunking + gzip" />
          <InfoRow label="Import/Export" value="JSON da Salvataggi e Impostazioni carriera" />
          <InfoRow label="Dati demo" value="Fittizi · sostituibili con asset reali" />
        </div>
      </Card>
    </div>
  );
}

function Toggle({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  return (
    <button onClick={() => onChange(!value)} className={clsx('h-6 w-11 rounded-full transition-colors relative', value ? 'bg-accent' : 'bg-bg-elevated border border-line')}>
      <span className={clsx('absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all', value ? 'left-[1.4rem]' : 'left-0.5')} />
    </button>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between text-sm py-1.5 border-b border-line-soft last:border-0">
      <dt className="text-ink-muted">{label}</dt>
      <dd className="text-ink">{value}</dd>
    </div>
  );
}
