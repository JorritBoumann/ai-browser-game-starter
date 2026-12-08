import type { InputState } from '../game/sim.ts';

export type Stick = { active: boolean; originX: number; originY: number; x: number; y: number };

const STICK_RADIUS = 56;

// Physical key codes, not characters: WASD stays WASD on AZERTY and Dvorak,
// and a recorder that logs `event.code` gets a stable key map.
const KEYS = {
  up: ['KeyW', 'ArrowUp'],
  down: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
} as const;

export type Controls = {
  state: InputState;
  stick: Stick;
  /** True on a device whose main pointer is a finger. */
  touch: boolean;
  update(): void;
  onAction(handler: (action: 'confirm' | 'pause' | 'mute' | 'restart') => void): void;
};

export function createControls(target: HTMLElement): Controls {
  const held = new Set<string>();
  const stick: Stick = { active: false, originX: 0, originY: 0, x: 0, y: 0 };
  const state: InputState = { moveX: 0, moveZ: 0 };
  let stickPointer = -1;
  let handler: (action: 'confirm' | 'pause' | 'mute' | 'restart') => void = () => {};

  const gameKeys = new Set<string>([...Object.values(KEYS).flat(), 'Space', 'Enter']);

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    // Keep arrows and space from scrolling the page the game is embedded in.
    if (gameKeys.has(event.code)) event.preventDefault();
    held.add(event.code);
    if (event.code === 'Escape' || event.code === 'KeyP') handler('pause');
    else if (event.code === 'KeyM') handler('mute');
    else if (event.code === 'KeyR') handler('restart');
    else if (event.code === 'Enter' || event.code === 'Space') handler('confirm');
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  // Keys held while the window loses focus never send keyup. Drop them.
  window.addEventListener('blur', () => held.clear());

  target.addEventListener('pointerdown', (event) => {
    target.focus();
    handler('confirm');
    if (event.pointerType === 'mouse' || stickPointer !== -1) return;
    stickPointer = event.pointerId;
    stick.active = true;
    stick.originX = event.clientX;
    stick.originY = event.clientY;
    stick.x = 0;
    stick.y = 0;
    target.setPointerCapture(event.pointerId);
  });
  target.addEventListener('pointermove', (event) => {
    if (event.pointerId !== stickPointer) return;
    const dx = event.clientX - stick.originX;
    const dy = event.clientY - stick.originY;
    const length = Math.hypot(dx, dy);
    const scale = length > STICK_RADIUS ? STICK_RADIUS / length : 1;
    stick.x = (dx * scale) / STICK_RADIUS;
    stick.y = (dy * scale) / STICK_RADIUS;
  });
  const release = (event: PointerEvent): void => {
    if (event.pointerId !== stickPointer) return;
    stickPointer = -1;
    stick.active = false;
    stick.x = 0;
    stick.y = 0;
  };
  target.addEventListener('pointerup', release);
  target.addEventListener('pointercancel', release);
  target.addEventListener('contextmenu', (event) => event.preventDefault());

  const any = (codes: readonly string[]): boolean => codes.some((code) => held.has(code));

  return {
    state,
    stick,
    touch: window.matchMedia('(pointer: coarse)').matches,
    update() {
      let x = (any(KEYS.right) ? 1 : 0) - (any(KEYS.left) ? 1 : 0);
      let z = (any(KEYS.down) ? 1 : 0) - (any(KEYS.up) ? 1 : 0);
      if (stick.active) {
        x = stick.x;
        z = stick.y;
      }
      state.moveX = x;
      state.moveZ = z;
    },
    onAction(next) { handler = next; },
  };
}
