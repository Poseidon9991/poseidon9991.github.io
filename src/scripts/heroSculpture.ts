import * as THREE from 'three';

export type PhotoStyle = 'color' | 'ink';

export interface HeroSculptureHandle {
  setPhotoStyle: (style: PhotoStyle) => void;
  flipCard: () => void;
  setTheme: (isDark: boolean) => void;
  updateStats: (stats: { repos?: number | string; downloads?: string }) => void;
  destroy: () => void;
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function makeRoundedSlabShape(w: number, h: number, r: number): THREE.Shape {
  const x = -w / 2;
  const y = -h / 2;
  const s = new THREE.Shape();
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

/** Soft radial ground shadow texture so the floating slab feels physically grounded */
function makeShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 64, 6, 128, 64, 118);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.34)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.14)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 128);
  return new THREE.CanvasTexture(c);
}

/** Subtle anisotropic diagonal specular reflection for the glass slab */
function makeSheenTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 512, 512);
  g.addColorStop(0.0, 'rgba(255,255,255,0)');
  g.addColorStop(0.36, 'rgba(255,255,255,0)');
  g.addColorStop(0.47, 'rgba(255,255,255,0.16)');
  g.addColorStop(0.53, 'rgba(255,255,255,0.06)');
  g.addColorStop(0.62, 'rgba(255,255,255,0)');
  g.addColorStop(1.0, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function initHeroSculpture(
  canvas: HTMLCanvasElement,
  viewport: HTMLElement,
  opts?: {
    onFlip?: (showingBack: boolean) => void;
  }
): HeroSculptureHandle {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 40);
  camera.position.set(0, 0.04, 7.2);

  /* Clean studio lighting — balanced soft key + cool rim so bevel edges gleam */
  const ambient = new THREE.AmbientLight(0xffffff, 1.55);
  scene.add(ambient);

  const keyLight = new THREE.DirectionalLight(0xfff8ee, 1.15);
  keyLight.position.set(3.5, 4.8, 6);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0xd6e6ff, 0.72);
  rimLight.position.set(-4.5, 1.5, -3.5);
  scene.add(rimLight);

  const warmEdge = new THREE.DirectionalLight(0xf2b591, 0.45);
  warmEdge.position.set(3, -3.5, -2.5);
  scene.add(warmEdge);

  /* State */
  let isDark = document.documentElement.getAttribute('data-theme') === 'dark';
  let photoStyle: PhotoStyle = 'color';
  let liveRepos = '14';
  let liveDownloads = '2,061+';
  let portraitImg: HTMLImageElement | null = null;

  /* High-DPI 3:4 card textures */
  const CW = 900;
  const CH = 1200;

  const frontCanvas = document.createElement('canvas');
  frontCanvas.width = CW;
  frontCanvas.height = CH;
  const frontCtx = frontCanvas.getContext('2d')!;
  const frontTex = new THREE.CanvasTexture(frontCanvas);
  frontTex.colorSpace = THREE.SRGBColorSpace;
  frontTex.anisotropy = 8;

  const backCanvas = document.createElement('canvas');
  backCanvas.width = CW;
  backCanvas.height = CH;
  const backCtx = backCanvas.getContext('2d')!;
  const backTex = new THREE.CanvasTexture(backCanvas);
  backTex.colorSpace = THREE.SRGBColorSpace;
  backTex.anisotropy = 8;

  const getPalette = () =>
    isDark
      ? {
          cardBg: '#121216',
          ink: '#f1efe9',
          muted: '#85858e',
          accent: '#ff5a4e',
          rule: 'rgba(241, 239, 233, 0.12)',
          edgeHex: 0x35353d,
          trimHex: 0xf1efe9,
        }
      : {
          cardBg: '#faf9f5',
          ink: '#111113',
          muted: '#686872',
          accent: '#c83328',
          rule: 'rgba(17, 17, 19, 0.12)',
          edgeHex: 0x222227,
          trimHex: 0x111113,
        };

  /* ── Front Face: Full-Bleed Fine-Art Portrait Slab ────────────── */
  const drawFrontTexture = () => {
    const p = getPalette();
    frontCtx.clearRect(0, 0, CW, CH);

    frontCtx.save();
    roundRectPath(frontCtx, 0, 0, CW, CH, 42);
    frontCtx.clip();

    /* Background fill while loading */
    const bg = frontCtx.createLinearGradient(0, 0, 0, CH);
    bg.addColorStop(0, isDark ? '#1e2433' : '#e6e0d4');
    bg.addColorStop(1, isDark ? '#11151f' : '#d2cab9');
    frontCtx.fillStyle = bg;
    frontCtx.fillRect(0, 0, CW, CH);

    /* Full-bleed edge-to-edge portrait photo */
    if (portraitImg && portraitImg.complete && portraitImg.naturalWidth > 0) {
      const iw = portraitImg.naturalWidth;
      const ih = portraitImg.naturalHeight;
      const scale = Math.max(CW / iw, CH / ih);
      const dw = iw * scale;
      const dh = ih * scale;
      const dx = (CW - dw) / 2;
      /* Frame hat + face cleanly in upper-middle third */
      const dy = (CH - dh) * 0.16;

      frontCtx.filter =
        photoStyle === 'ink'
          ? 'grayscale(100%) contrast(1.18) brightness(1.03)'
          : 'contrast(1.03) saturate(1.05)';
      frontCtx.drawImage(portraitImg, dx, dy, dw, dh);
      frontCtx.filter = 'none';

      /* Subtle fine-art vignette for editorial depth */
      if (photoStyle === 'ink') {
        const wash = frontCtx.createLinearGradient(0, 0, 0, CH);
        wash.addColorStop(0, 'rgba(20, 22, 28, 0.06)');
        wash.addColorStop(0.55, 'rgba(20, 22, 28, 0)');
        wash.addColorStop(1, 'rgba(18, 19, 25, 0.3)');
        frontCtx.fillStyle = wash;
        frontCtx.fillRect(0, 0, CW, CH);
      }
    }

    /* Smooth bottom scrim so caption sits effortlessly over the photo */
    const scrim = frontCtx.createLinearGradient(0, CH * 0.56, 0, CH);
    scrim.addColorStop(0, 'rgba(10, 12, 18, 0)');
    scrim.addColorStop(0.42, 'rgba(10, 12, 18, 0.5)');
    scrim.addColorStop(0.75, 'rgba(10, 12, 18, 0.86)');
    scrim.addColorStop(1, 'rgba(10, 12, 18, 0.96)');
    frontCtx.fillStyle = scrim;
    frontCtx.fillRect(0, CH * 0.56, CW, CH * 0.44);

    /* Minimal editorial caption — no sticker clutter */
    frontCtx.fillStyle = 'rgba(255, 255, 255, 0.84)';
    frontCtx.font = '700 23px "Spline Sans Mono", monospace';
    frontCtx.textAlign = 'left';
    frontCtx.textBaseline = 'alphabetic';
    frontCtx.fillText('PHNOM PENH · CAMBODIA', 56, CH - 150);

    frontCtx.fillStyle = '#ffffff';
    frontCtx.font = '900 64px "Archivo Variable", system-ui, sans-serif';
    frontCtx.fillText('Hoeng Reaksa', 54, CH - 84);

    frontCtx.fillStyle = 'rgba(255, 255, 255, 0.82)';
    frontCtx.font = '500 28px "Zen Kaku Gothic New", system-ui, sans-serif';
    frontCtx.fillText('Full-Stack Developer', 56, CH - 42);

    /* Subtle accent hairline dot bottom-right */
    frontCtx.fillStyle = p.accent;
    frontCtx.beginPath();
    frontCtx.arc(CW - 62, CH - 52, 9, 0, Math.PI * 2);
    frontCtx.fill();

    /* Ultra-crisp inner hairline border */
    frontCtx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    frontCtx.lineWidth = 4;
    roundRectPath(frontCtx, 2, 2, CW - 4, CH - 4, 40);
    frontCtx.stroke();

    frontCtx.restore();
    frontTex.needsUpdate = true;
  };

  /* ── Back Face: Clean Architectural Spec Card ─────────────────── */
  const drawBackTexture = () => {
    const p = getPalette();
    backCtx.clearRect(0, 0, CW, CH);

    backCtx.save();
    roundRectPath(backCtx, 0, 0, CW, CH, 42);
    backCtx.clip();

    backCtx.fillStyle = p.cardBg;
    backCtx.fillRect(0, 0, CW, CH);

    /* Hairline border */
    backCtx.strokeStyle = p.rule;
    backCtx.lineWidth = 4;
    roundRectPath(backCtx, 2, 2, CW - 4, CH - 4, 40);
    backCtx.stroke();

    /* Top index line */
    backCtx.fillStyle = p.accent;
    backCtx.font = '700 22px "Spline Sans Mono", monospace';
    backCtx.textAlign = 'left';
    backCtx.textBaseline = 'alphabetic';
    backCtx.fillText('INDEX · 01', 64, 96);

    backCtx.fillStyle = p.muted;
    backCtx.textAlign = 'right';
    backCtx.fillText('@Poseidon9991', CW - 64, 96);

    /* Name & current role */
    backCtx.fillStyle = p.ink;
    backCtx.textAlign = 'left';
    backCtx.font = '900 58px "Archivo Variable", system-ui, sans-serif';
    backCtx.fillText('Hoeng Reaksa', 64, 198);

    backCtx.fillStyle = p.muted;
    backCtx.font = '500 27px "Zen Kaku Gothic New", system-ui, sans-serif';
    backCtx.fillText('Software Developer · DaunPenh Data Center', 64, 244);

    /* Hairline divider */
    backCtx.fillStyle = p.rule;
    backCtx.fillRect(64, 294, CW - 128, 2);

    /* Short positioning statement */
    backCtx.fillStyle = p.ink;
    backCtx.font = '400 31px "Zen Kaku Gothic New", system-ui, sans-serif';
    backCtx.fillText('Offline-first field sales PWAs,', 64, 366);
    backCtx.fillText('Laravel & Go APIs, cloud migrations,', 64, 414);
    backCtx.fillText('and open-source Minecraft mods.', 64, 462);

    /* Hairline divider */
    backCtx.fillStyle = p.rule;
    backCtx.fillRect(64, 520, CW - 128, 2);

    /* Clean 3-column metrics (no boxes inside boxes) */
    const metrics = [
      { value: '2+ yrs', label: 'PRODUCTION' },
      { value: liveRepos, label: 'PUBLIC REPOS' },
      { value: liveDownloads, label: 'MOD DOWNLOADS' },
    ];
    const colW = (CW - 128) / 3;
    metrics.forEach((m, i) => {
      const mx = 64 + i * colW;
      backCtx.fillStyle = i === 2 ? p.accent : p.ink;
      backCtx.font = '900 46px "Archivo Variable", system-ui, sans-serif';
      backCtx.textAlign = 'left';
      backCtx.fillText(m.value, mx, 604);

      backCtx.fillStyle = p.muted;
      backCtx.font = '700 18px "Spline Sans Mono", monospace';
      backCtx.fillText(m.label, mx, 640);
    });

    /* Hairline divider */
    backCtx.fillStyle = p.rule;
    backCtx.fillRect(64, 694, CW - 128, 2);

    /* Clean stack rows */
    const rows: Array<[string, string]> = [
      ['FRONTEND', 'React · Next.js · Vue 3 · TypeScript'],
      ['BACKEND', 'Laravel · Rails · Go (Fiber) · Node'],
      ['DATA', 'PostgreSQL · MySQL · MariaDB · Redis'],
      ['MODDING', 'Java · Forge 1.20.1 · NeoForge 1.21'],
    ];
    rows.forEach(([k, v], i) => {
      const ry = 764 + i * 74;
      backCtx.fillStyle = p.muted;
      backCtx.font = '700 19px "Spline Sans Mono", monospace';
      backCtx.textAlign = 'left';
      backCtx.fillText(k, 64, ry);

      backCtx.fillStyle = p.ink;
      backCtx.font = '500 25px "Zen Kaku Gothic New", system-ui, sans-serif';
      backCtx.fillText(v, 224, ry);

      if (i < rows.length - 1) {
        backCtx.fillStyle = p.rule;
        backCtx.fillRect(64, ry + 26, CW - 128, 1.5);
      }
    });

    /* Bottom signature line */
    backCtx.fillStyle = p.muted;
    backCtx.font = '600 20px "Spline Sans Mono", monospace';
    backCtx.textAlign = 'left';
    backCtx.fillText('hongraksa097@gmail.com', 64, CH - 64);

    backCtx.fillStyle = p.accent;
    backCtx.textAlign = 'right';
    backCtx.fillText('UI → API → DB', CW - 64, CH - 64);

    backCtx.restore();
    backTex.needsUpdate = true;
  };

  /* ── Physical 3D Machined Card Slab ───────────────────────────── */
  const cardW = 2.95;
  const cardH = 3.93;
  const cardR = 0.19;
  const slabDepth = 0.11;

  const root = new THREE.Group();
  scene.add(root);

  const slabGeo = new THREE.ExtrudeGeometry(makeRoundedSlabShape(cardW, cardH, cardR), {
    depth: slabDepth,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.022,
    bevelSegments: 4,
    curveSegments: 24,
  });
  slabGeo.center();

  const sideMat = new THREE.MeshStandardMaterial({
    color: getPalette().edgeHex,
    roughness: 0.28,
    metalness: 0.55,
  });
  const slabMesh = new THREE.Mesh(slabGeo, sideMat);
  root.add(slabMesh);

  /* Crisp face planes seated cleanly onto the machined bezel */
  const faceShape = makeRoundedSlabShape(cardW - 0.02, cardH - 0.02, cardR - 0.01);
  const faceGeo = new THREE.ShapeGeometry(faceShape, 24);
  /* Normalize UVs to [0, 1] across exact card bounds */
  const posAttr = faceGeo.attributes.position;
  const uvArr = new Float32Array(posAttr.count * 2);
  for (let i = 0; i < posAttr.count; i++) {
    uvArr[i * 2] = (posAttr.getX(i) + (cardW - 0.02) / 2) / (cardW - 0.02);
    uvArr[i * 2 + 1] = (posAttr.getY(i) + (cardH - 0.02) / 2) / (cardH - 0.02);
  }
  faceGeo.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));

  const frontMat = new THREE.MeshStandardMaterial({
    map: frontTex,
    roughness: 0.34,
    metalness: 0.04,
  });
  const frontFace = new THREE.Mesh(faceGeo, frontMat);
  frontFace.position.z = slabDepth / 2 + 0.024;
  root.add(frontFace);

  const backMat = new THREE.MeshStandardMaterial({
    map: backTex,
    roughness: 0.42,
    metalness: 0.04,
  });
  const backFace = new THREE.Mesh(faceGeo, backMat);
  backFace.position.z = -(slabDepth / 2 + 0.024);
  backFace.rotation.y = Math.PI;
  root.add(backFace);

  /* Dynamic specular glass sheen plane (reacts to angle) */
  const sheenTex = makeSheenTexture();
  const sheenMat = new THREE.MeshBasicMaterial({
    map: sheenTex,
    transparent: true,
    opacity: 0.25,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sheenPlane = new THREE.Mesh(faceGeo, sheenMat);
  sheenPlane.position.z = slabDepth / 2 + 0.028;
  root.add(sheenPlane);

  const backSheenPlane = new THREE.Mesh(faceGeo, sheenMat);
  backSheenPlane.position.z = -(slabDepth / 2 + 0.028);
  backSheenPlane.rotation.y = Math.PI;
  root.add(backSheenPlane);

  /* Grounded soft contact shadow underneath floating slab */
  const shadowMat = new THREE.MeshBasicMaterial({
    map: makeShadowTexture(),
    transparent: true,
    opacity: isDark ? 0.55 : 0.72,
    depthWrite: false,
  });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.72), shadowMat);
  shadow.position.y = -2.28;
  scene.add(shadow);

  /* Initial draw + portrait image load */
  drawFrontTexture();
  drawBackTexture();

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.src = '/photo.jpg';
  img.onload = () => {
    portraitImg = img;
    drawFrontTexture();
  };

  /* Interaction state */
  let showingBack = false;
  let flipAngle = 0;
  let targetRotX = 0.03;
  let targetRotY = -0.14;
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
  let flipLift = 0;
  let scrollFactor = 0;

  const flipCard = () => {
    showingBack = !showingBack;
    flipAngle = showingBack ? Math.PI : 0;
    flipLift = 1;
    opts?.onFlip?.(showingBack);
  };

  const setPhotoStyle = (style: PhotoStyle) => {
    photoStyle = style;
    drawFrontTexture();
  };

  const setTheme = (nextDark: boolean) => {
    isDark = nextDark;
    const p = getPalette();
    sideMat.color.setHex(p.edgeHex);
    shadowMat.opacity = nextDark ? 0.55 : 0.72;
    ambient.intensity = nextDark ? 1.65 : 1.55;
    drawFrontTexture();
    drawBackTexture();
  };

  const updateStats = (stats: { repos?: number | string; downloads?: string }) => {
    if (stats.repos != null) liveRepos = String(stats.repos);
    if (stats.downloads) liveDownloads = stats.downloads;
    drawBackTexture();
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
    targetRotX = Math.max(-0.55, Math.min(0.55, targetRotX + dy * 0.006));
    velY = dx * 0.002;
    velX = dy * 0.0012;
  };

  const onPointerUp = (e: PointerEvent) => {
    if (!dragging) return;
    dragging = false;
    viewport.releasePointerCapture?.(e.pointerId);
    if (dragDist < 7) flipCard();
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

  const onScroll = () => {
    const vh = window.innerHeight || 1;
    scrollFactor = Math.min(1, Math.max(0, window.scrollY / (vh * 1.15)));
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  const resize = () => {
    const w = Math.max(220, viewport.clientWidth);
    const h = Math.max(260, viewport.clientHeight);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(viewport);
  resize();

  let rafId = 0;
  let lastT = performance.now();
  let visible = true;
  const io = new IntersectionObserver(
    entries => (visible = entries.some(e => e.isIntersecting)),
    { threshold: 0.02 }
  );
  io.observe(viewport);

  const render = (now: number) => {
    rafId = requestAnimationFrame(render);
    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;
    if (!visible) return;

    const t = now * 0.001;

    if (!dragging) {
      targetRotY += velY;
      targetRotX += velX;
      targetRotX = Math.max(-0.55, Math.min(0.55, targetRotX));
      velX *= 0.9;
      velY *= 0.92;
      /* Softly drift back toward angled portrait stance */
      targetRotY += (-0.14 - targetRotY) * 0.022;
      targetRotX += (0.03 - targetRotX) * 0.022;
    }

    const goalY = flipAngle + targetRotY + hoverX * 0.26 + scrollFactor * 0.42;
    const goalX = targetRotX + hoverY * 0.16 + scrollFactor * 0.1;

    rotX += (goalX - rotX) * 0.095;
    rotY += (goalY - rotY) * 0.095;
    root.rotation.x = rotX;
    root.rotation.y = rotY;

    /* Smooth flip lift + quiet floating hover */
    flipLift = Math.max(0, flipLift - dt * 2.4);
    const liftArc = Math.sin(flipLift * Math.PI) * 0.22;
    const bob = reduced ? 0 : Math.sin(t * 1.25) * 0.065;
    root.position.y = bob + liftArc + scrollFactor * 0.14;
    root.scale.setScalar(1 + liftArc * 0.14);

    /* Subtle dynamic shadow reacts to height & turn */
    const turnShrink = 0.72 + Math.abs(Math.cos(rotY)) * 0.28;
    shadow.scale.set((1 - bob * 0.8 - liftArc * 0.6) * turnShrink, 1, 1);
    shadow.position.x = Math.sin(rotY) * 0.08;

    /* Specular glass sheen follows viewing angle cleanly */
    const sheenAmt = 0.12 + Math.min(0.45, Math.abs(Math.sin(rotY + hoverX * 0.5)) * 0.52);
    sheenMat.opacity = sheenAmt;

    camera.position.z = 7.6 - scrollFactor * 0.35;
    renderer.render(scene, camera);
  };

  rafId = requestAnimationFrame(render);

  const destroy = () => {
    cancelAnimationFrame(rafId);
    ro.disconnect();
    io.disconnect();
    window.removeEventListener('scroll', onScroll);
    viewport.removeEventListener('pointerdown', onPointerDown);
    viewport.removeEventListener('pointermove', onPointerMove);
    viewport.removeEventListener('pointerup', onPointerUp);
    viewport.removeEventListener('pointercancel', onPointerUp);
    viewport.removeEventListener('pointerleave', onPointerLeave);
    renderer.dispose();
  };

  return { setPhotoStyle, flipCard, setTheme, updateStats, destroy };
}
