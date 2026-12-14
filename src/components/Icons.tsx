/**
 * Clipsy icon set — hand-drawn on a 24px grid.
 * Each icon = a neutral line drawing (currentColor) + one gradient "spark"
 * accent (url(#cg)). Parts tagged with a class animate on button hover
 * (see .ic-* rules in index.css).
 */
import type { ReactNode, SVGProps } from 'react';

type P = SVGProps<SVGSVGElement> & { size?: number };

function Svg({ size = 18, children, className = '', ...rest }: P & { children: ReactNode }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75}
      strokeLinecap="round" strokeLinejoin="round" className={'ic ' + className} aria-hidden="true" {...rest}>
      {children}
    </svg>
  );
}

const G = 'url(#cg)';

/** Gradient definitions, mounted once at the app root. */
export function IconDefs() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
      <defs>
        {/* userSpaceOnUse: straight lines have a zero-size box, which breaks bounding-box gradients */}
        <linearGradient id="cg" gradientUnits="userSpaceOnUse" x1="2" y1="2" x2="22" y2="22">
          <stop offset="0" stopColor="#ff4d8d" />
          <stop offset="1" stopColor="#8b6cff" />
        </linearGradient>
        <linearGradient id="cg-flame" gradientUnits="userSpaceOnUse" x1="12" y1="16" x2="12" y2="22">
          <stop offset="0" stopColor="#ffd166" />
          <stop offset="1" stopColor="#ff4d8d" />
        </linearGradient>
      </defs>
    </svg>
  );
}

/* ---------- transport ---------- */

export const Play = (p: P) => (
  <Svg {...p} className="ic-play">
    <path d="M8 5.6v12.8a1 1 0 0 0 1.5.86l10.4-6.4a1 1 0 0 0 0-1.72L9.5 4.74A1 1 0 0 0 8 5.6z" fill={G} stroke="none" />
    <path className="ic-ring" d="M4 7.5v9" stroke={G} strokeWidth={2} opacity=".55" />
  </Svg>
);

export const Pause = (p: P) => (
  <Svg {...p}>
    <rect x="6" y="5" width="4.2" height="14" rx="1.6" fill={G} stroke="none" />
    <rect x="13.8" y="5" width="4.2" height="14" rx="1.6" fill={G} stroke="none" />
  </Svg>
);

/* ---------- history / project ---------- */

export const Undo = (p: P) => (
  <Svg {...p} className="ic-undo">
    <path d="M9 14 4 9l5-5" />
    <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
    <circle cx="11" cy="20" r="1.3" fill={G} stroke="none" />
  </Svg>
);

export const Redo = (p: P) => (
  <Svg {...p} className="ic-redo">
    <path d="m15 14 5-5-5-5" />
    <path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13" />
    <circle cx="13" cy="20" r="1.3" fill={G} stroke="none" />
  </Svg>
);

export const NewProject = (p: P) => (
  <Svg {...p} className="ic-new">
    <path d="M13 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-8" />
    <path className="ic-spark" d="M18 2.5l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9z" fill={G} stroke="none" />
    <path d="M9 13h6M12 10v6" stroke={G} />
  </Svg>
);

/** Export = a little rocket with a flame that flickers on hover. */
export const Rocket = (p: P) => (
  <Svg {...p} className="ic-rocket">
    <g className="ic-body">
      <path d="M12 2.5c3.2 2.3 4.6 5.6 4.3 9.8L14.5 15h-5l-1.8-2.7c-.3-4.2 1.1-7.5 4.3-9.8z" />
      <circle cx="12" cy="9" r="1.7" fill={G} stroke="none" />
      <path d="M7.7 12.3 5 14.5l.6 3 3.6-2.5M16.3 12.3l2.7 2.2-.6 3-3.6-2.5" />
    </g>
    <path className="ic-flame" d="M10.2 16.5c0 2 .8 3.6 1.8 5 1-1.4 1.8-3 1.8-5z" fill="url(#cg-flame)" stroke="none" />
  </Svg>
);

/* ---------- editing ---------- */

export const Scissors = (p: P) => (
  <Svg {...p} className="ic-scissors">
    <circle cx="6" cy="6.5" r="2.7" />
    <circle cx="6" cy="17.5" r="2.7" />
    <path className="ic-blade-a" d="M8.2 8.2 20 18" />
    <path className="ic-blade-b" d="M8.2 15.8 20 6" stroke={G} strokeWidth={2} />
  </Svg>
);

