import { useEffect, useState } from 'react';

/** Lightweight toast — appears for ~2.2s whenever a message is set in the store. */
export default function Toast({ message, onClose }: { message: string; onClose: () => void }) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!message) return;
    setVisible(true);
    const t = setTimeout(() => { setVisible(false); setTimeout(onClose, 200); }, 2200);
    return () => clearTimeout(t);
  }, [message, onClose]);

  return (
    <div
      className={`fixed bottom-6 right-6 z-50 transition-all duration-200 ${visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2'}`}
      role="status"
    >
      <div className="glass border border-line rounded-xl px-4 py-3 shadow-card flex items-center gap-3">
        <span className="h-2 w-2 rounded-full bg-accent shadow-[0_0_8px_rgb(var(--acc))]" />
        <span className="text-sm text-ink">{message}</span>
      </div>
    </div>
  );
}