import * as THREE from 'three';

export type PhotoStyle = 'color' | 'ink';

export interface HeroSculptureHandle {
  setPhotoStyle: (style: PhotoStyle) => void;
  flipCard: () => void;
  setTheme: (isDark: boolean) => void;
  triggerPulse: () => void;
  updateStats: (stats: { repos?: number | string; downloads?: string }) => void;
  destroy: () => void;
}

interface Spark {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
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

function makeChipTexture(label: string, bg: string, fg: string, border: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bg;
  roundRectPath(ctx, 8, 8, 240, 112, 22);
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = border;
  ctx.stroke();

  ctx.fillStyle = fg;
  ctx.font = '800 52px "Spline Sans Mono", ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 128, 66);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function initHeroSculpture(
  canvas: HTMLCanvasElement,
  viewport: HTMLElement,
  opts?: {
    onFlip?: (showingBack: boolean) => void;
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
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 40);
  camera.position.set(0, 0.08, 7.95);

  /* Crisp studio lighting for tactile print slab */
  const ambient = new THREE.AmbientLight(0xffffff, 1.35);
  scene.add(ambient);

  const keyLight = new THREE.DirectionalLight(0xfff6e8, 1.15);
  keyLight.position.set(3.5, 4.5, 6.5);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x4cc9de, 0.75);
  rimLight.position.set(-4.5, -1.5, -4);
  scene.add(rimLight);

  /* Theme & style state */
  let isDark = document.documentElement.getAttribute('data-theme') === 'dark';
  let photoStyle: PhotoStyle = 'color';
  let liveRepos = '14';
  let liveDownloads = '2,061+';
  let portraitImg: HTMLImageElement | null = null;

