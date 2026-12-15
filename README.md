# Noël

[Open Noël on GitHub Pages](https://ejaubashi.github.io/christmas/). The camera rises from wrapped gifts to the star and pulls back to reveal the whole tree under the northern lights. The page runs entirely in the browser. The wish form plays a local animation and clears the text on submission. It sends nothing to a server.

## Run locally

Use Node.js 22.12+ or 24 LTS and npm. From this directory, run `npm ci` and then `npm run dev`.

- `npm test` checks the camera path, framing, and star visibility on desktop and mobile layouts.
- `npm run build` generates the static site in `dist/`. Deploy its contents together, including `NOTICE.txt`. Asset paths are relative so the site can live under a subdirectory.
- `npm run preview` serves the production build locally.
- `npm run standalone` builds a separate, self-contained `standalone/noel.html` with the scripts, fonts, and images embedded.

## Controls

- Use the four view buttons to visit the gifts, ornaments, star, and full tree. The mouse wheel and vertical swipes let you move continuously along the same path. The up and down arrow keys step between views.
- Drag horizontally or use the left and right arrow keys to rotate. Select a colored bauble to change the lights. Tap the gifts or the star for a surprise.
- Skip the opening with Escape or Skip intro. Use the circular arrow to replay it. Reduced-motion mode starts paused at the full tree.
- Sound starts off. Turn it on and tap different heights to play chimes. Enter or Space also plays a note when the scene has focus.

## Rendering

- `src/tree.js` generates the seeded 3D geometry. The instanced fir sprays, reflective ornament shaders, and additive light sprites are in `src/materials.js` and `src/renderer.js`.
- [Three.js](https://threejs.org/docs/#WebGLRenderer) r187 uses WebGL2 for the custom GLSL materials. This keeps the scene compatible with browsers where [WebGPU](https://developer.mozilla.org/en-US/docs/Web/API/WebGPU_API) is unavailable. The [WebGPU renderer](https://threejs.org/manual/en/webgpurenderer) has a different material pipeline.
- `src/camera.js` provides framing and projection for the perspective flight. `src/gifts.js` builds the packages and bows. `src/sky.js` and `src/effects.js` animate the sky, snow, and traveling lights.
- Software renderers reuse a full-height orthographic render during the climb. Rotation and palette changes redraw the model. The foreground layer in `src/gifts.webp` is a render of the gift meshes. Without WebGL2, `src/fallback.js` projects the same tree coordinates onto Canvas 2D with simpler reflections.
- `src/music.js` synthesizes the music, chimes, and reverb in the browser. No sound files, API keys, or third-party requests are needed at runtime.
- The winter background was generated for this project. Three.js and the locally bundled Cormorant Garamond and Manrope fonts are credited in `public/NOTICE.txt`.
