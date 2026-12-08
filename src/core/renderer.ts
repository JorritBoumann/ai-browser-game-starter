import * as THREE from 'three/webgpu';

export type RendererInfo = { backend: 'webgpu' | 'webgl2'; pixelRatio: number };

/**
 * One renderer for every device: WebGPU where the browser has it, WebGL 2
 * everywhere else. Three.js picks the backend during init(), so the game code
 * is the same on both. `?renderer=webgl` forces the fallback, which is how you
 * test the path most phones on older systems will take.
 */
export async function createRenderer(canvas: HTMLCanvasElement, forceWebGL: boolean) {
  const renderer = new THREE.WebGPURenderer({ canvas, antialias: true, forceWebGL });
  await renderer.init();

  const coarse = window.matchMedia('(pointer: coarse)').matches;
  // Phones have dense screens and weak GPUs. Capping the pixel ratio is the cheapest frame-time win there is.
  const pixelRatio = Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 2);
  renderer.setPixelRatio(pixelRatio);
  renderer.shadowMap.enabled = !coarse;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.autoClear = false;

  const backend = (renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend ? 'webgpu' : 'webgl2';
  const info: RendererInfo = { backend, pixelRatio };
  return { renderer, info };
}
