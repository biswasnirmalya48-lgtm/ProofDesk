import { useEffect, type RefObject } from 'react';

/**
 * Updates a DOM element's scaleX transform directly inside requestAnimationFrame
 * so scroll progress runs at native 60–120fps with zero React re-renders.
 */
export function useScrollProgress(barRef: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    let rafId = 0;

    const update = () => {
      rafId = 0;
      const el = barRef.current;
      if (!el) return;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const progress = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      el.style.transform = `scaleX(${progress.toFixed(4)})`;
    };

    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [barRef]);
}

/**
 * Reveals `.scroll-reveal` sections smoothly once they enter the viewport.
 */
export function useScrollReveal(selector = '.scroll-reveal') {
  useEffect(() => {
    const nodes = Array.from(document.querySelectorAll<HTMLElement>(selector));
    if (nodes.length === 0) return;

    if (
      typeof IntersectionObserver === 'undefined' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      nodes.forEach((n) => n.classList.add('is-revealed'));
      return;
    }

    const revealVisible = () => {
      const vh = window.innerHeight || document.documentElement.clientHeight;
      for (const n of nodes) {
        if (!n.classList.contains('is-revealed')) {
          const rect = n.getBoundingClientRect();
          if (rect.top < vh * 0.96) {
            n.classList.add('is-revealed');
            observer.unobserve(n);
          }
        }
      }
    };

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-revealed');
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.06, rootMargin: '0px 0px -24px 0px' },
    );

    nodes.forEach((n) => observer.observe(n));
    const raf = window.requestAnimationFrame(revealVisible);

    return () => {
      window.cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, [selector]);
}
