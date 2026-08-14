import { clsx } from 'clsx';
import type { ButtonHTMLAttributes, CSSProperties, ReactNode } from 'react';

export type Variant = 'primary' | 'ghost' | 'subtle' | 'danger';

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  sport?: 'football' | 'f1' | 'tennis';
  icon?: ReactNode;
  children?: ReactNode;
}

const SPORT_RGB: Record<string, string> = {
  football: '52 211 153',
  f1: '255 70 85',
  tennis: '242 193 78',
};

export default function Button({ variant = 'primary', sport, icon, children, className, style, ...rest }: Props) {
  const base = variant === 'primary' ? 'btn-primary' : variant === 'ghost' ? 'btn-ghost' : variant === 'danger' ? 'btn-danger' : 'btn-subtle';
  const sportClass = sport && variant === 'primary'
    ? 'bg-[rgb(var(--sport))] hover:bg-[rgb(var(--sport)/0.85)] text-white shadow-lg shadow-[rgb(var(--sport)/0.3)]'
    : null;

  return (
    <button
      className={clsx(base, sportClass, 'select-none', className)}
      {...rest}
      style={sport ? { ...style, '--sport': SPORT_RGB[sport] } as CSSProperties : style}
    >
      {icon}
      {children}
    </button>
  );
}