import { useEffect, useRef } from 'react';

/**
 * Ambient 3D-inspired iridescent metallic ribbon canvas echoing Iridescent.AI
 * on pure OLED obsidian black, dimmed safely behind interactive observatory data.
 */
export function IridescentBackdrop() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let rafId = 0;
    let scrollFactor = 0;
    let pointerX = 0.5;

    function resize() {
      if (!canvas || !ctx) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function onScroll() {
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      scrollFactor = window.scrollY / max;
    }

    function onPointerMove(e: PointerEvent) {
      pointerX = e.clientX / Math.max(1, window.innerWidth);
    }

    const ribbonPalette = [
      'rgba(168, 85, 247, 0.42)',
      'rgba(34, 211, 238, 0.46)',
      'rgba(59, 130, 246, 0.36)',
      'rgba(236, 72, 153, 0.34)',
      'rgba(245, 158, 11, 0.28)',
    ];

    function drawFrame(timeMs: number) {
      if (!ctx) return;
      const w = window.innerWidth;
      const h = window.innerHeight;
      const t = reduceMotion ? 0 : timeMs * 0.00035;

      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, w, h);

      // Sweeping diagonal thin-film fins reminiscent of sculptural iridescent blades
      const finCount = 15;
      for (let i = 0; i < finCount; i++) {
        const ratio = i / (finCount - 1);
        const phase = t + ratio * 2.4 + scrollFactor * 2.2 + (pointerX - 0.5) * 0.6;
        const baseX = w * (0.05 + ratio * 0.98);
        const sway = Math.sin(phase) * (w * 0.08);
        const spread = Math.cos(phase * 0.7) * (w * 0.06);

        const grad = ctx.createLinearGradient(
          baseX - 180,
          0,
          baseX + 200,
          h,
        );
        grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
        grad.addColorStop(0.28, ribbonPalette[i % ribbonPalette.length]);
        grad.addColorStop(0.54, ribbonPalette[(i + 1) % ribbonPalette.length]);
        grad.addColorStop(0.8, ribbonPalette[(i + 3) % ribbonPalette.length]);
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');

        ctx.beginPath();
        ctx.moveTo(baseX + sway - 140, -60);
        ctx.bezierCurveTo(
          baseX + spread + 40,
          h * 0.32,
          baseX - spread - 60,
          h * 0.68,
          baseX + sway + 190,
          h + 80,
        );
        ctx.lineTo(baseX + sway + 190 + (34 + (i % 4) * 14), h + 80);
        ctx.bezierCurveTo(
          baseX - spread - 20,
          h * 0.68,
          baseX + spread + 85,
          h * 0.32,
          baseX + sway - 95,
          -60,
        );
        ctx.closePath();

        ctx.fillStyle = grad;
        ctx.fill();

        // Crisp specular rim highlight on thin-film curve
        ctx.strokeStyle =
          i % 3 === 0 ? 'rgba(103, 232, 249, 0.34)' : 'rgba(244, 114, 182, 0.2)';
        ctx.lineWidth = 1.1;
        ctx.stroke();
      }

      // Soft dark atmospheric vignette for WCAG AAA foreground legibility
      const vignette = ctx.createRadialGradient(
        w * 0.5,
        h * 0.38,
        w * 0.1,
        w * 0.5,
        h * 0.5,
        Math.max(w, h) * 0.8,
      );
      vignette.addColorStop(0, 'rgba(0, 0, 0, 0.42)');
      vignette.addColorStop(1, 'rgba(0, 0, 0, 0.88)');
      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, w, h);

      if (!reduceMotion) {
        rafId = window.requestAnimationFrame(drawFrame);
      }
    }

    resize();
    onScroll();
    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    rafId = window.requestAnimationFrame(drawFrame);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pointermove', onPointerMove);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 h-full w-full"
    />
  );
}
