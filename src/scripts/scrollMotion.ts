import Lenis from 'lenis';

export const clamp = (v: number, min = 0, max = 1): number => Math.min(max, Math.max(min, v));
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const range = (v: number, a: number, b: number): number => clamp((v - a) / (b - a));
export const easeOutCubic = (t: number): number => 1 - (1 - t) ** 3;

function pinProgress(el: HTMLElement): { p: number; rect: DOMRect; vh: number } {
  const rect = el.getBoundingClientRect();
  const vh = window.innerHeight || 1;
  return { p: clamp(-rect.top / Math.max(1, rect.height - vh)), rect, vh };
}

function enterProgress(el: HTMLElement, startFrac = 0.95, endFrac = 0.3): { p: number; rect: DOMRect; vh: number } {
  const rect = el.getBoundingClientRect();
  const vh = window.innerHeight || 1;
  const p = clamp((vh * startFrac - rect.top) / Math.max(1, vh * (startFrac - endFrac)));
  return { p, rect, vh };
}

type FrameCallback = (time: number) => void;

export interface ScrollController {
  scrollTo: (target: string | number | HTMLElement, immediate?: boolean) => void;
  destroy: () => void;
}

export function initScrollMotion(): ScrollController {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const desktop = () => window.innerWidth > 960;

  // Disable native CSS smooth scroll so it never fights Lenis
  if (!reduced) {
    document.documentElement.style.scrollBehavior = 'auto';
  }

  let lenis: Lenis | null = null;
  if (!reduced) {
    lenis = new Lenis({
      lerp: 0.095,
      smoothWheel: true,
      wheelMultiplier: 0.95,
    });
  }

  const subscribers = new Set<FrameCallback>();
  const onFrame = (fn: FrameCallback) => {
    subscribers.add(fn);
    return () => subscribers.delete(fn);
  };

  /** Runs render(p) for one pinned stage only while on screen & progress moved. */
  const drivePin = (el: HTMLElement | null, render: (p: number, rect: DOMRect, vh: number) => void) => {
    if (!el) return;
    let last = -1;
    onFrame(() => {
      const { p, rect, vh } = pinProgress(el);
      if (rect.bottom < 0 || rect.top > vh) return;
      if (Math.abs(p - last) < 0.00005) return;
      last = p;
      render(p, rect, vh);
    });
  };

  /* ── 1. Hero Layered Depth Parallax (layers.md) ───────────────────────── */
  const hero = document.getElementById('top');
  if (hero && !reduced) {
    const rays = hero.querySelector<HTMLElement>('.hero-focus-lines');
    const heroName = hero.querySelector<HTMLElement>('.hero-name');
    const heroCard = hero.querySelector<HTMLElement>('#pfCard');
    let last = -1;
    onFrame(() => {
      const rect = hero.getBoundingClientRect();
      const vh = window.innerHeight || 1;
      if (rect.bottom < 0 || rect.top > vh) return;
      const p = clamp(-rect.top / Math.max(1, rect.height));
      if (Math.abs(p - last) < 0.0001) return;
      last = p;
      if (rays) {
        rays.style.transform = `scale(${lerp(1, 1.15, p).toFixed(3)}) rotate(${lerp(0, 12, p).toFixed(2)}deg)`;
      }
      if (heroName) {
        heroName.style.translate = `0 ${(-p * 24).toFixed(1)}px`;
      }
      if (heroCard) {
        heroCard.style.translate = `0 ${(p * 16).toFixed(1)}px`;
      }
    });
  }

  /* ── 2. Self-Drawing Career Route & Arc Spotlight (#experience, drawn.md) */
  const expStage = document.getElementById('expStage');
  if (expStage) {
    const legs = [...expStage.querySelectorAll<SVGPathElement>('.arc-route-legs path')];
    const rider = expStage.querySelector<SVGGElement>('.arc-route-rider');
    const readout = expStage.querySelector<HTMLElement>('#arcReadout');
    const barFill = expStage.querySelector<HTMLElement>('.arc-route-bar > i');
    // Storyboard DOM order is ARC 03 (left), ARC 02 (mid), ARC 01 (right) -> chronological is [2, 1, 0]
    const arcCards = [...expStage.querySelectorAll<HTMLElement>('.arc-panel')];
    const chronoIndices = [2, 1, 0];
    const STEPS = [
      'ARC 01 // 2024 · NPIC INTERN',
      'ARC 02 // 2025 · QL MANAGEMENT',
      'ARC 03 // 2025–PRESENT · DAUNPENH DC',
    ];
    let currentStep = -1;
    let last = -1;

    const renderRoute = (p: number) => {
      const u = range(p, 0.06, 0.92) * legs.length;
      const activeLeg = clamp(Math.floor(u), 0, Math.max(0, legs.length - 1));
      const stepIdx = clamp(Math.floor(range(p, 0.04, 0.92) * STEPS.length), 0, STEPS.length - 1);

      legs.forEach((path, i) => {
        const k = easeOutCubic(clamp(u - i));
        path.style.strokeDashoffset = String(1 - k);
        if (i === activeLeg && rider) {
          const pt = path.getPointAtLength(path.getTotalLength() * k);
          rider.setAttribute('transform', `translate(${pt.x.toFixed(1)} ${pt.y.toFixed(1)})`);
        }
      });

      if (barFill) {
        barFill.style.transform = `scaleX(${range(p, 0.04, 0.94).toFixed(3)})`;
      }

      if (stepIdx !== currentStep) {
        currentStep = stepIdx;
        if (readout) readout.textContent = STEPS[stepIdx];
        const targetDomIdx = chronoIndices[stepIdx] ?? 0;
        arcCards.forEach((card, idx) => {
          card.classList.toggle('route-focus', idx === targetDomIdx);
        });
      }
    };

    onFrame(() => {
      if (desktop() && !reduced) {
        const { p, rect, vh } = pinProgress(expStage);
        if (rect.bottom < 0 || rect.top > vh) return;
        if (Math.abs(p - last) < 0.0001) return;
        last = p;
        renderRoute(p);
      } else {
        const { p, rect, vh } = enterProgress(expStage, 0.92, 0.25);
        if (rect.bottom < 0 || rect.top > vh) return;
        if (Math.abs(p - last) < 0.0005) return;
        last = p;
        renderRoute(p);
      }
    });
  }

  /* ── 3. Pinned Sideways Infrastructure & One-Shot Reel (reel.md) ──────── */
  const reelStage = document.getElementById('infraReel');
  if (reelStage) {
    const track = reelStage.querySelector<HTMLElement>('.reel-track');
    const cards = [...reelStage.querySelectorAll<HTMLElement>('.reel-card')];
    const glyphs = cards.map((c) => c.querySelector<HTMLElement>('.reel-glyph'));
    const bar = reelStage.querySelector<HTMLElement>('.reel-bar > i');
    const now = reelStage.querySelector<HTMLElement>('.reel-now');
    const FOCUS = 0.56;

    drivePin(reelStage, (p) => {
      if (!desktop() || reduced || !track || reelStage.closest('.hidden')) {
        if (track) track.style.transform = '';
        cards.forEach((c) => {
          c.style.opacity = '';
          c.style.transform = '';
        });
        return;
      }

      const vw = window.innerWidth || 1;
      const k = range(p, 0.05, 0.94);
      const wrap = track.parentElement;
      const wrapRect = wrap ? wrap.getBoundingClientRect() : null;
      const wrapRight = wrapRect ? wrapRect.right : vw * 0.94;
      const trackStart = track.offsetLeft;
      const travel = Math.max(0, track.scrollWidth - (wrapRect ? wrapRect.width - trackStart - 24 : vw * 0.65));

      track.style.transform = `translate3d(${(-k * travel).toFixed(1)}px, 0, 0)`;

      // Batch all reads before writes (engine.md pitfall guard)
      const rects = cards.map((c) => c.getBoundingClientRect());
      let nearest = 0;
      let best = Infinity;
      const focusX = wrapRect ? wrapRect.left + wrapRect.width * FOCUS : vw * FOCUS;

      rects.forEach((r, i) => {
        const off = (r.left + r.width * 0.5 - focusX) / Math.max(1, vw * 0.55);
        const dist = clamp(Math.abs(off) * 1.15);
        cards[i].style.opacity = String((1 - dist * 0.42).toFixed(3));
        cards[i].style.transform = `scale(${(1 - dist * 0.08).toFixed(3)})`;
        if (glyphs[i]) {
          glyphs[i]!.style.transform = `translate3d(${(off * -18).toFixed(1)}px, 0, 0)`;
        }
        if (Math.abs(off) < best) {
          best = Math.abs(off);
          nearest = i;
        }
      });

      if (bar) bar.style.transform = `scaleX(${k.toFixed(3)})`;
      if (now) now.textContent = String(nearest + 1).padStart(2, '0');
    });
  }

  /* ── 4. Finale Headline Resolve (type.md — GPU opacity + tracking only, no blur repaint) */
  const contact = document.getElementById('contact');
  const finaleTitle = contact?.querySelector<HTMLElement>('.finale-title');
  if (contact && finaleTitle && !reduced) {
    let last = -1;
    onFrame(() => {
      const { p, rect, vh } = enterProgress(contact, 0.96, 0.38);
      if (rect.bottom < 0 || rect.top > vh) return;
      const t = easeOutCubic(p);
      if (Math.abs(t - last) < 0.001) return;
      last = t;
      finaleTitle.style.letterSpacing = `${lerp(0.11, -0.02, t).toFixed(4)}em`;
      finaleTitle.style.opacity = String(lerp(0.25, 1, t).toFixed(3));
    });
  }

  /* ── Single Master Loop ───────────────────────────────────────────────── */
  let raf = 0;
  let wasCovering = document.body.classList.contains('covering');
  if (lenis && wasCovering) lenis.stop();

  const tick = (time: number) => {
    const isCovering = document.body.classList.contains('covering');
    if (lenis && isCovering !== wasCovering) {
      wasCovering = isCovering;
      if (isCovering) lenis.stop();
      else lenis.start();
    }
    lenis?.raf(time);
    subscribers.forEach((fn) => fn(time));
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);

  const scrollTo = (target: string | number | HTMLElement, immediate = false) => {
    const el = typeof target === 'string' ? document.querySelector<HTMLElement>(target) : target;
    if (el == null) return;
    const isTop = el === 0 || (el instanceof HTMLElement && el.id === 'top');
    if (lenis) {
      lenis.scrollTo(isTop ? 0 : el, { duration: immediate ? 0 : 1.15, offset: isTop ? 0 : -86 });
    } else if (typeof el === 'number') {
      window.scrollTo({ top: el });
    } else {
      el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
    }
  };

  return {
    scrollTo,
    destroy: () => {
      cancelAnimationFrame(raf);
      lenis?.destroy();
      lenis = null;
    },
  };
}
