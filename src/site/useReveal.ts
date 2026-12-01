import { useEffect } from 'react';

/** Adds `.in` to `.reveal` elements as they scroll into view. Re-scans when `key` changes or content loads. */
export function useReveal(key: unknown) {
  useEffect(() => {
    let io: IntersectionObserver | null = null;
    const scan = () => {
      const els = document.querySelectorAll<HTMLElement>('.reveal:not(.in)');
      if (!('IntersectionObserver' in window)) { els.forEach((el) => el.classList.add('in')); return; }
      io?.disconnect();
      io = new IntersectionObserver((entries) => {
        entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('in'); io?.unobserve(en.target); } });
      }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
      els.forEach((el) => io!.observe(el));
    };
    scan();
    let t = 0;
    const mo = new MutationObserver(() => { clearTimeout(t); t = window.setTimeout(scan, 50); });
    mo.observe(document.getElementById('root')!, { childList: true, subtree: true });
    return () => { io?.disconnect(); mo.disconnect(); clearTimeout(t); };
  }, [key]);
}
