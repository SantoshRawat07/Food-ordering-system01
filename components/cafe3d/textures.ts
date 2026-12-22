'use client';

/**
 * Procedural textures for the 3D café. Everything is drawn on <canvas> so the scene needs no
 * downloaded assets and loads instantly. Results are cached per key (browser only).
 */
import * as THREE from 'three';

type Ctx = CanvasRenderingContext2D;

function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function make(w: number, h: number): [HTMLCanvasElement, Ctx] {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')!];
}

function finish(c: HTMLCanvasElement, opts: { repeat?: boolean; srgb?: boolean } = {}) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = opts.srgb === false ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  if (opts.repeat !== false) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

const cache = new Map<string, THREE.CanvasTexture>();
function cached(key: string, build: () => THREE.CanvasTexture) {
  let t = cache.get(key);
  if (!t) { t = build(); cache.set(key, t); }
  return t;
}

/** A repeat-tuned copy that shares the same image. */
export function tiled(t: THREE.Texture, x: number, y: number) {
  const c = t.clone();
  c.repeat.set(x, y);
  c.needsUpdate = true;
  return c;
}

function shade(hex: string, amt: number) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v + amt)));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

function noise(g: Ctx, w: number, h: number, count: number, alpha: number, r: () => number, dark = true) {
  for (let i = 0; i < count; i++) {
    g.fillStyle = dark ? `rgba(40,25,10,${r() * alpha})` : `rgba(255,255,255,${r() * alpha})`;
    g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2);
  }
}

/* ---------------------------------------------------------------- wood */

/** Floor boards (a 3 m × 3 m tile). */
export const floorTexture = () => cached('floor', () => {
  const [c, g] = make(1024, 1024);
  const r = rng(7);
  const planks = 8, pw = 1024 / planks;
  const base = ['#c79a6b', '#b98a5c', '#d1a578', '#be9163', '#c29467'];
  for (let i = 0; i < planks; i++) {
    let y = -r() * 300;
    while (y < 1024) {
      const len = 320 + r() * 380;
      g.fillStyle = shade(base[Math.floor(r() * base.length)], (r() - 0.5) * 18);
      g.fillRect(i * pw, y, pw, len);
      // grain
      for (let k = 0; k < 26; k++) {
        const gx = i * pw + r() * pw;
        g.strokeStyle = `rgba(90,55,25,${0.05 + r() * 0.1})`;
        g.lineWidth = 0.6 + r() * 1.2;
        g.beginPath(); g.moveTo(gx, y); g.bezierCurveTo(gx + (r() - 0.5) * 10, y + len * 0.3, gx + (r() - 0.5) * 10, y + len * 0.7, gx + (r() - 0.5) * 6, y + len); g.stroke();
      }
      g.fillStyle = 'rgba(40,22,8,0.55)'; g.fillRect(i * pw, y, pw, 2); // butt joint
      y += len;
    }
    g.fillStyle = 'rgba(40,22,8,0.5)'; g.fillRect(i * pw, 0, 2, 1024); // seam
  }
  noise(g, 1024, 1024, 4000, 0.06, r);
  return finish(c);
});

/** Table-top / counter timber (1 m tile). */
export const timberTexture = (base = '#a8744a', seed = 3) => cached('timber' + base + seed, () => {
  const [c, g] = make(512, 512);
  const r = rng(seed);
  g.fillStyle = base; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 90; i++) {
    const y = r() * 512;
    g.strokeStyle = r() > 0.5 ? `rgba(60,30,10,${0.05 + r() * 0.12})` : `rgba(255,220,170,${0.04 + r() * 0.07})`;
    g.lineWidth = 0.6 + r() * 2.2;
    g.beginPath(); g.moveTo(0, y);
    for (let x = 0; x <= 512; x += 64) g.lineTo(x, y + Math.sin(x * 0.02 + i) * (2 + r() * 5));
    g.stroke();
  }
  noise(g, 512, 512, 1500, 0.07, r);
  return finish(c);
});

/** Vertical slatted wood (counter front). */
export const slatTexture = () => cached('slats', () => {
  const [c, g] = make(512, 512);
  const r = rng(11);
  const n = 16, w = 512 / n;
  for (let i = 0; i < n; i++) {
    g.fillStyle = shade('#6b4328', (r() - 0.5) * 22); g.fillRect(i * w, 0, w, 512);
    for (let k = 0; k < 10; k++) {
      g.strokeStyle = `rgba(20,8,0,${0.08 + r() * 0.12})`; g.lineWidth = 0.7;
      const x = i * w + r() * w;
      g.beginPath(); g.moveTo(x, 0); g.lineTo(x + (r() - 0.5) * 6, 512); g.stroke();
    }
    g.fillStyle = 'rgba(15,6,0,0.75)'; g.fillRect(i * w, 0, 2.5, 512);
  }
  return finish(c);
});

