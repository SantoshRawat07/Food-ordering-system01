'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { Environment, Lightformer, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import type { CafeTable } from '@/lib/types';
import {
  artTexture, brickTexture, chalkboardTexture, floorTexture, glowTexture, neonTexture, plasterTexture,
  rugTexture, skyTexture, slatTexture, tiled, timberTexture, type BoardRow,
} from './textures';

const STATUS_COLOR = { available: '#22c55e', occupied: '#ef4444', reserved: '#f59e0b' } as const;
const WALNUT = '#5a3822';
const OAK = '#b98a5a';
const LEATHER = '#7a4a2c';
const ROOM = { w: 14, d: 11, h: 3.6 };

export interface GalleryPhoto { id: string; url: string; title: string }

/* ------------------------------------------------------------------ helpers */

const rad = (deg: number) => (deg * Math.PI) / 180;
/** unit vector for a compass-like angle: 0 = towards -z (the counter), -90 = towards -x (the window). */
const dirOf = (deg: number) => new THREE.Vector3(Math.sin(rad(deg)), 0, -Math.cos(rad(deg)));

function tableSize(t: CafeTable) {
  if (t.shape === 'long') return { w: 2.6, d: 0.95, r: 0 };
  if (t.shape === 'square') { const s = t.seats > 2 ? 1.15 : 0.9; return { w: s, d: s, r: 0 }; }
  const r = t.seats > 2 ? 0.68 : 0.5;
  return { w: r * 2, d: r * 2, r };
}

/** how far from the table centre the guest's chair is, along the seat direction */
function seatOffset(t: CafeTable) {
  const s = tableSize(t);
  if (t.shape === 'long') return Math.abs(Math.round(t.facing)) % 180 === 90 ? s.w / 2 + 0.38 : s.d / 2 + 0.38;
  return (t.shape === 'round' ? s.r : s.w / 2) + 0.38;
}

function chairSpots(t: CafeTable): { x: number; z: number }[] {
  const s = tableSize(t);
  if (t.shape === 'long') {
    const spots = [{ x: s.w / 2 + 0.38, z: 0 }, { x: -(s.w / 2 + 0.38), z: 0 }];
    const per = Math.max(0, (t.seats - 2) / 2);
    for (let i = 0; i < per; i++) {
      const x = per === 1 ? 0 : -0.6 + (1.2 / (per - 1)) * i;
      spots.push({ x, z: s.d / 2 + 0.38 }, { x, z: -(s.d / 2 + 0.38) });
    }
    return spots;
  }
  const off = seatOffset(t);
  const base = t.facing + 180;
  return Array.from({ length: t.seats }, (_, k) => {
    const v = dirOf(base + (k * 360) / t.seats);
    return { x: v.x * off, z: v.z * off };
  });
}

/* ------------------------------------------------------------------ primitives */

type V3 = [number, number, number];
type MatProps = { c: string; rough?: number; metal?: number; opacity?: number; emissive?: string; emissiveIntensity?: number; map?: THREE.Texture | null };

function Mat({ c, rough = 0.8, metal = 0, opacity = 1, emissive, emissiveIntensity = 1, map }: MatProps) {
  return (
    <meshStandardMaterial
      color={c} roughness={rough} metalness={metal} map={map ?? null}
      transparent={opacity < 1} opacity={opacity} depthWrite={opacity >= 1}
      emissive={emissive ?? '#000000'} emissiveIntensity={emissive ? emissiveIntensity : 0}
    />
  );
}

function Box({ p, s, cast = true, receive = true, rot, ...m }: { p: V3; s: V3; cast?: boolean; receive?: boolean; rot?: V3 } & MatProps) {
  return (
    <mesh position={p} rotation={rot} castShadow={cast} receiveShadow={receive}>
      <boxGeometry args={s} />
      <Mat {...m} />
    </mesh>
  );
}

function Cyl({ p, r, h, r2, seg = 20, cast = true, ...m }: { p: V3; r: number; h: number; r2?: number; seg?: number; cast?: boolean } & MatProps) {
  return (
    <mesh position={p} castShadow={cast} receiveShadow>
      <cylinderGeometry args={[r, r2 ?? r, h, seg]} />
      <Mat {...m} />
    </mesh>
  );
}

function Sphere({ p, r, s = [1, 1, 1], ...m }: { p: V3; r: number; s?: V3 } & MatProps) {
  return (
    <mesh position={p} scale={s} castShadow>
      <sphereGeometry args={[r, 18, 14]} />
      <Mat {...m} />
    </mesh>
  );
}

function Mug({ p, c = '#f6efe4', coffee = true, s = 1, rot = 0 }: { p: V3; c?: string; coffee?: boolean; s?: number; rot?: number }) {
  return (
    <group position={p} scale={s} rotation={[0, rot, 0]}>
      <mesh castShadow position={[0, 0.045, 0]}><cylinderGeometry args={[0.04, 0.032, 0.09, 18]} /><meshStandardMaterial color={c} roughness={0.3} /></mesh>
      <mesh position={[0.05, 0.047, 0]} rotation={[0, 0, 0]}><torusGeometry args={[0.022, 0.006, 8, 14, Math.PI]} /><meshStandardMaterial color={c} roughness={0.3} /></mesh>
      {coffee && <mesh position={[0, 0.088, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.036, 18]} /><meshStandardMaterial color="#3a2012" roughness={0.15} /></mesh>}
    </group>
  );
}

function CupSet({ p, rot = 0 }: { p: V3; rot?: number }) {
  return (
    <group position={p} rotation={[0, rot, 0]}>
      <Cyl p={[0, 0.006, 0]} r={0.085} r2={0.07} h={0.012} c="#f6efe4" rough={0.3} cast={false} />
      <Mug p={[0, 0.012, 0]} />
    </group>
  );
}

