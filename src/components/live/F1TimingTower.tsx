/**
 * F1 broadcast graphics — timing tower, quali sheet, radio, pit wall, start lights.
 */
import { clsx } from 'clsx';
import type { ReactNode } from 'react';
import type { TyreCompound } from '@/types';
import { driverCode, formatLapTime } from '@/lib/util/format';

export const TYRE_SWATCH: Record<TyreCompound, { bg: string; fg: string; letter: string }> = {
  soft: { bg: '#e10600', fg: '#fff', letter: 'S' },
  medium: { bg: '#f5d000', fg: '#111', letter: 'M' },
  hard: { bg: '#f4f4f5', fg: '#111', letter: 'H' },
  inter: { bg: '#43b02a', fg: '#041204', letter: 'I' },
  wet: { bg: '#0067ad', fg: '#fff', letter: 'W' },
};

export function TyrePip({ compound, age, size = 'sm' }: { compound?: string; age?: number; size?: 'sm' | 'md' }) {
  const key = (compound ?? '').toLowerCase() as TyreCompound;
  const sw = TYRE_SWATCH[key] ?? { bg: '#64748b', fg: '#fff', letter: (compound?.[0] ?? '?').toUpperCase() };
  const dim = size === 'md' ? 'h-5 w-5 text-[12px]' : 'h-4 w-4 text-[10px]';
  return (
    <span
      className={clsx('inline-flex items-center justify-center rounded-full font-black shrink-0', dim)}
      style={{ background: sw.bg, color: sw.fg }}
      title={age != null ? `${sw.letter} · ${age} giri` : sw.letter}
    >
      {sw.letter}
    </span>
  );
}

export interface TowerRow {
  id: string;
  pos: number;
  lastName: string;
  code?: string;
  color: string;
  gap?: number;
  interval?: number;
  lastLap?: number;
  tyre?: string;
  tyreAge?: number;
  status: 'racing' | 'dnf' | 'finished';
  isMine?: boolean;
  posDelta?: number;
  pitstops?: number;
  points?: number;
  extra?: string;
}

