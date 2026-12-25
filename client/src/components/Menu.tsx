import { type ReactNode, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router';

interface Props {
  label: string;
  button: ReactNode;
  className?: string;
  onOpen?: () => void;
  children: ReactNode;
}

/** A button with a panel under it. Closes on Escape, on a click outside and after moving to another page. */
export default function Menu({ label, button, className = 'icon-button', onOpen, children }: Props) {
  const [openAt, setOpenAt] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const { key } = useLocation();
  const open = openAt === key;

  useEffect(() => {
    if (!open) return;
    const close = () => setOpenAt(null);
    const onPointer = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      close();
      root.current?.querySelector('button')?.focus();
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className="menu" ref={root}>
      <button
        type="button"
        className={className}
        aria-label={label}
        aria-expanded={open}
        onClick={() => {
          if (!open) onOpen?.();
          setOpenAt(open ? null : key);
        }}
      >
        {button}
      </button>
      {open && <div className="menu-panel">{children}</div>}
    </div>
  );
}