function Plant({ p, s = 1, pot = '#a3704a', kind = 0 }: { p: V3; s?: number; pot?: string; kind?: number }) {
  const leaves = useMemo(() => {
    const r = (i: number) => { const x = Math.sin(i * 12.9898 + kind * 4.1) * 43758.5453; return x - Math.floor(x); };
    return Array.from({ length: 14 }, (_, i) => ({
      a: r(i) * Math.PI * 2, tilt: 0.35 + r(i + 20) * 0.7, len: 0.5 + r(i + 40) * 0.45, h: 0.4 + r(i + 60) * 0.5,
      col: ['#2f8f55', '#3aa564', '#287a48', '#4cbf72'][Math.floor(r(i + 80) * 4)],
    }));
  }, [kind]);
  return (
    <group position={p} scale={s}>
      <mesh position={[0, 0.25, 0]} castShadow receiveShadow><cylinderGeometry args={[0.26, 0.19, 0.5, 16]} /><meshStandardMaterial color={pot} roughness={0.85} /></mesh>
      <mesh position={[0, 0.5, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.24, 16]} /><meshStandardMaterial color="#3a2a1c" roughness={1} /></mesh>
      {leaves.map((l, i) => (
        <group key={i} position={[0, 0.5, 0]} rotation={[0, l.a, 0]}>
          <mesh position={[0, l.h, l.len * 0.35]} rotation={[l.tilt, 0, 0]} scale={[0.55, 1, 1]} castShadow>
            <sphereGeometry args={[l.len * 0.5, 10, 8]} /><meshStandardMaterial color={l.col} roughness={0.7} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function Tree({ p, s = 1 }: { p: V3; s?: number }) {
  return (
    <group position={p} scale={s}>
      <mesh position={[0, 1.2, 0]} castShadow><cylinderGeometry args={[0.16, 0.3, 2.4, 8]} /><meshStandardMaterial color="#6b4a30" roughness={1} /></mesh>
      <mesh position={[0, 3.1, 0]} castShadow><icosahedronGeometry args={[1.5, 1]} /><meshStandardMaterial color="#3f9a5c" roughness={1} flatShading /></mesh>
      <mesh position={[0.8, 3.7, 0.3]} castShadow><icosahedronGeometry args={[1.0, 1]} /><meshStandardMaterial color="#58b273" roughness={1} flatShading /></mesh>
      <mesh position={[-0.9, 2.7, -0.2]} castShadow><icosahedronGeometry args={[0.95, 1]} /><meshStandardMaterial color="#2f8450" roughness={1} flatShading /></mesh>
    </group>
  );
}

function Glow({ p, size = 1.1, opacity = 0.7 }: { p: V3; size?: number; opacity?: number }) {
  const map = useMemo(() => glowTexture(), []);
  return (
    <sprite position={p} scale={[size, size, 1]} renderOrder={5}>
      <spriteMaterial map={map} transparent opacity={opacity} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
    </sprite>
  );
}

/** Edison-bulb pendant lamp on a cord. */
function Pendant({ p, drop = 0.9, shade = '#2b2118' }: { p: V3; drop?: number; shade?: string }) {
  return (
    <group position={p}>
      <mesh position={[0, drop / 2 + 0.1, 0]}><cylinderGeometry args={[0.008, 0.008, drop, 6]} /><meshStandardMaterial color="#1b1b1b" /></mesh>
      <mesh position={[0, 0.02, 0]} castShadow><coneGeometry args={[0.26, 0.2, 24, 1, true]} /><meshStandardMaterial color={shade} side={THREE.DoubleSide} roughness={0.35} metalness={0.7} /></mesh>
      <mesh position={[0, -0.04, 0]}><sphereGeometry args={[0.055, 14, 12]} /><meshStandardMaterial color="#fff2cf" emissive="#ffc875" emissiveIntensity={3} toneMapped={false} /></mesh>
      <Glow p={[0, -0.06, 0]} size={1.0} opacity={0.55} />
    </group>
  );
}

/* ------------------------------------------------------------------ photos on the wall */

interface Slot { p: V3; ry: number; maxW: number; maxH: number }

const SLOTS: Slot[] = [
  // back wall, right of the counter
  { p: [3.95, 1.75, -5.36], ry: 0, maxW: 0.9, maxH: 1.1 },
  { p: [5.2, 2.12, -5.36], ry: 0, maxW: 1.1, maxH: 0.6 },
  { p: [5.2, 1.38, -5.36], ry: 0, maxW: 1.1, maxH: 0.6 },
  { p: [6.35, 1.75, -5.36], ry: 0, maxW: 0.7, maxH: 1.1 },
  // front wall (visible when you sit down)
  { p: [-3.6, 1.75, 5.36], ry: Math.PI, maxW: 1.5, maxH: 1.1 },
  { p: [-1.9, 1.75, 5.36], ry: Math.PI, maxW: 0.9, maxH: 1.2 },
  { p: [1.9, 1.75, 5.36], ry: Math.PI, maxW: 0.9, maxH: 1.2 },
  { p: [3.6, 1.75, 5.36], ry: Math.PI, maxW: 1.5, maxH: 1.1 },
];

function Frame({ slot, url, art, seatMode }: { slot: Slot; url?: string; art: number; seatMode: boolean }) {
  const [tex, setTex] = useState<THREE.Texture | null>(null);
  useEffect(() => {
    if (!url) { setTex(artTexture(art)); return; }
    let alive = true;
    let loaded: THREE.Texture | null = null;
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');
    loader.load(url, (t) => {
      if (!alive) { t.dispose(); return; }
      t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; loaded = t; setTex(t);
    }, undefined, () => alive && setTex(artTexture(art)));
    return () => { alive = false; loaded?.dispose(); };
  }, [url, art]);

  if (!tex) return null;
  const img = tex.image as { width: number; height: number } | undefined;
  const aspect = img?.width && img?.height ? img.width / img.height : 0.8;
  const w = Math.min(slot.maxW, slot.maxH * aspect);
  const h = w / aspect;
  const b = 0.05;
  return (
    <group position={slot.p} rotation={[0, slot.ry, 0]} visible={seatMode || slot.ry === 0}>
      <Box p={[0, 0, 0]} s={[w + b * 2 + 0.1, h + b * 2 + 0.1, 0.05]} c="#2a1a10" rough={0.5} />
      <Box p={[0, 0, 0.012]} s={[w + 0.1, h + 0.1, 0.05]} c="#f4efe6" rough={0.9} cast={false} />
      <mesh position={[0, 0, 0.042]}>
        <planeGeometry args={[w, h]} />
        <meshStandardMaterial map={tex} roughness={0.55} emissive="#ffffff" emissiveMap={tex} emissiveIntensity={0.12} />
      </mesh>
    </group>
  );
}

function Gallery({ photos, seatMode }: { photos: GalleryPhoto[]; seatMode: boolean }) {
  return (
    <>
      {SLOTS.map((s, i) => {
        const photo = photos[i];
        // placeholder prints only on the visible back-wall slots, so a real gallery always wins
        if (!photo && i > 3) return null;
        return <Frame key={i} slot={s} url={photo?.url} art={i} seatMode={seatMode} />;
      })}
    </>
  );
}

/* ------------------------------------------------------------------ room */

function GlassWall({ x }: { x: number }) {
  const sign = Math.sign(x);
  const sill = useMemo(() => tiled(timberTexture('#6d4528', 8), 5, 0.2), []);
  const frame = '#2b2a28';
  return (
    <group>
      <Box p={[x, 0.45, 0]} s={[0.3, 0.9, ROOM.d]} c="#e9e0d2" rough={0.9} />
      <Box p={[x, ROOM.h - 0.2, 0]} s={[0.3, 0.4, ROOM.d]} c="#e9e0d2" rough={0.9} />
      {[-5.4, -2.7, 0, 2.7, 5.4].map((z) => <Box key={z} p={[x, ROOM.h / 2, z]} s={[0.22, ROOM.h, 0.18]} c={frame} rough={0.4} metal={0.5} />)}
      {[-4.05, -1.35, 1.35, 4.05].map((z) => <Box key={z} p={[x, 2.15, z]} s={[0.12, 0.05, 2.62]} c={frame} rough={0.4} metal={0.5} cast={false} />)}
      <Box p={[x, 1.0, 0]} s={[0.12, 0.05, ROOM.d - 0.2]} c={frame} rough={0.4} metal={0.5} cast={false} />
      <Box p={[x - sign * 0.02, 2.0, 0]} s={[0.04, 2.1, ROOM.d - 0.2]} c="#d7ece9" opacity={0.12} cast={false} receive={false} rough={0.05} />
      {/* wooden sill + plants */}
      <Box p={[x - sign * 0.2, 0.92, 0]} s={[0.3, 0.05, ROOM.d - 0.3]} c={WALNUT} rough={0.5} map={sill} />
      {[-4.1, -0.9, 3.6].map((z) => (
        <group key={z} position={[x - sign * 0.2, 0.95, z]}>
          <Cyl p={[0, 0.09, 0]} r={0.1} r2={0.08} h={0.18} c="#b2784f" rough={0.9} />
          <Sphere p={[0, 0.3, 0]} r={0.16} s={[1, 1.1, 1]} c="#3a9a5d" rough={0.9} />
        </group>
      ))}
    </group>
  );
}

function Counter({ board }: { board: BoardRow[] }) {
  const slats = useMemo(() => tiled(slatTexture(), 3, 1), []);
  const topTex = useMemo(() => tiled(timberTexture('#cdb28d', 31), 3, 1), []);
  const wood = useMemo(() => timberTexture('#6d4528', 8), []);
  const chalk = useMemo(() => chalkboardTexture(board), [board]);
  const cabinet = useMemo(() => tiled(timberTexture('#6d4528', 8), 4, 0.5), []);
  return (
    <group position={[0, 0, -4.55]}>
      {/* bar body + butcher-block top */}
      <Box p={[0, 0.52, 0.02]} s={[6.4, 1.04, 0.9]} c="#ffffff" map={slats} rough={0.55} />
      <Box p={[0, 1.075, 0.05]} s={[6.6, 0.07, 1.08]} c="#ffffff" map={topTex} rough={0.4} />
      <Box p={[0, 0.06, 0.5]} s={[6.5, 0.12, 0.08]} c="#1d140d" rough={0.6} />
      {/* espresso machine */}
      <group position={[-1.9, 1.11, -0.05]}>
        <Box p={[0, 0.2, 0]} s={[0.95, 0.4, 0.55]} c="#c9ced1" metal={0.85} rough={0.25} />
        <Box p={[0, 0.43, 0]} s={[0.9, 0.06, 0.5]} c="#9aa1a5" metal={0.9} rough={0.2} />
        <Box p={[0, 0.2, 0.28]} s={[0.86, 0.34, 0.02]} c="#2a2a2a" rough={0.4} cast={false} />
        {[-0.28, 0, 0.28].map((x) => (
          <group key={x} position={[x, 0.18, 0.36]}>
            <Cyl p={[0, 0, 0]} r={0.055} h={0.05} c="#222" metal={0.6} rough={0.35} />
            <Box p={[0, -0.01, 0.12]} s={[0.04, 0.04, 0.2]} c="#1d1d1d" rough={0.5} />
          </group>
        ))}
        <Cyl p={[0.5, 0.2, 0]} r={0.02} h={0.35} c="#b0b6ba" metal={0.9} rough={0.2} />
        <CupSet p={[-0.18, 0.02, 0.46]} />
      </group>
      {/* grinder */}
      <group position={[-0.85, 1.11, -0.08]}>
        <Cyl p={[0, 0.12, 0]} r={0.1} r2={0.12} h={0.24} c="#1f1f1f" metal={0.4} rough={0.4} />
        <Cyl p={[0, 0.34, 0]} r={0.13} r2={0.05} h={0.2} c="#5a3822" rough={0.5} opacity={0.9} />
      </group>
      {/* pastry display */}
      <group position={[1.35, 1.11, 0.02]}>
        <Box p={[0, 0.03, 0]} s={[1.7, 0.06, 0.62]} c="#2b2118" rough={0.5} />
        <Box p={[0, 0.27, 0]} s={[1.64, 0.4, 0.56]} c="#d8efee" opacity={0.2} cast={false} rough={0.05} />
        <Box p={[0, 0.2, 0]} s={[1.5, 0.025, 0.46]} c="#e9dcc4" rough={0.5} cast={false} />
        {[[-0.55, '#c98a4b'], [-0.3, '#e7b266'], [-0.05, '#8d5230'], [0.2, '#f0c88a'], [0.45, '#a8442f']].map(([x, col], i) => (
          <group key={i} position={[x as number, 0.24, 0.02]}>
            <Cyl p={[0, 0.03, 0]} r={0.1} r2={0.08} h={0.06} c={col as string} rough={0.7} cast={false} />
            <Sphere p={[0, 0.07, 0]} r={0.05} c={i % 2 ? '#fff0d0' : '#5b2e1a'} rough={0.4} />
          </group>
        ))}
        <Box p={[0, 0.5, 0]} s={[1.64, 0.02, 0.56]} c="#d8efee" opacity={0.18} cast={false} rough={0.05} />
      </group>
      {/* till + tablet */}
      <group position={[0.1, 1.11, 0.15]}>
        <Box p={[0, 0.1, 0]} s={[0.42, 0.2, 0.32]} c="#2b2b2b" rough={0.4} />
        <Box p={[0, 0.3, -0.04]} s={[0.3, 0.2, 0.02]} c="#111" rough={0.2} emissive="#7ec8a8" emissiveIntensity={0.35} rot={[-0.25, 0, 0]} />
      </group>
      {/* cups, jar, tip jar */}
      <Mug p={[-2.9, 1.11, 0.15]} c="#d7c1a0" coffee={false} />
      <Mug p={[2.85, 1.11, 0.0]} c="#f6efe4" coffee={false} />
      <Cyl p={[2.6, 1.18, 0.2]} r={0.07} h={0.16} c="#d8efee" opacity={0.5} rough={0.1} cast={false} />

      {/* back bar: shelves, jars, mugs */}
      <Box p={[0, 0.5, -0.62]} s={[6.2, 1.0, 0.4]} c="#ffffff" map={cabinet} rough={0.55} />
      {[1.65, 2.2].map((y) => <Box key={y} p={[0, y, -0.68]} s={[6, 0.06, 0.34]} c={WALNUT} rough={0.5} map={wood} />)}
      {[-2.4, -1.5, -0.6, 0.3, 1.2, 2.1].map((x, i) => (
        <group key={x}>
          <Cyl p={[x, 1.8, -0.68]} r={0.11} r2={0.1} h={0.28} c={i % 2 ? '#e9e0d2' : '#bfa07a'} rough={0.35} />
          <Cyl p={[x + 0.34, 2.33, -0.68]} r={0.13} h={0.3} c={i % 3 ? '#2b2118' : '#7a4a2c'} rough={0.4} />
          <Mug p={[x + 0.28, 1.68, -0.62]} c={['#f6efe4', '#b5532f', '#3f5a52'][i % 3]} coffee={false} s={1.05} />
        </group>
      ))}
      {/* chalkboard menu above the left side of the bar */}
      <group position={[-4.7, 2.0, -0.8]}>
        <Box p={[0, 0, 0]} s={[2.5, 1.62, 0.06]} c="#3a2314" rough={0.5} />
        <mesh position={[0, 0, 0.034]}><planeGeometry args={[2.36, 1.48]} /><meshStandardMaterial map={chalk} roughness={0.9} emissive="#ffffff" emissiveMap={chalk} emissiveIntensity={0.18} /></mesh>
      </group>
      {/* bar stools */}
      {[-2.2, -0.75, 0.75, 2.2].map((x) => (
        <group key={x} position={[x, 0, 1.0]}>
          <Cyl p={[0, 0.7, 0]} r={0.2} h={0.08} c={LEATHER} rough={0.55} />
          <Cyl p={[0, 0.76, 0]} r={0.17} h={0.04} c="#8c5a37" rough={0.5} cast={false} />
          <Cyl p={[0, 0.36, 0]} r={0.024} h={0.7} c="#222" metal={0.8} rough={0.3} />
          <Cyl p={[0, 0.3, 0]} r={0.17} r2={0.17} h={0.015} c="#222" metal={0.8} rough={0.3} cast={false} seg={24} />
          <Cyl p={[0, 0.015, 0]} r={0.2} h={0.03} c="#222" metal={0.8} rough={0.3} />
        </group>
      ))}
    </group>
  );
}

function Room({ inside, photos, board }: { inside: boolean; photos: GalleryPhoto[]; board: BoardRow[] }) {
  const floor = useMemo(() => tiled(floorTexture(), ROOM.w / 3, ROOM.d / 3), []);
  const brick = useMemo(() => tiled(brickTexture(), ROOM.w / 1.76, ROOM.h / 1.12), []);
  const plaster = useMemo(() => tiled(plasterTexture(), 5, 2), []);
  const rug = useMemo(() => rugTexture(), []);
  const beam = useMemo(() => tiled(timberTexture('#5a3822', 17), 6, 0.3), []);
  const neon = useMemo(() => neonTexture('Greenleaf Café'), []);
  const wainscot = useMemo(() => tiled(timberTexture('#6d4528', 8), 7, 0.6), []);

  return (
    <group>
      {/* floor + rug */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[ROOM.w, ROOM.d]} /><meshStandardMaterial map={floor} roughness={0.55} metalness={0.02} /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0.35]} receiveShadow><planeGeometry args={[5.6, 6.5]} /><meshStandardMaterial map={rug} roughness={1} /></mesh>

      {/* back wall: exposed brick with a plaster band on top */}
      <mesh position={[0, ROOM.h / 2, -ROOM.d / 2]} castShadow receiveShadow><boxGeometry args={[ROOM.w, ROOM.h, 0.2]} /><meshStandardMaterial map={brick} roughness={0.9} /></mesh>
      <Box p={[0, 0.5, -ROOM.d / 2 + 0.12]} s={[ROOM.w - 0.4, 1.0, 0.05]} c="#ffffff" map={wainscot} rough={0.6} cast={false} />
      <Box p={[0, 1.02, -ROOM.d / 2 + 0.13]} s={[ROOM.w - 0.4, 0.05, 0.08]} c={WALNUT} rough={0.5} cast={false} />
      {/* neon sign */}
      <mesh position={[4.9, 3.15, -ROOM.d / 2 + 0.16]}>
        <planeGeometry args={[2.6, 0.8]} />
        <meshBasicMaterial map={neon} transparent toneMapped={false} depthWrite={false} />
      </mesh>
      <Glow p={[4.9, 3.15, -ROOM.d / 2 + 0.3]} size={3.6} opacity={0.22} />
      {/* wall clock */}
      <group position={[-2.6, 2.95, -ROOM.d / 2 + 0.16]}>
        <Cyl p={[0, 0, 0]} r={0.26} h={0.05} c="#2a1a10" rough={0.5} seg={32} />
        <mesh position={[0, 0, 0.03]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.22, 0.22, 0.01, 32]} /><meshStandardMaterial color="#f7f1e6" roughness={0.5} /></mesh>
        <Box p={[0.04, 0.05, 0.045]} s={[0.012, 0.13, 0.008]} c="#222" rot={[0, 0, -0.6]} cast={false} />
        <Box p={[-0.04, 0.02, 0.045]} s={[0.012, 0.09, 0.008]} c="#222" rot={[0, 0, 1.0]} cast={false} />
      </group>

      {/* shell: front wall + ceiling are only drawn while looking from inside */}
      {inside && (
        <>
          {[[-4, 6], [4, 6]].map(([x, w]) => (
            <mesh key={x} position={[x, ROOM.h / 2, ROOM.d / 2]} receiveShadow><boxGeometry args={[w, ROOM.h, 0.2]} /><meshStandardMaterial map={plaster} roughness={0.95} /></mesh>
          ))}
          <mesh position={[0, ROOM.h - 0.55, ROOM.d / 2]}><boxGeometry args={[2, 1.1, 0.2]} /><meshStandardMaterial map={plaster} roughness={0.95} /></mesh>
          <Box p={[0, 1.25, ROOM.d / 2]} s={[1.9, 2.5, 0.05]} c="#d7ece9" opacity={0.18} cast={false} receive={false} rough={0.05} />
          <Box p={[0, 1.25, ROOM.d / 2]} s={[0.05, 2.5, 0.07]} c="#2b2a28" metal={0.5} rough={0.4} cast={false} />
          <mesh position={[0, ROOM.h, 0]} rotation={[Math.PI / 2, 0, 0]}><planeGeometry args={[ROOM.w, ROOM.d]} /><meshStandardMaterial map={plaster} roughness={1} side={THREE.FrontSide} /></mesh>
          {[-4.5, -1.5, 1.5, 4.5].map((x) => <Box key={x} p={[x, ROOM.h - 0.12, 0]} s={[0.22, 0.24, ROOM.d]} c="#ffffff" map={beam} rough={0.6} cast={false} />)}
        </>
      )}
      <GlassWall x={-ROOM.w / 2} />
      <GlassWall x={ROOM.w / 2} />
      <Counter board={board} />
      <Gallery photos={photos} seatMode={inside} />

      {/* plants inside */}
      <Plant p={[3.6, 0, 4.4]} s={1.3} kind={1} />
      <Plant p={[-6.4, 0, -4.7]} s={1.4} kind={2} pot="#d9c3a0" />
      <Plant p={[-6.3, 0, 4.7]} s={1.4} kind={3} />
      <Plant p={[0.2, 0, 4.7]} s={1.1} kind={4} pot="#8a5a3a" />
      <Plant p={[3.4, 0, 1.2]} s={1.2} pot="#d9c3a0" kind={5} />
      <Plant p={[-3.4, 0, -3.6]} s={0.9} kind={6} />

      {/* outside world */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} receiveShadow><planeGeometry args={[140, 140]} /><meshStandardMaterial color="#9fc382" roughness={1} /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-10.5, -0.01, 0]}><planeGeometry args={[5, 40]} /><meshStandardMaterial color="#cfc8bb" roughness={1} /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-14, -0.005, 0]}><planeGeometry args={[4, 60]} /><meshStandardMaterial color="#4a4a48" roughness={0.9} /></mesh>
      {[-12, -7.5, -3, 2, 7].map((z, i) => <Tree key={'l' + z} p={[-9 + (i % 2) * 0.6, 0, z]} s={0.75 + (i % 3) * 0.15} />)}
      {[-9, -4.5, 0.5, 5, 9].map((z, i) => <Tree key={'r' + z} p={[11.5 + (i % 2) * 1.6, 0, z]} s={1 + (i % 3) * 0.25} />)}
      {[-6, -3, 0, 3, 6].map((z) => (
        <group key={z} position={[8, 0, z]}>
          <Sphere p={[0, 0.38, 0]} r={0.5} s={[1, 0.85, 1]} c="#3b9c57" rough={1} />
          {[0, 1, 2].map((k) => <Sphere key={k} p={[Math.sin(k * 2.1) * 0.3, 0.7 + k * 0.03, Math.cos(k * 2.1) * 0.3]} r={0.07} c={['#f4b6c2', '#ffd966', '#ffffff'][k]} rough={0.7} />)}
        </group>
      ))}
      <Box p={[9.2, 0.22, 0]} s={[1, 0.44, 11]} c="#b9906c" rough={0.9} />
      {/* garden bench */}
      <group position={[9.2, 0, 8]}>
        <Box p={[0, 0.45, 0]} s={[1.6, 0.08, 0.5]} c={OAK} rough={0.7} />
        <Box p={[0, 0.75, -0.22]} s={[1.6, 0.4, 0.06]} c={OAK} rough={0.7} />
        {[-0.7, 0.7].map((x) => <Box key={x} p={[x, 0.22, 0]} s={[0.06, 0.44, 0.45]} c="#2b2118" />)}
      </group>
    </group>
  );
}

