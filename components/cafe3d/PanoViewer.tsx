'use client';

import { useEffect, useMemo, useState } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';

const R = 12;   // radius of the viewing surface
const H = 14;   // height of the curved "screen" for normal (non-360°) photos

function Surface({ url, onInfo }: { url: string; onInfo: (i: { full: boolean; arc: number }) => void }) {
  const [tex, setTex] = useState<THREE.Texture | null>(null);

  useEffect(() => {
    let alive = true; let loaded: THREE.Texture | null = null;
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');
    loader.load(url, (t) => {
      if (!alive) { t.dispose(); return; }
      t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; loaded = t; setTex(t);
    }, undefined, () => {});
    return () => { alive = false; loaded?.dispose(); setTex(null); };
  }, [url]);

  const img = tex?.image as { width: number; height: number } | undefined;
  const aspect = img ? img.width / img.height : 2;
  const full = aspect >= 1.9;                              // 2:1 → equirectangular 360° panorama
  const arc = full ? Math.PI * 2 : Math.min(Math.PI * 2, (aspect * H) / R);

  useEffect(() => { if (tex) onInfo({ full, arc }); }, [tex, full, arc, onInfo]);

  const geo = useMemo(() => (full
    ? new THREE.SphereGeometry(50, 64, 40)
    : new THREE.CylinderGeometry(R, R, H, 96, 1, true, Math.PI - arc / 2, arc)), [full, arc]);
  useEffect(() => () => geo.dispose(), [geo]);

  if (!tex) return null;
  return (
    <mesh geometry={geo} scale={[-1, 1, 1]}>
      <meshBasicMaterial map={tex} side={THREE.BackSide} toneMapped={false} />
    </mesh>
  );
}

function Zoom({ fov }: { fov: number }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  useEffect(() => { camera.fov = fov; camera.updateProjectionMatrix(); }, [camera, fov]);
  return null;
}

/**
 * Look around inside a photo. 2:1 images are treated as 360° panoramas (full sphere);
 * any other photo is wrapped on a curved wall around you so it still feels three-dimensional.
 */
export default function PanoViewer({ url, fov }: { url: string; fov: number }) {
  const [info, setInfo] = useState<{ full: boolean; arc: number } | null>(null);
  const [auto, setAuto] = useState(true);
  const limit = info && !info.full ? Math.max(0.05, info.arc / 2 - 0.55) : undefined;
  const key = url;
  return (
    <Canvas key={key} camera={{ fov, near: 0.1, far: 200, position: [0, 0, 0.01] }} dpr={[1, 2]} gl={{ antialias: true }}>
      <color attach="background" args={['#1b110a']} />
      <Surface url={url} onInfo={setInfo} />
      <Zoom fov={fov} />
      <OrbitControls
        makeDefault enableZoom={false} enablePan={false} rotateSpeed={-0.4} enableDamping dampingFactor={0.08}
        autoRotate={auto && !!info?.full} autoRotateSpeed={-0.6}
        minAzimuthAngle={limit !== undefined ? -limit : -Infinity} maxAzimuthAngle={limit !== undefined ? limit : Infinity}
        minPolarAngle={info && !info.full ? Math.PI / 2 - 0.35 : 0.2} maxPolarAngle={info && !info.full ? Math.PI / 2 + 0.35 : Math.PI - 0.2}
        onStart={() => setAuto(false)}
      />
    </Canvas>
  );
}
