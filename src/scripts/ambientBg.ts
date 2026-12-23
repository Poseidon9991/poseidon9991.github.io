export interface AmbientBgHandle {
  setTheme: (isDark: boolean) => void;
  destroy: () => void;
}

interface NetNode {
  bx: number; // normalized [0..1]
  by: number; // normalized [0..1]
  phase: number;
  tag?: string;
  kind?: 'chip' | 'cube';
}

interface TraceEdge {
  a: number;
  b: number;
  accent: boolean;
  midRatio: number;
}

interface DataPacket {
  edgeIdx: number;
  t: number;
  speed: number;
  forward: boolean;
  accent: boolean;
}

const DEV_TAGS = [
  'POST /sync',
  '200 OK',
  'git:main',
  'idb.queue',
  '0 dup',
  'Forge 1.20.1',
  'TaCZ · MOD',
  'NeoForge',
  '2.7k+ DL',
  'TOTP',
];

/**
 * Software-engineering ambient blueprint canvas:
 * - Precision drafting grid + faint orthogonal Git/PCB circuit traces.
 * - Sparse nodes with subtle real-world dev tags (`POST /sync`, `200 OK`, `git:main`).
 * - Calm glowing data packets travelling along the traces (scroll & cursor reactive).
 * - Fine-pointer crosshair snap highlight + soft atmospheric wash.
 */
