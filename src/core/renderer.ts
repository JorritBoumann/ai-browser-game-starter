import * as THREE from 'three/webgpu';

export type RendererInfo = { backend: 'webgpu' | 'webgl2'; pixelRatio: number; fallbackReason: string | null };

type AdapterLike = { isFallbackAdapter?: boolean; info?: { isFallbackAdapter?: boolean; description?: string; vendor?: string; architecture?: string } };

/**
 * Decides whether WebGPU is worth using on this device. Having `navigator.gpu`
 * is not enough: a browser can expose a WebGPU adapter that runs on the CPU, or
 * one whose device is lost as soon as it is used. Both draw nothing or crawl,
 * and WebGL 2 on the same machine works. Returns the reason to avoid WebGPU, or null.
 */
async function reasonToAvoidWebGPU(): Promise<string | null> {
  const gpu = (navigator as unknown as { gpu?: { requestAdapter(): Promise<AdapterLike | null> } }).gpu;
  if (!gpu) return 'no WebGPU in this browser';
  try {
    const adapter = await gpu.requestAdapter();
    if (!adapter) return 'no WebGPU adapter';
    const info = adapter.info ?? {};
    if (adapter.isFallbackAdapter || info.isFallbackAdapter) return 'WebGPU adapter is a software fallback';
    if (/swiftshader|llvmpipe|software|lavapipe/i.test(`${info.description ?? ''} ${info.vendor ?? ''} ${info.architecture ?? ''}`)) return 'WebGPU adapter runs on the CPU';
    return null;
  } catch {
    return 'WebGPU adapter request failed';
  }
}

/** A canvas that has been given to WebGPU cannot be reused for WebGL. Swap in a fresh copy. */
function freshCanvas(canvas: HTMLCanvasElement): HTMLCanvasElement {
  const copy = canvas.cloneNode(false) as HTMLCanvasElement;
  canvas.replaceWith(copy);
  return copy;
}

/**
 * One renderer for every device: WebGPU where it really works, WebGL 2
 * everywhere else. The game code is the same on both. `?renderer=webgl` forces
 * the fallback, which is how you test the path older phones take.
 *
 * The canvas that ends up in use is returned: it is a new element when a failed
 * WebGPU start had to be replaced by WebGL.
 */
export async function createRenderer(original: HTMLCanvasElement, forceWebGL: boolean) {
  let canvas = original;
  let fallbackReason = forceWebGL ? 'forced by ?renderer=webgl' : await reasonToAvoidWebGPU();
  let renderer = new THREE.WebGPURenderer({ canvas, antialias: true, forceWebGL: fallbackReason !== null });
  try {
    await renderer.init();
  } catch (error) {
    if (fallbackReason !== null) throw error; // WebGL failed too: nothing left to try
    fallbackReason = `WebGPU failed to start: ${error instanceof Error ? error.message : String(error)}`;
    renderer.dispose();
    canvas = freshCanvas(canvas);
    renderer = new THREE.WebGPURenderer({ canvas, antialias: true, forceWebGL: true });
    await renderer.init();
  }

  const backend = (renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend ? 'webgpu' : 'webgl2';
  if (backend === 'webgpu') {
    // A WebGPU device can be lost later (driver reset, GPU process crash). Come back on WebGL, once.
    const device = (renderer.backend as { device?: { lost?: Promise<{ reason?: string }> } }).device;
    void device?.lost?.then((lost) => {
      if (lost.reason === 'destroyed') return; // we disposed it ourselves
      const url = new URL(location.href);
      if (url.searchParams.get('renderer') === 'webgl') return;
      url.searchParams.set('renderer', 'webgl');
      location.replace(url);
    });
  }

  const coarse = window.matchMedia('(pointer: coarse)').matches;
  // Phones have dense screens and weak GPUs. Capping the pixel ratio is the cheapest frame-time win there is.
  const pixelRatio = Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 2);
  renderer.setPixelRatio(pixelRatio);
  renderer.shadowMap.enabled = !coarse;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.autoClear = false;

  const info: RendererInfo = { backend, pixelRatio, fallbackReason: backend === 'webgl2' ? fallbackReason : null };
  return { renderer, info, canvas };
}
