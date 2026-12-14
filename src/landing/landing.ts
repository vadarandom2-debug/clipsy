import './landing.css';
import '@fontsource/unbounded/700.css';
import '@fontsource/unbounded/800.css';
import '@fontsource/anek-telugu/800.css';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- cursor spotlight ---------- */
const spot = document.querySelector<HTMLElement>('.spot')!;
window.addEventListener('pointermove', (e: PointerEvent) => { spot.style.left = e.clientX + 'px'; spot.style.top = e.clientY + 'px'; }, { passive: true });

/* ---------- hero demo: a tiny "editor" that plays itself ---------- */
const DUR = 12;
const CAPS: [number, number, string][] = [
  [0.4, 2.2, 'golden hour, no filter'], [2.4, 3.9, 'just vibes'],
  [4.2, 6.0, 'the ocean said hi'], [6.2, 7.8, 'waves on repeat'],
  [8.2, 10.0, 'then the city woke up'], [10.2, 11.8, 'see you next summer'],
];
const footageScenes = [...document.querySelectorAll<HTMLElement>('.scene')];
const titleCard = $('title-card'), caption = $('caption'), snip = $('snip'), playhead = $('playhead'), tc = $('demo-tc');
const tl = $('demo-tl'), ruler = $('ruler'), laneCap = $('lane-cap'), wave = $('wave'), demo = $('demo');

for (let s = 0; s < DUR; s += 2) {
  const i = document.createElement('i');
  i.style.left = (s / DUR) * 100 + '%';
  i.textContent = `0:${String(s).padStart(2, '0')}`;
  ruler.appendChild(i);
}
const capEls = CAPS.map(([a, b, text]) => {
  const d = document.createElement('div');
  d.className = 'clip cap';
  d.style.left = (a / DUR) * 100 + '%';
  d.style.width = ((b - a) / DUR) * 100 + '%';
  d.textContent = text;
  laneCap.appendChild(d);
  return d;
});
for (let i = 0; i < 90; i++) {
  const b = document.createElement('i');
  b.style.height = 20 + Math.abs(Math.sin(i * 0.7) * Math.cos(i * 0.23)) * 80 + '%';
  wave.appendChild(b);
}

let t = 0, last = performance.now(), holdUntil = 0, lastScene = -1;
const laneBox = () => laneCap.getBoundingClientRect();

function render() {
  const scene = Math.min(2, Math.floor(t / 4));
  if (scene !== lastScene) {
    footageScenes.forEach((s, i) => s.classList.toggle('on', i === scene));
    if (lastScene !== -1 && !reduced) { snip.classList.remove('go'); void snip.offsetWidth; snip.classList.add('go'); }
    lastScene = scene;
  }
  titleCard.classList.toggle('on', t > 0.5 && t < 3.5);
  const ci = CAPS.findIndex(([a, b]) => t >= a && t < b);
  capEls.forEach((el, i) => el.classList.toggle('on', i === ci));
  if (ci >= 0) {
    const [a, b, text] = CAPS[ci];
    const words = text.split(' ');
    const k = Math.min(words.length, Math.floor(((t - a) / (b - a)) * words.length) + 1);
    caption.innerHTML = words.map((w, i) => (i === k - 1 ? `<em>${w}</em>` : w)).slice(0, k).join(' ');
  } else caption.textContent = '';
  const lb = laneBox(), tb = tl.getBoundingClientRect();
  playhead.style.left = lb.left - tb.left + (t / DUR) * lb.width + 'px';
  const f = Math.floor((t % 1) * 30);
  tc.textContent = `00:${String(Math.floor(t)).padStart(2, '0')}:${String(f).padStart(2, '0')}`;
}

function tick(now: number) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (now > holdUntil && !reduced) t = (t + dt) % DUR;
  render();
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);

function scrubTo(x: number) {
  const lb = laneBox();
  t = Math.max(0, Math.min(DUR - 0.01, ((x - lb.left) / lb.width) * DUR));
  holdUntil = performance.now() + 2500;
}
tl.addEventListener('pointerdown', (e) => {
  try { tl.setPointerCapture(e.pointerId); } catch { /* synthetic pointers */ }
  scrubTo(e.clientX);
  const move = (ev: PointerEvent) => scrubTo(ev.clientX);
  tl.addEventListener('pointermove', move);
  tl.addEventListener('pointerup', () => tl.removeEventListener('pointermove', move), { once: true });
});

// the demo tilts flat as it scrolls into view
new IntersectionObserver(([e]) => demo.classList.toggle('flat', e.intersectionRatio > 0.55), { threshold: [0, 0.55, 1] }).observe(demo);

/* ---------- scene 1: before / after colour ---------- */
const grade = $('grade'), graded = $('graded'), handle = $('grade-handle'), gradeName = $('grade-name');
function setSplit(x: number) {
  const r = grade.getBoundingClientRect();
  const p = Math.max(0.03, Math.min(0.97, (x - r.left) / r.width)) * 100;
  graded.style.clipPath = `inset(0 0 0 ${p}%)`;
  handle.style.left = p + '%';
}
grade.addEventListener('pointerdown', (e) => {
  try { grade.setPointerCapture(e.pointerId); } catch { /* synthetic pointers */ }
  setSplit(e.clientX);
  const move = (ev: PointerEvent) => setSplit(ev.clientX);
  grade.addEventListener('pointermove', move);
  grade.addEventListener('pointerup', () => grade.removeEventListener('pointermove', move), { once: true });
});
grade.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && !e.buttons) setSplit(e.clientX); });
chips('grade-chips', (b) => { graded.style.filter = b.dataset.f!; gradeName.textContent = b.textContent; });

