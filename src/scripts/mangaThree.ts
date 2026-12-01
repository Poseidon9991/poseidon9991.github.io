import * as THREE from 'three';

const PALETTE = {
  ink: 0x17181f,
  paper: 0xfcfbf8,
  paperWarm: 0xeae5d9,
  darkCard: 0x151926,
  crimson: 0xd63b2f,
  crimsonNeon: 0xf25c54,
  yellow: 0xe5a93c,
  cyan: 0x1b7f8e,
  cyanNeon: 0x47c1d6,
  green: 0x258565,
  wood: 0x8b5a2b,
  olive: 0x4b6043,
  khaki: 0xc2b280,
  steel: 0x959db5,
};

function makeToonGradient(): THREE.DataTexture {
  const shades = new Uint8Array([78, 178, 255]);
  const tex = new THREE.DataTexture(shades, shades.length, 1, THREE.RedFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

function addInkEdges(
  mesh: THREE.Mesh,
  edgeMat: THREE.LineBasicMaterial,
  threshold = 22
): THREE.LineSegments {
  const edges = new THREE.EdgesGeometry(mesh.geometry, threshold);
  const seg = new THREE.LineSegments(edges, edgeMat);
  mesh.add(seg);
  return seg;
}

/* ── Programming / Web-Dev Prop Painters ─────────────────────────────── */

// Voxel glyph patterns (3 × 5) — Minecraft-style code characters
const GLYPH_LT = ['..#', '.#.', '#..', '.#.', '..#'];
const GLYPH_GT = ['#..', '.#.', '..#', '.#.', '#..'];
const GLYPH_SLASH = ['..#', '..#', '.#.', '#..', '#..'];

function buildVoxelGlyph(
  rows: string[],
  cell: number,
  mat: THREE.Material,
  edgeMat: THREE.LineBasicMaterial
): THREE.Group {
  const g = new THREE.Group();
  const h = rows.length;
  const w = rows[0].length;
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      if (rows[r][c] !== '#') continue;
      const cube = new THREE.Mesh(new THREE.BoxGeometry(cell * 0.94, cell * 0.94, cell * 0.94), mat);
      cube.position.set((c - (w - 1) / 2) * cell, ((h - 1) / 2 - r) * cell, 0);
      addInkEdges(cube, edgeMat);
      g.add(cube);
    }
  }
  return g;
}

function makeTerminalTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 340;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#12141d';
  ctx.fillRect(0, 0, 512, 340);
  ctx.fillStyle = '#1e2233';
  ctx.fillRect(0, 0, 512, 40);
  ['#ff5f56', '#ffbd2e', '#27c93f'].forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(26 + i * 24, 20, 7, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.fillStyle = '#8b93ad';
  ctx.font = '700 15px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('reaksa@dev — zsh', 96, 25);

  const lines: Array<[string, string]> = [
    ['$ npm run dev', '#47c1d6'],
    ['  Next.js ready in 412ms', '#3cc496'],
    ['$ git push origin main', '#47c1d6'],
    ['  main -> main, 24 files', '#3cc496'],
    ['const order = await queue.sync()', '#f25c54'],
    ['if (offline) idb.persist(order)', '#f0be59'],
    ['// 0 duplicates · 200 OK', '#959db5'],
    ['$ █', '#fcfbf8'],
  ];
  ctx.font = '700 16px "Courier New", monospace';
  lines.forEach(([text, col], i) => {
    ctx.fillStyle = col;
    ctx.fillText(text, 18, 74 + i * 33);
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeBrowserTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 340;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#fcfbf7';
  ctx.fillRect(0, 0, 512, 340);

  // Chrome bar
  ctx.fillStyle = '#111116';
  ctx.fillRect(0, 0, 512, 44);
  ['#ff5f56', '#ffbd2e', '#27c93f'].forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(24 + i * 22, 22, 6.5, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.fillStyle = '#f2ebd9';
  ctx.fillRect(96, 10, 400, 24);
  ctx.fillStyle = '#111116';
  ctx.font = '700 13px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('https://hoengreaksa.vercel.app', 108, 27);

  // Hero skeleton block
  ctx.strokeStyle = '#d63b2f';
  ctx.lineWidth = 5;
  ctx.strokeRect(24, 62, 464, 108);
  ctx.fillStyle = 'rgba(214, 59, 47, 0.08)';
  ctx.fillRect(24, 62, 464, 108);
  ctx.fillStyle = '#17181f';
  ctx.fillRect(44, 84, 240, 18);
  ctx.fillRect(44, 112, 320, 11);
  ctx.fillRect(44, 132, 190, 11);
  ctx.fillStyle = '#d63b2f';
  ctx.fillRect(368, 92, 92, 56);

  // 3 column cards
  const cols = [
    ['#e5a93c', 24],
    ['#1b7f8e', 190],
    ['#d63b2f', 356],
  ] as const;
  cols.forEach(([col, x]) => {
    ctx.strokeStyle = col;
    ctx.lineWidth = 4;
    ctx.strokeRect(x, 188, 132, 96);
    ctx.fillStyle = '#111116';
    ctx.fillRect(x + 14, 204, 76, 10);
    ctx.fillRect(x + 14, 224, 104, 7);
    ctx.fillRect(x + 14, 238, 88, 7);
    ctx.fillStyle = col;
    ctx.fillRect(x + 14, 258, 44, 14);
  });

  // Footer bar
  ctx.fillStyle = '#111116';
  ctx.fillRect(24, 302, 464, 14);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeKeycapTexture(label: string, bg = '#FCFBF7', fg = '#111116'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = fg;
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 112, 112);
  ctx.fillStyle = fg;
  ctx.font = `900 ${label.length > 3 ? 30 : 40}px "Courier New", monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 64, 68);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function initMangaThreeWorld(): void {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) return;

  const worldCanvas = document.getElementById('threeWorldCanvas') as HTMLCanvasElement | null;
  if (worldCanvas) {
    try {
      mountScrollWorld(worldCanvas);
      document.documentElement.classList.add('three-ready');
    } catch {
      // Graceful fallback if WebGL is unavailable
    }
  }

}

/* ═══════════════════════════════════════════════════════════════════════════
 * 1. FULL-PAGE SCROLL-DRIVEN 3D CEL-SHADED MANGA WORLD (`#threeWorldCanvas`)
 * ═══════════════════════════════════════════════════════════════════════════ */
function mountScrollWorld(canvas: HTMLCanvasElement): void {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: false,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
  renderer.setSize(window.innerWidth, window.innerHeight);

  const isDark = () => document.documentElement.getAttribute('data-theme') === 'dark';

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.5, 90);
  camera.position.set(0, 0, 15.5);

  const ambient = new THREE.AmbientLight(0xffffff, 1.35);
  const keyLight = new THREE.DirectionalLight(0xfff8e7, 1.9);
  keyLight.position.set(8, 14, 12);
  const rimLight = new THREE.DirectionalLight(PALETTE.crimsonNeon, 0.8);
  rimLight.position.set(-10, -6, 6);
  scene.add(ambient, keyLight, rimLight);

  const grad = makeToonGradient();
  const edgeMat = new THREE.LineBasicMaterial({
    color: isDark() ? PALETTE.paper : PALETTE.ink,
    transparent: true,
    opacity: 0.85,
  });

  const toon = (color: number) =>
    new THREE.MeshToonMaterial({ color, gradientMap: grad });

  const matCrimson = toon(PALETTE.crimson);
  const matYellow = toon(PALETTE.yellow);
  const matPaper = toon(PALETTE.paperWarm);
  const matDark = toon(PALETTE.darkCard);
  const matCyan = toon(PALETTE.cyan);
  const matGreen = toon(PALETTE.green);

  interface PropAnchor {
    group: THREE.Group;
    baseX: number;
    baseY: number;
    baseZ: number;
    rx: number;
    ry: number;
    bobPhase: number;
  }
  const props: PropAnchor[] = [];

  const registerProp = (group: THREE.Group, x: number, y: number, z: number, rx = 0.25, ry = 0.4) => {
    group.position.set(x, y, z);
    scene.add(group);
    props.push({ group, baseX: x, baseY: y, baseZ: z, rx, ry, bobPhase: Math.random() * Math.PI * 2 });
  };

  // Prop 1 (Ch.01 Left): Voxel </> Code Brackets — the markup sigil
  {
    const g = new THREE.Group();
    const cell = 0.3;
    const lt = buildVoxelGlyph(GLYPH_LT, cell, matCrimson, edgeMat);
    lt.position.x = -1.05;
    const slash = buildVoxelGlyph(GLYPH_SLASH, cell, matDark, edgeMat);
    const gt = buildVoxelGlyph(GLYPH_GT, cell, matCrimson, edgeMat);
    gt.position.x = 1.05;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.05, 8, 32), matYellow);
    ring.rotation.x = Math.PI / 2.6;
    ring.position.z = -0.35;
    g.add(lt, slash, gt, ring);
    g.rotation.z = -0.16;
    registerProp(g, -7.8, 0.8, -1.5, 0.3, 0.55);
  }

  // Prop 2 (Ch.01 Right): Floating Dev Terminal Window — live zsh session
  {
    const g = new THREE.Group();
    const frame = new THREE.Mesh(new THREE.BoxGeometry(2.7, 1.86, 0.16), matDark);
    addInkEdges(frame, edgeMat);
    const screenTex = makeTerminalTexture();
    const screen = new THREE.Mesh(
      new THREE.BoxGeometry(2.5, 1.66, 0.05),
      new THREE.MeshToonMaterial({ map: screenTex, gradientMap: grad })
    );
    screen.position.z = 0.07;
    const halo = new THREE.Mesh(new THREE.TorusGeometry(1.72, 0.045, 8, 36), matCyan);
    halo.rotation.set(1.1, 0.3, 0);
    halo.position.z = -0.3;
    g.add(frame, screen, halo);
    registerProp(g, 7.9, -0.4, -1.8, 0.28, -0.48);
  }

  // Prop 3 (Ch.02–03 Left): Browser Window Wireframe — web layout skeleton
  {
    const g = new THREE.Group();
    const frame = new THREE.Mesh(new THREE.BoxGeometry(2.65, 1.82, 0.15), matPaper);
    addInkEdges(frame, edgeMat);
    const browserTex = makeBrowserTexture();
    const screen = new THREE.Mesh(
      new THREE.BoxGeometry(2.46, 1.64, 0.05),
      new THREE.MeshToonMaterial({ map: browserTex, gradientMap: grad })
    );
    screen.position.z = 0.07;
    // Cursor arrow chasing the layout
    const cursor = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.5, 4), matCrimson);
    cursor.rotation.z = -0.7;
    cursor.position.set(1.05, -0.62, 0.3);
    addInkEdges(cursor, edgeMat, 10);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.62, 0.045, 8, 34), matCyan);
    ring.rotation.set(1.2, -0.4, 0);
    ring.position.z = -0.32;
    g.add(frame, screen, cursor, ring);
    registerProp(g, -8.1, -9.5, -2.2, 0.5, 0.65);
  }

  // Prop 4 (Ch.03 Right): DaunPenh 3-Blade Server Monolith
  {
    const g = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.52, 1.25), i === 0 ? matCrimson : matDark);
      blade.position.y = (i - 1) * 0.72;
      addInkEdges(blade, edgeMat);
      const led = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.08), i === 1 ? matYellow : matGreen);
      led.position.set(0.62, (i - 1) * 0.72, 0.65);
      g.add(blade, led);
    }
    registerProp(g, 8.0, -11.2, -2.0, 0.22, -0.42);
  }

  // Prop 5 (Ch.04 Left): MySQL Database Core + Orbiting API Nodes
  {
    const g = new THREE.Group();
    const dbCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 1.5, 24), matCyan);
    addInkEdges(dbCyl, edgeMat);
    g.add(dbCyl);
    // Horizontal division bands — classic database icon silhouette
    [-0.28, 0.24].forEach((y) => {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.05, 8, 30), matDark);
      band.rotation.x = Math.PI / 2;
      band.position.y = y;
      g.add(band);
    });
    // Orbit ring + API satellite nodes
    const orbit = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.04, 8, 36), matYellow);
    orbit.rotation.set(1.25, 0.35, 0);
    g.add(orbit);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const node = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.3), i === 0 ? matCrimson : matYellow);
      node.position.set(Math.cos(a) * 1.5, Math.sin(a) * 0.62, Math.sin(a) * 0.9);
      node.rotation.set(0.6, 0.8, 0);
      addInkEdges(node, edgeMat);
      g.add(node);
    }
    registerProp(g, -7.9, -20.5, -1.8, 0.42, 0.52);
  }

  // Prop 6 (Ch.05 Right — GitHub): 3D Commit Graph Constellation
  {
    const g = new THREE.Group();
    const pts = [
      new THREE.Vector3(-0.8, 0.9, 0),
      new THREE.Vector3(0, 0.1, 0.3),
      new THREE.Vector3(0.85, -0.75, -0.2),
      new THREE.Vector3(-0.7, -0.7, 0.4),
    ];
    pts.forEach((p, idx) => {
      const node = new THREE.Mesh(
        new THREE.SphereGeometry(0.32, 14, 12),
        idx === 0 ? matYellow : idx === 1 ? matCrimson : matCyan
      );
      node.position.copy(p);
      addInkEdges(node, edgeMat, 35);
      g.add(node);
    });
    const beam1 = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.9, 6), matPaper);
    beam1.rotation.z = -0.78;
    addInkEdges(beam1, edgeMat);
    const beam2 = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.2, 6), matCrimson);
    beam2.position.set(-0.35, -0.3, 0.35);
    beam2.rotation.z = 0.72;
    g.add(beam1, beam2);
    registerProp(g, 8.1, -28.0, -2.2, 0.35, -0.5);
  }

  // Prop 7 (Ch.06–07 Left): Mechanical Keycap Cluster — ESC · CTRL · </>
  {
    const g = new THREE.Group();
    const keys: Array<{ label: string; x: number; y: number; z: number; rz: number; bg: string }> = [
      { label: 'ESC', x: -0.72, y: 0.55, z: 0.1, rz: -0.14, bg: '#E5A93C' },
      { label: 'CTRL', x: 0.55, y: 0.1, z: 0.42, rz: 0.1, bg: '#FCFBF8' },
      { label: '</>', x: -0.15, y: -0.62, z: -0.15, rz: 0.06, bg: '#D63B2F' },
    ];
    keys.forEach((k) => {
      const topTex = makeKeycapTexture(k.label, k.bg, k.bg === '#D63B2F' ? '#FCFBF8' : '#17181F');
      const topMat = new THREE.MeshToonMaterial({ map: topTex, gradientMap: grad });
      const cap = new THREE.Mesh(
        new THREE.BoxGeometry(1.02, 0.42, 1.02),
        [matPaper, matPaper, topMat, matDark, matPaper, matPaper]
      );
      addInkEdges(cap, edgeMat);
      cap.position.set(k.x, k.y, k.z);
      cap.rotation.z = k.rz;
      cap.rotation.x = -0.12;
      g.add(cap);
    });
    // Coiled cable ring behind the cluster
    const cable = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.05, 8, 34), matCrimson);
    cable.rotation.set(1.15, 0.25, 0);
    cable.position.z = -0.55;
    g.add(cable);
    registerProp(g, -7.7, -36.0, -1.8, 0.28, 0.48);
  }

  // Ambient 3D Manga Ink Shards along the whole scroll corridor
  const shardGeo = new THREE.OctahedronGeometry(0.22, 0);
  const shards: { mesh: THREE.Mesh; speed: number; spin: number }[] = [];
  for (let i = 0; i < 34; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const m = new THREE.Mesh(
      shardGeo,
      i % 3 === 0 ? matYellow : i % 3 === 1 ? matCrimson : matCyan
    );
    m.position.set(
      side * (5.6 + Math.random() * 4.8),
      2 - Math.random() * 42,
      -5.5 + Math.random() * 3.8
    );
    m.scale.setScalar(0.65 + Math.random() * 0.9);
    scene.add(m);
    shards.push({ mesh: m, speed: 0.4 + Math.random() * 0.8, spin: (Math.random() - 0.5) * 0.04 });
  }

  // Reactivity state
  let scrollRatio = 0;
  let maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  let targetCamY = 0;
  let curCamY = 0;
  let scrollVel = 0;
  let lastScrollY = window.scrollY;
  let mx = 0;
  let my = 0;
  let slashImpulse = 0;
  let lastActiveAt = performance.now();

  const updateBounds = () => {
    maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  };
  if ('ResizeObserver' in window) {
    new ResizeObserver(updateBounds).observe(document.body);
  }

  const syncScroll = () => {
    scrollRatio = Math.min(1, Math.max(0, window.scrollY / maxScroll));
    targetCamY = -scrollRatio * 37.5;
    const dy = window.scrollY - lastScrollY;
    lastScrollY = window.scrollY;
    scrollVel = Math.max(-2.2, Math.min(2.2, scrollVel + dy * 0.008));
    lastActiveAt = performance.now();
  };
  window.addEventListener('scroll', syncScroll, { passive: true });
  syncScroll();

  window.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType !== 'mouse') return;
      mx = (e.clientX / window.innerWidth - 0.5) * 2;
      my = (e.clientY / window.innerHeight - 0.5) * 2;
      lastActiveAt = performance.now();
    },
    { passive: true }
  );

  window.addEventListener('manga:slash', () => {
    slashImpulse = 1;
    lastActiveAt = performance.now();
  });

  const syncThemeColors = () => {
    const dark = isDark();
    edgeMat.color.setHex(dark ? PALETTE.paper : PALETTE.ink);
    matCrimson.color.setHex(dark ? PALETTE.crimsonNeon : PALETTE.crimson);
    matCyan.color.setHex(dark ? PALETTE.cyanNeon : PALETTE.cyan);
  };
  new MutationObserver(syncThemeColors).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
  });

  const onResize = () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    updateBounds();
    camera.aspect = w / h;
    camera.fov = w < 1280 ? 48 : 42;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);

    // Position 3D gutter props cleanly in the visible side margins for any desktop aspect ratio
    const halfVisibleX = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5)) * 17.2 * camera.aspect;
    const gutterX = Math.max(7.4, halfVisibleX * 0.78);
    for (let i = 0; i < props.length; i++) {
      const sign = props[i].baseX < 0 ? -1 : 1;
      props[i].group.position.x = sign * gutterX;
    }
    lastActiveAt = performance.now();
  };
  window.addEventListener('resize', onResize, { passive: true });
  onResize();

  const t0 = performance.now();
  let lastDraw = 0;
  const tick = (now: number) => {
    requestAnimationFrame(tick);
    if (document.hidden || document.body.classList.contains('covering')) return;
    if (window.innerWidth < 900) return;

    const active = Math.abs(targetCamY - curCamY) > 0.01 || Math.abs(scrollVel) > 0.02 || now - lastActiveAt < 700;
    const minInterval = active ? 15 : 32; // Full 60fps while scrolling/moving, 30fps gentle idle
    if (now - lastDraw < minInterval) return;
    lastDraw = now;

    const t = (now - t0) * 0.001;
    curCamY += (targetCamY - curCamY) * 0.1;
    scrollVel *= 0.88;
    slashImpulse *= 0.9;

    camera.position.y = curCamY + -my * 0.45;
    camera.position.x += (mx * 0.65 - camera.position.x) * 0.07;
    camera.rotation.z = scrollVel * 0.012 + slashImpulse * 0.035;

    const spinBoost = (active ? 1 : 0.7) + Math.abs(scrollVel) * 2.4 + slashImpulse * 4.5;

    for (let i = 0; i < props.length; i++) {
      const p = props[i];
      if (Math.abs(p.baseY - curCamY) > 15) continue;
      p.group.rotation.x += 0.0045 * p.rx * spinBoost;
      p.group.rotation.y += 0.0075 * p.ry * spinBoost;
      p.group.position.y = p.baseY + Math.sin(t * 1.5 + p.bobPhase) * 0.28;
    }

    for (let i = 0; i < shards.length; i++) {
      const s = shards[i];
      s.mesh.rotation.x += s.spin * spinBoost;
      s.mesh.rotation.y += s.spin * 1.3 * spinBoost;
      s.mesh.position.y += scrollVel * 0.02 * s.speed;
      if (s.mesh.position.y > 4) s.mesh.position.y = -40;
      if (s.mesh.position.y < -41) s.mesh.position.y = 3;
    }

    renderer.render(scene, camera);
  };
  requestAnimationFrame(tick);
}