/* ---------------------------------------------------------------- walls */

/** Exposed brick (1.76 m × 1.12 m tile: 8 × 16 bricks). */
export const brickTexture = () => cached('brick', () => {
  const [c, g] = make(1024, 1024);
  const r = rng(21);
  g.fillStyle = '#cdbba3'; g.fillRect(0, 0, 1024, 1024); // mortar
  const cols = 8, rows = 16, bw = 1024 / cols, bh = 1024 / rows;
  const tones = ['#a8573a', '#9c4d33', '#b4623f', '#8f4630', '#a95b3b', '#b36a48'];
  for (let y = 0; y < rows; y++) {
    const off = y % 2 ? bw / 2 : 0;
    for (let x = -1; x < cols; x++) {
      const px = x * bw + off + 3, py = y * bh + 3;
      g.fillStyle = shade(tones[Math.floor(r() * tones.length)], (r() - 0.5) * 20);
      g.fillRect(px, py, bw - 6, bh - 6);
      for (let k = 0; k < 40; k++) { g.fillStyle = `rgba(40,15,5,${r() * 0.18})`; g.fillRect(px + r() * (bw - 6), py + r() * (bh - 6), 2 + r() * 4, 1 + r() * 3); }
      g.fillStyle = 'rgba(255,220,190,0.07)'; g.fillRect(px, py, bw - 6, 3);
    }
  }
  return finish(c);
});

/** Warm lime-wash plaster. */
export const plasterTexture = () => cached('plaster', () => {
  const [c, g] = make(512, 512);
  const r = rng(5);
  g.fillStyle = '#efe3d0'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 60; i++) {
    const x = r() * 512, y = r() * 512, rad = 40 + r() * 120;
    const grad = g.createRadialGradient(x, y, 0, x, y, rad);
    grad.addColorStop(0, `rgba(${r() > 0.5 ? '255,250,240' : '200,170,130'},${0.08 + r() * 0.1})`); grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  noise(g, 512, 512, 3000, 0.05, r);
  return finish(c);
});

/** Floor rug with a woven pattern (not tiled). */
export const rugTexture = () => cached('rug', () => {
  const [c, g] = make(768, 896);
  const r = rng(13);
  g.fillStyle = '#d9c4a0'; g.fillRect(0, 0, 768, 896);
  g.strokeStyle = '#7b3f26'; g.lineWidth = 26; g.strokeRect(34, 34, 700, 828);
  g.strokeStyle = '#3f5a52'; g.lineWidth = 8; g.strokeRect(78, 78, 612, 740);
  g.strokeStyle = '#b5532f'; g.lineWidth = 4; g.strokeRect(100, 100, 568, 696);
  for (let y = 130; y < 780; y += 56) for (let x = 130; x < 660; x += 56) {
    g.save(); g.translate(x + 28, y + 28); g.rotate(Math.PI / 4);
    g.fillStyle = (x + y) % 112 ? '#b5532f' : '#3f5a52'; g.fillRect(-14, -14, 28, 28);
    g.fillStyle = '#efe0c0'; g.fillRect(-6, -6, 12, 12); g.restore();
  }
  noise(g, 768, 896, 9000, 0.12, r);
  for (let i = 0; i < 22; i++) { g.fillStyle = '#e9dcc2'; g.fillRect(i * 35 + 6, 0, 8, 14); g.fillRect(i * 35 + 6, 882, 8, 14); }
  return finish(c, { repeat: false });
});

/* ---------------------------------------------------------------- signage */

export interface BoardRow { name: string; price: string }

