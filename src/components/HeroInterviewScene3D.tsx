import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Pause, Play, RotateCcw, Sparkles } from 'lucide-react';

interface HeroInterviewScene3DProps {
  theme: 'light' | 'dark';
}

// Pre-allocated math helpers outside the render loop (zero GC churn)
const _dummy = new THREE.Object3D();
const _targetColor = new THREE.Color();
const _vec3 = new THREE.Vector3();

function detectSoftwareWebGL(): { supported: boolean; isSoftwareGl: boolean } {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return { supported: false, isSoftwareGl: true };
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return { supported: true, isSoftwareGl };
  } catch {
    return { supported: false, isSoftwareGl: true };
  }
}

function createHologramMainTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 640;
  const ctx = canvas.getContext('2d')!;

  // Translucent dark cyber-navy holographic backing
  const bg = ctx.createLinearGradient(0, 0, 1024, 640);
  bg.addColorStop(0, 'rgba(11, 18, 42, 0.92)');
  bg.addColorStop(0.55, 'rgba(18, 25, 62, 0.88)');
  bg.addColorStop(1, 'rgba(8, 28, 52, 0.92)');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 640);

  // Subtle horizontal scanlines
  ctx.fillStyle = 'rgba(56, 189, 248, 0.045)';
  for (let y = 0; y < 640; y += 8) {
    ctx.fillRect(0, y, 1024, 2);
  }

  // Outer glowing border
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.65)';
  ctx.lineWidth = 4;
  ctx.strokeRect(14, 14, 996, 612);

  // Inner subtle grid
  ctx.strokeStyle = 'rgba(139, 92, 246, 0.14)';
  ctx.lineWidth = 1;
  for (let x = 64; x < 980; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 86);
    ctx.lineTo(x, 600);
    ctx.stroke();
  }

  // Top Header Bar
  ctx.fillStyle = 'rgba(124, 58, 237, 0.22)';
  ctx.fillRect(18, 18, 988, 64);

  ctx.fillStyle = '#22D3EE';
  ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('INTERVIEWX AI  ·  ADAPTIVE TECHNICAL SESSION', 44, 58);

  ctx.fillStyle = '#C4B5FD';
  ctx.font = '600 18px "JetBrains Mono", monospace';
  ctx.fillText('ROUND 02 / SYSTEM DESIGN', 715, 58);

  // Active Prompt Card
  ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
  ctx.fillRect(42, 110, 560, 210);
  ctx.strokeStyle = 'rgba(139, 92, 246, 0.55)';
  ctx.lineWidth = 2;
  ctx.strokeRect(42, 110, 560, 210);

  ctx.fillStyle = '#38BDF8';
  ctx.font = '600 17px "JetBrains Mono", monospace';
  ctx.fillText('AI INTERVIEWER PROMPT', 66, 148);

  ctx.fillStyle = '#F8FAFC';
  ctx.font = '600 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('How would you prevent a Redis', 66, 194);
  ctx.fillText('cache stampede under 50k RPS', 66, 228);
  ctx.fillText('flash-sale traffic spikes?', 66, 262);

  ctx.fillStyle = '#94A3B8';
  ctx.font = '500 16px "DM Sans", sans-serif';
  ctx.fillText('RAG Grounded · Distributed Caching & Jittered TTL', 66, 300);

  // Waveform / Voice Telemetry Panel
  ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
  ctx.fillRect(42, 344, 560, 236);
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.42)';
  ctx.lineWidth = 2;
  ctx.strokeRect(42, 344, 560, 236);

  ctx.fillStyle = '#A78BFA';
  ctx.font = '600 16px "JetBrains Mono", monospace';
  ctx.fillText('LIVE TRANSCRIPT & VOICE SYNTHESIS', 66, 382);

  // Stylized acoustic wave graph
  const barCount = 34;
  for (let i = 0; i < barCount; i++) {
    const h = 18 + Math.abs(Math.sin(i * 0.42) * Math.cos(i * 0.19)) * 78;
    const x = 68 + i * 15;
    const barGrad = ctx.createLinearGradient(0, 480 - h, 0, 480 + h * 0.4);
    barGrad.addColorStop(0, '#22D3EE');
    barGrad.addColorStop(1, '#7C3AED');
    ctx.fillStyle = barGrad;
    ctx.fillRect(x, 456 - h * 0.65, 8, h);
  }

  ctx.fillStyle = '#CBD5E1';
  ctx.font = '500 17px "DM Sans", sans-serif';
  ctx.fillText('"Combine singleflight request coalescing with', 66, 534);
  ctx.fillText('stale-while-revalidate and jittered expiration..."', 66, 560);

  // Right Side: Real-Time Skill DNA Readout
  ctx.fillStyle = 'rgba(15, 23, 42, 0.76)';
  ctx.fillRect(628, 110, 354, 470);
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.48)';
  ctx.lineWidth = 2;
  ctx.strokeRect(628, 110, 354, 470);

  ctx.fillStyle = '#22D3EE';
  ctx.font = '700 18px "JetBrains Mono", monospace';
  ctx.fillText('INTERVIEW DNA MATRIX', 654, 150);

  // Mini Radar Hexagon
  const cx = 805;
  const cy = 278;
  const rMax = 88;
  const angles = [0, 1, 2, 3, 4, 5].map((k) => -Math.PI / 2 + (k * Math.PI * 2) / 6);
  const scores = [0.88, 0.84, 0.81, 0.9, 0.78, 0.86];

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
  ctx.lineWidth = 1.5;
  for (const ring of [0.35, 0.68, 1]) {
    ctx.beginPath();
    angles.forEach((a, i) => {
      const px = cx + Math.cos(a) * rMax * ring;
      const py = cy + Math.sin(a) * rMax * ring;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.stroke();
  }

  ctx.beginPath();
  angles.forEach((a, i) => {
    const px = cx + Math.cos(a) * rMax * scores[i];
    const py = cy + Math.sin(a) * rMax * scores[i];
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.fillStyle = 'rgba(124, 58, 237, 0.36)';
  ctx.fill();
  ctx.strokeStyle = '#22D3EE';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Bottom bar metrics inside right panel
  const metrics = [
    { label: 'Java Concurrency', val: 88, color: '#8B5CF6' },
    { label: 'SQL Optimization', val: 84, color: '#22D3EE' },
    { label: 'System Design', val: 82, color: '#3B82F6' },
  ];
  metrics.forEach((m, idx) => {
    const y = 415 + idx * 54;
    ctx.fillStyle = '#E2E8F0';
    ctx.font = '600 16px "DM Sans", sans-serif';
    ctx.fillText(m.label, 654, y);
    ctx.fillStyle = m.color;
    ctx.font = '700 16px "JetBrains Mono", monospace';
    ctx.fillText(`${m.val}%`, 914, y);

    ctx.fillStyle = 'rgba(148, 163, 184, 0.2)';
    ctx.fillRect(654, y + 12, 300, 10);
    ctx.fillStyle = m.color;
    ctx.fillRect(654, y + 12, (300 * m.val) / 100, 10);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createFloatingPanelTexture(
  kicker: string,
  title: string,
  lines: string[],
  accentHex: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 280;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 512, 280);
  grad.addColorStop(0, 'rgba(12, 18, 42, 0.90)');
  grad.addColorStop(1, 'rgba(20, 27, 60, 0.86)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 280);

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 4;
  ctx.strokeRect(8, 8, 496, 264);

  ctx.fillStyle = accentHex;
  ctx.font = '700 18px "JetBrains Mono", monospace';
  ctx.fillText(kicker, 30, 52);

  ctx.fillStyle = '#F8FAFC';
  ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(title, 30, 96);

  ctx.fillStyle = '#CBD5E1';
  ctx.font = '500 20px "DM Sans", sans-serif';
  lines.forEach((line, i) => {
    ctx.fillText(line, 30, 146 + i * 36);
  });

  // Subtle decorative progress track
  ctx.fillStyle = 'rgba(148, 163, 184, 0.22)';
  ctx.fillRect(30, 232, 450, 10);
  ctx.fillStyle = accentHex;
  ctx.fillRect(30, 232, 368, 10);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(256, 256, 20, 256, 256, 240);
  grad.addColorStop(0, 'rgba(10, 14, 34, 0.65)');
  grad.addColorStop(0.55, 'rgba(30, 27, 75, 0.26)');
  grad.addColorStop(1, 'rgba(10, 14, 34, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createLaptopScreenTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 240;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#090F21';
  ctx.fillRect(0, 0, 384, 240);
  ctx.fillStyle = '#38BDF8';
  ctx.font = '600 16px "JetBrains Mono", monospace';
  ctx.fillText('solution.ts · Sandbox Ready', 22, 34);
  const codeLines = [
    'async function fetchWithLock(key) {',
    '  const hit = await redis.get(key);',
    '  if (hit) return hit;',
    '  return singleflight(key, dbLoad);',
    '}',
  ];
  ctx.fillStyle = '#C4B5FD';
  codeLines.forEach((line, i) => {
    ctx.fillText(line, 22, 74 + i * 28);
  });
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function StaticStudioFallback({ theme }: { theme: 'light' | 'dark' }) {
  const dark = theme === 'dark';
  return (
    <div
      className={`w-full h-full flex flex-col items-center justify-center p-6 rounded-3xl border ${
        dark
          ? 'bg-[#090F24] border-slate-800 text-slate-200'
          : 'bg-gradient-to-br from-[#F3F0FF] via-white to-[#ECFEFF] border-violet-200/80 text-slate-800'
      }`}
    >
      <svg
        viewBox="0 0 640 420"
        className="w-full max-w-[540px] h-auto"
        role="img"
        aria-label="Futuristic AI Interviewer and Candidate Holographic Interview Studio"
      >
        <defs>
          <linearGradient id="holoGlow" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#7C3AED" />
            <stop offset="55%" stopColor="#2563EB" />
            <stop offset="100%" stopColor="#06B6D4" />
          </linearGradient>
          <radialGradient id="floorRing" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#7C3AED" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#06B6D4" stopOpacity="0" />
          </radialGradient>
        </defs>
        <ellipse cx="320" cy="340" rx="250" ry="52" fill="url(#floorRing)" />
        <ellipse
          cx="320"
          cy="340"
          rx="210"
          ry="40"
          fill="none"
          stroke="url(#holoGlow)"
          strokeWidth="1.5"
          strokeOpacity="0.6"
        />
        {/* AI Robot Silhouette Left */}
        <g transform="translate(115, 118)">
          <rect x="28" y="96" width="58" height="92" rx="22" fill={dark ? '#1E293B' : '#312E81'} stroke="#8B5CF6" strokeWidth="1.5" />
          <circle cx="57" cy="134" r="12" fill="none" stroke="#22D3EE" strokeWidth="2.5" />
          <rect x="34" y="28" width="46" height="52" rx="18" fill={dark ? '#334155' : '#4338CA'} stroke="#A78BFA" strokeWidth="1.5" />
          <rect x="42" y="44" width="38" height="14" rx="7" fill="#0F172A" stroke="#22D3EE" strokeWidth="1.5" />
          <line x1="48" y1="51" x2="72" y2="51" stroke="#22D3EE" strokeWidth="3" strokeLinecap="round" />
        </g>
        {/* Central Holographic Screen */}
        <g transform="translate(232, 92)">
          <rect
            x="0"
            y="0"
            width="176"
            height="136"
            rx="14"
            fill={dark ? 'rgba(15,23,42,0.88)' : 'rgba(15,23,42,0.92)'}
            stroke="url(#holoGlow)"
            strokeWidth="2"
          />
          <text x="18" y="28" fill="#22D3EE" fontSize="10" fontFamily="monospace" fontWeight="700">
            INTERVIEWX HOLO-CORE
          </text>
          <rect x="18" y="44" width="140" height="8" rx="4" fill="#7C3AED" fillOpacity="0.7" />
          <rect x="18" y="60" width="112" height="8" rx="4" fill="#3B82F6" fillOpacity="0.7" />
          <rect x="18" y="76" width="128" height="8" rx="4" fill="#06B6D4" fillOpacity="0.7" />
          {/* Sound Wave */}
          {[14, 24, 34, 20, 40, 28, 18, 36, 22, 14].map((h, i) => (
            <rect
              key={i}
              x={22 + i * 13.5}
              y={122 - h * 0.6}
              width="6"
              height={h * 0.6}
              rx="3"
              fill={i % 2 === 0 ? '#22D3EE' : '#A78BFA'}
            />
          ))}
        </g>
        {/* Candidate Figure Right */}
        <g transform="translate(442, 130)">
          <circle cx="42" cy="40" r="21" fill={dark ? '#475569' : '#1E293B'} />
          <path
            d="M12 126 C12 86, 72 86, 72 126 L72 178 L12 178 Z"
            fill={dark ? '#1E293B' : '#0F172A'}
            stroke="#38BDF8"
            strokeOpacity="0.45"
            strokeWidth="1.5"
          />
          <rect x="-26" y="138" width="54" height="8" rx="3" fill="#64748B" />
          <polygon points="-18,138 6,138 14,106 -12,106" fill="#1E293B" stroke="#22D3EE" strokeWidth="1" />
        </g>
      </svg>
      <div className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
        <Sparkles className="w-3.5 h-3.5 text-violet-600 dark:text-cyan-400" />
        <span>Lightweight Architectural Studio Preview</span>
      </div>
    </div>
  );
}

export function HeroInterviewScene3D({ theme }: HeroInterviewScene3DProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const themeRef = useRef<'light' | 'dark'>(theme);
  const pausedRef = useRef(false);
  const resetTriggerRef = useRef(0);

  const [paused, setPaused] = useState(false);
  const [useFallback, setUseFallback] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (mq.matches) {
      setReducedMotion(true);
      setPaused(true);
      pausedRef.current = true;
    }
    const listener = (e: MediaQueryListEvent) => {
      setReducedMotion(e.matches);
      if (e.matches) {
        setPaused(true);
        pausedRef.current = true;
      }
    };
    mq.addEventListener('change', listener);
    return () => mq.removeEventListener('change', listener);
  }, []);

  useEffect(() => {
    if (useFallback) return;
    const container = mountRef.current;
    if (!container) return;

    const { supported, isSoftwareGl } = detectSoftwareWebGL();
    if (!supported) {
      setUseFallback(true);
      return;
    }

    let disposed = false;
    let frameId = 0;

    // Scene & Camera
    const scene = new THREE.Scene();
    const initialBg = themeRef.current === 'dark' ? 0x070c1e : 0xf2efff;
    scene.background = new THREE.Color(initialBg);
    scene.fog = new THREE.FogExp2(initialBg, 0.042);

    const width = container.clientWidth || 640;
    const height = container.clientHeight || 520;
    const camera = new THREE.PerspectiveCamera(37, width / height, 0.1, 60);
    const defaultCamPos = new THREE.Vector3(0.15, 2.35, 7.6);
    camera.position.copy(defaultCamPos);
    camera.lookAt(0, 1.15, 0);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      setUseFallback(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const canvas = renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    canvas.style.cursor = 'grab';
    container.innerHTML = '';
    container.appendChild(canvas);

    // WebGL Context Loss Protection
    const onContextLost = (e: Event) => {
      e.preventDefault();
      if (!disposed) setUseFallback(true);
    };
    const onContextRestored = () => {
      if (!disposed) setUseFallback(false);
    };
    canvas.addEventListener('webglcontextlost', onContextLost, false);
    canvas.addEventListener('webglcontextrestored', onContextRestored, false);

    // Studio Environment Reflections (PMREM RoomEnvironment)
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmremGenerator.dispose();

    const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

    // 3-Point Warm/Cool Studio Lighting Rig (<= 3 shadow casters)
    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x1e1b4b, 0.9);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 1.85);
    keyLight.position.set(4.5, 6.5, 5.2);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 20;
    keyLight.shadow.camera.left = -4.5;
    keyLight.shadow.camera.right = 4.5;
    keyLight.shadow.camera.top = 4.5;
    keyLight.shadow.camera.bottom = -4.5;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const purpleRimLight = new THREE.DirectionalLight(0x8b5cf6, 1.35);
    purpleRimLight.position.set(-5.2, 3.8, -3.5);
    scene.add(purpleRimLight);

    const cyanFillLight = new THREE.PointLight(0x22d3ee, 2.2, 12, 2);
    cyanFillLight.position.set(0, 2.1, 0.8);
    scene.add(cyanFillLight);

    // Track disposable resources
    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];
    const textures: THREE.Texture[] = [];

    const regGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      geometries.push(g);
      return g;
    };
    const regMat = <T extends THREE.Material>(m: T): T => {
      materials.push(m);
      return m;
    };
    const regTex = <T extends THREE.Texture>(t: T): T => {
      textures.push(t);
      return t;
    };

    // Shared Calibrated PBR Materials (distinct roughness/metalness contrast)
    const titaniumMat = regMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xe2e8f0,
        metalness: 0.78,
        roughness: 0.2,
        clearcoat: 0.65,
        clearcoatRoughness: 0.14,
      }),
    );

    const satinCeramicMat = regMat(
      new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        metalness: 0.12,
        roughness: 0.48,
      }),
    );

    const darkCarbonMat = regMat(
      new THREE.MeshStandardMaterial({
        color: 0x161d31,
        metalness: 0.42,
        roughness: 0.62,
      }),
    );

    const obsidianVisorMat = regMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x050914,
        metalness: 0.25,
        roughness: 0.08,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
      }),
    );

    const cyanEmissiveMat = regMat(
      new THREE.MeshStandardMaterial({
        color: 0x22d3ee,
        emissive: 0x06b6d4,
        emissiveIntensity: 1.7,
        roughness: 0.2,
        metalness: 0.1,
      }),
    );

    const purpleEmissiveMat = regMat(
      new THREE.MeshStandardMaterial({
        color: 0xa78bfa,
        emissive: 0x7c3aed,
        emissiveIntensity: 1.45,
        roughness: 0.25,
        metalness: 0.15,
      }),
    );

    const blazerMat = regMat(
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        metalness: 0.08,
        roughness: 0.78,
      }),
    );

    const candidateSkinMat = regMat(
      new THREE.MeshStandardMaterial({
        color: 0xd6d3d1,
        metalness: 0.06,
        roughness: 0.56,
      }),
    );

    const stageMat = regMat(
      new THREE.MeshStandardMaterial({
        color: themeRef.current === 'dark' ? 0x0c1328 : 0xe4e0fb,
        metalness: 0.22,
        roughness: 0.68,
      }),
    );

    // Master Studio Group (rotates gently with user drag/parallax)
    const studioGroup = new THREE.Group();
    scene.add(studioGroup);

    // =========================================================================
    // 1. GROUNDED CIRCULAR STUDIO DAIS + CONTACT SHADOW (Zero Floating!)
    // =========================================================================
    const daisBase = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(3.45, 3.65, 0.14, 64)), stageMat);
    daisBase.position.y = -0.07;
    daisBase.receiveShadow = true;
    studioGroup.add(daisBase);

    const daisInnerTrim = new THREE.Mesh(
      regGeo(new THREE.RingGeometry(2.55, 2.6, 64)),
      regMat(
        new THREE.MeshBasicMaterial({
          color: 0x7c3aed,
          transparent: true,
          opacity: 0.45,
          side: THREE.DoubleSide,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        }),
      ),
    );
    daisInnerTrim.rotation.x = -Math.PI / 2;
    daisInnerTrim.position.y = 0.015;
    studioGroup.add(daisInnerTrim);

    const daisOuterTrim = new THREE.Mesh(
      regGeo(new THREE.RingGeometry(3.25, 3.29, 64)),
      regMat(
        new THREE.MeshBasicMaterial({
          color: 0x06b6d4,
          transparent: true,
          opacity: 0.42,
          side: THREE.DoubleSide,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        }),
      ),
    );
    daisOuterTrim.rotation.x = -Math.PI / 2;
    daisOuterTrim.position.y = 0.02;
    studioGroup.add(daisOuterTrim);

    // Soft radial contact shadow plane directly above floor
    const shadowTex = regTex(createContactShadowTexture());
    const contactShadow = new THREE.Mesh(
      regGeo(new THREE.PlaneGeometry(5.6, 4.2)),
      regMat(
        new THREE.MeshBasicMaterial({
          map: shadowTex,
          transparent: true,
          opacity: 0.45,
          depthWrite: false,
        }),
      ),
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.012;
    studioGroup.add(contactShadow);

    // =========================================================================
    // 2. SLEEK ARCHITECTURAL INTERVIEW TABLE + CENTRAL HOLOGRAPHIC EMITTER
    // =========================================================================
    const deskGroup = new THREE.Group();
    studioGroup.add(deskGroup);

    const deskPedestal = new THREE.Mesh(
      regGeo(new THREE.CylinderGeometry(0.32, 0.56, 0.88, 32)),
      darkCarbonMat,
    );
    deskPedestal.position.y = 0.44;
    deskPedestal.castShadow = true;
    deskPedestal.receiveShadow = true;
    deskGroup.add(deskPedestal);

    const deskTop = new THREE.Mesh(
      regGeo(new THREE.CylinderGeometry(1.42, 1.36, 0.08, 48)),
      regMat(
        new THREE.MeshPhysicalMaterial({
          color: 0x151e38,
          metalness: 0.55,
          roughness: 0.16,
          clearcoat: 0.9,
          clearcoatRoughness: 0.08,
        }),
      ),
    );
    deskTop.position.y = 0.9;
    deskTop.scale.set(1.18, 1, 0.72);
    deskTop.castShadow = true;
    deskTop.receiveShadow = true;
    deskGroup.add(deskTop);

    const emitterRing = new THREE.Mesh(
      regGeo(new THREE.TorusGeometry(0.42, 0.024, 16, 48)),
      cyanEmissiveMat,
    );
    emitterRing.rotation.x = Math.PI / 2;
    emitterRing.position.y = 0.955;
    deskGroup.add(emitterRing);

    // Subtle Holographic Light Beam Cone rising from emitter to central screen
    const holoBeam = new THREE.Mesh(
      regGeo(new THREE.CylinderGeometry(1.05, 0.38, 1.15, 32, 1, true)),
      regMat(
        new THREE.MeshBasicMaterial({
          color: 0x22d3ee,
          transparent: true,
          opacity: 0.08,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      ),
    );
    holoBeam.position.y = 1.52;
    deskGroup.add(holoBeam);

    // =========================================================================
    // 3. COMPOSITE FUTURISTIC AI INTERVIEWER ROBOT (Left Side, 11 Distinct Parts)
    // =========================================================================
    const aiRobot = new THREE.Group();
    aiRobot.position.set(-2.05, 0, -0.15);
    aiRobot.rotation.y = 0.42;
    studioGroup.add(aiRobot);

    // (1) Grounded base plinth
    const robotPlinth = new THREE.Mesh(
      regGeo(new THREE.CylinderGeometry(0.44, 0.54, 0.24, 32)),
      darkCarbonMat,
    );
    robotPlinth.position.y = 0.12;
    robotPlinth.castShadow = true;
    aiRobot.add(robotPlinth);

    // (2) Plinth luminous halo ring
    const plinthRing = new THREE.Mesh(
      regGeo(new THREE.TorusGeometry(0.47, 0.016, 12, 40)),
      purpleEmissiveMat,
    );
    plinthRing.rotation.x = Math.PI / 2;
    plinthRing.position.y = 0.24;
    aiRobot.add(plinthRing);

    // (3) Articulated support column
    const robotSpine = new THREE.Mesh(
      regGeo(new THREE.CylinderGeometry(0.16, 0.24, 0.86, 24)),
      titaniumMat,
    );
    robotSpine.position.y = 0.65;
    robotSpine.castShadow = true;
    aiRobot.add(robotSpine);

    // Upper body group (subtle breathing motion)
    const robotUpper = new THREE.Group();
    robotUpper.position.y = 1.08;
    aiRobot.add(robotUpper);

    // (4) Sculpted lower waist collar
    const waistCollar = new THREE.Mesh(
      regGeo(new THREE.CylinderGeometry(0.28, 0.2, 0.22, 24)),
      darkCarbonMat,
    );
    waistCollar.position.y = 0.1;
    robotUpper.add(waistCollar);

    // (5) Main sculpted ceramic/titanium chest chassis
    const torsoCore = new THREE.Mesh(
      regGeo(new THREE.CylinderGeometry(0.42, 0.29, 0.58, 28)),
      satinCeramicMat,
    );
    torsoCore.scale.set(1.12, 1, 0.72);
    torsoCore.position.y = 0.48;
    torsoCore.castShadow = true;
    robotUpper.add(torsoCore);

    // (6) Chest telemetry optical core ring
    const chestCore = new THREE.Mesh(
      regGeo(new THREE.TorusGeometry(0.11, 0.018, 16, 32)),
      cyanEmissiveMat,
    );
    chestCore.position.set(0, 0.52, 0.28);
    robotUpper.add(chestCore);

    // (7 & 8) Sculpted titanium shoulder pauldrons + sleek articulated arms
    [-1, 1].forEach((side) => {
      const shoulder = new THREE.Mesh(
        regGeo(new THREE.SphereGeometry(0.17, 24, 18)),
        titaniumMat,
      );
      shoulder.position.set(side * 0.5, 0.68, 0);
      shoulder.scale.set(1.05, 0.85, 0.9);
      shoulder.castShadow = true;
      robotUpper.add(shoulder);

      const upperArm = new THREE.Mesh(
        regGeo(new THREE.CapsuleGeometry(0.085, 0.34, 8, 16)),
        darkCarbonMat,
      );
      upperArm.position.set(side * 0.56, 0.38, 0.06);
      upperArm.rotation.z = side * 0.14;
      upperArm.rotation.x = -0.28;
      upperArm.castShadow = true;
      robotUpper.add(upperArm);

      const forearm = new THREE.Mesh(
        regGeo(new THREE.CapsuleGeometry(0.072, 0.32, 8, 16)),
        satinCeramicMat,
      );
      forearm.position.set(side * 0.5, 0.12, 0.28);
      forearm.rotation.x = -1.18;
      forearm.rotation.z = -side * 0.16;
      forearm.castShadow = true;
      robotUpper.add(forearm);
    });

    // (9) Tapered carbon neck
    const robotNeck = new THREE.Mesh(
      regGeo(new THREE.CylinderGeometry(0.1, 0.13, 0.2, 20)),
      darkCarbonMat,
    );
    robotNeck.position.y = 0.84;
    robotUpper.add(robotNeck);

    // Head Group (subtle look/nod tracking)
    const robotHead = new THREE.Group();
    robotHead.position.y = 1.08;
    robotUpper.add(robotHead);

    // (10) Aerodynamic ceramic cranial shell
    const cranium = new THREE.Mesh(
      regGeo(new THREE.SphereGeometry(0.27, 32, 24)),
      satinCeramicMat,
    );
    cranium.scale.set(0.95, 1.06, 1.08);
    cranium.castShadow = true;
    robotHead.add(cranium);

    // (11) Recessed glossy obsidian visor + luminous cyan optical eye bar
    const visor = new THREE.Mesh(
      regGeo(new THREE.SphereGeometry(0.255, 28, 20, -Math.PI * 0.36, Math.PI * 0.72, Math.PI * 0.28, Math.PI * 0.38)),
      obsidianVisorMat,
    );
    visor.position.set(0, 0.01, 0.055);
    visor.scale.set(0.98, 1.02, 1.06);
    robotHead.add(visor);

    const opticalBar = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(0.24, 0.028, 0.04)),
      cyanEmissiveMat,
    );
    opticalBar.position.set(0, 0.03, 0.285);
    robotHead.add(opticalBar);

    const earAccentL = new THREE.Mesh(regGeo(new THREE.TorusGeometry(0.075, 0.012, 12, 24)), purpleEmissiveMat);
    earAccentL.rotation.y = Math.PI / 2;
    earAccentL.position.set(-0.255, 0.02, 0);
    robotHead.add(earAccentL);

    const earAccentR = earAccentL.clone();
    earAccentR.position.x = 0.255;
    robotHead.add(earAccentR);

    // =========================================================================
    // 4. COMPOSITE REALISTIC ARCHITECTURAL CANDIDATE SEATED AT TABLE (Right Side)
    // =========================================================================
    const candidateGroup = new THREE.Group();
    candidateGroup.position.set(1.98, 0, 0.25);
    candidateGroup.rotation.y = -0.62;
    studioGroup.add(candidateGroup);

    // Ergonomic Modern Studio Chair (grounded bottom-center)
    const chairBase = new THREE.Mesh(
      regGeo(new THREE.CylinderGeometry(0.06, 0.42, 0.08, 24)),
      titaniumMat,
    );
    chairBase.position.y = 0.04;
    candidateGroup.add(chairBase);

    const chairStem = new THREE.Mesh(
      regGeo(new THREE.CylinderGeometry(0.045, 0.05, 0.48, 16)),
      darkCarbonMat,
    );
    chairStem.position.y = 0.28;
    candidateGroup.add(chairStem);

    const chairSeat = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(0.56, 0.08, 0.52)),
      darkCarbonMat,
    );
    chairSeat.position.set(0, 0.54, 0);
    chairSeat.castShadow = true;
    candidateGroup.add(chairSeat);

    const chairBack = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(0.54, 0.68, 0.07)),
      darkCarbonMat,
    );
    chairBack.position.set(0, 0.92, -0.24);
    chairBack.rotation.x = -0.1;
    chairBack.castShadow = true;
    candidateGroup.add(chairBack);

    // Seated Candidate Architectural Figure (Minimalist, Refined Proportions)
    const candLegs = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(0.46, 0.16, 0.56)),
      darkCarbonMat,
    );
    candLegs.position.set(0, 0.64, 0.08);
    candidateGroup.add(candLegs);

    [-0.13, 0.13].forEach((lx) => {
      const shin = new THREE.Mesh(
        regGeo(new THREE.CapsuleGeometry(0.068, 0.44, 8, 12)),
        darkCarbonMat,
      );
      shin.position.set(lx, 0.32, 0.32);
      candidateGroup.add(shin);
    });

    const candTorso = new THREE.Mesh(
      regGeo(new THREE.CylinderGeometry(0.24, 0.2, 0.62, 24)),
      blazerMat,
    );
    candTorso.scale.set(1.18, 1, 0.72);
    candTorso.position.set(0, 1.02, -0.02);
    candTorso.castShadow = true;
    candidateGroup.add(candTorso);

    // Subtle crisp collar & tie/shirt detail
    const candShirt = new THREE.Mesh(
      regGeo(new THREE.CylinderGeometry(0.11, 0.14, 0.16, 16)),
      satinCeramicMat,
    );
    candShirt.position.set(0, 1.32, 0.03);
    candidateGroup.add(candShirt);

    const candHead = new THREE.Mesh(
      regGeo(new THREE.SphereGeometry(0.185, 28, 24)),
      candidateSkinMat,
    );
    candHead.scale.set(0.92, 1.08, 0.96);
    candHead.position.set(0, 1.56, 0.01);
    candHead.castShadow = true;
    candidateGroup.add(candHead);

    // Sculpted hair cap
    const candHair = new THREE.Mesh(
      regGeo(new THREE.SphereGeometry(0.194, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.58)),
      darkCarbonMat,
    );
    candHair.scale.set(0.94, 1.04, 1.0);
    candHair.position.set(0, 1.58, -0.01);
    candidateGroup.add(candHair);

    // Candidate arms resting forward toward laptop
    [-1, 1].forEach((side) => {
      const arm = new THREE.Mesh(
        regGeo(new THREE.CapsuleGeometry(0.062, 0.36, 8, 12)),
        blazerMat,
      );
      arm.position.set(side * 0.3, 1.06, 0.12);
      arm.rotation.x = -0.68;
      arm.rotation.z = side * 0.14;
      candidateGroup.add(arm);

      const forearm = new THREE.Mesh(
        regGeo(new THREE.CapsuleGeometry(0.052, 0.32, 8, 12)),
        blazerMat,
      );
      forearm.position.set(side * 0.24, 0.95, 0.38);
      forearm.rotation.x = -1.42;
      forearm.rotation.z = -side * 0.15;
      candidateGroup.add(forearm);
    });

    // Sleek Ultrabook Laptop on Desk in front of Candidate
    const laptopGroup = new THREE.Group();
    laptopGroup.position.set(0.92, 0.955, 0.18);
    laptopGroup.rotation.y = -0.62;
    studioGroup.add(laptopGroup);

    const laptopBase = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(0.56, 0.02, 0.38)),
      titaniumMat,
    );
    laptopGroup.add(laptopBase);

    const laptopLid = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(0.56, 0.36, 0.018)),
      titaniumMat,
    );
    laptopLid.position.set(0, 0.175, -0.18);
    laptopLid.rotation.x = -0.22;
    laptopGroup.add(laptopLid);

    const laptopScreenTex = regTex(createLaptopScreenTexture(maxAnisotropy));
    const laptopScreen = new THREE.Mesh(
      regGeo(new THREE.PlaneGeometry(0.51, 0.31)),
      regMat(
        new THREE.MeshBasicMaterial({
          map: laptopScreenTex,
        }),
      ),
    );
    laptopScreen.position.set(0, 0.175, -0.169);
    laptopScreen.rotation.x = -0.22;
    laptopGroup.add(laptopScreen);

    // =========================================================================
    // 5. CURVED HOLOGRAPHIC INTERVIEW SCREEN (Central Hero Anchor)
    // =========================================================================
    const holoScreenGroup = new THREE.Group();
    holoScreenGroup.position.set(-0.08, 1.98, -0.22);
    studioGroup.add(holoScreenGroup);

    const mainHoloTex = regTex(createHologramMainTexture(maxAnisotropy));
    const screenGeo = regGeo(
      new THREE.CylinderGeometry(3.4, 3.4, 1.48, 36, 1, true, -0.34, 0.68),
    );
    // Flip horizontal UVs so text reads correctly from front
    const uvAttr = screenGeo.attributes.uv;
    for (let i = 0; i < uvAttr.count; i++) {
      uvAttr.setX(i, 1 - uvAttr.getX(i));
    }
    uvAttr.needsUpdate = true;

    const screenMesh = new THREE.Mesh(
      screenGeo,
      regMat(
        new THREE.MeshBasicMaterial({
          map: mainHoloTex,
          transparent: true,
          opacity: 0.94,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      ),
    );
    screenMesh.position.z = -3.15;
    screenMesh.rotation.y = Math.PI;
    screenMesh.renderOrder = 3;
    holoScreenGroup.add(screenMesh);

    // Top & Bottom Luminous Holographic Rails
    const railGeo = regGeo(
      new THREE.CylinderGeometry(3.41, 3.41, 0.025, 36, 1, true, -0.35, 0.7),
    );
    const topRail = new THREE.Mesh(railGeo, cyanEmissiveMat);
    topRail.position.set(0, 0.75, -3.15);
    topRail.rotation.y = Math.PI;
    holoScreenGroup.add(topRail);

    const bottomRail = new THREE.Mesh(railGeo, purpleEmissiveMat);
    bottomRail.position.set(0, -0.75, -3.15);
    bottomRail.rotation.y = Math.PI;
    holoScreenGroup.add(bottomRail);

    // =========================================================================
    // 6. ANIMATED 3D SOUND WAVES + CONCENTRIC ACOUSTIC RINGS
    // =========================================================================
    const soundWaveGroup = new THREE.Group();
    soundWaveGroup.position.set(-0.08, 1.12, 0.25);
    studioGroup.add(soundWaveGroup);

    const waveBars: THREE.Mesh[] = [];
    const barGeo = regGeo(new THREE.BoxGeometry(0.045, 0.22, 0.045));
    const barCount = 19;
    for (let i = 0; i < barCount; i++) {
      const mat = i % 2 === 0 ? cyanEmissiveMat : purpleEmissiveMat;
      const bar = new THREE.Mesh(barGeo, mat);
      const offset = (i - (barCount - 1) / 2) * 0.095;
      bar.position.set(offset, 0, Math.cos(offset * 1.1) * 0.14);
      soundWaveGroup.add(bar);
      waveBars.push(bar);
    }

    const acousticRings: THREE.Mesh[] = [];
    for (let r = 0; r < 2; r++) {
      const ring = new THREE.Mesh(
        regGeo(new THREE.TorusGeometry(0.55 + r * 0.24, 0.008, 10, 48)),
        regMat(
          new THREE.MeshBasicMaterial({
            color: r === 0 ? 0x22d3ee : 0x8b5cf6,
            transparent: true,
            opacity: 0.42 - r * 0.12,
          }),
        ),
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.set(0, 1.02 + r * 0.06, 0);
      studioGroup.add(ring);
      acousticRings.push(ring);
    }

    // =========================================================================
    // 7. FLOATING 3D HOLOGRAPHIC QUESTION & SKILL SCORE PANELS
    // =========================================================================
    const floatingPanels: { mesh: THREE.Mesh; baseY: number; phase: number }[] = [];
    const panelSpecs = [
      {
        kicker: 'SKILL SIGNAL · VERIFIED',
        title: 'Java & SQL · 86%',
        lines: ['Sandbox Execution: 100%', 'Confidence Weight: 0.85x'],
        accent: '#22D3EE',
        pos: [-2.15, 2.75, -0.85] as const,
        rotY: 0.34,
        phase: 0.2,
      },
      {
        kicker: 'ADAPTIVE FOLLOW-UP',
        title: 'Distributed Locks',
        lines: ['Probe: Lease fencing tokens', 'RAG Citations: 3 verified'],
        accent: '#A78BFA',
        pos: [2.15, 2.55, -0.75] as const,
        rotY: -0.36,
        phase: 2.1,
      },
    ];

    const panelGeo = regGeo(new THREE.PlaneGeometry(1.48, 0.82));
    panelSpecs.forEach((spec) => {
      const tex = regTex(
        createFloatingPanelTexture(spec.kicker, spec.title, spec.lines, spec.accent, maxAnisotropy),
      );
      const panelMesh = new THREE.Mesh(
        panelGeo,
        regMat(
          new THREE.MeshBasicMaterial({
            map: tex,
            transparent: true,
            opacity: 0.9,
            side: THREE.DoubleSide,
            depthWrite: false,
          }),
        ),
      );
      panelMesh.position.set(spec.pos[0], spec.pos[1], spec.pos[2]);
      panelMesh.rotation.y = spec.rotY;
      panelMesh.renderOrder = 4;
      studioGroup.add(panelMesh);
      floatingPanels.push({ mesh: panelMesh, baseY: spec.pos[1], phase: spec.phase });
    });

    // =========================================================================
    // 8. GLOWING AMBIENT PARTICLES (InstancedMesh, Zero-GC Update)
    // =========================================================================
    const particleCount = 84;
    const particleGeo = regGeo(new THREE.OctahedronGeometry(0.024, 0));
    const particleMat = regMat(
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.72,
      }),
    );
    const particles = new THREE.InstancedMesh(particleGeo, particleMat, particleCount);
    particles.frustumCulled = false;

    const pData = Array.from({ length: particleCount }, (_, i) => {
      const angle = (i / particleCount) * Math.PI * 2 + (i % 7) * 0.4;
      const radius = 1.6 + ((i * 37) % 100) / 36;
      const y = 0.25 + ((i * 53) % 100) / 32;
      const speed = 0.14 + ((i * 19) % 10) * 0.02;
      const scale = 0.65 + ((i * 29) % 10) * 0.08;
      return { angle, radius, y, speed, scale };
    });

    const colorA = new THREE.Color(0x22d3ee);
    const colorB = new THREE.Color(0x8b5cf6);
    const colorC = new THREE.Color(0x60a5fa);

    pData.forEach((p, i) => {
      _dummy.position.set(Math.cos(p.angle) * p.radius, p.y, Math.sin(p.angle) * p.radius);
      _dummy.scale.setScalar(p.scale);
      _dummy.updateMatrix();
      particles.setMatrixAt(i, _dummy.matrix);
      particles.setColorAt(i, i % 3 === 0 ? colorA : i % 3 === 1 ? colorB : colorC);
    });
    particles.instanceMatrix.needsUpdate = true;
    if (particles.instanceColor) particles.instanceColor.needsUpdate = true;
    particles.computeBoundingSphere();
    studioGroup.add(particles);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // =========================================================================
    // INTERACTIVE POINTER PARALLAX + SMOOTH ORBIT DRAG (Damped)
    // =========================================================================
    let isDragging = false;
    let prevPointerX = 0;
    let prevPointerY = 0;
    let targetYaw = 0;
    let targetPitch = 0;
    let currentYaw = 0;
    let currentPitch = 0;
    let hoverX = 0;
    let hoverY = 0;
    let lastResetVersion = resetTriggerRef.current;

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      prevPointerX = e.clientX;
      prevPointerY = e.clientY;
      canvas.style.cursor = 'grabbing';
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      hoverX = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2;
      hoverY = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2;
      if (isDragging) {
        const dx = e.clientX - prevPointerX;
        const dy = e.clientY - prevPointerY;
        prevPointerX = e.clientX;
        prevPointerY = e.clientY;
        targetYaw = THREE.MathUtils.clamp(targetYaw + dx * 0.0055, -0.62, 0.62);
        targetPitch = THREE.MathUtils.clamp(targetPitch + dy * 0.0032, -0.22, 0.28);
      }
    };

    const onPointerUp = () => {
      isDragging = false;
      canvas.style.cursor = 'grab';
    };

    const onPointerLeave = () => {
      isDragging = false;
      hoverX = 0;
      hoverY = 0;
      canvas.style.cursor = 'grab';
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointerleave', onPointerLeave);

    // ResizeObserver for crisp container responsiveness
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(200, Math.floor(entry.contentRect.width));
        const h = Math.max(240, Math.floor(entry.contentRect.height));
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    ro.observe(container);

    // Software WebGL GPU-fence pacing
    function afterDraw(cb: () => void) {
      if (disposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 8);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 8);
      } else {
        frameId = window.setTimeout(cb, 90);
      }
    }

    const clock = new THREE.Clock();
    let simTime = 0;

    function tick() {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.06);

      // Handle reset trigger
      if (resetTriggerRef.current !== lastResetVersion) {
        lastResetVersion = resetTriggerRef.current;
        targetYaw = 0;
        targetPitch = 0;
      }

      // Sync theme background/fog/stage smoothly without tearing down WebGL
      const isDark = themeRef.current === 'dark';
      _targetColor.setHex(isDark ? 0x070c1e : 0xf1edff);
      (scene.background as THREE.Color).lerp(_targetColor, Math.min(1, delta * 8));
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.copy(scene.background as THREE.Color);
      }
      _targetColor.setHex(isDark ? 0x0d152c : 0xe4dffd);
      stageMat.color.lerp(_targetColor, Math.min(1, delta * 8));

      if (!pausedRef.current) {
        simTime += delta;
      }

      // Smooth exponential damping for camera orbit / parallax
      const desiredYaw = targetYaw + hoverX * 0.14;
      const desiredPitch = targetPitch + hoverY * 0.06;
      currentYaw = THREE.MathUtils.damp(currentYaw, desiredYaw, 5.5, delta);
      currentPitch = THREE.MathUtils.damp(currentPitch, desiredPitch, 5.5, delta);

      studioGroup.rotation.y = currentYaw + Math.sin(simTime * 0.25) * 0.035;
      camera.position.y = THREE.MathUtils.damp(camera.position.y, 2.35 + currentPitch * 1.4, 5, delta);
      _vec3.set(0, 1.22, -0.1);
      camera.lookAt(_vec3);

      // Robot breathing + attentive head kinematics
      robotUpper.position.y = 1.08 + Math.sin(simTime * 1.8) * 0.018;
      robotHead.rotation.y = Math.sin(simTime * 0.7) * 0.14;
      robotHead.rotation.x = Math.sin(simTime * 1.1) * 0.05;
      chestCore.rotation.z = simTime * 0.6;

      // Holographic screen gentle levitation
      holoScreenGroup.position.y = 1.98 + Math.sin(simTime * 1.3) * 0.03;

      // Animated 3D Sound Wave Bars
      for (let i = 0; i < waveBars.length; i++) {
        const centerBias = 1 - Math.abs(i - (barCount - 1) / 2) / (barCount / 2);
        const wave =
          0.35 +
          (0.65 + 0.55 * centerBias) *
            Math.abs(Math.sin(simTime * 3.8 + i * 0.52) * Math.cos(simTime * 1.9 - i * 0.27));
        waveBars[i].scale.y = Math.max(0.28, wave * 1.85);
      }

      // Concentric Acoustic Rings subtle breathing
      acousticRings.forEach((ring, idx) => {
        const s = 1 + Math.sin(simTime * 2.2 - idx * 1.2) * 0.06;
        ring.scale.set(s, s, 1);
      });

      // Floating 3D Data Panels bobbing
      floatingPanels.forEach((fp) => {
        fp.mesh.position.y = fp.baseY + Math.sin(simTime * 1.2 + fp.phase) * 0.055;
      });

      // Ambient glowing particles orbital drift
      if (!pausedRef.current) {
        for (let i = 0; i < particleCount; i++) {
          const p = pData[i];
          const a = p.angle + simTime * p.speed * 0.35;
          const py = ((p.y + simTime * p.speed * 0.28) % 3.3) + 0.18;
          _dummy.position.set(Math.cos(a) * p.radius, py, Math.sin(a) * p.radius);
          _dummy.rotation.set(simTime * 0.5 + i, simTime * 0.3, 0);
          _dummy.scale.setScalar(p.scale);
          _dummy.updateMatrix();
          particles.setMatrixAt(i, _dummy.matrix);
        }
        particles.instanceMatrix.needsUpdate = true;
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro.disconnect();
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointerleave', onPointerLeave);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);

      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
      envRT.dispose();
      renderer.dispose();
    };
  }, [useFallback]);

  return (
    <div className="relative w-full h-[380px] sm:h-[440px] lg:h-[500px] rounded-3xl overflow-hidden border border-violet-200/80 dark:border-slate-700/80 shadow-2xl shadow-violet-950/15 dark:shadow-black/50 bg-[#F1EDFF] dark:bg-[#070C1E]">
      {useFallback ? (
        <StaticStudioFallback theme={theme} />
      ) : (
        <div
          ref={mountRef}
          className="w-full h-full"
          aria-label="Interactive 3D AI Interview Studio featuring a futuristic AI interviewer, holographic interview screen, candidate, and live sound waves"
        />
      )}

      {/* Compact Bottom-Center Interactive Dock (Solid rgba surface — zero backdrop-filter over WebGL) */}
      <div className="absolute bottom-3.5 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/92 dark:bg-[#0D1429]/92 border border-violet-200/90 dark:border-slate-700/90 shadow-md text-[11px] font-medium text-slate-700 dark:text-slate-200">
        {!useFallback && (
          <>
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg hover:bg-violet-100/80 dark:hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
              title={paused ? 'Resume 3D animation' : 'Pause 3D animation'}
            >
              {paused ? <Play className="w-3.5 h-3.5 text-violet-600 dark:text-cyan-400" /> : <Pause className="w-3.5 h-3.5 text-violet-600 dark:text-cyan-400" />}
              <span>{paused ? 'Resume' : 'Pause'}</span>
            </button>
            <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => {
                resetTriggerRef.current += 1;
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg hover:bg-violet-100/80 dark:hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
              title="Reset 3D camera angle"
            >
              <RotateCcw className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
              <span>Reset View</span>
            </button>
            <span className="text-slate-300 dark:text-slate-700 hidden sm:inline" aria-hidden="true">·</span>
          </>
        )}
        <button
          type="button"
          onClick={() => setUseFallback((f) => !f)}
          className="px-2.5 py-1 rounded-lg hover:bg-violet-100/80 dark:hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer text-slate-600 dark:text-slate-300"
        >
          {useFallback ? 'Enable 3D Studio' : reducedMotion ? 'Reduced Motion' : 'Lite View'}
        </button>
      </div>
    </div>
  );
}
