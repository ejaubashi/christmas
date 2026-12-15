# Noël

An interactive Christmas card with a procedural 3D fir, a moonlit winter landscape, and an original Web Audio score. The page runs entirely in the browser. The wish form plays a local animation and clears the text on submission. It sends nothing to a server.

## Run locally

Use Node.js 22.12+ or 24 LTS and npm. From this directory, run `npm ci` and then `npm run dev`.

- `npm run build` generates the static site in `dist/`. Deploy its contents together, including `NOTICE.txt`. Asset paths are relative so the site can live under a subdirectory.
- `npm run preview` serves the production build locally.
- `npm run standalone` builds a separate, self-contained `standalone/noel.html` with the scripts, fonts, and images embedded.

## Controls

Drag horizontally or focus the scene and use the left and right arrow keys. Select a colored bauble to change the lights. Tap the scene at different heights to play chimes with sound enabled. Enter and Space also play a note when the scene has focus. Sound starts off. The pause button freezes the snowfall and sparkle effects. Reduced-motion mode starts paused.

## Rendering

- `src/tree.js` generates the seeded 3D geometry. The instanced fir sprays, reflective ornament shaders, and additive light sprites are in `src/materials.js` and `src/renderer.js`.
- [Three.js](https://threejs.org/docs/#WebGLRenderer) r187 uses WebGL2 for the custom GLSL materials. This keeps the scene compatible with browsers where [WebGPU](https://developer.mozilla.org/en-US/docs/Web/API/WebGPU_API) is unavailable. The [WebGPU renderer](https://threejs.org/manual/en/webgpurenderer) has a different material pipeline.
- `src/scene.js` redraws the model on demand and runs atmospheric effects independently. Without WebGL2, `src/fallback.js` projects the same 3D coordinates onto Canvas 2D with simpler reflections.
- `src/music.js` synthesizes the music, chimes, and reverb in the browser. No sound files, API keys, or third-party requests are needed at runtime.
- The winter background was generated for this project. Three.js and the locally bundled Cormorant Garamond and Manrope fonts are credited in `public/NOTICE.txt`.
