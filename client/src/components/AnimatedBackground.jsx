import React, { useEffect, useRef } from 'react';
import { useSite } from '../site.jsx';
import './background.css';

/**
 * Lightweight layered background:
 *  - three CSS-animated light orbs (GPU transform/opacity only, no JS cost)
 *  - one canvas particle field throttled to ~30fps, paused when the tab is hidden
 *  - fully disabled for `prefers-reduced-motion` or when the owner turns
 *    animations/background effects off in Theme & Appearance.
 */
const HUES = ['139, 92, 246', '34, 211, 238', '168, 85, 247'];

export default function AnimatedBackground() {
  const site = useSite() || {};
  const appearance = site.appearance || (site.site && site.site.appearance) || {};
  const effect = appearance.backgroundEffect || appearance.background || 'particles';
  const animationsOn = appearance.animations !== false;
  const enabled = animationsOn && effect !== 'none';
  const strength = effect === 'subtle' ? 0.5 : 1;
  const canvasRef = useRef(null);

  useEffect(() => {
    if (!enabled) return undefined;
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;

    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return undefined;

    let w = 0;
    let h = 0;
    let raf = 0;
    let last = 0;
    let visible = !document.hidden;
    const particles = [];

    const seed = () => {
      particles.length = 0;
      const count = Math.round((window.innerWidth < 760 ? 12 : 24) * strength);
      for (let i = 0; i < count; i += 1) {
        particles.push({
          x: Math.random() * w,
          y: Math.random() * h,
          r: 0.7 + Math.random() * 1.9,
          vx: (Math.random() - 0.5) * 0.22,
          vy: (Math.random() - 0.5) * 0.22,
          a: 0.18 + Math.random() * 0.42,
          c: HUES[i % HUES.length],
        });
      }
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seed();
    };

    const tick = (t) => {
      raf = requestAnimationFrame(tick);
      if (!visible || t - last < 34) return;
      last = t;
      ctx.clearRect(0, 0, w, h);
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < -8) p.x = w + 8;
        if (p.x > w + 8) p.x = -8;
        if (p.y < -8) p.y = h + 8;
        if (p.y > h + 8) p.y = -8;
        ctx.globalAlpha = p.a;
        ctx.fillStyle = `rgb(${p.c})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    const onVisibility = () => { visible = !document.hidden; };

    resize();
    raf = requestAnimationFrame(tick);
    window.addEventListener('resize', resize, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [enabled, strength]);

  return (
    <div className={`bg-root${enabled ? '' : ' bg-static'}`} aria-hidden="true">
      <span className="bg-orb orb-1" />
      <span className="bg-orb orb-2" />
      <span className="bg-orb orb-3" />
      <span className="bg-grid" />
      {enabled ? <canvas ref={canvasRef} className="bg-canvas" /> : null}
    </div>
  );
}
