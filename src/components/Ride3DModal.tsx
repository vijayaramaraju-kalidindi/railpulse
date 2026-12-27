'use client';

import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  Camera,
  Eye,
  EyeOff,
  Pause,
  Play,
  Sun,
  Sunset,
  Moon,
  X,
  Gauge,
  Clock,
  Navigation,
} from 'lucide-react';
import { CATEGORY_MAP } from '@/lib/constants';
import type { LiveTrainState, Train } from '@/lib/types';
import { cn, formatMinHHMM } from '@/lib/utils';

type CameraPreset = 'chase' | 'front' | 'window' | 'side' | 'orbit' | 'aerial' | 'map';
type TimeOfDay = 'day' | 'sunset' | 'night';

interface Ride3DModalProps {
  train: Train;
  liveState: LiveTrainState;
  minuteOfDay: number;
  onClose: () => void;
}

const CAMERA_PRESETS: { id: CameraPreset; label: string }[] = [
  { id: 'chase', label: 'Chase' },
  { id: 'front', label: 'Front' },
  { id: 'window', label: 'Window' },
  { id: 'side', label: 'Side' },
  { id: 'orbit', label: 'Orbit' },
  { id: 'aerial', label: 'Aerial' },
  { id: 'map', label: 'Map' },
];

export function Ride3DModal({ train, liveState, minuteOfDay, onClose }: Ride3DModalProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [preset, setPreset] = useState<CameraPreset>('chase');
  const [tod, setTod] = useState<TimeOfDay>('day');
  const [playing, setPlaying] = useState(true);
  const [speedMult, setSpeedMult] = useState<1 | 2>(1);
  const [rideProgress, setRideProgress] = useState(Math.max(0.05, liveState.progress || 0.2));
  const [hideHud, setHideHud] = useState(false);

  const stateRef = useRef({ preset, tod, playing, speedMult, rideProgress });
  useEffect(() => {
    stateRef.current = { preset, tod, playing, speedMult, rideProgress };
  }, [preset, tod, playing, speedMult, rideProgress]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#b9dff8');
    scene.fog = new THREE.FogExp2('#b9dff8', 0.0085);

    const camera = new THREE.PerspectiveCamera(56, width / height, 0.2, 600);
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    // Lighting
    const hemi = new THREE.HemisphereLight('#ffffff', '#4d7c4f', 0.95);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight('#fff5e0', 1.45);
    sun.position.set(45, 70, 35);
    sun.castShadow = true;
    scene.add(sun);

    const headlight = new THREE.SpotLight('#fffbe0', 0, 120, Math.PI / 5, 0.45, 1.4);
    headlight.position.set(0, 3.2, -7.2);
    headlight.target.position.set(0, 0.4, -42);

    // Ground terrain plane (scrolls seamlessly beneath train)
    const groundMat = new THREE.MeshStandardMaterial({ color: '#5f8b55', roughness: 0.95 });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(500, 500), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.3;
    ground.receiveShadow = true;
    scene.add(ground);

    // Gravel ballast embankment
    const ballast = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 0.35, 360),
      new THREE.MeshStandardMaterial({ color: '#6b7280', roughness: 0.98 })
    );
    ballast.position.y = -0.14;
    scene.add(ballast);

    // Broad gauge steel rails
    const railMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.85, roughness: 0.25 });
    const railL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 360), railMat);
    railL.position.set(-0.84, 0.12, 0);
    const railR = railL.clone();
    railR.position.x = 0.84;
    scene.add(railL, railR);

    // Moving sleepers group
    const sleeperGroup = new THREE.Group();
    const sleeperGeo = new THREE.BoxGeometry(2.7, 0.1, 0.32);
    const sleeperMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.95 });
    for (let z = -120; z <= 120; z += 1.8) {
      const sl = new THREE.Mesh(sleeperGeo, sleeperMat);
      sl.position.set(0, 0.04, z);
      sleeperGroup.add(sl);
    }
    scene.add(sleeperGroup);

    // Overhead OHE catenary wires
    const wireMat = new THREE.MeshBasicMaterial({ color: '#1e293b' });
    const contactWire = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 360, 6), wireMat);
    contactWire.rotation.x = Math.PI / 2;
    contactWire.position.set(0, 5.9, 0);
    scene.add(contactWire);

    // Moving OHE masts
    const mastGroup = new THREE.Group();
    const steelMat = new THREE.MeshStandardMaterial({ color: '#64748b', metalness: 0.65, roughness: 0.45 });
    for (let z = -120; z <= 120; z += 24) {
      const pole = new THREE.Mesh(new THREE.BoxGeometry(0.28, 7.2, 0.28), steelMat);
      pole.position.set(3.2, 3.3, z);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.16, 0.16), steelMat);
      arm.position.set(1.5, 6.2, z);
      const diag = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.1, 0.1), steelMat);
      diag.position.set(1.7, 5.5, z);
      diag.rotation.z = 0.42;
      mastGroup.add(pole, arm, diag);
    }
    scene.add(mastGroup);

    // Roadside scenery (trees + distant rolling hills)
    const propGroup = new THREE.Group();
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#5c4033', roughness: 0.9 });
    const foliageMat1 = new THREE.MeshStandardMaterial({ color: '#2f6d3b', roughness: 0.85 });
    const foliageMat2 = new THREE.MeshStandardMaterial({ color: '#3f7d42', roughness: 0.85 });
    for (let i = 0; i < 64; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const z = -140 + (i * 4.6) % 280;
      const x = side * (9 + ((i * 7) % 26));
      const tree = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 2.2, 6), trunkMat);
      trunk.position.y = 1.0;
      const crown = new THREE.Mesh(
        new THREE.ConeGeometry(1.8 + (i % 3) * 0.45, 4.4 + (i % 2) * 1.4, 7),
        i % 2 === 0 ? foliageMat1 : foliageMat2
      );
      crown.position.y = 3.8;
      tree.add(trunk, crown);
      tree.position.set(x, -0.2, z);
      propGroup.add(tree);
    }
    scene.add(propGroup);

    // Distant mountains / Western Ghats silhouettes
    const hillMat = new THREE.MeshStandardMaterial({ color: '#476b5a', roughness: 1 });
    for (let i = 0; i < 12; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const hill = new THREE.Mesh(
        new THREE.ConeGeometry(28 + (i % 3) * 10, 26 + (i % 4) * 8, 8),
        hillMat
      );
      hill.position.set(side * (68 + (i % 3) * 18), 8, -140 + i * 26);
      scene.add(hill);
    }

    // Build Indian Railways Train Consist
    const trainGroup = new THREE.Group();
    const isVB = train.category === 'vande_bharat';
    const catColor = CATEGORY_MAP[train.category].color;

    const windowMat = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      emissive: '#ffd580',
      emissiveIntensity: 0,
      roughness: 0.15,
      metalness: 0.8,
    });

    // Locomotive / Driving Cab
    const locoGroup = new THREE.Group();
    const bodyColor = isVB ? '#f8fafc' : catColor === '#e11d48' ? '#f8fafc' : '#f1f5f9';
    const stripeColor = isVB ? '#0066ff' : catColor;

    const locoBody = new THREE.Mesh(
      new THREE.BoxGeometry(3.05, 3.3, 13.4),
      new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.32, metalness: 0.25 })
    );
    locoBody.position.y = 2.25;
    locoBody.castShadow = true;
    locoGroup.add(locoBody);

    // Aerodynamic nose for Vande Bharat (smooth rounded bullet fairing) or angled front for WAP-7
    const noseMat = new THREE.MeshStandardMaterial({
      color: isVB ? '#0066ff' : stripeColor,
      roughness: 0.24,
      metalness: 0.35,
    });
    const nose = new THREE.Mesh(
      isVB ? new THREE.SphereGeometry(1.52, 24, 18) : new THREE.BoxGeometry(3.06, 2.2, 1.4),
      noseMat
    );
    if (isVB) {
      nose.scale.set(1.0, 1.04, 1.95);
      nose.position.set(0, 2.08, -6.5);
    } else {
      nose.position.set(0, 1.7, -7.2);
    }
    locoGroup.add(nose);

    // Livery band
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(3.1, 0.56, 13.45),
      new THREE.MeshStandardMaterial({ color: stripeColor, roughness: 0.3 })
    );
    stripe.position.y = 1.95;
    locoGroup.add(stripe);

    // Cab windshield
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.85, 0.2), windowMat);
    windshield.position.set(0, 3.05, -6.72);
    locoGroup.add(windshield);

    // Roof pantograph
    const panto = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 0.14, 1.6),
      new THREE.MeshStandardMaterial({ color: '#e11d48', roughness: 0.4 })
    );
    panto.position.set(0, 5.75, 2.2);
    const pantoStem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.9, 6), steelMat);
    pantoStem.position.set(0, 4.8, 2.2);
    pantoStem.rotation.x = 0.22;
    locoGroup.add(panto, pantoStem);

    // Twin symmetric headlight lenses
    const lampMat = new THREE.MeshBasicMaterial({ color: '#fffde7' });
    const lampZ = isVB ? -9.1 : -7.95;
    [-0.68, 0.68].forEach((lx) => {
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 12), lampMat);
      lamp.position.set(lx, 2.05, lampZ);
      locoGroup.add(lamp);
    });
    locoGroup.add(headlight, headlight.target);

    // Bogies
    const bogieMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.8 });
    [-4.2, 4.2].forEach((bz) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.72, 2.8), bogieMat);
      b.position.set(0, 0.56, bz);
      locoGroup.add(b);
    });

    trainGroup.add(locoGroup);

    // 5 articulated coaches trailing behind
    for (let c = 1; c <= 5; c++) {
      const zOff = c * 15.2;
      const coach = new THREE.Group();
      const shell = new THREE.Mesh(
        new THREE.BoxGeometry(3.02, 3.15, 14.2),
        new THREE.MeshStandardMaterial({
          color: isVB ? '#f8fafc' : train.category === 'rajdhani' ? '#e11d48' : '#e2e8f0',
          roughness: 0.34,
          metalness: 0.22,
        })
      );
      shell.position.y = 2.2;
      coach.add(shell);

      const band = new THREE.Mesh(
        new THREE.BoxGeometry(3.08, 0.52, 14.25),
        new THREE.MeshStandardMaterial({ color: stripeColor, roughness: 0.32 })
      );
      band.position.y = 1.6;
      coach.add(band);

      // Passenger windows on both sides
      for (let w = -5.2; w <= 5.2; w += 2.08) {
        const winL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.78, 1.32), windowMat);
        winL.position.set(-1.53, 2.55, w);
        const winR = winL.clone();
        winR.position.x = 1.53;
        coach.add(winL, winR);
      }

      // Bogies
      [-4.6, 4.6].forEach((bz) => {
        const b = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.7, 2.4), bogieMat);
        b.position.set(0, 0.52, bz);
        coach.add(b);
      });

      coach.position.z = zOff;
      trainGroup.add(coach);
    }

    scene.add(trainGroup);

    // Handle resize
    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    // Animation loop
    let rafId = 0;
    let scrollZ = 0;
    let angle = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, clock.getDelta());
      const st = stateRef.current;

      // Sky & Lighting by Time of Day
      if (st.tod === 'day') {
        scene.background = new THREE.Color('#b9dff8');
        (scene.fog as THREE.FogExp2).color.set('#b9dff8');
        hemi.intensity = 0.95;
        sun.intensity = 1.45;
        sun.color.set('#fff5e0');
        sun.position.set(45, 70, 35);
        groundMat.color.set('#5f8b55');
        headlight.intensity = 0;
        windowMat.emissiveIntensity = 0;
      } else if (st.tod === 'sunset') {
        scene.background = new THREE.Color('#f4a261');
        (scene.fog as THREE.FogExp2).color.set('#e76f51');
        hemi.intensity = 0.55;
        sun.intensity = 1.2;
        sun.color.set('#ff8c42');
        sun.position.set(-50, 14, -40);
        groundMat.color.set('#4c5c3e');
        headlight.intensity = 45;
        windowMat.emissiveIntensity = 0.9;
      } else {
        scene.background = new THREE.Color('#081020');
        (scene.fog as THREE.FogExp2).color.set('#081020');
        hemi.intensity = 0.22;
        sun.intensity = 0.28;
        sun.color.set('#8ab4f8');
        sun.position.set(30, 50, 20);
        groundMat.color.set('#1a2a24');
        headlight.intensity = 120;
        windowMat.emissiveIntensity = 1.6;
      }

      if (st.playing) {
        const speedMs = Math.max(16, (liveState.speedKmh || train.avgSpeed || 80) / 3.6) * st.speedMult;
        scrollZ += speedMs * dt;
        sleeperGroup.position.z = scrollZ % 1.8;
        mastGroup.position.z = scrollZ % 24;
        propGroup.position.z = scrollZ % 140;
        trainGroup.position.y = Math.sin(scrollZ * 0.9) * 0.025;
        angle += dt * 0.28;
      }

      // Apply 7 camera presets
      switch (st.preset) {
        case 'chase':
          camera.position.set(11.5, 6.2, 22);
          camera.lookAt(0, 2.2, -16);
          break;
        case 'front':
          camera.position.set(-5.5, 3.8, -22);
          camera.lookAt(0, 2.4, 8);
          break;
        case 'window':
          camera.position.set(-1.95, 2.75, 16.5);
          camera.lookAt(-18, 2.2, -24);
          break;
        case 'side':
          camera.position.set(22, 4.2, 16);
          camera.lookAt(0, 2.2, 16);
          break;
        case 'orbit':
          camera.position.set(Math.cos(angle) * 28, 10 + Math.sin(angle * 0.7) * 3, Math.sin(angle) * 28 + 18);
          camera.lookAt(0, 2.0, 18);
          break;
        case 'aerial':
          camera.position.set(26, 28, 38);
          camera.lookAt(0, 1.5, 8);
          break;
        case 'map':
          camera.position.set(0, 74, 24);
          camera.lookAt(0, 0, 18);
          break;
      }

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [train, liveState.speedKmh]);

  const catMeta = CATEGORY_MAP[train.category];

  return (
    <div
      className="fixed inset-0 z-50 flex h-[100dvh] w-screen flex-col bg-[#081020]"
      role="dialog"
      aria-modal="true"
      aria-label={`Ride 3D view for ${train.name}`}
    >
      {/* WebGL Mount */}
      <div ref={mountRef} className="absolute inset-0 h-full w-full" />

      {/* Top HUD */}
      {!hideHud && (
        <div className="pointer-events-none relative z-10 flex items-start justify-between p-4 gap-3">
          <div className="pointer-events-auto flex items-center gap-2.5">
            <button
              onClick={onClose}
              className="rp-btn glass-chip flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--surface-panel-solid)]"
            >
              <X className="h-3.5 w-3.5" />
              Exit 3D
            </button>
            <div className="glass-chip hidden sm:flex items-center gap-2.5 rounded-full px-4 py-1.5">
              <span
                className="font-mono-num rounded-full px-2 py-0.5 text-[11px] font-bold text-white"
                style={{ backgroundColor: catMeta.color }}
              >
                {train.number}
              </span>
              <div className="leading-tight">
                <div className="text-xs font-bold text-[var(--text-primary)]">{train.name}</div>
                <div className="text-[10px] text-[var(--text-muted)]">
                  {train.fromCode} → {train.toCode} · {catMeta.loco}
                </div>
              </div>
            </div>
          </div>

          <div className="pointer-events-auto flex items-center gap-2">
            <div className="glass-chip flex items-center rounded-full p-1">
              {(
                [
                  { id: 'day', icon: Sun, label: 'Day' },
                  { id: 'sunset', icon: Sunset, label: 'Sunset' },
                  { id: 'night', icon: Moon, label: 'Night' },
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                const active = tod === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setTod(item.id)}
                    aria-label={`View at ${item.label}`}
                    className={cn(
                      'rp-btn flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold',
                      active
                        ? 'bg-[var(--accent)] text-white'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--surface-hover)]'
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span className="hidden md:inline">{item.label}</span>
                  </button>
                );
              })}
            </div>

            <button
              onClick={() => setHideHud(true)}
              aria-label="Hide controls"
              className="rp-btn glass-chip flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-primary)]"
            >
              <EyeOff className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {hideHud && (
        <button
          onClick={() => setHideHud(false)}
          className="rp-btn glass-chip fixed right-4 top-4 z-20 flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)]"
        >
          <Eye className="h-3.5 w-3.5" />
          Show controls
        </button>
      )}

      {/* Bottom Dock */}
      {!hideHud && (
        <div className="pointer-events-none relative z-10 mt-auto p-4">
          <div className="pointer-events-auto mx-auto max-w-4xl glass-panel rounded-2xl p-3.5 space-y-3">
            {/* Telemetry & Scrubber */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-4 text-xs">
                <span className="flex items-center gap-1.5 font-mono-num font-bold text-[var(--text-primary)]">
                  <Gauge className="h-4 w-4 text-[var(--accent)]" />
                  ≈{Math.round((liveState.speedKmh || train.avgSpeed) * speedMult)} km/h
                </span>
                <span className="flex items-center gap-1.5 font-mono-num text-[var(--text-secondary)]">
                  <Clock className="h-3.5 w-3.5" />
                  {formatMinHHMM(minuteOfDay)} IST
                </span>
                <span className="hidden sm:flex items-center gap-1.5 text-[var(--text-secondary)]">
                  <Navigation className="h-3.5 w-3.5" />
                  Next: <strong className="text-[var(--text-primary)]">{liveState.nextStop?.name ?? train.toName}</strong>
                  {liveState.etaNextMin ? ` · ${liveState.etaNextMin}m` : ''}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setPlaying((p) => !p)}
                  className="rp-btn flex items-center gap-1 rounded-full bg-[var(--accent)] px-3 py-1 text-xs font-semibold text-white"
                >
                  {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  {playing ? 'Pause' : 'Play'}
                </button>
                <button
                  onClick={() => setSpeedMult((m) => (m === 1 ? 2 : 1))}
                  className="rp-btn font-mono-num rounded-full border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)]"
                >
                  {speedMult}×
                </button>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <span className="font-mono-num text-[10px] font-bold text-[var(--text-muted)]">{train.fromCode}</span>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(rideProgress * 100)}
                onChange={(e) => setRideProgress(Number(e.target.value) / 100)}
                aria-label="Ride position along route"
                className="h-1.5 flex-1 cursor-pointer accent-[var(--accent)]"
              />
              <span className="font-mono-num text-[10px] font-bold text-[var(--text-muted)]">{train.toCode}</span>
            </div>

            {/* 7 Camera Presets */}
            <div className="rp-scroll flex items-center gap-1.5 overflow-x-auto pb-0.5">
              <Camera className="mr-1 h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
              {CAMERA_PRESETS.map((cp) => (
                <button
                  key={cp.id}
                  onClick={() => setPreset(cp.id)}
                  className={cn(
                    'rp-btn shrink-0 rounded-full px-3 py-1 text-xs font-semibold border',
                    preset === cp.id
                      ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                      : 'border-[var(--border-subtle)] bg-[var(--surface-muted)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  )}
                >
                  {cp.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
