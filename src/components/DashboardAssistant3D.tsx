import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

interface DashboardAssistant3DProps {
  theme: 'light' | 'dark';
}

const _dummy = new THREE.Object3D();
const _targetColor = new THREE.Color();

function detectWebGL(): { supported: boolean; isSoftwareGl: boolean } {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return { supported: false, isSoftwareGl: true };
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return {
      supported: true,
      isSoftwareGl: /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu),
    };
  } catch {
    return { supported: false, isSoftwareGl: true };
  }
}

function StaticAssistantFallback({ theme }: { theme: 'light' | 'dark' }) {
  return (
    <div className="w-full h-full flex items-center justify-center">
      <svg
        viewBox="0 0 220 220"
        className="w-44 h-44"
        role="img"
        aria-label="INTERVIEWX AI Career Intelligence Assistant"
      >
        <defs>
          <linearGradient id="dashAiGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#7C3AED" />
            <stop offset="55%" stopColor="#3B82F6" />
            <stop offset="100%" stopColor="#06B6D4" />
          </linearGradient>
        </defs>
        <ellipse
          cx="110"
          cy="110"
          rx="86"
          ry="30"
          transform="rotate(-18 110 110)"
          fill="none"
          stroke="url(#dashAiGrad)"
          strokeWidth="2.5"
          strokeOpacity="0.65"
        />
        <ellipse
          cx="110"
          cy="110"
          rx="74"
          ry="24"
          transform="rotate(24 110 110)"
          fill="none"
          stroke="#22D3EE"
          strokeWidth="1.8"
          strokeOpacity="0.55"
        />
        <circle
          cx="110"
          cy="108"
          r="46"
          fill={theme === 'dark' ? '#131C35' : '#EEF2FF'}
          stroke="url(#dashAiGrad)"
          strokeWidth="2.5"
        />
        <rect x="78" y="94" width="64" height="24" rx="12" fill="#070C1E" stroke="#22D3EE" strokeWidth="1.8" />
        <line x1="92" y1="106" x2="128" y2="106" stroke="#22D3EE" strokeWidth="4" strokeLinecap="round" />
      </svg>
    </div>
  );
}

