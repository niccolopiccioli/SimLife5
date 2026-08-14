import { useEffect, useState, useCallback } from 'react';
import { clsx } from 'clsx';

const ARROW_ICON = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAB4AAAAeCAYAAAA7MK6iAAAACXBIWXMAAAsTAAALEwEAmpwYAAAAo0lEQVR4nO3VvQnCQBiH8Z+m0s4RnMElFPewdQIdJjM4RywttIulA9hIREghEhSNl1O4B/7l3QMv7weJRKKZHjIR2OKASdfiqs4Zyxjiqk6OYQxxhQLjGOIKJ0xfPZ7j+OSTT3PBqu78RsoA0vtsMHqnXN/Mrmneo4nLWKWeBZLfmmuNvgC0Gqc2/MwCyTEILfVwJBY6pMA+xlnMQnVtIvE/XAEIDb/TutBPsgAAAABJRU5ErkJggg==';

interface SelectionDetailModalProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  subtitle?: string;
  description: string;
  features: string[];
  color: string;
  icon?: string;
  confirmLabel?: string;
}

export default function SelectionDetailModal({
  open, onClose, onConfirm, title, subtitle, description, features, color, icon, confirmLabel,
}: SelectionDetailModalProps) {
  const [visible, setVisible] = useState(false);
  const [exiting, setExiting] = useState(false);
  const [glow, setGlow] = useState(false);

  useEffect(() => {
    if (open) {
      setExiting(false);
      requestAnimationFrame(() => requestAnimationFrame(() => setVisible(true)));
    } else {
      setVisible(false);
    }
  }, [open]);

  const handleClose = useCallback(() => {
    setVisible(false);
    setTimeout(() => {
      setExiting(true);
      setTimeout(() => { onClose(); setExiting(false); }, 50);
    }, 300);
  }, [onClose]);

  const handleConfirm = useCallback(() => {
    setVisible(false);
    setTimeout(() => {
      setExiting(true);
      setTimeout(() => { onConfirm(); setExiting(false); }, 50);
    }, 300);
  }, [onConfirm]);

  if (!open && !exiting) return null;

  return (
    <div
      className={clsx(
        'fixed inset-0 z-50 flex items-center justify-center p-4 md:p-8 transition-all duration-300',
        visible ? 'opacity-100' : 'opacity-0',
      )}
    >
      <div
        className={clsx(
          'absolute inset-0 backdrop-blur-md bg-black/70 transition-opacity duration-300',
          visible ? 'opacity-100' : 'opacity-0',
        )}
        onClick={handleClose}
      />

      <div
        className={clsx(
          'relative w-full max-w-lg rounded-2xl border bg-bg-card shadow-2xl overflow-hidden transition-all duration-300',
          visible ? 'opacity-100 scale-100 translate-y-0' : 'opacity-0 scale-[0.97] translate-y-2',
        )}
        style={{ borderColor: `${color}66`, boxShadow: `0 0 60px -20px ${color}55` }}
      >
        <div
          className="h-24 relative flex items-center justify-center overflow-hidden"
          style={{ background: `linear-gradient(135deg, ${color}22, transparent 60%)` }}
        >
          <span className="absolute inset-0 opacity-20" style={{ background: `radial-gradient(400px circle at 50% 30%, ${color}44, transparent 70%)` }} />
          <div
            className="absolute bottom-0 left-0 right-0 h-px"
            style={{ background: `linear-gradient(90deg, transparent, ${color}88, transparent)` }}
          />
          <h2 className="relative display uppercase font-black text-3xl tracking-tight" style={{ color }}>{title}</h2>
          {icon && (
            <span
              className="absolute left-6 h-12 w-12 rounded-xl grid place-items-center border"
              style={{ backgroundColor: `${color}18`, borderColor: `${color}44`, boxShadow: `0 8px 24px -8px ${color}66` }}
            >
              <img src={icon} alt="" className="w-6 h-6 brightness-0 invert opacity-80" />
            </span>
          )}
        </div>

        <div className="p-6">
          {subtitle && <p className="text-base text-slate-300 text-center">{subtitle}</p>}

          <p className="text-base text-slate-300 mt-3 leading-relaxed">{description}</p>

          <div className="flex flex-wrap justify-center gap-2 mt-5">
            {features.map(f => (
              <span
                key={f}
                className="text-xs font-semibold rounded-full px-3.5 py-1.5"
                style={{ backgroundColor: `${color}12`, color, border: `1px solid ${color}30` }}
              >
                {f}
              </span>
            ))}
          </div>

          <div className="flex items-center justify-center gap-3 mt-7">
            <button
              onClick={handleClose}
              title="Indietro"
              aria-label="Indietro"
              className="h-10 w-10 shrink-0 rounded-full border border-line bg-bg-card text-ink-muted hover:text-ink hover:bg-bg-elevated hover:border-accent/40 transition-all grid place-items-center group"
            >
              <img src={ARROW_ICON} alt="arrow" className="w-5 h-5 invert brightness-0 -scale-x-100 transition-transform duration-300 group-hover:-translate-x-0.5" />
            </button>
            <button
              onClick={handleConfirm}
              onMouseEnter={() => setGlow(true)}
              onMouseLeave={() => setGlow(false)}
              className="relative overflow-hidden rounded-xl px-6 py-2.5 text-sm font-bold transition-all duration-200 hover:brightness-110 active:scale-95"
              style={{
                backgroundColor: color,
                color: '#0a0a0f',
                boxShadow: glow
                  ? `0 0 45px -5px ${color}aa, 0 6px 20px -8px ${color}88, inset 0 0 0 1px ${color}66`
                  : `0 6px 20px -8px ${color}88`,
              }}
            >
              <span className="absolute inset-y-0 left-0 w-1/3 bg-white/25 blur-sm animate-sheen pointer-events-none" />
              <span className="relative">{confirmLabel || 'Conferma e Prosegui'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
