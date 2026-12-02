import React, { useEffect, useRef } from 'react';

/**
 * Live animated background: a slow drifting particle field with linking
 * lines plus three CSS light orbs (violet / purple / blue).
 *
 * It is purely decorative:
 *  - fixed behind all content, pointer-events: none
 *  - pauses when the tab is hidden
 *  - honours prefers-reduced-motion and the owner "animations" theme switch
 */
export default function AnimatedBackground() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    const disabled = document.documentElement.dataset.anim === 'off';
    if (reduce || disabled) {
      canvas.style.display = 'none';
      return undefined;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const COLORS = ['#a855f7', '#7c3aed', '#3b82f6', '#22d3ee'];
    let width = 0;
    let height = 0;
    let dpr = 1;
    let raf = 0;
    let particles = [];

    const build = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Density scales with the viewport but stays capped so phones stay smooth.
      const count = Math.min(96, Math.max(28, Math.round((width * height) / 26000)));
      particles = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.22,
        vy: (Math.random() - 0.5) * 0.22,
        r: Math.random() * 1.7 + 0.7,
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
      }));
    };

    const draw = () => {
      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < -20) p.x = width + 20;
        if (p.x > width + 20) p.x = -20;
        if (p.y < -20) p.y = height + 20;
        if (p.y > height + 20) p.y = -20;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.globalAlpha = 0.55;
        ctx.fill();

        for (let j = i + 1; j < particles.length; j += 1) {
          const q = particles[j];
          const dx = p.x - q.x;
          const dy = p.y - q.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 132) {
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(q.x, q.y);
            ctx.strokeStyle = p.color;
            ctx.globalAlpha = (1 - dist / 132) * 0.16;
            ctx.lineWidth = 1;
            ctx.stroke();
          }
        }
      }
      ctx.globalAlpha = 1;
      raf = window.requestAnimationFrame(draw);
    };

    const start = () => {
      if (!raf) raf = window.requestAnimationFrame(draw);
    };
    const stop = () => {
      if (raf) {
        window.cancelAnimationFrame(raf);
        raf = 0;
      }
    };
    const onVisibility = () => (document.hidden ? stop() : start());
    const onResize = () => {
      build();
    };

    build();
    start();
    window.addEventListener('resize', onResize);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      stop();
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  return (
    <div className="bg-scene" aria-hidden="true">
      <div className="bg-orb bg-orb-violet" />
      <div className="bg-orb bg-orb-purple" />
      <div className="bg-orb bg-orb-blue" />
      <div className="bg-grid" />
      <canvas ref={canvasRef} className="bg-canvas" />
    </div>
  );
}
