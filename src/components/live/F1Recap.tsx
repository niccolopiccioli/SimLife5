/**
 * F1 weekend recap — podium, pole, chequered-flag broadcast card.
 */
import type { F1WeekendRecap } from '@/engine/f1/raceWeekend';
import { countryName, formatLapTime } from '@/lib/util/format';
import { dateLabel } from '@/lib/util/date';

export function F1Recap({ recap }: { recap: F1WeekendRecap }) {
  const p1 = recap.podium.find(p => p.pos === 1);
  const p2 = recap.podium.find(p => p.pos === 2);
  const p3 = recap.podium.find(p => p.pos === 3);
  return (
    <div className="space-y-5">
      <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#08060a] px-5 py-6">
        <div className="absolute inset-0" style={{ background: 'radial-gradient(80% 80% at 50% 120%, rgba(255,70,85,0.2), transparent 55%)' }} />
        <div className="relative">
          <div className="flex flex-wrap items-center gap-2 text-[12px] font-black uppercase tracking-[0.18em] text-white/40">
            <span className="text-accent">Bandiera a scacchi</span>
            <span>·</span>
            <span>Round {recap.round}</span>
            <span>·</span>
            <span>{dateLabel(recap.date)}</span>
          </div>
          <h3 className="display mt-2 text-3xl sm:text-4xl font-black text-white leading-none">{recap.circuitName}</h3>
          <p className="mt-2 text-sm text-white/45">
            {countryName(recap.country)} · {recap.laps} giri
          </p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 items-end">
        <PodiumCol place={2} row={p2} tall="h-24" />
        <PodiumCol place={1} row={p1} tall="h-32" gold />
        <PodiumCol place={3} row={p3} tall="h-20" />
      </div>

      <div className="grid grid-cols-2 gap-2 text-sm">
        {recap.pole && (
          <div className="rounded-xl border border-white/8 bg-black/30 px-3 py-2.5">
            <div className="text-[10px] font-black uppercase tracking-[0.16em] text-white/35">Pole</div>
            <div className="mt-1 font-black" style={{ color: recap.pole.color }}>{recap.pole.code}</div>
            <div className="text-xs text-white/50 tabular-nums">{formatLapTime(recap.pole.time)}</div>
          </div>
        )}
        {recap.fastest && (
          <div className="rounded-xl border border-white/8 bg-black/30 px-3 py-2.5">
            <div className="text-[10px] font-black uppercase tracking-[0.16em] text-violet-300/70">Giro veloce</div>
            <div className="mt-1 font-black text-white">{recap.fastest.name}</div>
            <div className="text-xs text-white/50 tabular-nums">{formatLapTime(recap.fastest.time)}</div>
          </div>
        )}
        {recap.sprintWinner && (
          <div className="rounded-xl border border-white/8 bg-black/30 px-3 py-2.5">
            <div className="text-[10px] font-black uppercase tracking-[0.16em] text-white/35">Sprint</div>
            <div className="mt-1 font-black text-white">{recap.sprintWinner}</div>
          </div>
        )}
        {recap.my && (
          <div className="rounded-xl border border-accent/30 bg-accent/10 px-3 py-2.5">
            <div className="text-[10px] font-black uppercase tracking-[0.16em] text-accent">Tu</div>
            <div className="mt-1 font-black text-white">
              {recap.my.status === 'dnf' ? 'DNF' : `P${recap.my.pos}`}
              {recap.my.grid ? <span className="text-white/40 font-semibold"> · griglia P{recap.my.grid}</span> : null}
            </div>
            <div className="text-xs text-white/50">{recap.my.points} pt</div>
          </div>
        )}
      </div>

      {recap.dnfs.length > 0 && (
        <div className="text-xs text-rose-300/80">
          <span className="font-black uppercase tracking-wider text-rose-300/50">DNF · </span>
          {recap.dnfs.join(', ')}
        </div>
      )}
    </div>
  );
}

function PodiumCol({
  place, row, tall, gold,
}: {
  place: number;
  row?: F1WeekendRecap['podium'][number];
  tall: string;
  gold?: boolean;
}) {
  return (
    <div className="text-center">
      <div className="display text-xs font-black text-white/40">P{place}</div>
      <div className="display mt-1 text-lg font-black text-white leading-none">{row?.code ?? '—'}</div>
      <div className="mt-1 text-[12px] text-white/40 truncate">{row?.team}</div>
      <div
        className={`mt-2 w-full rounded-t-lg ${tall}`}
        style={{ background: row ? `linear-gradient(180deg, ${row.color}, ${row.color}55)` : '#1a1d24' }}
      />
      {gold && <div className="h-1 w-full bg-amber-300" />}
    </div>
  );
}
