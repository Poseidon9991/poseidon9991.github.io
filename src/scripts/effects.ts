import Lenis from 'lenis';

export interface EffectsController {
  scrollTo: (target: string | number | HTMLElement, immediate?: boolean) => void;
  animateCount: (el: HTMLElement, target: number, opts?: { suffix?: string; format?: boolean }) => void;
  observeBars: (root?: ParentNode) => void;
  destroy: () => void;
}

function attachSlidingIndicator(
  container: HTMLElement,
  itemSelector: string,
  activeSelector: string,
  opts?: { hoverTrack?: boolean; offsetY?: number }
): { sync: (overrideEl?: HTMLElement | null) => void; destroy: () => void } {
  const indicator = document.createElement('span');
  indicator.className = 'sliding-indicator';
  indicator.setAttribute('aria-hidden', 'true');
  container.style.position = container.style.position || 'relative';
  container.appendChild(indicator);

  let currentActive: HTMLElement | null = container.querySelector<HTMLElement>(activeSelector);

  const place = (target: HTMLElement | null, immediate = false) => {
    if (!target || target.offsetWidth === 0) {
      indicator.style.opacity = '0';
      return;
    }
    const cr = container.getBoundingClientRect();
    const tr = target.getBoundingClientRect();
    const x = tr.left - cr.left;
    const w = tr.width;
    if (immediate) indicator.style.transition = 'none';
    indicator.style.opacity = '1';
    indicator.style.width = `${w.toFixed(1)}px`;
    indicator.style.transform = `translate3d(${x.toFixed(1)}px, ${opts?.offsetY ?? 0}px, 0)`;
    if (immediate) {
      void indicator.offsetWidth;
      indicator.style.transition = '';
    }
  };

  const sync = (overrideEl?: HTMLElement | null) => {
    if (overrideEl !== undefined) currentActive = overrideEl;
    else currentActive = container.querySelector<HTMLElement>(activeSelector);
    place(currentActive);
  };

  const items = [...container.querySelectorAll<HTMLElement>(itemSelector)];
  const handlers: Array<() => void> = [];
  if (opts?.hoverTrack) {
    items.forEach(item => {
      const enter = () => place(item);
      item.addEventListener('pointerenter', enter);
      handlers.push(() => item.removeEventListener('pointerenter', enter));
    });
    const leave = () => place(currentActive);
    container.addEventListener('pointerleave', leave);
    handlers.push(() => container.removeEventListener('pointerleave', leave));
  }

  const onResize = () => place(currentActive, true);
  window.addEventListener('resize', onResize, { passive: true });
  requestAnimationFrame(() => place(currentActive, true));

  return {
    sync,
    destroy: () => {
      window.removeEventListener('resize', onResize);
      handlers.forEach(fn => fn());
      indicator.remove();
    },
  };
}

export function initEffects(): EffectsController {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = matchMedia('(pointer: fine)').matches;

  let lenis: Lenis | null = null;
  if (!reduced) {
    lenis = new Lenis({
      lerp: 0.1,
      smoothWheel: true,
      wheelMultiplier: 0.95,
    });
  }

  /* 1. Sliding underline indicators (Header Nav + Repo Filter Tabs) */
  const navList = document.querySelector<HTMLElement>('.nav-links');
  const navInd = navList
    ? attachSlidingIndicator(navList, 'a', 'a.active', { hoverTrack: true })
    : null;

  const repoFiltersEl = document.getElementById('repoFilters');
  const repoInd = repoFiltersEl
    ? attachSlidingIndicator(repoFiltersEl, '.tab-btn', '.tab-btn.active', { hoverTrack: true })
    : null;
  repoFiltersEl?.addEventListener('click', () => {
    requestAnimationFrame(() => repoInd?.sync());
  });

  /* 2. Magnetic CTA micro-interaction (desktop fine pointer) */
  const magCleanups: Array<() => void> = [];
  if (finePointer && !reduced) {
    document.querySelectorAll<HTMLElement>('[data-magnetic]').forEach(el => {
      const onMove = (e: PointerEvent) => {
        if (e.pointerType !== 'mouse') return;
        const r = el.getBoundingClientRect();
        const dx = (e.clientX - (r.left + r.width / 2)) * 0.16;
        const dy = (e.clientY - (r.top + r.height / 2)) * 0.2;
        el.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
      };
      const onLeave = () => {
        el.style.transform = '';
      };
      el.addEventListener('pointermove', onMove, { passive: true });
      el.addEventListener('pointerleave', onLeave, { passive: true });
      magCleanups.push(() => {
        el.removeEventListener('pointermove', onMove);
        el.removeEventListener('pointerleave', onLeave);
      });
    });
  }

  /* 3. Smooth tabular-nums Counter Animation */
  const animateCount = (
    el: HTMLElement,
    target: number,
    opts?: { suffix?: string; format?: boolean }
  ) => {
    const suffix = opts?.suffix ?? '';
    const format = opts?.format ?? true;
    const render = (v: number) => {
      el.textContent = (format ? Math.round(v).toLocaleString('en-US') : String(Math.round(v))) + suffix;
    };
    if (reduced) {
      render(target);
      return;
    }
    const dur = 920;
    const startVal = 0;
    const t0 = performance.now();
    const step = (now: number) => {
      const p = Math.min(1, (now - t0) / dur);
      const ease = 1 - Math.pow(1 - p, 3);
      render(startVal + (target - startVal) * ease);
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };

  /* Observe static [data-count] stats */
  const countIO = new IntersectionObserver(
    entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        const el = entry.target as HTMLElement;
        countIO.unobserve(el);
        const val = parseInt(el.dataset.count || '0', 10);
        if (!isNaN(val)) {
          animateCount(el, val, {
            suffix: el.dataset.suffix || '',
            format: el.dataset.format !== 'plain',
          });
        }
      });
    },
    { threshold: 0.25 }
  );
  document.querySelectorAll<HTMLElement>('[data-count]').forEach(el => countIO.observe(el));

  /* 4. Scroll-triggered Progress Bars (CurseForge & GitHub Languages) */
  const barIO = new IntersectionObserver(
    entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-filled');
        barIO.unobserve(entry.target);
      });
    },
    { threshold: 0.1 }
  );
  const observeBars = (root: ParentNode = document) => {
    root.querySelectorAll<HTMLElement>('.cf-bar, .ltrack').forEach(el => {
      if (reduced) el.classList.add('is-filled');
      else barIO.observe(el);
    });
  };
  observeBars();

  /* 5. Scroll Progress, Timeline Spine, Parallax & Scroll-Spy */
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
      let activeLink: HTMLElement | null = null;
      navLinks.forEach(a => {
        const isActive = a.getAttribute('href') === '#' + current;
        a.classList.toggle('active', isActive);
        if (isActive) activeLink = a;
      });
      navInd?.sync(activeLink);
    }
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
    countIO.disconnect();
    barIO.disconnect();
    navInd?.destroy();
    repoInd?.destroy();
    magCleanups.forEach(fn => fn());
    window.removeEventListener('resize', syncTimelineTrack);
    document.removeEventListener('click', onAnchor);
    lenis?.destroy();
  };

  return { scrollTo, animateCount, observeBars, destroy };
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