export const Trash = (p: P) => (
  <Svg {...p} className="ic-trash">
    <g className="ic-lid">
      <path d="M4 6.5h16" />
      <path d="M9.5 6.5V4.8A1.3 1.3 0 0 1 10.8 3.5h2.4a1.3 1.3 0 0 1 1.3 1.3v1.7" />
    </g>
    <path d="M6 6.5 7 19a2 2 0 0 0 2 1.8h6a2 2 0 0 0 2-1.8l1-12.5" />
    <path d="M10.2 10.5v6.5M13.8 10.5v6.5" stroke={G} />
  </Svg>
);

/** Ripple delete: a gap closing between two blocks. */
export const Ripple = (p: P) => (
  <Svg {...p} className="ic-ripple">
    <rect x="2.5" y="7" width="6" height="10" rx="1.6" />
    <rect className="ic-slide" x="15.5" y="7" width="6" height="10" rx="1.6" fill={G} stroke="none" opacity=".9" />
    <path className="ic-slide" d="M14 12h-3.5m0 0 1.8-1.8M10.5 12l1.8 1.8" />
  </Svg>
);

export const Duplicate = (p: P) => (
  <Svg {...p} className="ic-dup">
    <rect x="3" y="3" width="12.5" height="12.5" rx="2.5" opacity=".55" />
    <g className="ic-front">
      <rect x="8.5" y="8.5" width="12.5" height="12.5" rx="2.5" stroke={G} strokeWidth={2} />
      <path d="M14.75 12.3v5M12.25 14.75h5" />
    </g>
  </Svg>
);

export const TextAdd = (p: P) => (
  <Svg {...p} className="ic-text">
    <path d="M4 6V4.5h11V6M9.5 4.5V19M7.5 19h4" />
    <path className="ic-caret" d="M18.5 9v11" stroke={G} strokeWidth={2.2} />
  </Svg>
);

/** Captions: speech bubble whose lines pulse like a voice. */
export const Captions = (p: P) => (
  <Svg {...p} className="ic-captions">
    <path d="M4.5 4h15A2.5 2.5 0 0 1 22 6.5v8.5a2.5 2.5 0 0 1-2.5 2.5H11l-4.5 3.5v-3.5h-2A2.5 2.5 0 0 1 2 15V6.5A2.5 2.5 0 0 1 4.5 4z" />
    <g stroke={G} strokeWidth={2}>
      <path className="ic-w1" d="M7 9.5v3" />
      <path className="ic-w2" d="M10.3 8v6" />
      <path className="ic-w3" d="M13.7 9v4" />
      <path className="ic-w4" d="M17 10v2" />
    </g>
  </Svg>
);

export const FilmPlus = (p: P) => (
  <Svg {...p} className="ic-plus">
    <rect x="2.5" y="5" width="13" height="14" rx="2" />
    <path d="M2.5 9h13M2.5 15h13M6 5v14M12 5v14" opacity=".5" />
    <path className="ic-plusmark" d="M19.5 9v6M16.5 12h6" stroke={G} strokeWidth={2.2} />
  </Svg>
);

export const WavePlus = (p: P) => (
  <Svg {...p} className="ic-plus">
    <path d="M2.5 12h1.5M6 8.5v7M9 5.5v13M12 9v6M15 10.5v3" />
    <path className="ic-plusmark" d="M19.5 9v6M16.5 12h6" stroke={G} strokeWidth={2.2} />
  </Svg>
);

export const Fit = (p: P) => (
  <Svg {...p} className="ic-fit">
    <path d="M3 8V5a2 2 0 0 1 2-2h3M16 3h3a2 2 0 0 1 2 2v3M21 16v3a2 2 0 0 1-2 2h-3M8 21H5a2 2 0 0 1-2-2v-3" />
    <rect className="ic-core" x="8" y="9" width="8" height="6" rx="1.5" fill={G} stroke="none" />
  </Svg>
);