/** Chalkboard menu — drawn from the real menu so it always matches. */
export const chalkboardTexture = (rows: BoardRow[]) => cached('chalk' + JSON.stringify(rows), () => {
  const W = 1024, H = 640;
  const [c, g] = make(W, H);
  const r = rng(9);
  g.fillStyle = '#26302b'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 40; i++) { const x = r() * W, y = r() * H; const gr = g.createRadialGradient(x, y, 0, x, y, 160); gr.addColorStop(0, 'rgba(255,255,255,0.035)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(x - 160, y - 160, 320, 320); }
  g.fillStyle = '#f4ead7'; g.textBaseline = 'middle';
  g.font = '700 64px "Brush Script MT", "Segoe Script", cursive, serif'; g.textAlign = 'center';
  g.fillText('Today’s Favourites', W / 2, 64);
  g.strokeStyle = 'rgba(244,234,215,0.7)'; g.lineWidth = 3; g.beginPath(); g.moveTo(150, 112); g.lineTo(W - 150, 112); g.stroke();
  g.textAlign = 'left';
  const list = rows.slice(0, 8);
  list.forEach((row, i) => {
    const y = 160 + i * 56;
    g.font = '600 38px "Segoe Print", "Comic Sans MS", cursive, sans-serif'; g.fillStyle = '#f4ead7';
    g.fillText(row.name, 70, y);
    const w = g.measureText(row.name).width;
    g.fillStyle = 'rgba(244,234,215,0.35)';
    for (let x = 90 + w; x < W - 260; x += 14) g.fillRect(x, y + 8, 4, 3);
    g.fillStyle = '#f2c14e'; g.textAlign = 'right'; g.fillText(row.price, W - 70, y); g.textAlign = 'left';
  });
  noise(g, W, H, 4000, 0.07, r, false);
  return finish(c, { repeat: false });
});

export const neonTexture = (text: string) => cached('neon' + text, () => {
  const [c, g] = make(1024, 320);
  g.clearRect(0, 0, 1024, 320);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '700 150px "Brush Script MT", "Segoe Script", cursive, serif';
  g.shadowColor = '#ffb25b'; g.shadowBlur = 50; g.fillStyle = '#ffb25b';
  g.fillText(text, 512, 150); g.shadowBlur = 24; g.fillText(text, 512, 150);
  g.shadowBlur = 0; g.fillStyle = '#fff3d6'; g.fillText(text, 512, 150);
  g.strokeStyle = '#ffb25b'; g.lineWidth = 6; g.shadowColor = '#ffb25b'; g.shadowBlur = 20;
  g.beginPath(); g.moveTo(300, 260); g.lineTo(724, 260); g.stroke();
  return finish(c, { repeat: false });
});

/** Soft radial light sprite. */
export const glowTexture = () => cached('glow', () => {
  const [c, g] = make(128, 128);
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,225,160,1)'); gr.addColorStop(0.25, 'rgba(255,200,120,0.45)'); gr.addColorStop(1, 'rgba(255,180,90,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  return finish(c, { repeat: false });
});

export const skyTexture = () => cached('sky', () => {
  const [c, g] = make(16, 512);
  const gr = g.createLinearGradient(0, 0, 0, 512);
  gr.addColorStop(0, '#8fc3ea'); gr.addColorStop(0.55, '#cfe6f2'); gr.addColorStop(0.78, '#f4ead7'); gr.addColorStop(1, '#e9dcc3');
  g.fillStyle = gr; g.fillRect(0, 0, 16, 512);
  const t = finish(c, { repeat: false });
  t.mapping = THREE.EquirectangularReflectionMapping;
  return t;
});

/** Simple illustrated prints used until the café uploads real photos. */
export const artTexture = (variant: number) => cached('art' + variant, () => {
  const [c, g] = make(512, 640);
  const palettes = [['#f2e3c6', '#7b4e2d', '#c98b4e'], ['#dfe9df', '#3f5a52', '#d9a441'], ['#f4d9c9', '#a8442f', '#3a2314'], ['#e7dfd2', '#5b4636', '#b5532f']];
  const [bg, a, b] = palettes[variant % palettes.length];
  g.fillStyle = bg; g.fillRect(0, 0, 512, 640);
  g.fillStyle = a; g.beginPath(); g.arc(256, 280, 150, 0, Math.PI * 2); g.fill();
  g.fillStyle = bg; g.beginPath(); g.arc(256, 280, 112, 0, Math.PI * 2); g.fill();
  g.fillStyle = b; g.beginPath(); g.arc(256, 280, 74, 0, Math.PI * 2); g.fill();
  g.strokeStyle = a; g.lineWidth = 22; g.beginPath(); g.arc(412, 290, 46, -1.2, 1.2); g.stroke();
  g.fillStyle = a; g.font = '700 54px Georgia, serif'; g.textAlign = 'center';
  g.fillText(['COFFEE', 'FRESH', 'BREW', 'CAFÉ'][variant % 4], 256, 530);
  g.fillRect(150, 560, 212, 5);
  return finish(c, { repeat: false });
});
