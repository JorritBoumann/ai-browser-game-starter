// The debug hooks main.ts installs in dev and with ?debug=1.
type GameDiagnostics = {
  frame: number;
  phase: 'title' | 'playing' | 'paused' | 'won' | 'lost';
  seed: number;
  score: number;
  collected: number;
  total: number;
  timeLeft: number;
  hits: number;
  player: { x: number; z: number; vx: number; vz: number };
  beacons: { x: number; z: number; taken: boolean }[];
  drones: { x: number; z: number }[];
  backend: 'webgpu' | 'webgl2';
  fallbackReason: string | null;
  embedded: boolean;
  drawCalls: number;
  triangles: number;
};

interface Window {
  __GAME__: {
    diagnostics(): GameDiagnostics;
    seed(value: number): { seed: number };
    setState(name: GameDiagnostics['phase']): { state: string };
  };
}