  /* Canvas textures for Front & Back faces (high-DPI 720x960 = 3:4) */
  const CW = 720;
  const CH = 960;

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
          cardBg: '#171c2b',
          headerBg: '#1f2538',
          ink: '#f3efe6',
          muted: '#98a0b8',
          accent: '#ff6259',
          gold: '#f2be5c',
          teal: '#4cc9de',
          green: '#38ca98',
          rule: 'rgba(243,239,230,0.18)',
          sideHex: 0xff6259,
          edgeHex: 0xf3efe6,
        }
      : {
          cardBg: '#fcfbf8',
          headerBg: '#ece7dc',
          ink: '#17181f',
          muted: '#5b5e70',
          accent: '#d63b2f',
          gold: '#e5a93c',
          teal: '#1b7f8e',
          green: '#1f7a5c',
          rule: 'rgba(23,24,31,0.16)',
          sideHex: 0xd63b2f,
          edgeHex: 0x17181f,
        };

  const drawFrontTexture = () => {
    const p = getPalette();
    frontCtx.clearRect(0, 0, CW, CH);

    /* Card base */
    frontCtx.fillStyle = p.cardBg;
    roundRectPath(frontCtx, 0, 0, CW, CH, 38);
    frontCtx.fill();

    /* Outer ink border */
    frontCtx.lineWidth = 10;
    frontCtx.strokeStyle = p.ink;
    roundRectPath(frontCtx, 5, 5, CW - 10, CH - 10, 34);
    frontCtx.stroke();

    /* Subtle top header bar */
    frontCtx.save();
    roundRectPath(frontCtx, 10, 10, CW - 20, 74, 28);
    frontCtx.clip();
    frontCtx.fillStyle = p.headerBg;
    frontCtx.fillRect(0, 0, CW, 84);
    frontCtx.restore();

    frontCtx.beginPath();
    frontCtx.moveTo(10, 84);
    frontCtx.lineTo(CW - 10, 84);
    frontCtx.lineWidth = 4;
    frontCtx.strokeStyle = p.rule;
    frontCtx.stroke();

    /* Header red badge + live dot */
    frontCtx.fillStyle = p.accent;
    roundRectPath(frontCtx, 34, 26, 56, 40, 10);
    frontCtx.fill();
    frontCtx.fillStyle = '#ffffff';
    frontCtx.font = '900 22px "Archivo Variable", system-ui, sans-serif';
    frontCtx.textAlign = 'center';
    frontCtx.textBaseline = 'middle';
    frontCtx.fillText('HR', 62, 47);

    frontCtx.fillStyle = p.ink;
    frontCtx.font = '700 20px "Spline Sans Mono", monospace';
    frontCtx.textAlign = 'left';
    frontCtx.fillText('DEV · 01', 106, 47);

    /* Live indicator right side */
    frontCtx.beginPath();
    frontCtx.arc(CW - 108, 46, 8, 0, Math.PI * 2);
    frontCtx.fillStyle = p.green;
    frontCtx.fill();
    frontCtx.fillStyle = p.muted;
    frontCtx.font = '700 18px "Spline Sans Mono", monospace';
    frontCtx.textAlign = 'right';
    frontCtx.fillText('KH', CW - 38, 47);

    /* Photo window (rounded, framed) */
    const px = 40;
    const py = 112;
    const pw = CW - 80;
    const ph = 590;

    frontCtx.save();
    roundRectPath(frontCtx, px, py, pw, ph, 22);
    frontCtx.clip();

    /* Fallback backdrop before image loads */
    const bgGrad = frontCtx.createLinearGradient(px, py, px + pw, py + ph);
    bgGrad.addColorStop(0, isDark ? '#252d44' : '#ded8c9');
    bgGrad.addColorStop(1, isDark ? '#141824' : '#c9c1ae');
    frontCtx.fillStyle = bgGrad;
    frontCtx.fillRect(px, py, pw, ph);

    if (portraitImg && portraitImg.complete && portraitImg.naturalWidth > 0) {
      const iw = portraitImg.naturalWidth;
      const ih = portraitImg.naturalHeight;
      const scale = Math.max(pw / iw, ph / ih);
      const dw = iw * scale;
      const dh = ih * scale;
      const dx = px + (pw - dw) / 2;
      /* Slightly favor top so bucket hat & face sit cleanly centered */
      const dy = py + (ph - dh) * 0.22;

      frontCtx.filter =
        photoStyle === 'ink'
          ? 'grayscale(100%) contrast(1.22) brightness(1.04)'
          : 'contrast(1.04) saturate(1.06)';
      frontCtx.drawImage(portraitImg, dx, dy, dw, dh);
      frontCtx.filter = 'none';

      if (photoStyle === 'ink') {
        /* Subtle risograph vermilion halftone corner wash */
        const tint = frontCtx.createLinearGradient(px, py, px, py + ph);
        tint.addColorStop(0, 'rgba(214, 59, 47, 0.08)');
        tint.addColorStop(0.6, 'rgba(23, 24, 31, 0)');
        tint.addColorStop(1, 'rgba(23, 24, 31, 0.28)');
        frontCtx.fillStyle = tint;
        frontCtx.fillRect(px, py, pw, ph);

        /* Faint Ben-Day dots on bottom edge */
        frontCtx.fillStyle = 'rgba(23,24,31,0.16)';
        for (let dyDot = py + ph - 120; dyDot < py + ph; dyDot += 14) {
          for (let dxDot = px + 6; dxDot < px + pw; dxDot += 14) {
            const fade = (dyDot - (py + ph - 120)) / 120;
            frontCtx.beginPath();
            frontCtx.arc(dxDot, dyDot, 1.2 + fade * 2.2, 0, Math.PI * 2);
            frontCtx.fill();
          }
        }
      }
    } else {
      frontCtx.fillStyle = p.ink;
      frontCtx.font = '800 54px "Archivo Variable", system-ui, sans-serif';
      frontCtx.textAlign = 'center';
      frontCtx.fillText('HR', px + pw / 2, py + ph / 2);
    }

    /* Corner registration brackets */
    frontCtx.strokeStyle = p.gold;
    frontCtx.lineWidth = 5;
    const bl = 26;
    const pad = 18;
    // Top-left
    frontCtx.beginPath();
    frontCtx.moveTo(px + pad, py + pad + bl);
    frontCtx.lineTo(px + pad, py + pad);
    frontCtx.lineTo(px + pad + bl, py + pad);
    // Top-right
    frontCtx.moveTo(px + pw - pad - bl, py + pad);
    frontCtx.lineTo(px + pw - pad, py + pad);
    frontCtx.lineTo(px + pw - pad, py + pad + bl);
    // Bottom-left
    frontCtx.moveTo(px + pad, py + ph - pad - bl);
    frontCtx.lineTo(px + pad, py + ph - pad);
    frontCtx.lineTo(px + pad + bl, py + ph - pad);
    // Bottom-right
    frontCtx.moveTo(px + pw - pad - bl, py + ph - pad);
    frontCtx.lineTo(px + pw - pad, py + ph - pad);
    frontCtx.lineTo(px + pw - pad, py + ph - pad - bl);
    frontCtx.stroke();

    frontCtx.restore();

    /* Photo frame ink stroke */
    frontCtx.lineWidth = 5;
    frontCtx.strokeStyle = p.ink;
    roundRectPath(frontCtx, px, py, pw, ph, 22);
    frontCtx.stroke();

    /* Name & role footer */
    frontCtx.fillStyle = p.ink;
    frontCtx.textAlign = 'left';
    frontCtx.font = '900 48px "Archivo Variable", system-ui, sans-serif';
    frontCtx.fillText('HOENG REAKSA', 42, 766);

    frontCtx.fillStyle = p.muted;
    frontCtx.font = '700 24px "Nunito", system-ui, sans-serif';
    frontCtx.fillText('Full-Stack Developer · Phnom Penh', 42, 812);

    /* Bottom editorial accent strip */
    frontCtx.strokeStyle = p.rule;
    frontCtx.lineWidth = 3;
    frontCtx.beginPath();
    frontCtx.moveTo(42, 848);
    frontCtx.lineTo(CW - 42, 848);
    frontCtx.stroke();

    frontCtx.fillStyle = p.accent;
    roundRectPath(frontCtx, 42, 868, 224, 48, 12);
    frontCtx.fill();
    frontCtx.fillStyle = '#ffffff';
    frontCtx.font = '700 20px "Spline Sans Mono", monospace';
    frontCtx.textAlign = 'center';
    frontCtx.fillText('UI → API → DB', 154, 893);

    frontCtx.fillStyle = p.muted;
    frontCtx.font = '700 18px "Spline Sans Mono", monospace';
    frontCtx.textAlign = 'right';
    frontCtx.fillText('CLICK TO FLIP ↻', CW - 42, 893);

    frontTex.needsUpdate = true;
  };

  const drawBackTexture = () => {
    const p = getPalette();
    backCtx.clearRect(0, 0, CW, CH);

    backCtx.fillStyle = isDark ? '#121623' : '#f1ece0';
    roundRectPath(backCtx, 0, 0, CW, CH, 38);
    backCtx.fill();

    /* Subtle dot grid inside card back */
    backCtx.fillStyle = isDark ? 'rgba(243,239,230,0.06)' : 'rgba(23,24,31,0.06)';
    for (let y = 32; y < CH - 24; y += 26) {
      for (let x = 32; x < CW - 24; x += 26) {
        backCtx.beginPath();
        backCtx.arc(x, y, 1.8, 0, Math.PI * 2);
        backCtx.fill();
      }
    }

    backCtx.lineWidth = 10;
    backCtx.strokeStyle = p.accent;
    roundRectPath(backCtx, 5, 5, CW - 10, CH - 10, 34);
    backCtx.stroke();

    /* Top spec header */
    backCtx.fillStyle = p.accent;
    roundRectPath(backCtx, 40, 42, 232, 42, 10);
    backCtx.fill();
    backCtx.fillStyle = '#ffffff';
    backCtx.font = '700 19px "Spline Sans Mono", monospace';
    backCtx.textAlign = 'center';
    backCtx.textBaseline = 'middle';
    backCtx.fillText('SPEC SHEET // 01', 156, 63);

    backCtx.fillStyle = p.muted;
    backCtx.font = '700 19px "Spline Sans Mono", monospace';
    backCtx.textAlign = 'right';
    backCtx.fillText('@Poseidon9991', CW - 42, 63);

    /* Identity block */
    backCtx.fillStyle = p.ink;
    backCtx.textAlign = 'left';
    backCtx.font = '900 44px "Archivo Variable", system-ui, sans-serif';
    backCtx.fillText('HOENG REAKSA', 42, 146);
    backCtx.fillStyle = p.muted;
    backCtx.font = '700 22px "Nunito", system-ui, sans-serif';
    backCtx.fillText('DaunPenh Data Center · Phnom Penh, KH', 42, 186);

    /* Code snippet card */
    backCtx.fillStyle = '#12151e';
    roundRectPath(backCtx, 42, 224, CW - 84, 178, 18);
    backCtx.fill();

    backCtx.fillStyle = '#ff5f56';
    backCtx.beginPath();
    backCtx.arc(70, 254, 7, 0, Math.PI * 2);
    backCtx.fill();
    backCtx.fillStyle = '#ffbd2e';
    backCtx.beginPath();
    backCtx.arc(94, 254, 7, 0, Math.PI * 2);
    backCtx.fill();
    backCtx.fillStyle = '#27c93f';
    backCtx.beginPath();
    backCtx.arc(118, 254, 7, 0, Math.PI * 2);
    backCtx.fill();

    backCtx.font = '600 20px "Spline Sans Mono", monospace';
    backCtx.fillStyle = '#8c95ae';
    backCtx.textAlign = 'right';
    backCtx.fillText('reaksa.profile.ts', CW - 68, 256);

    backCtx.textAlign = 'left';
    backCtx.fillStyle = '#ff6259';
    backCtx.fillText('const ', 68, 304);
    backCtx.fillStyle = '#f3efe6';
    backCtx.fillText('dev = {', 142, 304);
    backCtx.fillStyle = '#4cc9de';
    backCtx.fillText('  core:', 68, 338);
    backCtx.fillStyle = '#f2be5c';
    backCtx.fillText(' "Next.js · Laravel · Go",', 152, 338);
    backCtx.fillStyle = '#4cc9de';
    backCtx.fillText('  sync:', 68, 372);
    backCtx.fillStyle = '#38ca98';
    backCtx.fillText(' "Offline-first PWA" };', 152, 372);

    /* Three stat tiles */
    const tiles = [
      { label: 'EXPERIENCE', val: '2+ yrs' },
      { label: 'GITHUB', val: `${liveRepos} repos` },
      { label: 'MODS', val: liveDownloads },
    ];
    const tw = (CW - 84 - 28) / 3;
    tiles.forEach((t, idx) => {
      const tx = 42 + idx * (tw + 14);
      backCtx.fillStyle = p.cardBg;
      roundRectPath(backCtx, tx, 434, tw, 118, 16);
      backCtx.fill();
      backCtx.lineWidth = 3;
      backCtx.strokeStyle = p.rule;
      backCtx.stroke();

      backCtx.fillStyle = idx === 2 ? p.accent : p.ink;
      backCtx.textAlign = 'center';
      backCtx.font = '900 32px "Archivo Variable", system-ui, sans-serif';
      backCtx.fillText(t.val, tx + tw / 2, 486);

      backCtx.fillStyle = p.muted;
      backCtx.font = '700 14px "Spline Sans Mono", monospace';
      backCtx.fillText(t.label, tx + tw / 2, 524);
    });

    /* Capability bars */
    const bars: Array<[string, number, string]> = [
      ['OFFLINE PWA', 0.96, p.accent],
      ['LARAVEL / GO API', 0.92, p.teal],
      ['REACT / VUE UI', 0.94, p.gold],
      ['JAVA FORGE MODS', 0.88, p.green],
    ];
    bars.forEach(([name, pct, col], i) => {
      const by = 602 + i * 58;
      backCtx.fillStyle = p.ink;
      backCtx.textAlign = 'left';
      backCtx.font = '700 18px "Spline Sans Mono", monospace';
      backCtx.fillText(name, 42, by);

      backCtx.fillStyle = p.muted;
      backCtx.textAlign = 'right';
      backCtx.fillText(`${Math.round(pct * 100)}%`, CW - 42, by);

      backCtx.fillStyle = isDark ? 'rgba(255,255,255,0.1)' : 'rgba(23,24,31,0.1)';
      roundRectPath(backCtx, 42, by + 16, CW - 84, 14, 7);
      backCtx.fill();

      backCtx.fillStyle = col;
      roundRectPath(backCtx, 42, by + 16, (CW - 84) * pct, 14, 7);
      backCtx.fill();
    });

    /* Footer */
    backCtx.fillStyle = p.rule;
    backCtx.fillRect(42, 854, CW - 84, 2);

    backCtx.fillStyle = p.ink;
    backCtx.textAlign = 'left';
    backCtx.font = '700 19px "Spline Sans Mono", monospace';
    backCtx.fillText('PASSIVE: ZERO-DUPLICATE SYNC', 42, 894);

    backCtx.fillStyle = p.accent;
    backCtx.textAlign = 'right';
    backCtx.fillText('FLIP ↻', CW - 42, 894);

    backTex.needsUpdate = true;
  };

  /* Build the 3D Card Slab */
  const cardW = 2.86;
  const cardH = 3.82;
  const cardR = 0.2;
  const slabDepth = 0.14;

  const root = new THREE.Group();
  scene.add(root);

  const slabGeo = new THREE.ExtrudeGeometry(makeRoundedSlabShape(cardW, cardH, cardR), {
    depth: slabDepth,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.025,
    bevelSegments: 3,
    curveSegments: 16,
  });
  slabGeo.center();

  const sideMat = new THREE.MeshStandardMaterial({
    color: getPalette().sideHex,
    roughness: 0.42,
    metalness: 0.12,
  });
  const slabMesh = new THREE.Mesh(slabGeo, sideMat);
  root.add(slabMesh);

  /* Crisp ink rim edge */
  const slabEdgeMat = new THREE.LineBasicMaterial({
    color: getPalette().edgeHex,
    transparent: true,
    opacity: 0.55,
  });
  slabMesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(slabGeo, 28), slabEdgeMat));

  /* Front & back face planes seated cleanly onto the slab */
  const faceGeo = new THREE.PlaneGeometry(cardW, cardH);
  const frontMat = new THREE.MeshStandardMaterial({
    map: frontTex,
    roughness: 0.36,
    metalness: 0.05,
  });
  const frontFace = new THREE.Mesh(faceGeo, frontMat);
  frontFace.position.z = slabDepth / 2 + 0.028;
  root.add(frontFace);

  const backMat = new THREE.MeshStandardMaterial({
    map: backTex,
    roughness: 0.38,
    metalness: 0.05,
  });
  const backFace = new THREE.Mesh(faceGeo, backMat);
  backFace.position.z = -(slabDepth / 2 + 0.028);
  backFace.rotation.y = Math.PI;
  root.add(backFace);

  /* Subtle diagonal foil sheen overlay */
  const sheenCanvas = document.createElement('canvas');
  sheenCanvas.width = 256;
  sheenCanvas.height = 256;
  const sctx = sheenCanvas.getContext('2d')!;
  const sg = sctx.createLinearGradient(0, 0, 256, 256);
  sg.addColorStop(0.0, 'rgba(255,255,255,0)');
  sg.addColorStop(0.42, 'rgba(255,255,255,0)');
  sg.addColorStop(0.5, 'rgba(255,255,255,0.22)');
  sg.addColorStop(0.58, 'rgba(255,255,255,0)');
  sg.addColorStop(1.0, 'rgba(255,255,255,0)');
  sctx.fillStyle = sg;
  sctx.fillRect(0, 0, 256, 256);
  const sheenTex = new THREE.CanvasTexture(sheenCanvas);
  const sheenMat = new THREE.MeshBasicMaterial({
    map: sheenTex,
    transparent: true,
    opacity: 0.45,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sheenPlane = new THREE.Mesh(new THREE.PlaneGeometry(cardW * 0.96, cardH * 0.96), sheenMat);
  sheenPlane.position.z = slabDepth / 2 + 0.032;
  root.add(sheenPlane);

  /* Floating Parallax Dev Chips around the slab outer corners */
  const chipSpecs: Array<{ label: string; pos: [number, number, number]; bg: string; fg: string }> = [
    { label: '</>', pos: [-1.58, 1.32, 0.36], bg: '#fcfbf8', fg: '#d63b2f' },
    { label: 'API', pos: [1.62, 0.85, -0.22], bg: '#e5a93c', fg: '#17181f' },
    { label: 'DB', pos: [1.54, -1.22, 0.42], bg: '#1b7f8e', fg: '#ffffff' },
  ];
  const chips: THREE.Group[] = [];
  const chipGeo = new THREE.BoxGeometry(0.76, 0.38, 0.08);
  chipSpecs.forEach((spec, idx) => {
    const g = new THREE.Group();
    const tex = makeChipTexture(spec.label, spec.bg, spec.fg, '#17181f');
    const faceM = new THREE.MeshBasicMaterial({ map: tex });
    const trimM = new THREE.MeshStandardMaterial({ color: 0x17181f, roughness: 0.5 });
    const mesh = new THREE.Mesh(chipGeo, [trimM, trimM, trimM, trimM, faceM, faceM]);
    g.add(mesh);
    g.position.set(...spec.pos);
    g.rotation.set(0, idx === 1 ? -0.22 : 0.16, idx === 0 ? -0.14 : 0.1);
    g.userData = { basePos: new THREE.Vector3(...spec.pos), phase: idx * 2.1 };
    root.add(g);
    chips.push(g);
  });

  /* Subtle ambient particles behind/around card */
  const dustCount = 28;
  const dustPos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustPos[i * 3] = (Math.random() - 0.5) * 5.2;
    dustPos[i * 3 + 1] = (Math.random() - 0.5) * 4.8;
    dustPos[i * 3 + 2] = -1.2 + Math.random() * 2.0;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.PointsMaterial({ color: 0x17181f, size: 0.05, transparent: true, opacity: 0.25 });
  const dust = new THREE.Points(dustGeo, dustMat);
  scene.add(dust);

  /* Click/Flip Shockwave Ring */
  const shockMat = new THREE.MeshBasicMaterial({
    color: getPalette().sideHex,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
  });
  const shockMesh = new THREE.Mesh(new THREE.RingGeometry(1.5, 1.72, 48), shockMat);
  scene.add(shockMesh);

  /* Floor contact shadow disc */
  const shadowMat = new THREE.MeshBasicMaterial({ color: 0x17181f, transparent: true, opacity: 0.1 });
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(1.45, 36), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(1.15, 0.35, 1);
  shadow.position.y = -2.35;
  scene.add(shadow);

  /* Spark burst pool */
  const sparks: Spark[] = [];
  const sparkGeo = new THREE.OctahedronGeometry(0.08, 0);
  const spawnBurst = () => {
    const p = getPalette();
    const mats = [
      new THREE.MeshBasicMaterial({ color: p.accent }),
      new THREE.MeshBasicMaterial({ color: p.gold }),
      new THREE.MeshBasicMaterial({ color: p.teal }),
    ];
    for (let i = 0; i < 16; i++) {
      const m = new THREE.Mesh(sparkGeo, mats[i % mats.length]);
      const dir = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, (Math.random() - 0.5) * 0.6).normalize();
      m.position.copy(dir).multiplyScalar(0.8);
      scene.add(m);
      sparks.push({
        mesh: m,
        vel: dir.multiplyScalar(2.6 + Math.random() * 2.4),
        life: 0,
        maxLife: 0.55 + Math.random() * 0.3,
      });
    }
  };

  /* Initial draw + load /photo.jpg */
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
  let targetRotX = 0.04;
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
  let shockProgress = 1;
  let scrollFactor = 0;

  const triggerPulse = () => {
    shockProgress = 0;
    shockMat.color.setHex(getPalette().sideHex);
    if (!reduced) spawnBurst();
    opts?.onPulse?.();
  };

  const flipCard = () => {
    showingBack = !showingBack;
    flipAngle = showingBack ? Math.PI : 0;
    triggerPulse();
    opts?.onFlip?.(showingBack);
  };

  const setPhotoStyle = (style: PhotoStyle) => {
    photoStyle = style;
    drawFrontTexture();
    triggerPulse();
  };

  const setTheme = (nextDark: boolean) => {
    isDark = nextDark;
    const p = getPalette();
    sideMat.color.setHex(p.sideHex);
    slabEdgeMat.color.setHex(p.edgeHex);
    dustMat.color.setHex(nextDark ? 0xf3efe6 : 0x17181f);
    dustMat.opacity = nextDark ? 0.34 : 0.24;
    shadowMat.color.setHex(nextDark ? 0x4cc9de : 0x17181f);
    shadowMat.opacity = nextDark ? 0.14 : 0.1;
    ambient.intensity = nextDark ? 1.45 : 1.35;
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
    targetRotY += dx * 0.009;
    targetRotX = Math.max(-0.65, Math.min(0.65, targetRotX + dy * 0.0065));
    velY = dx * 0.0022;
    velX = dy * 0.0014;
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
    scrollFactor = Math.min(1, Math.max(0, window.scrollY / (vh * 1.1)));
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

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

  let rafId = 0;
  let lastT = performance.now();
  let visible = true;
  const io = new IntersectionObserver(entries => (visible = entries.some(e => e.isIntersecting)), { threshold: 0.02 });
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
      targetRotX = Math.max(-0.6, Math.min(0.6, targetRotX));
      velX *= 0.9;
      velY *= 0.92;
      /* Gently settle back toward angled showcase pose when idle */
      targetRotY += (-0.14 - targetRotY) * 0.02;
      targetRotX += (0.04 - targetRotX) * 0.02;
    }

    const goalY = flipAngle + targetRotY + hoverX * 0.28 + scrollFactor * 0.55;
    const goalX = targetRotX + hoverY * 0.18 + scrollFactor * 0.18;

    rotX += (goalX - rotX) * 0.1;
    rotY += (goalY - rotY) * 0.1;
    root.rotation.x = rotX;
    root.rotation.y = rotY;

    /* Gentle levitation */
    const bob = reduced ? 0 : Math.sin(t * 1.45) * 0.09;
    root.position.y = bob + scrollFactor * 0.16;

    /* Floating corner chips spread subtly on scroll */
    chips.forEach(c => {
      const base = c.userData.basePos as THREE.Vector3;
      const phase = c.userData.phase as number;
      const spread = 1 + scrollFactor * 0.22;
      c.position.x = base.x * spread;
      c.position.y = base.y * (1 + scrollFactor * 0.12) + (reduced ? 0 : Math.sin(t * 1.6 + phase) * 0.08);
      c.position.z = base.z + scrollFactor * 0.35;
    });

    /* Subtle sheen responds to viewing angle */
    sheenMat.opacity = Math.max(0.08, Math.min(0.55, 0.22 + Math.abs(Math.sin(rotY)) * 0.42));

    dust.rotation.y += dt * (reduced ? 0 : 0.06);

    /* Shockwave ring */
    if (shockProgress < 1) {
      shockProgress = Math.min(1, shockProgress + dt * 2.1);
      const ease = 1 - Math.pow(1 - shockProgress, 3);
      shockMesh.scale.setScalar(0.85 + ease * 1.65);
      shockMat.opacity = (1 - shockProgress) * 0.72;
    } else {
      shockMat.opacity = 0;
    }

    /* Sparks */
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
      sp.vel.multiplyScalar(0.92);
      sp.mesh.rotation.x += dt * 7;
      sp.mesh.scale.setScalar(1 - p);
    }

    shadow.scale.set(1.15 - bob * 0.45, 0.35, 1);
    camera.position.z = 7.95 - scrollFactor * 0.45;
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
    sparks.forEach(s => scene.remove(s.mesh));
    renderer.dispose();
  };

  return { setPhotoStyle, flipCard, setTheme, triggerPulse, updateStats, destroy };
}