/** Pendant lights, warm bulb glow and soft fill. Real lights are few and shadowless for speed. */
function Lighting({ seat, tables }: { seat: boolean; tables: CafeTable[] }) {
  const clusters: V3[] = [[-5.2, 2.7, -1], [-5.2, 2.7, 2.2], [-1.7, 2.7, -1.3], [1.7, 2.7, -1.3], [-1.7, 2.7, 2.5], [1.7, 2.7, 2.5], [5.3, 2.7, -0.8], [5.3, 2.7, 2.6], [0, 2.7, -3.6]];
  return (
    <>
      {clusters.map((c, i) => <pointLight key={i} position={c} intensity={seat ? 7 : 3.5} distance={7} decay={2} color="#ffc98a" />)}
      {tables.map((t) => <Pendant key={'p' + t.id} p={[t.x, 2.55, t.z]} drop={0.95} />)}
      {[-2.4, -0.8, 0.8, 2.4].map((x) => <Pendant key={'c' + x} p={[x, 2.45, -3.7]} drop={0.75} shade="#7a4a2c" />)}
    </>
  );
}

/* ------------------------------------------------------------------ labels (canvas sprites: no DOM, no portals) */

function Label({ position, text, sub, color, selected, width = 320 }: {
  position: V3; text: string; sub?: string; color?: string; selected?: boolean; width?: number;
}) {
  const tex = useMemo(() => {
    const H = 120;
    const c = document.createElement('canvas');
    c.width = width; c.height = H;
    const g = c.getContext('2d')!;
    g.beginPath();
    if (g.roundRect) g.roundRect(8, 14, width - 16, 92, 46); else g.rect(8, 14, width - 16, 92);
    g.fillStyle = selected ? '#faf5ee' : 'rgba(255,255,255,0.96)'; g.fill();
    g.lineWidth = selected ? 7 : 3; g.strokeStyle = selected ? '#7b4e2d' : '#e4cfb3'; g.stroke();
    let x = 34;
    if (color) { g.beginPath(); g.arc(46, 60, 14, 0, Math.PI * 2); g.fillStyle = color; g.fill(); x = 72; }
    g.fillStyle = selected ? '#3a2314' : '#2a1a10';
    g.font = '700 46px system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
    g.textBaseline = 'middle';
    g.fillText(text, x, 62);
    if (sub) {
      const w = g.measureText(text).width;
      g.fillStyle = '#a8957f'; g.font = '600 36px system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
      g.fillText(sub, x + w + 14, 64);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return t;
  }, [text, sub, color, selected, width]);
  useEffect(() => () => tex.dispose(), [tex]);
  return (
    <sprite position={position} scale={[(width / 120) * 0.74, 0.74, 1]} renderOrder={10}>
      <spriteMaterial map={tex} depthTest={false} transparent toneMapped={false} />
    </sprite>
  );
}

/* ------------------------------------------------------------------ tables */

function Chair({ x, z, tx, tz }: { x: number; z: number; tx: number; tz: number }) {
  const rot = Math.atan2(tx - x, tz - z);
  return (
    <group position={[x, 0, z]} rotation={[0, rot, 0]}>
      <mesh position={[0, 0.45, 0]} castShadow receiveShadow><boxGeometry args={[0.44, 0.06, 0.44]} /><meshStandardMaterial color={LEATHER} roughness={0.5} /></mesh>
      <mesh position={[0, 0.425, 0]} castShadow><boxGeometry args={[0.46, 0.03, 0.46]} /><meshStandardMaterial color={OAK} roughness={0.6} /></mesh>
      {[0.66, 0.82].map((y) => <mesh key={y} position={[0, y, -0.205]} castShadow><boxGeometry args={[0.4, 0.07, 0.035]} /><meshStandardMaterial color={OAK} roughness={0.6} /></mesh>)}
      {[-0.19, 0.19].map((lx) => <mesh key={lx} position={[lx, 0.62, -0.205]} castShadow><boxGeometry args={[0.035, 0.46, 0.035]} /><meshStandardMaterial color={OAK} roughness={0.6} /></mesh>)}
      {[[-0.19, -0.19], [0.19, -0.19], [-0.19, 0.19], [0.19, 0.19]].map(([lx, lz], i) => (
        <mesh key={i} position={[lx, 0.21, lz]} rotation={[lz > 0 ? 0.04 : -0.04, 0, lx > 0 ? -0.04 : 0.04]} castShadow><cylinderGeometry args={[0.016, 0.014, 0.43, 8]} /><meshStandardMaterial color={OAK} roughness={0.6} /></mesh>
      ))}
    </group>
  );
}

function TableMesh({ t, selected, showLabel, onSelect }: { t: CafeTable; selected: boolean; showLabel: boolean; onSelect: (id: number) => void }) {
  const [hover, setHover] = useState(false);
  const s = tableSize(t);
  const color = STATUS_COLOR[t.status];
  const ring = useRef<THREE.Mesh>(null);
  const spots = useMemo(() => chairSpots(t), [t]);
  const ringR = (t.shape === 'long' ? 1.9 : Math.max(s.w, s.d) / 2 + 0.85);
  const grain = useMemo(() => tiled(timberTexture('#a8744a', 40 + t.id), t.shape === 'long' ? 2 : 1, 1), [t.id, t.shape]);
  const glowing = hover || selected;

  useFrame(({ clock }) => {
    if (ring.current && selected) ring.current.scale.setScalar(1 + Math.sin(clock.elapsedTime * 3) * 0.04);
  });
  useEffect(() => { document.body.style.cursor = hover ? 'pointer' : 'auto'; return () => { document.body.style.cursor = 'auto'; }; }, [hover]);

  const click = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 5) return; // it was a drag
    e.stopPropagation();
    onSelect(t.id);
  };

  const top = (
    <meshStandardMaterial map={grain} roughness={0.38} metalness={0.02} emissive={glowing ? '#c98b4e' : '#000'} emissiveIntensity={glowing ? 0.28 : 0} />
  );

  return (
    <group position={[t.x, 0, t.z]} onClick={click} onPointerOver={(e) => { e.stopPropagation(); setHover(true); }} onPointerOut={() => setHover(false)}>
      {/* status ring on the floor */}
      <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]} scale={t.shape === 'long' ? [1.5, 1, 1] : 1}>
        <ringGeometry args={[ringR - (selected ? 0.16 : 0.08), ringR, 48]} />
        <meshBasicMaterial color={selected ? '#7b4e2d' : color} transparent opacity={selected ? 0.95 : hover ? 0.9 : 0.6} toneMapped={false} />
      </mesh>
      {selected && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.025, 0]} scale={t.shape === 'long' ? [1.5, 1, 1] : 1}>
          <circleGeometry args={[ringR - 0.1, 48]} />
          <meshBasicMaterial color="#d9a066" transparent opacity={0.2} toneMapped={false} />
        </mesh>
      )}

      {/* tabletop */}
      {t.shape === 'round' ? (
        <mesh position={[0, 0.76, 0]} castShadow receiveShadow><cylinderGeometry args={[s.r, s.r, 0.05, 40]} />{top}</mesh>
      ) : (
        <mesh position={[0, 0.76, 0]} castShadow receiveShadow><boxGeometry args={[s.w, 0.05, s.d]} />{top}</mesh>
      )}
      {t.shape === 'round' && <mesh position={[0, 0.735, 0]} castShadow><cylinderGeometry args={[s.r - 0.03, s.r - 0.06, 0.03, 40]} /><meshStandardMaterial color="#2b2118" roughness={0.5} /></mesh>}
      <mesh position={[0, 0.38, 0]} castShadow><cylinderGeometry args={[0.045, 0.06, 0.74, 12]} /><meshStandardMaterial color="#20262a" roughness={0.35} metalness={0.8} /></mesh>
      <mesh position={[0, 0.02, 0]} castShadow><cylinderGeometry args={[0.3, 0.33, 0.04, 28]} /><meshStandardMaterial color="#20262a" roughness={0.35} metalness={0.8} /></mesh>
      {t.shape === 'long' && [-0.9, 0.9].map((x) => <mesh key={x} position={[x, 0.38, 0]} castShadow><boxGeometry args={[0.06, 0.74, s.d - 0.2]} /><meshStandardMaterial color="#20262a" roughness={0.35} metalness={0.8} /></mesh>)}

      {/* table decor: a cup of coffee, a little vase, a menu stand */}
      <CupSet p={[-0.12, 0.785, 0.12]} rot={0.6} />
      <group position={[0.14, 0.785, -0.08]}>
        <Cyl p={[0, 0.05, 0]} r={0.025} r2={0.032} h={0.1} c="#ffffff" rough={0.2} cast={false} />
        <Cyl p={[0, 0.14, 0]} r={0.004} h={0.1} c="#3a8a52" cast={false} seg={5} />
        <Sphere p={[0, 0.2, 0]} r={0.035} c={t.id % 2 ? '#ff9fb1' : '#ffd166'} rough={0.7} />
      </group>
      {s.w > 0.8 && <Box p={[0.22, 0.83, 0.2]} s={[0.07, 0.1, 0.035]} c="#f4efe6" rot={[0, 0.5, 0]} rough={0.6} cast={false} />}

      {spots.map((c, i) => <Chair key={i} x={c.x} z={c.z} tx={0} tz={0} />)}

      {showLabel && <Label position={[0, 1.55, 0]} text={t.label} sub={`· ${t.seats}`} color={color} selected={selected} />}
    </group>
  );
}