export function initAmbientBg(canvas: HTMLCanvasElement): AmbientBgHandle {
  const ctx = canvas.getContext('2d');
  if (!ctx) return { setTheme: () => {}, destroy: () => {} };

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = matchMedia('(pointer: fine)').matches;

  let isDark = document.documentElement.getAttribute('data-theme') === 'dark';
  let w = window.innerWidth;
  let h = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 1.5);

  let pointerX = -999;
  let pointerY = -999;
  let smoothX = w * 0.7;
  let smoothY = h * 0.4;
  let pointerActive = false;

  let scrollY = window.scrollY;
  let smoothScroll = scrollY;

  /* Curated schematic nodes — balanced mix of web/backend + Minecraft modding */
  const nodes: NetNode[] = [
    { bx: 0.06, by: 0.16, phase: 0.2, tag: DEV_TAGS[2], kind: 'chip' },
    { bx: 0.19, by: 0.12, phase: 1.1, kind: 'chip' },
    { bx: 0.36, by: 0.08, phase: 2.4, kind: 'chip' },
    { bx: 0.62, by: 0.11, phase: 0.8, tag: DEV_TAGS[0], kind: 'chip' },
    { bx: 0.84, by: 0.15, phase: 3.1, tag: DEV_TAGS[1], kind: 'chip' },
    { bx: 0.94, by: 0.26, phase: 1.7, kind: 'cube' },

    { bx: 0.04, by: 0.46, phase: 2.8, tag: DEV_TAGS[3], kind: 'chip' },
    { bx: 0.14, by: 0.54, phase: 0.5, kind: 'chip' },
    { bx: 0.44, by: 0.48, phase: 3.6, tag: DEV_TAGS[4], kind: 'chip' },
    { bx: 0.89, by: 0.52, phase: 1.9, tag: DEV_TAGS[5], kind: 'cube' },
    { bx: 0.96, by: 0.68, phase: 2.1, kind: 'chip' },

    { bx: 0.08, by: 0.84, phase: 1.3, tag: DEV_TAGS[6], kind: 'cube' },
    { bx: 0.26, by: 0.88, phase: 3.9, tag: DEV_TAGS[7], kind: 'cube' },
    { bx: 0.54, by: 0.84, phase: 0.9, kind: 'chip' },
    { bx: 0.74, by: 0.90, phase: 2.2, tag: DEV_TAGS[8], kind: 'cube' },
    { bx: 0.91, by: 0.85, phase: 4.1, tag: DEV_TAGS[9], kind: 'chip' },
  ];

  const drawIsoCube = (cx: number, cy: number, r: number) => {
    const dx = r * 0.866;
    const dy = r * 0.5;
    ctx.beginPath();
    // Outer hexagon
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx + dx, cy - dy);
    ctx.lineTo(cx + dx, cy + dy);
    ctx.lineTo(cx, cy + r);
    ctx.lineTo(cx - dx, cy + dy);
    ctx.lineTo(cx - dx, cy - dy);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner Y edges (classic isometric Minecraft block wireframe)
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx, cy + r);
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx - dx, cy - dy);
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + dx, cy - dy);
    ctx.stroke();
  };

  /* Orthogonal PCB / Git-branch style traces */
  const edges: TraceEdge[] = [
    { a: 0, b: 1, accent: true, midRatio: 0.45 },
    { a: 1, b: 2, accent: false, midRatio: 0.55 },
    { a: 2, b: 3, accent: false, midRatio: 0.4 },
    { a: 3, b: 4, accent: true, midRatio: 0.6 },
    { a: 4, b: 5, accent: false, midRatio: 0.5 },

    { a: 0, b: 6, accent: false, midRatio: 0.35 },
    { a: 6, b: 7, accent: true, midRatio: 0.5 },
    { a: 7, b: 8, accent: false, midRatio: 0.42 },
    { a: 8, b: 9, accent: true, midRatio: 0.55 },
    { a: 9, b: 10, accent: false, midRatio: 0.45 },

    { a: 6, b: 11, accent: false, midRatio: 0.5 },
    { a: 11, b: 12, accent: false, midRatio: 0.52 },
    { a: 12, b: 13, accent: true, midRatio: 0.48 },
    { a: 13, b: 14, accent: false, midRatio: 0.55 },
    { a: 14, b: 15, accent: true, midRatio: 0.45 },

    { a: 1, b: 7, accent: false, midRatio: 0.6 },
    { a: 3, b: 8, accent: false, midRatio: 0.5 },
    { a: 4, b: 9, accent: false, midRatio: 0.58 },
    { a: 8, b: 13, accent: false, midRatio: 0.5 },
    { a: 10, b: 15, accent: false, midRatio: 0.5 },
  ];

  const packets: DataPacket[] = edges.map((_, i) => ({
    edgeIdx: i,
    t: Math.random(),
    speed: 0.08 + Math.random() * 0.09,
    forward: i % 2 === 0,
    accent: edges[i].accent,
  }));

  const getNodeXY = (n: NetNode, nowSec: number, scrollOff: number): [number, number] => {
    const px = n.bx * w + Math.sin(nowSec * 0.28 + n.phase) * 8;
    const rawY = n.by * h + Math.cos(nowSec * 0.24 + n.phase * 1.3) * 6 - scrollOff * 0.14;
    const span = h + 140;
    const py = (((rawY + 70) % span) + span) % span - 70;
    return [px, py];
  };

  const tracePoints = (x1: number, y1: number, x2: number, y2: number, midRatio: number) => {
    const mx = x1 + (x2 - x1) * midRatio;
    return [
      [x1, y1],
      [mx, y1],
      [mx, y2],
      [x2, y2],
    ] as Array<[number, number]>;
  };

  const samplePolyline = (pts: Array<[number, number]>, u: number): [number, number] => {
    let total = 0;
    const segs: number[] = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const len = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
      segs.push(len);
      total += len;
    }
    if (total === 0) return pts[0];
    let target = Math.max(0, Math.min(1, u)) * total;
    for (let i = 0; i < segs.length; i++) {
      if (target <= segs[i] || i === segs.length - 1) {
        const f = segs[i] > 0 ? target / segs[i] : 0;
        return [
          pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f,
          pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f,
        ];
      }
      target -= segs[i];
    }
    return pts[pts.length - 1];
  };

  const resize = () => {
    w = window.innerWidth;
    h = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();

  const onPointerMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    pointerX = e.clientX;
    pointerY = e.clientY;
    pointerActive = true;
  };
  const onPointerLeave = () => {
    pointerActive = false;
  };
  const onScroll = () => {
    scrollY = window.scrollY;
  };

  window.addEventListener('resize', resize, { passive: true });
  window.addEventListener('scroll', onScroll, { passive: true });
  if (finePointer) {
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('pointerleave', onPointerLeave, { passive: true });
  }

  let rafId = 0;
  let lastT = performance.now();
  let start = lastT;
  let tabHidden = false;

  const drawFrame = (now: number) => {
    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;
    const tSec = (now - start) * 0.001;

    smoothX += (pointerX - smoothX) * 0.09;
    smoothY += (pointerY - smoothY) * 0.09;
    const prevScroll = smoothScroll;
    smoothScroll += (scrollY - smoothScroll) * 0.1;
    const scrollBoost = Math.min(2.8, Math.abs(smoothScroll - prevScroll) * 0.12);

    const maxScroll = Math.max(1, document.documentElement.scrollHeight - h);
    const scrollProg = Math.min(1, Math.max(0, smoothScroll / maxScroll));

    ctx.clearRect(0, 0, w, h);

    /* 1. Atmospheric subtle wash (keeps obsidian/paper rich) */
    const washX = w * (0.74 - scrollProg * 0.38);
    const washY = h * (0.34 + scrollProg * 0.2);
    const g1 = ctx.createRadialGradient(washX, washY, 0, washX, washY, Math.max(w, h) * 0.5);
    if (isDark) {
      g1.addColorStop(0, 'rgba(255, 90, 78, 0.085)');
      g1.addColorStop(0.55, 'rgba(255, 90, 78, 0.025)');
      g1.addColorStop(1, 'rgba(11, 11, 13, 0)');
    } else {
      g1.addColorStop(0, 'rgba(200, 51, 40, 0.065)');
      g1.addColorStop(0.55, 'rgba(229, 169, 60, 0.028)');
      g1.addColorStop(1, 'rgba(246, 244, 239, 0)');
    }
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, w, h);

    /* 2. Precision Engineering Drafting Grid */
    const cell = 88;
    const gridOffY = (smoothScroll * 0.12) % cell;
    ctx.lineWidth = 1;
    ctx.strokeStyle = isDark ? 'rgba(241, 239, 233, 0.036)' : 'rgba(17, 17, 19, 0.042)';

    ctx.beginPath();
    for (let x = 0; x <= w; x += cell) {
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, h);
    }
    for (let y = -gridOffY; y <= h + cell; y += cell) {
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(w, y + 0.5);
    }
    ctx.stroke();

    /* Soft cursor snapped grid highlight + subtle radar halo */
    if (finePointer && pointerActive) {
      const snapX = Math.round(smoothX / cell) * cell;
      const snapY = Math.round((smoothY + gridOffY) / cell) * cell - gridOffY;

      const sg = ctx.createRadialGradient(smoothX, smoothY, 0, smoothX, smoothY, 240);
      if (isDark) {
        sg.addColorStop(0, 'rgba(255, 90, 78, 0.06)');
        sg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      } else {
        sg.addColorStop(0, 'rgba(200, 51, 40, 0.045)');
        sg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      }
      ctx.fillStyle = sg;
      ctx.fillRect(0, 0, w, h);

      /* Snapped crosshair tick */
      ctx.strokeStyle = isDark ? 'rgba(255, 90, 78, 0.35)' : 'rgba(200, 51, 40, 0.32)';
      ctx.beginPath();
      ctx.moveTo(snapX - 7, snapY + 0.5);
      ctx.lineTo(snapX + 7, snapY + 0.5);
      ctx.moveTo(snapX + 0.5, snapY - 7);
      ctx.lineTo(snapX + 0.5, snapY + 7);
      ctx.stroke();
    }

    /* 3. Orthogonal System Traces + Travelling Data Packets */
    const pos = nodes.map(n => getNodeXY(n, tSec, smoothScroll));

    edges.forEach((edge, i) => {
      const [x1, y1] = pos[edge.a];
      const [x2, y2] = pos[edge.b];
      if (Math.abs(y1 - y2) > h * 0.72) return; // avoid wrap-around streaks

      const pts = tracePoints(x1, y1, x2, y2, edge.midRatio);

      let nearCursor = 0;
      if (finePointer && pointerActive) {
        const midX = (x1 + x2) / 2;
        const midY = (y1 + y2) / 2;
        const d = Math.hypot(midX - smoothX, midY - smoothY);
        if (d < 280) nearCursor = 1 - d / 280;
      }

      if (isDark) {
        ctx.strokeStyle = edge.accent
          ? `rgba(255, 90, 78, ${(0.16 + nearCursor * 0.18).toFixed(3)})`
          : `rgba(241, 239, 233, ${(0.085 + nearCursor * 0.12).toFixed(3)})`;
      } else {
        ctx.strokeStyle = edge.accent
          ? `rgba(200, 51, 40, ${(0.12 + nearCursor * 0.14).toFixed(3)})`
          : `rgba(17, 17, 19, ${(0.075 + nearCursor * 0.09).toFixed(3)})`;
      }

      ctx.lineWidth = edge.accent ? 1.15 : 1;
      ctx.beginPath();
      pts.forEach(([px, py], idx) => {
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();

      /* Moving data packet */
      const pkt = packets[i];
      if (!reduced) {
        pkt.t += pkt.speed * (1 + scrollBoost) * dt;
        if (pkt.t > 1) pkt.t -= 1;
      }
      const u = pkt.forward ? pkt.t : 1 - pkt.t;
      const [dx, dy] = samplePolyline(pts, u);
      const fade = Math.sin(pkt.t * Math.PI);

      ctx.beginPath();
      ctx.arc(dx, dy, pkt.accent ? 2.6 : 1.9, 0, Math.PI * 2);
      if (isDark) {
        ctx.fillStyle = pkt.accent
          ? `rgba(255, 90, 78, ${(0.55 * fade + nearCursor * 0.25).toFixed(3)})`
          : `rgba(241, 239, 233, ${(0.38 * fade + nearCursor * 0.2).toFixed(3)})`;
      } else {
        ctx.fillStyle = pkt.accent
          ? `rgba(200, 51, 40, ${(0.52 * fade + nearCursor * 0.22).toFixed(3)})`
          : `rgba(17, 17, 19, ${(0.34 * fade + nearCursor * 0.18).toFixed(3)})`;
      }
      ctx.fill();
    });

    /* 4. Architectural Nodes + Ghost Dev Micro-Labels */
    ctx.font = '600 9.5px "Spline Sans Mono", ui-monospace, monospace';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';

    nodes.forEach((n, i) => {
      const [nx, ny] = pos[i];
      let glow = 0;
      if (finePointer && pointerActive) {
        const d = Math.hypot(nx - smoothX, ny - smoothY);
        if (d < 220) glow = 1 - d / 220;
      }

      ctx.fillStyle = isDark ? '#0b0b0d' : '#f6f4ef';
      ctx.lineWidth = 1;

      if (n.kind === 'cube') {
        /* Isometric wireframe voxel cube — subtle Minecraft modding nod */
        ctx.strokeStyle = isDark
          ? `rgba(255, 90, 78, ${(0.24 + glow * 0.48).toFixed(3)})`
          : `rgba(200, 51, 40, ${(0.22 + glow * 0.42).toFixed(3)})`;
        drawIsoCube(nx, ny, 7 + glow * 1.8);
      } else {
        /* Outer node square (crisp chip pad aesthetic) */
        ctx.strokeStyle = isDark
          ? `rgba(241, 239, 233, ${(0.18 + glow * 0.4).toFixed(3)})`
          : `rgba(17, 17, 19, ${(0.16 + glow * 0.35).toFixed(3)})`;
        ctx.fillRect(nx - 3.5, ny - 3.5, 7, 7);
        ctx.strokeRect(nx - 3.5, ny - 3.5, 7, 7);

        if (glow > 0.2 || i % 3 === 0) {
          ctx.fillStyle = isDark
            ? `rgba(255, 90, 78, ${(0.35 + glow * 0.55).toFixed(3)})`
            : `rgba(200, 51, 40, ${(0.35 + glow * 0.55).toFixed(3)})`;
          ctx.fillRect(nx - 1.5, ny - 1.5, 3, 3);
        }
      }

      /* Ghost monospace system tag */
      if (n.tag && w > 720) {
        const placeLeft = n.bx > 0.82;
        const pad = n.kind === 'cube' ? 13 : 10;
        ctx.textAlign = placeLeft ? 'right' : 'left';
        ctx.fillStyle = isDark
          ? `rgba(241, 239, 233, ${(0.24 + glow * 0.34).toFixed(3)})`
          : `rgba(17, 17, 19, ${(0.18 + glow * 0.28).toFixed(3)})`;
        ctx.fillText(n.tag, placeLeft ? nx - pad : nx + pad, ny);
      }
    });

    /* 5. Left Margin Ghost Line-Number Ruler (starts below header) */
    if (w >= 1280) {
      ctx.font = '600 9px "Spline Sans Mono", ui-monospace, monospace';
      ctx.textAlign = 'left';
      ctx.fillStyle = isDark ? 'rgba(241, 239, 233, 0.145)' : 'rgba(17, 17, 19, 0.12)';
      const firstIdx = Math.floor((smoothScroll * 0.12) / cell);
      for (let y = -gridOffY + 14, r = 0; y < h; y += cell, r++) {
        if (y < 76) continue;
        const lineNo = String(Math.max(1, (firstIdx + r) * 8 + 1)).padStart(3, '0');
        ctx.fillText(lineNo, 14, y);
      }
    }
  };

  const loop = (now: number) => {
    rafId = requestAnimationFrame(loop);
    if (!tabHidden) drawFrame(now);
  };

  const onVis = () => {
    tabHidden = document.hidden;
    if (!tabHidden) lastT = performance.now();
  };
  document.addEventListener('visibilitychange', onVis);

  if (reduced) {
    drawFrame(performance.now());
  } else {
    rafId = requestAnimationFrame(loop);
  }

  return {
    setTheme: nextDark => {
      isDark = nextDark;
      if (reduced) drawFrame(performance.now());
    },
    destroy: () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerleave', onPointerLeave);
      document.removeEventListener('visibilitychange', onVis);
    },
  };
}