export const ZoomOut = (p: P) => (
  <Svg {...p} size={p.size ?? 15}><circle cx="10.5" cy="10.5" r="6.5" /><path d="m20 20-4.4-4.4" /><path d="M7.5 10.5h6" stroke={G} strokeWidth={2} /></Svg>
);
export const ZoomIn = (p: P) => (
  <Svg {...p} size={p.size ?? 15}><circle cx="10.5" cy="10.5" r="6.5" /><path d="m20 20-4.4-4.4" /><path d="M7.5 10.5h6M10.5 7.5v6" stroke={G} strokeWidth={2} /></Svg>
);

/* ---------- track toggles ---------- */

export const Eye = (p: P) => (
  <Svg {...p} size={p.size ?? 15}>
    <path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z" />
    <circle cx="12" cy="12" r="3" fill={G} stroke="none" />
  </Svg>
);
export const EyeOff = (p: P) => (
  <Svg {...p} size={p.size ?? 15}>
    <path d="M10 5.7A9.7 9.7 0 0 1 12 5.5C18.4 5.5 22 12 22 12a17 17 0 0 1-2.6 3.4M6.6 6.7C3.6 8.6 2 12 2 12s3.6 6.5 10 6.5a9.3 9.3 0 0 0 4.4-1.1" />
    <path d="m3 3 18 18" stroke={G} strokeWidth={2.2} />
  </Svg>
);
export const Speaker = (p: P) => (
  <Svg {...p} size={p.size ?? 15}>
    <path d="M3.5 9.5h3l5-4v13l-5-4h-3a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1z" />
    <path d="M15.5 9.2a4 4 0 0 1 0 5.6M18.3 6.5a8 8 0 0 1 0 11" stroke={G} />
  </Svg>
);
export const SpeakerOff = (p: P) => (
  <Svg {...p} size={p.size ?? 15}>
    <path d="M3.5 9.5h3l5-4v13l-5-4h-3a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1z" />
    <path d="m16 9.5 5 5m0-5-5 5" stroke={G} strokeWidth={2.2} />
  </Svg>
);
export const Lock = (p: P) => (
  <Svg {...p} size={p.size ?? 15}>
    <rect x="4.5" y="10.5" width="15" height="10.5" rx="2.5" />
    <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
    <circle cx="12" cy="15.7" r="1.7" fill={G} stroke="none" />
  </Svg>
);
export const Unlock = (p: P) => (
  <Svg {...p} size={p.size ?? 15}>
    <rect x="4.5" y="10.5" width="15" height="10.5" rx="2.5" />
    <path d="M8 10.5V7.5a4 4 0 0 1 7.7-1.5" />
    <circle cx="12" cy="15.7" r="1.7" stroke={G} />
  </Svg>
);
export const Close = (p: P) => (
  <Svg {...p} size={p.size ?? 14}><path d="M6 6l12 12M18 6 6 18" /></Svg>
);

/* ---------- media ---------- */

export const Import = (p: P) => (
  <Svg {...p} className="ic-import">
    <path d="M3 14v3.5A2.5 2.5 0 0 0 5.5 20h13a2.5 2.5 0 0 0 2.5-2.5V14" />
    <g className="ic-arrow" stroke={G} strokeWidth={2.2}>
      <path d="M12 3.5v11" />
      <path d="m7.5 10.5 4.5 4.5 4.5-4.5" />
    </g>
  </Svg>
);

export const AudioNote = (p: P) => (
  <Svg {...p} size={p.size ?? 26}>
    <path d="M9 18V6l11-2.5v12" />
    <circle cx="6.5" cy="18" r="2.7" fill={G} stroke="none" />
    <circle cx="17.5" cy="15.5" r="2.7" fill={G} stroke="none" />
  </Svg>
);

export const ImageIcon = (p: P) => (
  <Svg {...p} size={p.size ?? 26}>
    <rect x="3" y="4" width="18" height="16" rx="3" />
    <circle cx="9" cy="9.5" r="1.8" fill={G} stroke="none" />
    <path d="m3.5 17 5-4.5 4 3.5 3-2.5 5 4" stroke={G} />
  </Svg>
);