/* ---------- scene 2: karaoke captions ---------- */
const LINES = {
  te: ['ఈ రోజు మనం కొత్త వీడియో చేద్దాం', 'చూస్తూ ఉండండి, సబ్‌స్క్రైబ్ చేయండి'],
  en: ['today we are making something new', 'stay tuned and hit subscribe'],
};
let lang: keyof typeof LINES = 'te', lineIdx = 0, word = 0;
const capLine = $('cap-line'), capWave = $('cap-wave');
const bars = Array.from({ length: 64 }, (_, i) => {
  const b = document.createElement('i');
  b.style.height = 16 + Math.abs(Math.sin(i * 0.55) * Math.sin(i * 0.17 + 1)) * 84 + '%';
  capWave.appendChild(b);
  return b;
});
function drawLine() {
  const words = LINES[lang][lineIdx].split(' ');
  capLine.innerHTML = words.map((w, i) => `<span class="${i < word ? 'on' : ''}${i === word - 1 ? ' now' : ''}">${w}</span>`).join(' ');
  const lit = Math.round((word / words.length) * bars.length);
  bars.forEach((b, i) => b.classList.toggle('lit', i < lit));
}
setInterval(() => {
  const n = LINES[lang][lineIdx].split(' ').length;
  word++;
  if (word > n + 2) { word = 0; lineIdx = (lineIdx + 1) % LINES[lang].length; }
  drawLine();
}, reduced ? 100000 : 380);
drawLine();
chips('cap-lang', (b) => { lang = b.dataset.lang as keyof typeof LINES; lineIdx = 0; word = 0; drawLine(); });

/* ---------- scene 3: aspect ratios ---------- */
const frame = $('frame'), frameLabel = $('frame-label');
const shapeBtns = [...document.querySelectorAll<HTMLButtonElement>('#shape-chips button')];
let shapeAuto = true;
chips('shape-chips', (b, user) => {
  if (user) shapeAuto = false;
  frame.style.aspectRatio = b.dataset.r!;
  frameLabel.textContent = b.dataset.r!.replace('/', ':');
});
setInterval(() => {
  if (!shapeAuto || reduced) return;
  const i = shapeBtns.findIndex((b) => b.classList.contains('on'));
  shapeBtns[(i + 1) % shapeBtns.length].click();
  shapeAuto = true;
}, 2600);

/* ---------- scene 4: export progress + rocket ---------- */
const exFill = $('ex-fill'), exPct = $('ex-pct'), rocket = document.querySelector<SVGElement>('.rocket')!;
let exRunning = false;
function runExport() {
  if (exRunning) return;
  exRunning = true;
  rocket.classList.remove('launch');
  let p = 0;
  const id = setInterval(() => {
    p = Math.min(100, p + 1 + Math.random() * 3);
    exFill.style.width = p + '%';
    exPct.textContent = p >= 100 ? 'Done ✓' : Math.floor(p) + '%';
    if (p >= 100) {
      clearInterval(id);
      rocket.classList.add('launch');
      setTimeout(() => { exRunning = false; }, 3500);
    }
  }, 60);
}
new IntersectionObserver(([e]) => { if (e.isIntersecting) runExport(); }, { threshold: 0.6 }).observe($('export-demo'));
$('export-demo').addEventListener('click', runExport);

/* ---------- keys: press a real key, the cap lights up ---------- */
const MSG: Record<string, string> = {
  ' ': '▶ Playing…', s: '✂ Snip! Clip split at the playhead.', t: 'T — a fresh text layer appears.', z: '⤢ Whole project fits the timeline.',
  d: '⧉ Duplicated.', e: '🚀 Export dialog opens.', backspace: '⇤ Gap closed. Ripple delete.', arrowleft: '◂ One frame back.', arrowright: 'One frame forward ▸',
};
const keyMsg = $('key-msg');
window.addEventListener('keydown', (e: KeyboardEvent) => {
  const k = e.key.toLowerCase();
  const cap = document.querySelector<HTMLElement>(`.key[data-k="${k === 'arrowright' ? 'arrowleft' : k}"]`);
  if (!cap) return;
  if (k === ' ' || k.startsWith('arrow')) e.preventDefault();
  if ((k === 'd' || k === 'e') && (e.metaKey || e.ctrlKey)) e.preventDefault();
  cap.classList.add('press');
  keyMsg.textContent = MSG[k] ?? '';
});
window.addEventListener('keyup', () => document.querySelectorAll('.key.press').forEach((c) => c.classList.remove('press')));
document.querySelectorAll<HTMLElement>('.key').forEach((c) => {
  c.addEventListener('pointerdown', () => { c.classList.add('press'); keyMsg.textContent = MSG[c.dataset.k!] ?? ''; });
  c.addEventListener('pointerup', () => c.classList.remove('press'));
  c.addEventListener('pointerleave', () => c.classList.remove('press'));
});

/* ---------- scroll reveal ---------- */
const io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && e.target.classList.add('in')), { threshold: 0.15 });
document.querySelectorAll('.scene-head, .grade, .cap-demo, .shape, .export-demo, .privacy > *, .keys-sec, .final').forEach((el) => {
  el.classList.add('reveal');
  io.observe(el);
});

/* ---------- helpers ---------- */
function chips(id: string, onPick: (b: HTMLButtonElement, user: boolean) => void) {
  const box = $(id);
  box.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest('button');
    if (!b) return;
    box.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
    onPick(b, e.isTrusted);
  });
}