export function DashboardAssistant3D({ theme }: DashboardAssistant3DProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const themeRef = useRef<'light' | 'dark'>(theme);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setFallback(true);
      return;
    }

    if (fallback) return;
    const container = mountRef.current;
    if (!container) return;

    const { supported, isSoftwareGl } = detectWebGL();
    if (!supported) {
      setFallback(true);
      return;
    }

    let disposed = false;
    let frameId = 0;

    const scene = new THREE.Scene();
    const width = container.clientWidth || 240;
    const height = container.clientHeight || 220;
    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 30);
    camera.position.set(0, 0.35, 5.2);
    camera.lookAt(0, 0, 0);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setFallback(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.setClearColor(0x000000, 0);

    const canvas = renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    container.innerHTML = '';
    container.appendChild(canvas);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      if (!disposed) setFallback(true);
    };
    canvas.addEventListener('webglcontextlost', onContextLost, false);

    // Procedural Studio Reflections
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmrem.dispose();

    // 3-Point Warm/Cool Studio Lighting
    const hemi = new THREE.HemisphereLight(0xe0e7ff, 0x1e1b4b, 1.0);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff7ed, 1.75);
    key.position.set(4, 5, 5);
    scene.add(key);

    const rimPurple = new THREE.DirectionalLight(0x8b5cf6, 1.45);
    rimPurple.position.set(-4, 2.5, -3);
    scene.add(rimPurple);

    const cyanFill = new THREE.PointLight(0x22d3ee, 2.0, 10, 2);
    cyanFill.position.set(0, -1.2, 2.5);
    scene.add(cyanFill);

    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];
    const regGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      geometries.push(g);
      return g;
    };
    const regMat = <T extends THREE.Material>(m: T): T => {
      materials.push(m);
      return m;
    };

    const shellMat = regMat(
      new THREE.MeshPhysicalMaterial({
        color: themeRef.current === 'dark' ? 0xe2e8f0 : 0xf8fafc,
        metalness: 0.72,
        roughness: 0.2,
        clearcoat: 0.85,
        clearcoatRoughness: 0.12,
      }),
    );

    const chassisMat = regMat(
      new THREE.MeshStandardMaterial({
        color: 0x151d36,
        metalness: 0.45,
        roughness: 0.52,
      }),
    );

    const visorMat = regMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x050914,
        metalness: 0.22,
        roughness: 0.07,
        clearcoat: 1.0,
      }),
    );

    const cyanGlow = regMat(
      new THREE.MeshStandardMaterial({
        color: 0x22d3ee,
        emissive: 0x06b6d4,
        emissiveIntensity: 1.75,
        roughness: 0.2,
      }),
    );

    const purpleGlow = regMat(
      new THREE.MeshStandardMaterial({
        color: 0xa78bfa,
        emissive: 0x7c3aed,
        emissiveIntensity: 1.45,
        roughness: 0.24,
      }),
    );

    const root = new THREE.Group();
    scene.add(root);

    // Composite 7-part Futuristic AI Career Assistant Drone
    const headCore = new THREE.Group();
    root.add(headCore);

    // (1) Sculpted outer titanium head hull
    const cranium = new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.86, 36, 28)), shellMat);
    cranium.scale.set(1.06, 0.96, 0.98);
    headCore.add(cranium);

    // (2) Equatorial dark carbon seam band
    const seamBand = new THREE.Mesh(
      regGeo(new THREE.TorusGeometry(0.87, 0.045, 14, 48)),
      chassisMat,
    );
    seamBand.rotation.x = Math.PI / 2;
    headCore.add(seamBand);

    // (3) Recessed glossy obsidian visor
    const visor = new THREE.Mesh(
      regGeo(
        new THREE.SphereGeometry(
          0.83,
          32,
          24,
          -Math.PI * 0.36,
          Math.PI * 0.72,
          Math.PI * 0.31,
          Math.PI * 0.36,
        ),
      ),
      visorMat,
    );
    visor.position.set(0, 0.02, 0.14);
    headCore.add(visor);

    // (4) Dual glowing cyan optical sensor eyes + wave bridge
    const eyeGeo = regGeo(new THREE.CapsuleGeometry(0.055, 0.14, 8, 14));
    const leftEye = new THREE.Mesh(eyeGeo, cyanGlow);
    leftEye.rotation.z = Math.PI / 2;
    leftEye.position.set(-0.24, 0.03, 0.94);
    headCore.add(leftEye);

    const rightEye = new THREE.Mesh(eyeGeo, cyanGlow);
    rightEye.rotation.z = Math.PI / 2;
    rightEye.position.set(0.24, 0.03, 0.94);
    headCore.add(rightEye);

    // (5) Acoustic side pods
    [-1, 1].forEach((side) => {
      const pod = new THREE.Mesh(
        regGeo(new THREE.CylinderGeometry(0.18, 0.18, 0.12, 24)),
        chassisMat,
      );
      pod.rotation.z = Math.PI / 2;
      pod.position.set(side * 0.92, 0, 0);
      headCore.add(pod);

      const podRing = new THREE.Mesh(
        regGeo(new THREE.TorusGeometry(0.15, 0.02, 10, 28)),
        purpleGlow,
      );
      podRing.rotation.y = Math.PI / 2;
      podRing.position.set(side * 0.98, 0, 0);
      headCore.add(podRing);
    });

    // (6) Counter-rotating holographic gyro rings
    const outerGyro = new THREE.Mesh(
      regGeo(new THREE.TorusGeometry(1.42, 0.024, 14, 64)),
      purpleGlow,
    );
    outerGyro.rotation.set(1.15, 0.3, 0.25);
    root.add(outerGyro);

    const innerGyro = new THREE.Mesh(
      regGeo(new THREE.TorusGeometry(1.22, 0.018, 14, 64)),
      cyanGlow,
    );
    innerGyro.rotation.set(-0.95, 0.45, -0.2);
    root.add(innerGyro);

    // (7) Orbiting mini holographic skill shards
    const shardGeo = regGeo(new THREE.OctahedronGeometry(0.11, 0));
    const shards: Array<{ mesh: THREE.Mesh; radius: number; angle: number; speed: number; yOff: number }> = [];
    for (let i = 0; i < 4; i++) {
      const shard = new THREE.Mesh(shardGeo, i % 2 === 0 ? cyanGlow : purpleGlow);
      root.add(shard);
      shards.push({
        mesh: shard,
        radius: 1.52 + (i % 2) * 0.18,
        angle: (i * Math.PI) / 2,
        speed: 0.45 + i * 0.08,
        yOff: (i % 2 === 0 ? 0.32 : -0.28),
      });
    }

    // Subtle glowing particles (InstancedMesh)
    const particleCount = 34;
    const pGeo = regGeo(new THREE.OctahedronGeometry(0.028, 0));
    const pMat = regMat(
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.78 }),
    );
    const particles = new THREE.InstancedMesh(pGeo, pMat, particleCount);
    particles.frustumCulled = false;

    const pData = Array.from({ length: particleCount }, (_, i) => ({
      angle: (i / particleCount) * Math.PI * 2,
      radius: 1.25 + ((i * 23) % 10) * 0.09,
      y: ((i * 37) % 100) / 45 - 1.1,
      speed: 0.22 + ((i * 13) % 8) * 0.03,
      scale: 0.65 + ((i * 17) % 6) * 0.1,
    }));

    const cCyan = new THREE.Color(0x22d3ee);
    const cPurple = new THREE.Color(0x8b5cf6);
    pData.forEach((p, i) => {
      _dummy.position.set(Math.cos(p.angle) * p.radius, p.y, Math.sin(p.angle) * p.radius);
      _dummy.scale.setScalar(p.scale);
      _dummy.updateMatrix();
      particles.setMatrixAt(i, _dummy.matrix);
      particles.setColorAt(i, i % 2 === 0 ? cCyan : cPurple);
    });
    particles.instanceMatrix.needsUpdate = true;
    if (particles.instanceColor) particles.instanceColor.needsUpdate = true;
    particles.computeBoundingSphere();
    root.add(particles);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let hoverX = 0;
    let hoverY = 0;
    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      hoverX = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2;
      hoverY = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2;
    };
    const onPointerLeave = () => {
      hoverX = 0;
      hoverY = 0;
    };
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerleave', onPointerLeave);

    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(140, Math.floor(entry.contentRect.width));
        const h = Math.max(140, Math.floor(entry.contentRect.height));
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    ro.observe(container);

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
            frameId = window.setTimeout(cb, 85);
          }
        };
        frameId = window.setTimeout(poll, 8);
      } else {
        frameId = window.setTimeout(cb, 90);
      }
    }

    const clock = new THREE.Clock();
    let elapsed = 0;

    function tick() {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.06);
      elapsed += dt;

      _targetColor.setHex(themeRef.current === 'dark' ? 0xdbeafe : 0xf8fafc);
      shellMat.color.lerp(_targetColor, Math.min(1, dt * 6));

      headCore.position.y = Math.sin(elapsed * 2.0) * 0.08;
      headCore.rotation.y = THREE.MathUtils.damp(
        headCore.rotation.y,
        hoverX * 0.35 + Math.sin(elapsed * 0.8) * 0.15,
        5,
        dt,
      );
      headCore.rotation.x = THREE.MathUtils.damp(headCore.rotation.x, hoverY * 0.2, 5, dt);

      outerGyro.rotation.z += dt * 0.42;
      outerGyro.rotation.y += dt * 0.18;
      innerGyro.rotation.z -= dt * 0.55;
      innerGyro.rotation.x += dt * 0.22;

      shards.forEach((s) => {
        const a = s.angle + elapsed * s.speed;
        s.mesh.position.set(
          Math.cos(a) * s.radius,
          s.yOff + Math.sin(elapsed * 1.8 + s.angle) * 0.14,
          Math.sin(a) * s.radius * 0.72,
        );
        s.mesh.rotation.y = elapsed * 1.4;
        s.mesh.rotation.x = elapsed * 0.9;
      });

      for (let i = 0; i < particleCount; i++) {
        const p = pData[i];
        const a = p.angle + elapsed * p.speed;
        _dummy.position.set(
          Math.cos(a) * p.radius,
          p.y + Math.sin(elapsed * 1.4 + i) * 0.12,
          Math.sin(a) * p.radius,
        );
        _dummy.rotation.set(elapsed + i, elapsed * 0.6, 0);
        _dummy.scale.setScalar(p.scale);
        _dummy.updateMatrix();
        particles.setMatrixAt(i, _dummy.matrix);
      }
      particles.instanceMatrix.needsUpdate = true;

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
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerleave', onPointerLeave);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      envRT.dispose();
      renderer.dispose();
    };
  }, [fallback]);

  return (
    <div className="relative w-full h-[200px] sm:h-[225px] flex items-center justify-center">
      {fallback ? (
        <StaticAssistantFallback theme={theme} />
      ) : (
        <div
          ref={mountRef}
          className="w-full h-full"
          aria-label="3D AI Career Intelligence Assistant"
        />
      )}
    </div>
  );
}