export function F1TimingTower({
  rows,
  mode = 'live',
  flashIds,
  title,
}: {
  rows: TowerRow[];
  mode?: 'live' | 'result' | 'grid';
  flashIds?: Set<string> | string[];
  title?: string;
}) {
  const flash = flashIds instanceof Set ? flashIds : new Set(flashIds ?? []);
  return (
    <div className="f1-tower">
      {title && (
        <div className="px-3 py-2 border-b border-white/8 text-[12px] font-black uppercase tracking-[0.18em] text-white/35">
          {title}
        </div>
      )}
      <ol>
        {rows.map(row => {
          const mine = !!row.isMine;
          const ot = flash.has(row.id);
          const dnf = row.status === 'dnf';
          const medal =
            row.pos === 1 ? 'text-amber-300' : row.pos === 2 ? 'text-slate-200' : row.pos === 3 ? 'text-orange-300' : 'text-white/40';
          const gap =
            dnf ? 'DNF'
              : mode === 'grid' ? `P${row.pos}`
                : row.pos === 1 ? 'LEADER'
                  : row.gap != null ? `+${row.gap.toFixed(1)}`
                    : row.extra ?? '';
          return (
            <li
              key={row.id}
              className={clsx(
                'f1-tower-row',
                mine && 'f1-tower-row-mine',
                ot && 'f1-tower-row-flash',
                dnf && 'opacity-40',
              )}
            >
              <span className="f1-tower-stripe" style={{ background: row.color }} />
              <span className={clsx('w-6 text-center text-[13px] font-black tabular-nums', medal)}>{row.pos}</span>
              <span className={clsx('flex-1 truncate font-black tracking-wide text-[14px]', mine ? 'text-white' : 'text-slate-100')}>
                {row.code ?? driverCode(row.lastName)}
              </span>
              {!dnf && row.tyre && <TyrePip compound={row.tyre} age={row.tyreAge} />}
              {!dnf && (row.posDelta ?? 0) > 0 && <span className="text-emerald-400 text-[12px] font-black">↑{row.posDelta}</span>}
              {!dnf && (row.posDelta ?? 0) < 0 && <span className="text-rose-400 text-[12px] font-black">↓{Math.abs(row.posDelta!)}</span>}
              <span className="w-[4.4rem] text-right tabular-nums text-[13px] font-semibold text-white/55">
                {mode === 'result' && row.points != null && !dnf ? `${row.points} pt` : gap}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export function F1QualiSheet({
  rows,
  poleId,
}: {
  rows: { id: string; pos: number; lastName: string; code?: string; color: string; q1: number; q2: number; q3: number; isMine?: boolean }[];
  poleId?: string;
}) {
  return (
    <div className="f1-tower">
      <div className="grid grid-cols-[1.4rem_2.6rem_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)] gap-x-1 px-2 py-2 text-[10px] font-black uppercase tracking-[0.12em] text-white/30 border-b border-white/8">
        <span>P</span>
        <span>Pil</span>
        <span className="text-right">Q1</span>
        <span className="text-right">Q2</span>
        <span className="text-right">Q3</span>
      </div>
      <ol>
        {rows.map(row => {
          const pole = row.id === poleId || row.pos === 1;
          const outQ3 = row.pos > 10;
          const outQ2 = row.pos > 15;
          return (
            <li
              key={row.id}
              className={clsx(
                'grid grid-cols-[1.4rem_2.6rem_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)] gap-x-1 items-center px-2 py-1.5 text-[14px] border-b border-white/5 last:border-0',
                row.isMine && 'bg-[rgb(var(--acc)/0.12)]',
                pole && 'bg-amber-400/8',
              )}
            >
              <span className="flex items-center min-w-0">
                <span className="f1-tower-stripe" style={{ background: row.color }} />
                <span className={clsx('flex-1 text-center text-[13px] font-black tabular-nums', pole ? 'text-amber-300' : 'text-white/40')}>
                  {row.pos}
                </span>
              </span>
              <span className={clsx('font-black tracking-wide', row.isMine ? 'text-white' : 'text-slate-100')}>
                {row.code ?? driverCode(row.lastName)}
              </span>
              <span className={clsx('text-right tabular-nums text-[12px]', outQ2 ? 'text-white/25' : 'text-white/70')}>
                {formatLapTime(row.q1)}
              </span>
              <span className={clsx('text-right tabular-nums text-[12px]', outQ3 && row.q2 <= 0 ? 'text-white/20' : 'text-white/70')}>
                {row.q2 > 0 ? formatLapTime(row.q2) : '—'}
              </span>
              <span className={clsx('text-right tabular-nums text-[12px] font-semibold', pole ? 'text-amber-200' : 'text-white/80')}>
                {row.q3 > 0 ? formatLapTime(row.q3) : '—'}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export function F1LowerThird({
  kicker,
  text,
  tone = 'neutral',
}: {
  kicker?: string;
  text: string;
  tone?: 'neutral' | 'overtake' | 'sc' | 'dnf' | 'ok';
}) {
  return (
    <div
      key={`${tone}-${text.slice(0, 18)}`}
      className={clsx(
        'f1-lower-third animate-rise',
        tone === 'sc' && 'f1-lower-third-sc',
        tone === 'overtake' && 'f1-lower-third-ot',
        tone === 'dnf' && 'f1-lower-third-dnf',
        tone === 'ok' && 'f1-lower-third-ok',
      )}
    >
      {kicker && <span className="f1-lower-kicker">{kicker}</span>}
      <span className="truncate">{text}</span>
    </div>
  );
}

export function F1RadioTicker({
  lines,
}: {
  lines: { text: string; tone?: 'goal' | 'warn' | 'bad' | 'ok' | 'accent' | 'muted' }[];
}) {
  const last = lines.slice(-8);
  return (
    <div className="f1-radio">
      <div className="f1-radio-label">Radio</div>
      <ul className="space-y-1 max-h-36 overflow-y-auto no-scrollbar">
        {last.map((line, i) => (
          <li
            key={`${i}-${line.text.slice(0, 20)}`}
            className={clsx(
              'text-[14px] leading-snug',
              i === last.length - 1 && 'text-white font-semibold',
              i !== last.length - 1 && (
                line.tone === 'warn' ? 'text-yellow-200/80'
                  : line.tone === 'bad' ? 'text-rose-300/80'
                    : line.tone === 'accent' ? 'text-orange-200/80'
                      : line.tone === 'ok' ? 'text-emerald-200/80'
                        : 'text-white/45'
              ),
            )}
          >
            {line.text}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function F1StartLights({ armed }: { armed?: boolean }) {
  return (
    <div className="flex items-center justify-center gap-2 py-3" aria-hidden>
      {Array.from({ length: 5 }).map((_, i) => (
        <span
          key={i}
          className={clsx('f1-light', armed && 'f1-light-on')}
          style={{ animationDelay: `${i * 90}ms` }}
        />
      ))}
    </div>
  );
}

export function F1SessionProgram({
  steps,
}: {
  steps: { id: string; label: string; detail?: string; state: 'done' | 'now' | 'next' }[];
}) {
  return (
    <ol className="space-y-2">
      {steps.map(s => (
        <li key={s.id} className="flex items-center gap-3">
          <span
            className={clsx(
              'h-2.5 w-2.5 rounded-full shrink-0',
              s.state === 'done' && 'bg-emerald-400',
              s.state === 'now' && 'bg-accent shadow-[0_0_12px_rgb(var(--acc))]',
              s.state === 'next' && 'bg-white/15',
            )}
          />
          <div className="min-w-0 flex-1">
            <div className={clsx('text-sm font-black uppercase tracking-wide', s.state === 'now' ? 'text-white' : 'text-white/60')}>
              {s.label}
            </div>
            {s.detail && <div className="text-[13px] text-white/35">{s.detail}</div>}
          </div>
          {s.state === 'now' && <span className="text-[10px] font-black tracking-[0.16em] text-accent">ORA</span>}
        </li>
      ))}
    </ol>
  );
}

export function F1PitWall({ children }: { children: ReactNode }) {
  return <div className="f1-pitwall">{children}</div>;
}
