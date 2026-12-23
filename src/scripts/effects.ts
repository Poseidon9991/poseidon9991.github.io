import Lenis from 'lenis';

export interface EffectsController {
  scrollTo: (target: string | number | HTMLElement, immediate?: boolean) => void;
  destroy: () => void;
}

export function initEffects(): EffectsController {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  let lenis: Lenis | null = null;
  if (!reduced) {
    lenis = new Lenis({
      lerp: 0.1,
      smoothWheel: true,
      wheelMultiplier: 0.95,
    });
  }

  const progressFill = document.querySelector<HTMLElement>('.progress-fill');
  const siteNav = document.querySelector<HTMLElement>('.site-nav');
  const sculptureStage = document.querySelector<HTMLElement>('.sculpture-stage');

  const timelineEl = document.getElementById('expTimeline');
  const tlSvg = timelineEl?.querySelector<SVGSVGElement>('.timeline-svg') || null;
  const tlLine = document.getElementById('tlDrawLine');
  const tlRows = timelineEl ? [...timelineEl.querySelectorAll<HTMLElement>('.tl-row')] : [];

  const syncTimelineTrack = () => {
    if (!timelineEl || !tlSvg || !tlRows.length) return;
    const containerTop = timelineEl.getBoundingClientRect().top;
    const first = tlRows[0];
    const last = tlRows[tlRows.length - 1];
    const firstDotY = first.getBoundingClientRect().top - containerTop + 13;
    const lastDotY = last.getBoundingClientRect().top - containerTop + 35;
    tlSvg.style.top = `${firstDotY.toFixed(1)}px`;
    tlSvg.style.height = `${Math.max(40, lastDotY - firstDotY).toFixed(1)}px`;
  };
  syncTimelineTrack();
  window.addEventListener('resize', syncTimelineTrack, { passive: true });

  const sections = ['top', 'work', 'about', 'experience', 'opensource', 'education', 'contact']
    .map(id => document.getElementById(id))
    .filter((el): el is HTMLElement => Boolean(el));

  const navLinks = [...document.querySelectorAll<HTMLAnchorElement>('.nav-links a[href^="#"]')];

  let activeId = 'top';
  const updateScroll = () => {
    const y = window.scrollY;
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const pct = Math.min(1, Math.max(0, y / maxScroll));

    if (progressFill) progressFill.style.transform = `scaleX(${pct.toFixed(4)})`;
    if (siteNav) siteNav.classList.toggle('is-scrolled', y > 24);

    if (sculptureStage && !reduced && y < window.innerHeight * 1.1) {
      sculptureStage.style.transform = `translate3d(0, ${(y * 0.055).toFixed(1)}px, 0)`;
    }

    if (timelineEl && tlLine) {
      const r = timelineEl.getBoundingClientRect();
      const vh = window.innerHeight || 1;
      const draw = Math.min(1, Math.max(0, (vh * 0.72 - r.top) / Math.max(1, r.height * 0.75)));
      tlLine.style.strokeDashoffset = String((1 - draw).toFixed(4));
      tlRows.forEach((row, idx) => {
        const threshold = idx === 0 ? 0.85 : 0.72;
        row.classList.toggle('is-lit', row.getBoundingClientRect().top < vh * threshold || draw >= 0.99);
      });
    }

    revealVisible();

    const marker = y + window.innerHeight * 0.34;
    let current = 'top';
    for (const s of sections) {
      if (s.offsetTop <= marker) current = s.id;
    }
    if (window.innerHeight + y >= document.documentElement.scrollHeight - 60) {
      current = 'contact';
    }
    if (current !== activeId) {
      activeId = current;
      navLinks.forEach(a => a.classList.toggle('active', a.getAttribute('href') === '#' + current));
    }
  };

  /* Fail-open staggered reveals */
  const reveals = [...document.querySelectorAll<HTMLElement>('.reveal')];
  document.querySelectorAll<HTMLElement>('.stagger').forEach(parent => {
    [...parent.children].forEach((c, i) => {
      (c as HTMLElement).style.setProperty('--i', String(Math.min(i, 6)));
    });
  });

  const revealVisible = () => {
    const vh = window.innerHeight || 1;
    reveals.forEach(el => {
      if (el.getBoundingClientRect().top < vh * 1.08) el.classList.add('is-in');
    });
  };

  const io = new IntersectionObserver(
    entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          io.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.05, rootMargin: '0px 0px -24px 0px' }
  );

  if (reduced) {
    reveals.forEach(el => el.classList.add('is-in'));
  } else {
    reveals.forEach(el => io.observe(el));
    revealVisible();
  }

  let rafId = 0;
  const tick = (now: number) => {
    rafId = requestAnimationFrame(tick);
    if (lenis) lenis.raf(now);
    updateScroll();
  };
  rafId = requestAnimationFrame(tick);

  const scrollTo = (target: string | number | HTMLElement, immediate = false) => {
    if (lenis) {
      lenis.scrollTo(target, { offset: target === 0 || target === '#top' ? 0 : -72, immediate });
    } else if (typeof target === 'number') {
      window.scrollTo({ top: target, behavior: immediate ? 'auto' : 'smooth' });
    } else {
      const el = typeof target === 'string' ? document.querySelector<HTMLElement>(target) : target;
      el?.scrollIntoView({ behavior: immediate ? 'auto' : 'smooth', block: 'start' });
    }
    setTimeout(revealVisible, 260);
  };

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
    io.disconnect();
    window.removeEventListener('resize', syncTimelineTrack);
    document.removeEventListener('click', onAnchor);
    lenis?.destroy();
  };

  return { scrollTo, destroy };
}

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
          duration: 480,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          pseudoElement: '::view-transition-new(root)',
        }
      );
    })
    .catch(() => {});
}
