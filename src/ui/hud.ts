// The HUD is drawn into a 2D canvas, uploaded as a texture, and rendered as a
// full-screen quad on top of the 3D scene. Everything the player sees is in the
// one game canvas. That matters when the game is captured (a clip, a stream, a
// gameplay recorder): DOM elements around a canvas are not in the capture.

import * as THREE from 'three/webgpu';
import type { Stick } from '../core/input.ts';
import { RUN } from '../game/config.ts';
import type { World } from '../game/sim.ts';

export type HudExtras = {
  best: number;
  muted: boolean;
  touch: boolean;
  backend: string;
  /** Seconds since the run ended, so the results card can fade in. */
  sinceEnd: number;
};

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

export function createHud() {
  const canvas = document.createElement('canvas');
  const g = canvas.getContext('2d')!;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }),
  );
  scene.add(quad);

  let width = 1;
  let height = 1;
  let scale = 1;
  let lastKey = '';

  const text = (value: string, x: number, y: number, size: number, align: CanvasTextAlign, color = '#fff', weight = 700): void => {
    g.font = `${weight} ${size}px ${FONT}`;
    g.textAlign = align;
    g.textBaseline = 'middle';
    g.fillStyle = 'rgba(0,0,0,0.45)';
    g.fillText(value, x + 1.5, y + 1.5);
    g.fillStyle = color;
    g.fillText(value, x, y);
  };

  const pill = (x: number, y: number, w: number, h: number): void => {
    g.fillStyle = 'rgba(10,16,26,0.62)';
    g.beginPath();
    g.roundRect(x, y, w, h, h / 2);
    g.fill();
  };

  const card = (title: string, lines: string[], prompt: string, color: string): void => {
    g.fillStyle = 'rgba(8,12,20,0.6)';
    g.fillRect(0, 0, width, height);
    const unit = Math.min(width / 16, height / 9);
    const cy = height / 2;
    text(title, width / 2, cy - unit * 1.6, unit * 1.05, 'center', color, 800);
    lines.forEach((line, i) => text(line, width / 2, cy - unit * 0.35 + i * unit * 0.62, unit * 0.42, 'center', '#dbe6f5', 500));
    text(prompt, width / 2, cy + unit * 2.1, unit * 0.42, 'center', '#ffc857', 700);
  };

  return {
    scene,
    camera,
    resize(cssWidth: number, cssHeight: number, pixelRatio: number): void {
      scale = pixelRatio;
      width = cssWidth;
      height = cssHeight;
      canvas.width = Math.round(cssWidth * pixelRatio);
      canvas.height = Math.round(cssHeight * pixelRatio);
      texture.dispose();
      lastKey = '';
    },
    draw(world: World, stick: Stick, extras: HudExtras): void {
      // Redraw only when something visible changed. Uploading a full-screen texture every frame is wasted work.
      const key = [
        world.phase, world.collected, Math.ceil(world.timeLeft * (world.timeLeft < 10 ? 10 : 1)), world.score,
        world.streak, extras.muted, extras.best, Math.min(extras.sinceEnd, 1).toFixed(1),
        stick.active ? `${stick.originX | 0},${stick.originY | 0},${stick.x.toFixed(2)},${stick.y.toFixed(2)}` : '',
      ].join('|');
      if (key === lastKey) return;
      lastKey = key;

      g.setTransform(scale, 0, 0, scale, 0, 0);
      g.clearRect(0, 0, width, height);
      const unit = Math.min(width / 16, height / 9);
      const pad = unit * 0.35;
      const barH = unit * 0.8;
      // Leave the top-left corner free: portals put their back button there.
      const left = pad + unit * 1.1;

      if (world.phase !== 'title') {
        // Beacon pips.
        const pipW = unit * 0.3;
        pill(left, pad, pipW * RUN.beacons + unit * 0.5, barH);
        for (let i = 0; i < RUN.beacons; i += 1) {
          g.fillStyle = i < world.collected ? '#4de3c1' : 'rgba(255,255,255,0.22)';
          g.beginPath();
          g.arc(left + unit * 0.4 + i * pipW, pad + barH / 2, unit * 0.1, 0, Math.PI * 2);
          g.fill();
        }
        // Timer, tenths under ten seconds, red under five.
        const low = world.timeLeft < 10;
        const time = low ? world.timeLeft.toFixed(1) : String(Math.ceil(world.timeLeft));
        pill(width / 2 - unit * 0.9, pad, unit * 1.8, barH);
        text(time, width / 2, pad + barH / 2 + 1, unit * 0.5, 'center', world.timeLeft < 5 ? '#ff5d73' : '#fff');
        // Score.
        pill(width - pad - unit * 2.4, pad, unit * 2.4, barH);
        text(String(world.score), width - pad - unit * 0.4, pad + barH / 2 + 1, unit * 0.46, 'right');
        if (world.streak > 1 && world.phase === 'playing') {
          text(`streak x${world.streak}`, width - pad - unit * 0.2, pad + barH + unit * 0.4, unit * 0.32, 'right', '#4de3c1');
        }
      }

      if (stick.active) {
        g.strokeStyle = 'rgba(255,255,255,0.35)';
        g.lineWidth = 3;
        g.beginPath();
        g.arc(stick.originX, stick.originY, 56, 0, Math.PI * 2);
        g.stroke();
        g.fillStyle = 'rgba(255,255,255,0.5)';
        g.beginPath();
        g.arc(stick.originX + stick.x * 56, stick.originY + stick.y * 56, 24, 0, Math.PI * 2);
        g.fill();
      }

      const again = extras.touch ? 'Tap to play again' : 'Press Enter to play again';
      if (world.phase === 'title') {
        card(
          'BEACON RUN',
          [
            `Collect all ${RUN.beacons} beacons before the clock runs out.`,
            'Stay out of the red lanes: a drone hit costs time.',
            extras.touch ? 'Drag anywhere to steer.' : 'Move with W A S D or the arrow keys.',
          ],
          extras.touch ? 'Tap to start' : 'Press Enter to start',
          '#ffffff',
        );
      } else if (world.phase === 'paused') {
        card('PAUSED', [extras.touch ? '' : 'M toggles sound. R restarts.'], extras.touch ? 'Tap to continue' : 'Press Enter to continue', '#ffffff');
      } else if (world.phase === 'won' && extras.sinceEnd > 0.2) {
        card(
          'RUN COMPLETE',
          [`Score ${world.score}   Best ${extras.best}`, `${Math.floor(world.timeLeft)} s left, ${world.hits} hit${world.hits === 1 ? '' : 's'}`, `Arena ${world.seed}`],
          again,
          '#4de3c1',
        );
      } else if (world.phase === 'lost' && extras.sinceEnd > 0.2) {
        const tip = world.hits >= 2 ? 'Tip: the red lanes show where drones fly.' : 'Tip: chain beacons quickly for a streak bonus.';
        card('OUT OF TIME', [`${world.collected} of ${RUN.beacons} beacons   Score ${world.score}`, tip, `Arena ${world.seed}`], again, '#ff5d73');
      }

      if (extras.muted) text('sound off', pad, height - pad - unit * 0.2, unit * 0.28, 'left', 'rgba(255,255,255,0.6)', 500);
      texture.needsUpdate = true;
    },
  };
}
