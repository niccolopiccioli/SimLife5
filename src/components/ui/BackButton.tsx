import { Link } from 'react-router-dom';

const ARROW_ICON = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAB4AAAAeCAYAAAA7MK6iAAAACXBIWXMAAAsTAAALEwEAmpwYAAAAo0lEQVR4nO3VvQnCQBiH8Z+m0s4RnMElFPewdQIdJjM4RywttIulA9hIREghEhSNl1O4B/7l3QMv7weJRKKZHjIR2OKASdfiqs4Zyxjiqk6OYQxxhQLjGOIKJ0xfPZ7j+OSTT3PBqu78RsoA0vtsMHqnXN/Mrmneo4nLWKWeBZLfmmuNvgC0Gqc2/MwCyTEILfVwJBY6pMA+xlnMQnVtIvE/XAEIDb/TutBPsgAAAABJRU5ErkJggg==';

export default function BackButton({ to = '/', title = 'Indietro' }: { to?: string; title?: string }) {
  return (
    <Link
      to={to}
      title={title}
      aria-label={title}
      className="h-10 w-10 rounded-full border border-line bg-bg-card text-ink-muted hover:text-ink hover:bg-bg-elevated hover:border-accent/40 transition-all grid place-items-center shrink-0"
    >
      <img src={ARROW_ICON} alt="arrow" className="w-5 h-5 invert brightness-0 -scale-x-100" />
    </Link>
  );
}
