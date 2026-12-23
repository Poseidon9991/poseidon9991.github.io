import * as THREE from 'three';

export type SculptureMode = 'monolith' | 'lattice' | 'signal';

export interface HeroSculptureHandle {
  setMode: (mode: SculptureMode) => void;
  setTheme: (isDark: boolean) => void;
  triggerPulse: () => void;
  destroy: () => void;
}

interface Spark {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

function makeToonRamp(): THREE.DataTexture {
  const data = new Uint8Array([84, 172, 255]);
  const tex = new THREE.DataTexture(data, data.length, 1, THREE.RedFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

function makeEdges(geo: THREE.BufferGeometry, mat: THREE.LineBasicMaterial, threshold = 20): THREE.LineSegments {
  return new THREE.LineSegments(new THREE.EdgesGeometry(geo, threshold), mat);
}

export function initHeroSculpture(
  canvas: HTMLCanvasElement,
  viewport: HTMLElement,
  opts?: {
    onPulse?: () => void;
  }
): HeroSculptureHandle {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 40);
  camera.position.set(0, 0.2, 7.15);

  /* Lighting tailored for Tokyo Risograph cel-shading */
  const ambient = new THREE.AmbientLight(0xffffff, 0.95);
  scene.add(ambient);

  const keyLight = new THREE.DirectionalLight(0xfff4e0, 1.85);
  keyLight.position.set(4, 5, 6);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x4cc9de, 1.15);
  rimLight.position.set(-5, -2, -3);
  scene.add(rimLight);

  const fillLight = new THREE.PointLight(0xd63b2f, 1.2, 16);
  fillLight.position.set(-2.5, 2, 3.5);
  scene.add(fillLight);

  const toonRamp = makeToonRamp();

  /* Theme-reactive materials */
  const coreMat = new THREE.MeshToonMaterial({ color: 0xd63b2f, gradientMap: toonRamp });
  const ringGoldMat = new THREE.MeshToonMaterial({ color: 0xe5a93c, gradientMap: toonRamp });
  const ringTealMat = new THREE.MeshToonMaterial({ color: 0x1b7f8e, gradientMap: toonRamp });
  const satMat = new THREE.MeshToonMaterial({ color: 0xfcfbf8, gradientMap: toonRamp });
  const innerCoreMat = new THREE.MeshBasicMaterial({ color: 0x17181f, wireframe: true, transparent: true, opacity: 0.28 });
  const edgeMat = new THREE.LineBasicMaterial({ color: 0x17181f, transparent: true, opacity: 0.85 });
  const subtleEdgeMat = new THREE.LineBasicMaterial({ color: 0x17181f, transparent: true, opacity: 0.35 });
  const shockMat = new THREE.MeshBasicMaterial({
    color: 0xd63b2f,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
  });

  const root = new THREE.Group();
  scene.add(root);

  /* Mode 1: Monolith — faceted icosahedron core + crisp wireframe cage */
  const monolithGroup = new THREE.Group();
  const monoGeo = new THREE.IcosahedronGeometry(1.08, 0);
  const monoMesh = new THREE.Mesh(monoGeo, coreMat);
  monoMesh.add(makeEdges(monoGeo, edgeMat, 10));
  monolithGroup.add(monoMesh);

  const cageGeo = new THREE.DodecahedronGeometry(1.36, 0);
  const cageLines = new THREE.LineSegments(new THREE.EdgesGeometry(cageGeo, 10), subtleEdgeMat);
  monolithGroup.add(cageLines);
  root.add(monolithGroup);

  /* Mode 2: Lattice — sculpted torus knot */
  const latticeGroup = new THREE.Group();
  const knotGeo = new THREE.TorusKnotGeometry(0.86, 0.24, 96, 14, 2, 3);
  const knotMesh = new THREE.Mesh(knotGeo, ringTealMat);
  knotMesh.add(makeEdges(knotGeo, edgeMat, 28));
  latticeGroup.add(knotMesh);
  const knotCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), ringGoldMat);
  knotCore.add(makeEdges(knotCore.geometry, edgeMat, 12));
  latticeGroup.add(knotCore);
  latticeGroup.visible = false;
  latticeGroup.scale.setScalar(0.01);
  root.add(latticeGroup);

  /* Mode 3: Signal — stacked floating diamond prism & beacon rings */
  const signalGroup = new THREE.Group();
  const octGeo = new THREE.OctahedronGeometry(1.08, 0);
  const octMesh = new THREE.Mesh(octGeo, ringGoldMat);
  octMesh.scale.set(0.88, 1.24, 0.88);
  octMesh.add(makeEdges(octGeo, edgeMat, 12));
  signalGroup.add(octMesh);
  const innerWire = new THREE.Mesh(new THREE.IcosahedronGeometry(1.42, 1), innerCoreMat);
  signalGroup.add(innerWire);
  signalGroup.visible = false;
  signalGroup.scale.setScalar(0.01);
  root.add(signalGroup);

  /* Gyroscopic Orbit Rings (expand with scroll!) */
  const ringA = new THREE.Group();
  const torusAGeo = new THREE.TorusGeometry(1.88, 0.045, 10, 64);
  const torusAMesh = new THREE.Mesh(torusAGeo, ringGoldMat);
  torusAMesh.add(makeEdges(torusAGeo, edgeMat, 35));
  ringA.add(torusAMesh);
  ringA.rotation.set(Math.PI * 0.36, 0.2, 0);
  root.add(ringA);

  const ringB = new THREE.Group();
  const torusBGeo = new THREE.TorusGeometry(2.26, 0.035, 10, 64);
  const torusBMesh = new THREE.Mesh(torusBGeo, ringTealMat);
  torusBMesh.add(makeEdges(torusBGeo, edgeMat, 35));
  ringB.add(torusBMesh);
  ringB.rotation.set(-Math.PI * 0.28, 0.65, 0.25);
  root.add(ringB);

  /* Orbiting Dev Satellite Cubes (UI / API / DB / Mods) */
  const satellites: THREE.Mesh[] = [];
  const satGeo = new THREE.BoxGeometry(0.24, 0.24, 0.24);
  const satMats = [coreMat, ringGoldMat, ringTealMat, satMat];
  for (let i = 0; i < 4; i++) {
    const s = new THREE.Mesh(satGeo, satMats[i]);
    s.add(makeEdges(satGeo, edgeMat, 18));
    s.userData = { angle: (i * Math.PI) / 2, radius: i % 2 === 0 ? 1.88 : 2.26, ring: i % 2 === 0 ? ringA : ringB };
    (i % 2 === 0 ? ringA : ringB).add(s);
    satellites.push(s);
  }

  /* Ambient Data Dust inside the chamber */
  const dustCount = 42;
  const dustPositions = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    const r = 2.0 + Math.random() * 1.4;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    dustPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    dustPositions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
    dustPositions[i * 3 + 2] = r * Math.cos(phi);
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  const dustMat = new THREE.PointsMaterial({ color: 0x17181f, size: 0.055, transparent: true, opacity: 0.35 });
  const dust = new THREE.Points(dustGeo, dustMat);
  root.add(dust);

  /* Click Shockwave Ring */
  const shockGeo = new THREE.RingGeometry(0.95, 1.15, 48);
  const shockMesh = new THREE.Mesh(shockGeo, shockMat);
  shockMesh.rotation.x = Math.PI * 0.1;
  scene.add(shockMesh);

  /* Subtle Floor Shadow Disc */
  const shadowGeo = new THREE.CircleGeometry(1.55, 36);
  const shadowMat = new THREE.MeshBasicMaterial({ color: 0x17181f, transparent: true, opacity: 0.08 });
  const shadow = new THREE.Mesh(shadowGeo, shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -2.25;
  scene.add(shadow);

  /* Click Spark Burst Pool */
  const sparks: Spark[] = [];
  const sparkGeo = new THREE.OctahedronGeometry(0.085, 0);

  const spawnBurst = () => {
    const count = 20;
    const colors = [coreMat, ringGoldMat, ringTealMat];
    for (let i = 0; i < count; i++) {
      const mat = colors[i % colors.length];
      const m = new THREE.Mesh(sparkGeo, mat);
      const dir = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
      m.position.copy(dir).multiplyScalar(0.5);
      m.rotation.set(Math.random() * 6, Math.random() * 6, 0);
      scene.add(m);
      sparks.push({
        mesh: m,
        vel: dir.multiplyScalar(2.4 + Math.random() * 2.8),
        life: 0,
        maxLife: 0.65 + Math.random() * 0.35,
      });
    }
  };

  /* Theme Sync */
  const setTheme = (isDark: boolean) => {
    if (isDark) {
      coreMat.color.setHex(0xff6259);
      ringGoldMat.color.setHex(0xf2be5c);
      ringTealMat.color.setHex(0x4cc9de);
      satMat.color.setHex(0x1f2638);
      edgeMat.color.setHex(0xf3efe6);
      edgeMat.opacity = 0.72;
      subtleEdgeMat.color.setHex(0xf3efe6);
      subtleEdgeMat.opacity = 0.28;
      innerCoreMat.color.setHex(0x4cc9de);
      dustMat.color.setHex(0xf3efe6);
      dustMat.opacity = 0.42;
      shadowMat.color.setHex(0x4cc9de);
      shadowMat.opacity = 0.1;
      fillLight.color.setHex(0xff6259);
      ambient.intensity = 1.05;
    } else {
      coreMat.color.setHex(0xd63b2f);
      ringGoldMat.color.setHex(0xe5a93c);
      ringTealMat.color.setHex(0x1b7f8e);
      satMat.color.setHex(0xfcfbf8);
      edgeMat.color.setHex(0x17181f);
      edgeMat.opacity = 0.86;
      subtleEdgeMat.color.setHex(0x17181f);
      subtleEdgeMat.opacity = 0.35;
      innerCoreMat.color.setHex(0x17181f);
      dustMat.color.setHex(0x17181f);
      dustMat.opacity = 0.34;
      shadowMat.color.setHex(0x17181f);
      shadowMat.opacity = 0.08;
      fillLight.color.setHex(0xd63b2f);
      ambient.intensity = 0.95;
    }
  };

  setTheme(document.documentElement.getAttribute('data-theme') === 'dark');

  /* Interaction State */
  let mode: SculptureMode = 'monolith';
  const modeGroups: Record<SculptureMode, THREE.Group> = {
    monolith: monolithGroup,
    lattice: latticeGroup,
    signal: signalGroup,
  };

  let targetRotX = 0.22;
  let targetRotY = -0.35;
  let rotX = targetRotX;
  let rotY = targetRotY;
  let velX = 0;
  let velY = 0;
  let dragging = false;
  let dragDist = 0;
  let lastX = 0;
  let lastY = 0;
  let hoverX = 0;
  let hoverY = 0;
  let pulsePower = 0;
  let shockProgress = 1;
  let scrollFactor = 0;

  const triggerPulse = () => {
    pulsePower = 1;
    shockProgress = 0;
    shockMat.color.copy(coreMat.color);
    velY += 0.14;
    if (!reduced) spawnBurst();
    opts?.onPulse?.();
  };

  const setMode = (next: SculptureMode) => {
    if (next === mode) {
      triggerPulse();
      return;
    }
    mode = next;
    Object.entries(modeGroups).forEach(([key, g]) => {
      if (key === mode) g.visible = true;
    });
    pulsePower = Math.max(pulsePower, 0.7);
    velY += 0.09;
  };

  const onPointerDown = (e: PointerEvent) => {
    dragging = true;
    dragDist = 0;
    lastX = e.clientX;
    lastY = e.clientY;
    viewport.setPointerCapture?.(e.pointerId);
  };

  const onPointerMove = (e: PointerEvent) => {
    const rect = viewport.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      hoverX = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      hoverY = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    }
    if (!dragging) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    dragDist += Math.hypot(dx, dy);
    targetRotY += dx * 0.0085;
    targetRotX = Math.max(-1.0, Math.min(1.0, targetRotX + dy * 0.0075));
    velY = dx * 0.0022;
    velX = dy * 0.0016;
  };

  const onPointerUp = (e: PointerEvent) => {
    if (!dragging) return;
    dragging = false;
    viewport.releasePointerCapture?.(e.pointerId);
    if (dragDist < 7) {
      triggerPulse();
    }
  };

  const onPointerLeave = () => {
    hoverX = 0;
    hoverY = 0;
  };

  viewport.addEventListener('pointerdown', onPointerDown);
  viewport.addEventListener('pointermove', onPointerMove);
  viewport.addEventListener('pointerup', onPointerUp);
  viewport.addEventListener('pointercancel', onPointerUp);
  viewport.addEventListener('pointerleave', onPointerLeave);

  /* Scroll-reactive coupling */
  const updateScroll = () => {
    const vh = window.innerHeight || 1;
    scrollFactor = Math.min(1, Math.max(0, window.scrollY / (vh * 1.15)));
  };
  window.addEventListener('scroll', updateScroll, { passive: true });
  updateScroll();

  /* Sizing */
  const resize = () => {
    const w = Math.max(200, viewport.clientWidth);
    const h = Math.max(200, viewport.clientHeight);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(viewport);
  resize();

  /* Animation loop */
  let rafId = 0;
  let lastTime = performance.now();
  let visible = true;

  const io = new IntersectionObserver(
    entries => {
      visible = entries.some(entry => entry.isIntersecting);
    },
    { threshold: 0.02 }
  );
  io.observe(viewport);

  const renderFrame = (now: number) => {
    rafId = requestAnimationFrame(renderFrame);
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    if (!visible) return;

    const t = now * 0.001;

    /* Smooth spin & inertia */
    if (!dragging) {
      targetRotY += (reduced ? 0 : 0.22 * dt) + velY;
      targetRotX += velX;
      targetRotX = Math.max(-0.95, Math.min(0.95, targetRotX));
      velX *= 0.92;
      velY *= 0.93;
    }

    rotX += (targetRotX + hoverY * 0.22 + scrollFactor * 0.55 - rotX) * 0.1;
    rotY += (targetRotY + hoverX * 0.34 + scrollFactor * 1.8 - rotY) * 0.1;

    root.rotation.x = rotX;
    root.rotation.y = rotY;

    /* Floating bob + pulse scale */
    pulsePower = Math.max(0, pulsePower - dt * 2.2);
    const bob = reduced ? 0 : Math.sin(t * 1.55) * 0.11;
    root.position.y = bob + scrollFactor * 0.18;
    const pulseScale = 1 + Math.sin(pulsePower * Math.PI) * 0.14;
    root.scale.setScalar(pulseScale);

    /* Scroll explodes gyroscopic rings outward */
    const ringExpand = 1 + scrollFactor * 0.24 + pulsePower * 0.08;
    ringA.scale.setScalar(ringExpand);
    ringB.scale.setScalar(1 + scrollFactor * 0.32 + pulsePower * 0.11);
    ringA.rotation.z += dt * (reduced ? 0 : 0.32 + pulsePower * 1.4);
    ringB.rotation.z -= dt * (reduced ? 0 : 0.24 + pulsePower * 1.1);
    ringA.rotation.x = Math.PI * 0.36 + scrollFactor * 0.45;
    ringB.rotation.y = 0.65 - scrollFactor * 0.55;

    /* Satellites track their ring perimeter */
    satellites.forEach((s, idx) => {
      const a = (s.userData.angle as number) + t * (idx % 2 === 0 ? 0.9 : -0.75);
      const r = s.userData.radius as number;
      s.position.set(Math.cos(a) * r, Math.sin(a) * r, 0);
      s.rotation.x += dt * 1.2;
      s.rotation.y += dt * 0.9;
    });

    /* Morph transition between geometries */
    (Object.keys(modeGroups) as SculptureMode[]).forEach(key => {
      const g = modeGroups[key];
      const goal = key === mode ? 1 : 0;
      const cur = g.scale.x;
      const next = cur + (goal - cur) * 0.14;
      g.scale.setScalar(next);
      if (key !== mode && next < 0.03) g.visible = false;
    });

    cageLines.rotation.y -= dt * (reduced ? 0 : 0.26);
    knotCore.rotation.x += dt * (reduced ? 0 : 0.8);
    innerWire.rotation.y += dt * (reduced ? 0 : 0.32);
    dust.rotation.y += dt * (reduced ? 0 : 0.08);

    /* Shockwave ring animation */
    if (shockProgress < 1) {
      shockProgress = Math.min(1, shockProgress + dt * 1.9);
      const ease = 1 - Math.pow(1 - shockProgress, 3);
      shockMesh.scale.setScalar(0.9 + ease * 2.5);
      shockMat.opacity = (1 - shockProgress) * 0.75;
    } else {
      shockMat.opacity = 0;
    }

    /* Sparks decay */
    for (let i = sparks.length - 1; i >= 0; i--) {
      const sp = sparks[i];
      sp.life += dt;
      const p = sp.life / sp.maxLife;
      if (p >= 1) {
        scene.remove(sp.mesh);
        sparks.splice(i, 1);
        continue;
      }
      sp.mesh.position.addScaledVector(sp.vel, dt);
      sp.vel.multiplyScalar(0.94);
      sp.mesh.rotation.x += dt * 6;
      sp.mesh.rotation.y += dt * 5;
      sp.mesh.scale.setScalar(1 - p);
    }

    shadow.scale.setScalar(1 - bob * 0.65);
    camera.position.z = 7.15 - scrollFactor * 0.55;

    renderer.render(scene, camera);
  };

  rafId = requestAnimationFrame(renderFrame);

  const destroy = () => {
    cancelAnimationFrame(rafId);
    ro.disconnect();
    io.disconnect();
    window.removeEventListener('scroll', updateScroll);
    viewport.removeEventListener('pointerdown', onPointerDown);
    viewport.removeEventListener('pointermove', onPointerMove);
    viewport.removeEventListener('pointerup', onPointerUp);
    viewport.removeEventListener('pointercancel', onPointerUp);
    viewport.removeEventListener('pointerleave', onPointerLeave);
    sparks.forEach(s => scene.remove(s.mesh));
    sparks.length = 0;
    renderer.dispose();
  };

  return { setMode, setTheme, triggerPulse, destroy };
}