/* ------------------------------------------------------------------ camera */

function seatPose(t: CafeTable) {
  const dir = dirOf(t.facing);
  const off = seatOffset(t);
  const pos = new THREE.Vector3(t.x - dir.x * off, 1.22, t.z - dir.z * off);
  const look = new THREE.Vector3(dir.x, -0.03, dir.z).normalize().multiplyScalar(0.01);
  return { pos, target: pos.clone().add(look) };
}

function CameraRig({ seat }: { seat: CafeTable | null }) {
  const controls = useRef<any>(null);
  const { camera, size } = useThree();
  const anim = useRef<{ t: number; fp: THREE.Vector3; ft: THREE.Vector3; tp: THREE.Vector3; tt: THREE.Vector3; seat: boolean } | null>(null);
  const first = useRef(true);

  useEffect(() => {
    const c = controls.current;
    if (!c) return;
    let tp: THREE.Vector3; let tt: THREE.Vector3;
    if (seat) {
      const p = seatPose(seat);
      tp = p.pos; tt = p.target;
    } else {
      const k = size.width / size.height < 0.8 ? 1.4 : size.width / size.height < 1.3 ? 1.25 : 1;
      tp = new THREE.Vector3(0, 9.6 * k, 12.6 * k);
      tt = new THREE.Vector3(0, 0.3, 0.4);
    }
    if (first.current) { // place instantly on first mount
      first.current = false;
      camera.position.copy(tp); c.target.copy(tt);
      configure(c, !!seat);
      c.update();
      return;
    }
    // loosen limits while flying
    c.minDistance = 0.001; c.maxDistance = 100; c.minPolarAngle = 0; c.maxPolarAngle = Math.PI; c.enabled = false;
    anim.current = { t: 0, fp: camera.position.clone(), ft: c.target.clone(), tp, tt, seat: !!seat };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seat?.id]);

  useFrame((_, dt) => {
    const a = anim.current; const c = controls.current;
    if (!a || !c) return;
    a.t = Math.min(1, a.t + dt / 1.15);
    const k = a.t < 0.5 ? 4 * a.t ** 3 : 1 - (-2 * a.t + 2) ** 3 / 2;
    camera.position.lerpVectors(a.fp, a.tp, k);
    c.target.lerpVectors(a.ft, a.tt, k);
    camera.lookAt(c.target);
    if (a.t >= 1) { anim.current = null; configure(c, a.seat); c.enabled = true; }
  });

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      enablePan={false}
    />
  );
}

