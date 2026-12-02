"use client";
import { useEffect, useRef } from "react";

// Project a sampled terrain into screen space. Painting back to front hides far ridges.
export default function Terrain() {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame,
      last = -100;
    const height = (x, z) => {
      const peak = (cx, cz, w, d, h) =>
        h * Math.exp(-((x - cx) ** 2 / w + (z - cz) ** 2 / d));
      return (
        peak(0.58, 0.53, 0.035, 0.085, 0.78) +
        peak(0.26, 0.72, 0.016, 0.06, 0.38) +
        peak(0.88, 0.45, 0.022, 0.06, 0.42) +
        0.045 * Math.sin(22 * x + 8 * z) * Math.sin(9 * z + 3 * x)
      );
    };
    function draw(time) {
      const w = canvas.clientWidth,
        h = canvas.clientHeight;
      if (!w || !h) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (
        canvas.width !== Math.round(w * dpr) ||
        canvas.height !== Math.round(h * dpr)
      ) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const project = (x, z) => [
        (x * 0.93 + 0.22 * (z - 0.5) + 0.01) * w,
        (0.59 + z * 0.45 - height(x, z) * 0.65) * h,
      ];
      for (let k = 0; k <= 49; k++) {
        const z = k / 49;
        ctx.beginPath();
        for (let j = 0; j <= 120; j++) {
          const [x, y] = project(j / 120, z);
          if (j === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle =
          "rgba(255," +
          Math.round(147 - z * 37) +
          ",83," +
          (0.37 + 0.5 * z) +
          ")";
        ctx.lineWidth = 0.85;
        ctx.stroke();
        const right = project(1, z),
          left = project(0, z);
        ctx.lineTo(right[0], h + 2);
        ctx.lineTo(left[0], h + 2);
        ctx.closePath();
        ctx.fillStyle = "#242625";
        ctx.fill();
      }
      for (const [x, z] of [
        [0.58, 0.53],
        [0.26, 0.72],
        [0.87, 0.46],
      ]) {
        const [px, py] = project(x, z);
        ctx.beginPath();
        ctx.arc(px, py, 3.1, 0, 2 * Math.PI);
        ctx.fillStyle = "#ffd6ad";
        ctx.fill();
        const phase = motion.matches ? 0.45 : (time / 2500 + x) % 1;
        ctx.beginPath();
        ctx.arc(px, py, 5 + 9 * phase, 0, 2 * Math.PI);
        ctx.strokeStyle = "rgba(255,174,111," + (1 - phase) * 0.7 + ")";
        ctx.stroke();
      }
    }
    function tick(time) {
      if (time - last > 65) {
        draw(time);
        last = time;
      }
      if (!motion.matches) frame = requestAnimationFrame(tick);
    }
    function restart() {
      cancelAnimationFrame(frame);
      last = -100;
      frame = requestAnimationFrame(tick);
    }
    const observer = new ResizeObserver(() => draw(performance.now()));
    observer.observe(canvas);
    motion.addEventListener("change", restart);
    restart();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      motion.removeEventListener("change", restart);
    };
  }, []);
  return <canvas className="terrain" ref={ref} aria-hidden="true" />;
}
