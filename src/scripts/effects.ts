import Lenis from 'lenis';

export interface EffectsController {
  scrollTo: (target: string | number | HTMLElement, immediate?: boolean) => void;
  destroy: () => void;
}

export function initEffects(): EffectsController {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = matchMedia('(pointer: fine)').matches;

  /* 1. Lenis Smooth Scroll */
  let lenis: Lenis | null = null;
  if (!reduced) {
    lenis = new Lenis({
      lerp: 0.1,
      smoothWheel: true,
      wheelMultiplier: 0.95,
    });
  }

  /* 2. Top Progress Bar + Scroll-Linked Timeline + Velocity Marquee */
  const progressFill = document.querySelector<HTMLElement>('.progress-fill');
  const siteNav = document.querySelector<HTMLElement>('.site-nav');
  const chapterPill = document.getElementById('navChapterPill');
  const sculptureStage = document.querySelector<HTMLElement>('.sculpture-stage');

  const timelineEl = document.getElementById('expTimeline');
  const tlLine = document.getElementById('tlDrawLine');
  const tlItems = timelineEl ? [...timelineEl.querySelectorAll<HTMLElement>('.tl-item')] : [];

  const marqueeTrack = document.getElementById('marqueeTrack');
  let marqueeX = 0;
  let lastScrollY = window.scrollY;
  let scrollVel = 0;

  /* 3. Accurate Scroll-Spy */
  const sections = ['top', 'work', 'about', 'experience', 'opensource', 'education', 'contact']
    .map(id => document.getElementById(id))
    .filter((el): el is HTMLElement => Boolean(el));

  const navLinks = [...document.querySelectorAll<HTMLAnchorElement>('.nav-links a[href^="#"]')];
  const chapterLabels: Record<string, string> = {
    top: '01 · Intro',
    work: '02 · Work',
    about: '03 · About',
    experience: '04 · Career',
    opensource: '05 · GitHub',
    education: '06 · Study',
    contact: '07 · Contact',
  };

  let activeSection = 'top';
  const updateScrollSpy = () => {
    const marker = window.scrollY + window.innerHeight * 0.32;
    let current = 'top';
    for (const sec of sections) {
      if (sec.offsetTop <= marker) current = sec.id;
    }
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 60) {
      current = 'contact';
    }
    if (current !== activeSection) {
      activeSection = current;
      navLinks.forEach(a => {
        a.classList.toggle('active', a.getAttribute('href') === '#' + current);
      });
      if (chapterPill) {
        chapterPill.textContent = chapterLabels[current] || '01 · Intro';
      }
    }
  };

  const updateScrollFX = () => {
    const y = window.scrollY;
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const pct = Math.min(1, Math.max(0, y / maxScroll));

    if (progressFill) {
      progressFill.style.transform = `scaleX(${pct.toFixed(4)})`;
    }
    if (siteNav) {
      siteNav.classList.toggle('is-scrolled', y > 18);
    }

    /* Subtle hero sculpture parallax drift */
    if (sculptureStage && !reduced && y < window.innerHeight * 1.2) {
      const drift = Math.min(36, y * 0.06);
      sculptureStage.style.transform = `translate3d(0, ${drift.toFixed(1)}px, 0)`;
    }

    /* Scroll-drawn SVG Experience Timeline */
    if (timelineEl && tlLine) {
      const rect = timelineEl.getBoundingClientRect();
      const vh = window.innerHeight || 1;
      const draw = Math.min(1, Math.max(0, (vh * 0.72 - rect.top) / Math.max(1, rect.height * 0.92)));
      tlLine.style.strokeDashoffset = String((1 - draw).toFixed(4));
      tlItems.forEach(item => {
        const ir = item.getBoundingClientRect();
        item.classList.toggle('is-lit', ir.top < vh * 0.72);
      });
    }

    /* Track scroll velocity for kinetic marquee */
    const rawVel = y - lastScrollY;
    lastScrollY = y;
    scrollVel += (Math.max(-28, Math.min(28, rawVel)) - scrollVel) * 0.2;

    updateScrollSpy();
  };

  /* 4. Staggered Reveal Observer (always fails open) */
  const revealEls = [...document.querySelectorAll<HTMLElement>('.reveal, .reveal-clip')];
  document.querySelectorAll<HTMLElement>('.stagger-grid').forEach(grid => {
    [...grid.children].forEach((child, idx) => {
      (child as HTMLElement).style.setProperty('--stagger-i', String(Math.min(idx, 6)));
    });
  });

  const revealAllNear = () => {
    const vh = window.innerHeight || 1;
    revealEls.forEach(el => {
      const r = el.getBoundingClientRect();
      if (r.top < vh * 1.08) el.classList.add('is-in');
    });
  };

  const revealObserver = new IntersectionObserver(
    entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          revealObserver.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.06, rootMargin: '0px 0px -30px 0px' }
  );

  if (reduced) {
    revealEls.forEach(el => el.classList.add('is-in'));
  } else {
    revealEls.forEach(el => revealObserver.observe(el));
    revealAllNear();
  }

  /* 5. Magnetic Hover Sheen & Gentle 3D Card Tilt (desktop fine pointer only) */
  const fxCleanup: Array<() => void> = [];
  if (finePointer && !reduced) {
    document.querySelectorAll<HTMLElement>('.fx-card').forEach(card => {
      const onMove = (e: PointerEvent) => {
        if (e.pointerType !== 'mouse') return;
        const r = card.getBoundingClientRect();
        const x = (e.clientX - r.left) / Math.max(1, r.width);
        const y = (e.clientY - r.top) / Math.max(1, r.height);
        card.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`);
        card.style.setProperty('--my', `${(y * 100).toFixed(1)}%`);
        const tiltY = (x - 0.5) * 4.5;
        const tiltX = (0.5 - y) * 3.5;
        card.style.transform = `perspective(900px) rotateX(${tiltX.toFixed(2)}deg) rotateY(${tiltY.toFixed(2)}deg) translateY(-2px)`;
      };
      const onLeave = () => {
        card.style.transform = '';
      };
      card.addEventListener('pointermove', onMove, { passive: true });
      card.addEventListener('pointerleave', onLeave, { passive: true });
      fxCleanup.push(() => {
        card.removeEventListener('pointermove', onMove);
        card.removeEventListener('pointerleave', onLeave);
      });
    });
  }

  /* 6. Frame Loop */
  let rafId = 0;
  let lastT = performance.now();
  const loop = (now: number) => {
    rafId = requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;

    if (lenis) lenis.raf(now);
    updateScrollFX();

    if (marqueeTrack && !reduced) {
      const group = marqueeTrack.firstElementChild as HTMLElement | null;
      const halfW = group ? group.offsetWidth : 0;
      if (halfW > 0) {
        const boost = Math.min(4.2, Math.abs(scrollVel) * 0.16);
        marqueeX -= (38 + boost * 42) * dt;
        if (-marqueeX >= halfW) marqueeX += halfW;
        marqueeTrack.style.transform = `translate3d(${marqueeX.toFixed(1)}px, 0, 0)`;
      }
      scrollVel *= 0.92;
    }
  };
  rafId = requestAnimationFrame(loop);

  const scrollTo = (target: string | number | HTMLElement, immediate = false) => {
    if (lenis) {
      lenis.scrollTo(target, { offset: target === 0 || target === '#top' ? 0 : -72, immediate });
    } else if (typeof target === 'number') {
      window.scrollTo({ top: target, behavior: immediate ? 'auto' : 'smooth' });
    } else {
      const el = typeof target === 'string' ? document.querySelector<HTMLElement>(target) : target;
      el?.scrollIntoView({ behavior: immediate ? 'auto' : 'smooth', block: 'start' });
    }
    /* Ensure jumped-to sections reveal right away */
    setTimeout(revealAllNear, 280);
  };

  /* Handle in-page anchor clicks */
  const onAnchor = (e: Event) => {
    const a = (e.target as HTMLElement | null)?.closest<HTMLAnchorElement>('a[href^="#"]');
    if (!a) return;
    const href = a.getAttribute('href');
    if (!href || href === '#') return;
    const target = document.querySelector<HTMLElement>(href);
    if (!target) return;
    e.preventDefault();
    scrollTo(href === '#top' ? 0 : href);
    history.replaceState(null, '', href);
  };
  document.addEventListener('click', onAnchor);

  const destroy = () => {
    cancelAnimationFrame(rafId);
    revealObserver.disconnect();
    document.removeEventListener('click', onAnchor);
    fxCleanup.forEach(fn => fn());
    lenis?.destroy();
  };

  return { scrollTo, destroy };
}

/** Smooth circular clip-path reveal when toggling Paper <-> Midnight Ink */
export function runThemeTransition(x: number, y: number, applyTheme: () => void): void {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const doc = document as Document & {
    startViewTransition?: (cb: () => void) => { ready: Promise<void> };
  };

  if (reduced || !doc.startViewTransition) {
    applyTheme();
    return;
  }

  const endRadius = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y)
  );

  const vt = doc.startViewTransition(applyTheme);
  vt.ready
    .then(() => {
      document.documentElement.animate(
        {
          clipPath: [
            `circle(0px at ${x}px ${y}px)`,
            `circle(${endRadius}px at ${x}px ${y}px)`,
          ],
        },
        {
          duration: 520,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          pseudoElement: '::view-transition-new(root)',
        }
      );
    })
    .catch(() => {});
}