/** Clapperboard used for empty states. */
export const Clapper = (p: P) => (
  <Svg {...p} size={p.size ?? 44} strokeWidth={1.4}>
    <path d="M3.5 10h17v9.5a1.5 1.5 0 0 1-1.5 1.5H5a1.5 1.5 0 0 1-1.5-1.5z" />
    <path className="ic-clap" d="M3.2 9.6 2.6 6.9a1.5 1.5 0 0 1 1.1-1.8l14.6-3.3a1.5 1.5 0 0 1 1.8 1.1l.6 2.7z" stroke={G} />
    <path d="m7.2 4.4 2.6 4M12.4 3.2 15 7.4" stroke={G} />
    <path d="M10 13.2v4.6l4-2.3z" fill={G} stroke="none" />
  </Svg>
);

/* ---------- inspector sections ---------- */

export const SecText = (p: P) => <Svg {...p} size={14}><path d="M5 7V5h14v2M12 5v14M9.5 19h5" /><path d="M17.5 13v6" stroke={G} strokeWidth={2.2} /></Svg>;
export const SecTransform = (p: P) => (
  <Svg {...p} size={14}><path d="M12 3v18M3 12h18M12 3 9.5 5.5M12 3l2.5 2.5M12 21l-2.5-2.5M12 21l2.5-2.5M3 12l2.5-2.5M3 12l2.5 2.5M21 12l-2.5-2.5M21 12l-2.5 2.5" /><circle cx="12" cy="12" r="2.3" fill={G} stroke="none" /></Svg>
);
export const SecSpeed = (p: P) => (
  <Svg {...p} size={14}><path d="M4.2 17.5a9 9 0 1 1 15.6 0" /><path d="m12 13.5 4.5-5" stroke={G} strokeWidth={2.2} /><circle cx="12" cy="13.5" r="1.6" fill={G} stroke="none" /></Svg>
);
export const SecAudio = (p: P) => <Speaker {...p} size={14} />;
export const SecFade = (p: P) => (
  <Svg {...p} size={14}><circle cx="12" cy="12" r="8.5" /><path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill={G} stroke="none" /></Svg>
);
export const SecColor = (p: P) => (
  <Svg {...p} size={14}><path d="M12 3.2s6 6.3 6 10.6a6 6 0 0 1-12 0C6 9.5 12 3.2 12 3.2z" /><path d="M12 20a6 6 0 0 0 6-6.2H6A6 6 0 0 0 12 20z" fill={G} stroke="none" /></Svg>
);
export const SecTiming = (p: P) => (
  <Svg {...p} size={14}><circle cx="12" cy="13.5" r="7.5" /><path d="M10 2.5h4M12 2.5v3.5" /><path d="M12 13.5V9.5" stroke={G} strokeWidth={2.2} /></Svg>
);
export const Magic = (p: P) => (
  <Svg {...p} size={14}><path d="m4 20 11-11M13 7l2 2" /><path d="M18 3.5l.7 1.6 1.6.7-1.6.7-.7 1.6-.7-1.6-1.6-.7 1.6-.7zM20.5 11l.5 1 1 .5-1 .5-.5 1-.5-1-1-.5 1-.5z" fill={G} stroke="none" /></Svg>
);

