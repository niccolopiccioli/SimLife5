import { clsx } from 'clsx';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { avatarDataUri } from '@/lib/util/placeholder';

type AvatarKind = 'person' | 'club' | 'team' | 'helmet' | 'sponsor';

export function Avatar({ kind = 'person', seed, label, size = 44, ring, src }: {
  kind?: AvatarKind;
  seed: string;
  label?: string;
  size?: number;
  ring?: string;
  /** Official asset URL (e.g. team logo PNG). Falls back to generated placeholder. */
  src?: string | null;
}) {
  const text = (label ?? seed.slice(0, 2)).toUpperCase();
  const fallback = avatarDataUri(seed, text);
  const [failed, setFailed] = useState(false);
  const imgSrc = !failed && src ? src : fallback;
  const isLogo = kind === 'team' && !!src && !failed;
  // Official F1 logos are wide (~16:9); give them more horizontal room, no plate behind
  const boxW = isLogo ? Math.round(size * 1.85) : size;
  const boxH = size;

  return (
    <span
      className={clsx(
        'inline-flex items-center justify-center shrink-0',
        isLogo ? 'bg-transparent overflow-visible' : 'overflow-hidden rounded-xl2',
        !isLogo && ring && 'ring-2',
      )}
      style={{
        width: boxW,
        height: boxH,
        boxShadow: !isLogo && ring ? `0 0 0 2px ${ring}` : undefined,
      }}
    >
      <img
        src={imgSrc}
        alt={label ?? seed}
        width={boxW}
        height={boxH}
        className={clsx(
          'block',
          isLogo
            ? 'w-full h-full object-contain drop-shadow-[0_4px_14px_rgba(0,0,0,0.45)]'
            : '',
        )}
        draggable={false}
        onError={() => setFailed(true)}
      />
    </span>
  );
}

type Tone = 'soft' | 'brand' | 'ok' | 'warn' | 'bad' | 'gold';

export function Badge({ tone = 'soft', children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  const cls = tone === 'brand' ? 'chip-brand' : tone === 'ok' ? 'chip-ok' : tone === 'warn' ? 'chip-warn' : tone === 'bad' ? 'chip-bad' : tone === 'gold' ? 'chip-gold' : 'chip-soft';
  return <span className={clsx(cls, className)}>{children}</span>;
}

export function SportBadge({ sport }: { sport: 'football' | 'f1' | 'tennis' }) {
  if (sport === 'football') return <Badge tone="ok">Calcio</Badge>;
  if (sport === 'f1') return <Badge tone="bad">Formula 1</Badge>;
  return <Badge tone="gold">Tennis</Badge>;
}