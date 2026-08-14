import { NavLink } from 'react-router-dom';
import { clsx } from 'clsx';

const NAV = [
  { to: '/', label: 'Home' },
  { to: '/saves', label: 'Carriere' },
  { to: '/database', label: 'Database' },
];

export default function Navbar() {
  return (
    <header className="fixed top-0 inset-x-0 z-30 border-b border-white/[0.06] bg-[#070a11]/80 backdrop-blur-[16px] backdrop-saturate-[160%]">
      <div className="max-w-6xl mx-auto px-5 h-14 grid grid-cols-[1fr_auto_1fr] items-center">
        <NavLink
          to="/"
          className="flex items-center gap-2.5 shrink-0 group justify-self-start"
        >
          <span className="relative h-8 w-8 rounded-lg bg-gradient-to-br from-accent to-accent-deep flex items-center justify-center display text-sm font-bold text-bg shadow-[0_4px_12px_-4px_rgb(var(--acc)/0.5)] transition-shadow group-hover:shadow-[0_6px_20px_-4px_rgb(var(--acc)/0.7)]">
            SC
          </span>
          <span className="hidden sm:inline font-bold uppercase text-base tracking-wide transition-colors group-hover:text-ink">Sports Career</span>
        </NavLink>

        <nav className="flex items-center gap-1.5 justify-self-center">
          {NAV.map(n => (
            <NavLink
              key={n.to}
              to={n.to}
              end
              className={({ isActive }) =>
                clsx(
                  'relative px-5 py-2 rounded-full font-bold uppercase text-sm tracking-wide transition-all duration-200',
                  isActive
                    ? 'bg-accent/10 text-accent'
                    : 'text-ink-muted hover:text-ink hover:bg-bg-elevated/80',
                )
              }
            >
              {n.label}
            </NavLink>
          ))}
        </nav>

        <NavLink
          to="/settings"
          title="Impostazioni"
          aria-label="Impostazioni"
          className={({ isActive }) =>
            clsx(
              'ml-auto h-10 w-10 rounded-xl border flex items-center justify-center transition-all duration-200 group justify-self-end',
              isActive
                ? 'border-accent/40 bg-accent/10 text-accent'
                : 'border-transparent text-ink-muted hover:text-ink hover:bg-bg-elevated hover:border-line',
            )
          }
        >
          <svg
            viewBox="0 0 24 24"
            className="h-[18px] w-[18px] transition-transform duration-500 group-hover:rotate-90"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="12" cy="12" r="3.2" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.08a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
          </svg>
        </NavLink>
      </div>
    </header>
  );
}