/** Clipsy mark: a play button cut clean in two — a "clip". */
export const Logo = ({ size = 26 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" className="logo-mark">
    <defs>
      <clipPath id="lm-top"><path d="M0 0h32v14.2L0 19.8z" /></clipPath>
      <clipPath id="lm-bot"><path d="M0 21.6 32 16v16H0z" /></clipPath>
    </defs>
    <linearGradient id="lm-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ff4d8d" /><stop offset="1" stopColor="#8b6cff" /></linearGradient>
    <rect width="32" height="32" rx="9" fill="url(#lm-g)" />
    <path className="lm-a" d="M11 8.2v15.6a1.3 1.3 0 0 0 2 1.1l11.6-7.8a1.3 1.3 0 0 0 0-2.2L13 7.1a1.3 1.3 0 0 0-2 1.1z" fill="#fff" clipPath="url(#lm-top)" />
    <path className="lm-b" d="M11 8.2v15.6a1.3 1.3 0 0 0 2 1.1l11.6-7.8a1.3 1.3 0 0 0 0-2.2L13 7.1a1.3 1.3 0 0 0-2 1.1z" fill="#fff" clipPath="url(#lm-bot)" transform="translate(1.4 .8)" />
  </svg>
);

/* ---------- transport + rail (v2 UI) ---------- */
export const SkipStart = (p: P) => (
  <Svg {...p}><path d="M6 5v14" strokeWidth={2.2} /><path d="M18.5 5.8v12.4a.8.8 0 0 1-1.25.66L9.3 12.66a.8.8 0 0 1 0-1.32l7.95-5.2a.8.8 0 0 1 1.25.66z" fill={G} stroke="none" /></Svg>
);
export const SkipEnd = (p: P) => (
  <Svg {...p}><path d="M18 5v14" strokeWidth={2.2} /><path d="M5.5 5.8v12.4a.8.8 0 0 0 1.25.66l7.95-5.2a.8.8 0 0 0 0-1.32L6.75 5.14A.8.8 0 0 0 5.5 5.8z" fill={G} stroke="none" /></Svg>
);
export const FrameBack = (p: P) => (
  <Svg {...p}><path d="m14.5 6-6 6 6 6" strokeWidth={2.2} /><path d="M18 8v8" stroke={G} strokeWidth={2.2} /></Svg>
);
export const FrameFwd = (p: P) => (
  <Svg {...p}><path d="m9.5 6 6 6-6 6" strokeWidth={2.2} /><path d="M6 8v8" stroke={G} strokeWidth={2.2} /></Svg>
);
export const Loop = (p: P) => (
  <Svg {...p}><path d="M17 3.5 20 6.5l-3 3" /><path d="M4 11.5v-1a4 4 0 0 1 4-4h12" /><path d="m7 20.5-3-3 3-3" stroke={G} /><path d="M20 12.5v1a4 4 0 0 1-4 4H4" stroke={G} /></Svg>
);
export const MediaRail = (p: P) => (
  <Svg {...p}><rect x="3" y="3" width="8" height="8" rx="2" /><rect x="13" y="3" width="8" height="8" rx="2" fill={G} stroke="none" /><rect x="3" y="13" width="8" height="8" rx="2" /><rect x="13" y="13" width="8" height="8" rx="2" /></Svg>
);
export const Pencil = (p: P) => (
  <Svg {...p} size={p.size ?? 13}><path d="M15.5 4.5 19.5 8.5 9 19H5v-4z" /><path d="m13 7 4 4" stroke={G} /></Svg>
);
export const Keyboard = (p: P) => (
  <Svg {...p}><rect x="2.5" y="6" width="19" height="12" rx="2.5" /><path d="M6 10h.01M9.5 10h.01M13 10h.01M16.5 10h.01M6.5 14h.01M17.5 14h.01" strokeWidth={2.4} /><path d="M9.5 14h5" stroke={G} strokeWidth={2.2} /></Svg>
);
/** Aspect glyphs: a frame of the right shape with a gradient play mark. */
export const AspectIcon = ({ r, ...p }: P & { r: '16:9' | '9:16' | '1:1' }) => {
  const [w, h] = r === '16:9' ? [18, 10.5] : r === '9:16' ? [10.5, 18] : [14, 14];
  return (
    <Svg {...p}>
      <rect x={12 - w / 2} y={12 - h / 2} width={w} height={h} rx="2.2" />
      <path d="M10.6 9.8v4.4l3.6-2.2z" fill={G} stroke="none" />
    </Svg>
  );
};
export const SecKey = (p: P) => (
  <Svg {...p} size={14}><rect x="3" y="4" width="18" height="16" rx="3" stroke={G} /><path d="M12 8a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM8 20c0-3 2-5 4-5s4 2 4 5" /></Svg>
);
export const SecBlend = (p: P) => (
  <Svg {...p} size={14}><circle cx="9" cy="10" r="5.5" /><circle cx="15" cy="14" r="5.5" stroke={G} /></Svg>
);
export const Dropper = (p: P) => (
  <Svg {...p}><path d="m14 7 3 3-8.5 8.5H5.5v-3z" /><path d="M13 6l1.8-1.8a2.1 2.1 0 0 1 3 3L16 9z" fill={G} stroke="none" /></Svg>
);
export const Transition = (p: P) => (
  <Svg {...p}><rect x="2.5" y="6" width="9" height="12" rx="2" /><rect x="12.5" y="6" width="9" height="12" rx="2" fill={G} stroke="none" opacity=".9" /><path d="m10 9 4 3-4 3" stroke="#fff" strokeWidth={2} /></Svg>
);
