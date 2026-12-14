import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

export type MenuItem = { label: string; icon?: ReactNode; kbd?: string; onClick: () => void; disabled?: boolean; danger?: boolean; checked?: boolean } | '-';
type Open = { x: number; y: number; title?: string; items: MenuItem[] };

let push: (m: Open | null) => void = () => {};

/** Open a right-click menu at the pointer. */
export function openMenu(e: { clientX: number; clientY: number; preventDefault: () => void; stopPropagation: () => void }, items: MenuItem[], title?: string) {
  e.preventDefault();
  e.stopPropagation();
  push({ x: e.clientX, y: e.clientY, items, title });
}

/** Mounted once: renders whichever menu is open. */
export function ContextMenuHost() {
  const [m, setM] = useState<Open | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  push = setM;
  useEffect(() => {
    let timer = 0, sx = 0, sy = 0;
    const cancel = () => clearTimeout(timer);
    const down = (e: PointerEvent) => {
      if (e.pointerType !== 'touch') return;
      cancel();
      sx = e.clientX; sy = e.clientY;
      const target = e.target as Element;
      timer = window.setTimeout(() => {
        navigator.vibrate?.(12);
        dispatchEvent(new PointerEvent('pointerup')); // end any drag the touch started
        target.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: sx, clientY: sy }));
      }, 520);
    };
    const move = (e: PointerEvent) => { if (Math.hypot(e.clientX - sx, e.clientY - sy) > 10) cancel(); };
    addEventListener('pointerdown', down, true);
    addEventListener('pointermove', move, true);
    addEventListener('pointerup', cancel, true);
    addEventListener('pointercancel', cancel, true);
    // Android also fires its own contextmenu on long-press; ours already handled it
    const native = (e: Event) => {
      // the browser's own long-press menu: swallow it, our timer opens ours instead
      if (e.isTrusted && matchMedia('(pointer: coarse)').matches) { e.preventDefault(); e.stopPropagation(); }
    };
    addEventListener('contextmenu', native, true);
    return () => {
      removeEventListener('pointerdown', down, true); removeEventListener('pointermove', move, true);
      removeEventListener('pointerup', cancel, true); removeEventListener('pointercancel', cancel, true);
      removeEventListener('contextmenu', native, true);
    };
  }, []);
  useLayoutEffect(() => {
    if (!m || !box.current) return;
    const r = box.current.getBoundingClientRect();
    setPos({ x: Math.min(m.x, innerWidth - r.width - 8), y: Math.min(m.y, innerHeight - r.height - 8) });
  }, [m]);
  useEffect(() => {
    if (!m) return;
    const close = () => setM(null);
    const key = (e: KeyboardEvent) => e.key === 'Escape' && close();
    addEventListener('keydown', key);
    addEventListener('blur', close);
    addEventListener('resize', close);
    return () => { removeEventListener('keydown', key); removeEventListener('blur', close); removeEventListener('resize', close); };
  }, [m]);
  if (!m) return null;
  return createPortal(
    <div className="ctx-bg" onPointerDown={() => setM(null)} onContextMenu={(e) => { e.preventDefault(); setM(null); }}>
      <div className="ctx" ref={box} style={{ left: pos.x, top: pos.y }} onPointerDown={(e) => e.stopPropagation()} role="menu">
        {m.title && <div className="ctx-title">{m.title}</div>}
        {m.items.map((it, i) => it === '-' ? <div key={i} className="ctx-sep" /> : (
          <button key={i} role="menuitem" disabled={it.disabled} className={(it.danger ? 'danger' : '') + (it.checked ? ' checked' : '')}
            onClick={() => { setM(null); it.onClick(); }}>
            <span className="ctx-ic">{it.checked ? '✓' : it.icon}</span>
            <span className="ctx-l">{it.label}</span>
            {it.kbd && <kbd>{it.kbd}</kbd>}
          </button>
        ))}
      </div>
    </div>,
    document.body,
  );
}