function configure(c: any, seat: boolean) {
  if (seat) {
    c.minDistance = 0.01; c.maxDistance = 0.01;
    c.enableZoom = false; c.rotateSpeed = -0.45;
    c.minPolarAngle = Math.PI * 0.18; c.maxPolarAngle = Math.PI * 0.8;
  } else {
    c.minDistance = 5; c.maxDistance = 24;
    c.enableZoom = true; c.rotateSpeed = 0.55;
    c.minPolarAngle = 0.15; c.maxPolarAngle = Math.PI * 0.47;
  }
}

/* ------------------------------------------------------------------ scene */

export interface CafeSceneProps {
  tables: CafeTable[];
  selectedId: number | null;
  seatId: number | null;
  onSelect: (id: number | null) => void;
  /** photos uploaded by the café — hung as framed pictures on the walls */
  photos?: GalleryPhoto[];
  /** rows for the chalkboard menu (name + formatted price) */
  board?: BoardRow[];
}

const NO_PHOTOS: GalleryPhoto[] = [];
const NO_BOARD: BoardRow[] = [];

function Sky() {
  const sky = useMemo(() => skyTexture(), []);
  return <primitive object={sky} attach="background" />;
}

export default function CafeScene({ tables, selectedId, seatId, onSelect, photos = NO_PHOTOS, board = NO_BOARD }: CafeSceneProps) {
  const seat = tables.find((t) => t.id === seatId) ?? null;
  return (
    <Canvas
      shadows
      dpr={[1, 1.75]}
      camera={{ fov: 50, near: 0.05, far: 140, position: [0, 9.6, 12.6] }}
      gl={{ antialias: true, powerPreference: 'high-performance', toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05 }}
      onPointerMissed={() => !seat && onSelect(null)}
    >
      <Sky />
      <fog attach="fog" args={['#e9dcc3', 40, 95]} />

      {/* image-based light made of soft boxes: a big window on the left, a garden window on the right, ceiling strips */}
      <Environment resolution={256} environmentIntensity={0.55}>
        <Lightformer form="rect" intensity={4} color="#fff3dc" position={[-9, 3, 0]} rotation-y={Math.PI / 2} scale={[10, 4, 1]} />
        <Lightformer form="rect" intensity={2.4} color="#e8f2ff" position={[9, 3, 0]} rotation-y={-Math.PI / 2} scale={[10, 4, 1]} />
        <Lightformer form="rect" intensity={1.6} color="#ffd9a0" position={[0, 6, 0]} rotation-x={Math.PI / 2} scale={[10, 8, 1]} />
        <Lightformer form="ring" intensity={1} color="#ffffff" position={[0, 2, 9]} scale={6} />
      </Environment>

      <ambientLight intensity={0.28} />
      <hemisphereLight args={['#fff5e1', '#8a6a4a', 0.55]} />
      <directionalLight
        position={[-9, 11, 6]} intensity={2.6} color="#fff0d2" castShadow
        shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.03}
        shadow-camera-left={-12} shadow-camera-right={12} shadow-camera-top={12} shadow-camera-bottom={-12} shadow-camera-near={1} shadow-camera-far={40}
      />
      <Lighting seat={!!seat} tables={tables} />

      <Room inside={!!seat} photos={photos} board={board} />
      {tables.map((t) => (
        <TableMesh key={t.id} t={t} selected={t.id === selectedId} showLabel={!seat} onSelect={(id) => !seat && onSelect(id)} />
      ))}
      {!seat && <Label position={[0, 2.5, -ROOM.d / 2 + 0.3]} text="Order & pickup counter" width={560} />}
      <CameraRig seat={seat} />
    </Canvas>
  );
}
