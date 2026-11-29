"use client";

import { useEffect, useRef } from "react";

// Falling snow over the whole page, drawn on a canvas that ignores taps.
// Flakes nearer the viewer are bigger, faster and brighter; a slow wind
// gusts them sideways. With reduced motion it's a still, light snowfall.

interface Flake {
  x: number;
  y: number;
  depth: number; // 0 (far) to 1 (near)
  size: number; // radius in CSS pixels
  speed: number; // pixels per second, downwards
  sway: number; // pixels either side of its path
  swayRate: number; // radians per second
  phase: number;
  angle: number;
  spin: number; // radians per second
  crystal: boolean;
}

const AREA_PER_FLAKE = 6500; // CSS px² of screen per flake
const MAX_FLAKES = 160;
const CRYSTAL_SHARE = 0.1;
const SPRITE = 64; // sprite size in device pixels

/** A random number between `min` and `max`. */
function between(min: number, max: number): number {
  const value = min + Math.random() * (max - min);
  return value;
}

/** A new flake somewhere on screen (or just above it, if `fromTop`). */
function makeFlake(width: number, height: number, fromTop: boolean): Flake {
  const crystal = Math.random() < CRYSTAL_SHARE;
  const depth = crystal ? between(0.55, 1) : Math.random() ** 1.6;
  const size = crystal ? between(3.5, 6.5) : 0.7 + depth * 2.6;
  const flake: Flake = {
    x: Math.random() * width,
    y: fromTop ? -size * 2 : Math.random() * height,
    depth,
    size,
    speed: 16 + depth * 58 + Math.random() * 10,
    sway: between(6, 22) * (0.4 + depth),
    swayRate: between(0.4, 1.2),
    phase: Math.random() * Math.PI * 2,
    angle: Math.random() * Math.PI,
    spin: between(-0.6, 0.6),
    crystal,
  };
  return flake;
}

/** Reads the snow colour and shadow from the theme tokens. */
function snowStyle(): { colour: string; shadow: string } {
  const css = getComputedStyle(document.documentElement);
  const style = {
    colour: css.getPropertyValue("--snow").trim() || "#ffffff",
    shadow: css.getPropertyValue("--snow-shadow").trim() || "transparent",
  };
  return style;
}

/** A soft round flake, drawn once and scaled for each flake. */
function dotSprite(colour: string, shadow: string): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = SPRITE;
  canvas.height = SPRITE;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const c = SPRITE / 2;
    ctx.shadowColor = shadow;
    ctx.shadowBlur = SPRITE * 0.12;
    const fill = ctx.createRadialGradient(c, c, 0, c, c, SPRITE * 0.32);
    fill.addColorStop(0, colour);
    fill.addColorStop(0.55, colour);
    fill.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(c, c, SPRITE * 0.32, 0, Math.PI * 2);
    ctx.fill();
  }
  return canvas;
}

/** A six-armed snow crystal with little branches. */
function crystalSprite(colour: string, shadow: string): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = SPRITE;
  canvas.height = SPRITE;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const c = SPRITE / 2;
    const arm = SPRITE * 0.4;
    ctx.translate(c, c);
    ctx.strokeStyle = colour;
    ctx.lineCap = "round";
    ctx.lineWidth = SPRITE * 0.05;
    ctx.shadowColor = shadow;
    ctx.shadowBlur = SPRITE * 0.08;
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -arm);
      for (const at of [0.45, 0.72]) {
        const branch = arm * (at === 0.45 ? 0.3 : 0.2);
        ctx.moveTo(0, -arm * at);
        ctx.lineTo(-branch, -arm * at - branch);
        ctx.moveTo(0, -arm * at);
        ctx.lineTo(branch, -arm * at - branch);
      }
      ctx.stroke();
      ctx.rotate(Math.PI / 3);
    }
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(0, 0, SPRITE * 0.06, 0, Math.PI * 2);
    ctx.fill();
  }
  return canvas;
}

/** Full-screen falling snow. Decorative only. */
export default function Snowfall() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) {
      return;
    }
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let width = 0;
    let height = 0;
    let flakes: Flake[] = [];
    let dot = dotSprite("#ffffff", "transparent");
    let crystal = crystalSprite("#ffffff", "transparent");
    let frame = 0;
    let last = performance.now();

    /** Redraws the sprites in the current theme's snow colour. */
    function paintSprites() {
      const { colour, shadow } = snowStyle();
      dot = dotSprite(colour, shadow);
      crystal = crystalSprite(colour, shadow);
    }

    /** Matches the canvas to the window and keeps the flake count in step. */
    function resize() {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas!.width = Math.round(width * ratio);
      canvas!.height = Math.round(height * ratio);
      ctx!.setTransform(ratio, 0, 0, ratio, 0, 0);
      const wanted = Math.min(
        MAX_FLAKES,
        Math.round((width * height) / AREA_PER_FLAKE),
      );
      const count = still ? Math.round(wanted * 0.6) : wanted;
      while (flakes.length < count) {
        flakes.push(makeFlake(width, height, false));
      }
      flakes = flakes.slice(0, count);
    }

    /** Draws every flake where it is now. */
    function draw() {
      ctx!.clearRect(0, 0, width, height);
      for (const f of flakes) {
        const sprite = f.crystal ? crystal : dot;
        // Sprites are drawn with the flake's radius filling about 0.32 of them.
        const box = (f.size / 0.32) * (f.crystal ? 0.8 : 1);
        ctx!.globalAlpha = f.crystal ? 0.55 + f.depth * 0.35 : 0.3 + f.depth * 0.6;
        if (f.crystal) {
          ctx!.save();
          ctx!.translate(f.x, f.y);
          ctx!.rotate(f.angle);
          ctx!.drawImage(sprite, -box / 2, -box / 2, box, box);
          ctx!.restore();
        } else {
          ctx!.drawImage(sprite, f.x - box / 2, f.y - box / 2, box, box);
        }
      }
      ctx!.globalAlpha = 1;
    }

    /** Moves the flakes on by `dt` seconds, with a gusting wind. */
    function step(now: number, dt: number) {
      const t = now / 1000;
      const wind = Math.sin(t * 0.13) * 14 + Math.sin(t * 0.37 + 1.3) * 7;
      for (const f of flakes) {
        f.phase += f.swayRate * dt;
        f.angle += f.spin * dt;
        f.y += f.speed * dt;
        f.x += (wind * (0.3 + f.depth) + Math.cos(f.phase) * f.sway * f.swayRate) * dt;
        if (f.y > height + f.size * 2) {
          Object.assign(f, makeFlake(width, height, true));
        }
        if (f.x < -10) {
          f.x += width + 20;
        } else if (f.x > width + 10) {
          f.x -= width + 20;
        }
      }
    }

    function tick(now: number) {
      // Cap the step so flakes don't jump after the tab was in the background.
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      step(now, dt);
      draw();
      frame = requestAnimationFrame(tick);
    }

    paintSprites();
    resize();
    draw();
    if (!still) {
      frame = requestAnimationFrame(tick);
    }

    function onResize() {
      resize();
      draw();
    }
    window.addEventListener("resize", onResize);

    // The day/night toggle changes the snow colour.
    const themeWatch = new MutationObserver(() => {
      paintSprites();
      draw();
    });
    themeWatch.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", onResize);
      themeWatch.disconnect();
    };
  }, []);

  const snow = <canvas ref={canvasRef} className="snowfall" aria-hidden="true" />;
  return snow;
}
