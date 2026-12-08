# Stack notes

**Last checked: 8 December 2026.** Browser game tech changes monthly and an agent's training data is older than this file. The `refresh-stack` skill re-checks everything here. Verify against the linked primary source before relying on a detail.

## What this starter uses

| | Version installed | Why |
| --- | --- | --- |
| three.js | 0.187 (r187, 30 Oct 2026) | Largest ecosystem, smallest runtime for a 3D web game, one renderer for WebGPU and WebGL 2 |
| Vite | 8 | Dev server and build |
| TypeScript | 7 | `erasableSyntaxOnly`, so Node runs the simulation files directly with no build step |
| Playwright | 1.65 | Browser tests and screenshots on desktop and phone profiles |
| Node.js | 22.18 or later | Runs `.ts` files natively (`npm run sim`) |

Starter build: about 0.8 MB, 0.22 MB gzipped, no asset files.

## Rendering: WebGPU with a WebGL 2 fallback

- `WebGPURenderer` from `three/webgpu` uses WebGPU when the browser has it and falls back to WebGL 2 by itself. One code path. `forceWebGL: true` (here `?renderer=webgl`) forces the fallback for testing.
- WebGPU is on by default in Chrome and Edge on desktop and Android 12+, in Safari 26 on macOS and iOS, and in Firefox on Windows and Apple Silicon Macs. Firefox on Linux and Android is still behind a flag. Global reach is quoted at around 87 to 88%; WebGL 2 at around 96%. Poki reported about 68% of its own players on WebGPU-capable devices in June 2026, a reminder that a real game audience runs older hardware than the global average. Sources: [three.js in 2026](https://www.utsubo.com/blog/threejs-2026-what-changed), [web games stack 2026](https://app.cinevva.com/guides/web-games-stack-2026), [Poki on building web games in 2026](https://poki.com/blog/building-web-browser-games-2026).
- `navigator.gpu` existing does not mean WebGPU can draw. A browser on a machine with no GPU can expose a WebGPU adapter that runs on the CPU and loses its device mid-frame: no picture, and the only clue is a console error. `src/core/renderer.ts` asks for the adapter first, uses WebGL 2 when it is a software one, retries on WebGL 2 when WebGPU fails to start, and reloads on WebGL 2 if the device is lost later. `tests/webgpu.spec.ts` runs the game with WebGPU forced on to keep that working. (Found by pointing [browser-game-audit](https://github.com/JorritBoumann/browser-game-audit) at this starter.)
- So: ship both paths, test both, and treat WebGL 2 on a mid-range phone as the baseline. WebGPU is not automatically faster. It pays off with many draw calls and GPU compute; measure before leaning on it.

## three.js changes that break remembered code

From the release notes as summarised in [three.js in 2026](https://www.utsubo.com/blog/threejs-2026-what-changed); check the official [migration guide](https://github.com/mrdoob/three.js/wiki/Migration-Guide) for the release you are on.

| Release | Change |
| --- | --- |
| r182 (Dec 2025) | `PCFShadowMap` is soft; `PCFSoftShadowMap` deprecated. `colorBufferType` renamed `outputBufferType` |
| r183 (Feb 2026) | `PostProcessing` renamed `RenderPipeline`. `Clock` deprecated for `Timer`. `llms.txt` docs for AI tools. `WebGLCubeRenderTarget` does not work on `WebGPURenderer` |
| r184 (Apr 2026) | TSL and node materials also run on `WebGLRenderer`. `FBXLoader` converts Z-up to Y-up |
| r185 (Jun 2026) | WebXR on `WebGPURenderer`, clustered lighting. Premultiplied alpha changed: set an opaque clear colour if blending looks wrong |
| r186 (Sep 2026) | `PCFSoftShadowMap` removed. CommonJS build deprecated, minified builds removed. `SunLight` addon with cascaded shadows. Custom `Object3D` subclasses must call `super.dispose()` |
| r187 (Oct 2026) | `CubeUVReflectionMapping` removed. Custom lights register through `CustomLight.registerNode()` |

Always true on `WebGPURenderer`: no `ShaderMaterial`, `RawShaderMaterial` or `onBeforeCompile`. Custom shading is TSL.

## When to pick something else

| Need | Pick | Note |
| --- | --- | --- |
| Sprite-heavy 2D | Phaser 4 (released 10 Apr 2026) | A rewrite on WebGL, not WebGPU. The general-purpose 2D choice |
| 2D with your own engine code | PixiJS 8 | WebGL and WebGPU renderers; a drawing layer, not a game framework |
| 3D with an editor and team workflow | PlayCanvas or Babylon.js | Both have WebGPU paths |
| Real physics | Rapier (Wasm) | Skip it until hand-written collision stops being enough. Wasm threads need cross-origin isolation headers, which many hosts and portals cannot set |
| One codebase for web, mobile and PC | Unity 6.6 or Godot | Larger downloads; check each portal's size limits first |

Sources: [Phaser 4, PixiJS 8, Kaplay in 2026](https://playfox.org/news/html5-engine-2026/), [web games stack 2026](https://app.cinevva.com/guides/web-games-stack-2026).

## Assets

- Models: glTF binary (`.glb`), meshopt compression.
- Textures: KTX2 (Basis). A 2k PNG that is 4 MB on disk can be 16 MB in GPU memory; KTX2 stays compressed on the GPU.
- Audio: Web Audio API directly, or Howler.js when you need sprites and format fallbacks.
- First ten seconds of the game in the first download, everything else lazy.
