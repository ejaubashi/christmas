# Noël

[Open Noël on GitHub Pages](https://ejaubashi.github.io/christmas/). The camera rises from wrapped gifts to the star and pulls back to reveal the whole tree under the northern lights. The page runs entirely in the browser. The wish form plays a local animation and clears the text on submission. It sends nothing to a server.

## The Midnight Village

After the camera pulls back, select **Visit village** on the tree. On phones the entrance sits beside **Make a wish**. You can also find it in the Ornaments view or [open the ornament directly](https://ejaubashi.github.io/christmas/ornament/).

- Drag to rotate and tilt the glass. Tap it or scroll down to fly into the square. **Shake the snow** sends flakes swirling around the village.
- Tap inside the village to send a light to the star. Turn on sound to play bells at different pitches. Select **Back to the ornament** or scroll up to leave the square. The **Noël** link takes you back to the full tree.
- With the scene focused, use Left and Right to turn, Enter to enter or leave, Space to light the star and Escape to leave. Reduced motion starts paused, skips the flight, and switches the star between two brightness levels.
- The interactive village requires WebGL 2. Browsers without it display a still render and a link back to the tree.

## Run locally

Use Node.js 22.12+ or 24 LTS and npm. From this directory, run `npm ci` and then `npm run dev`.

- `npm test` checks the camera path, framing, star visibility, and glass refraction on desktop and mobile layouts.
- `npm run build` generates the static site in `dist/`. Deploy its contents together, including `NOTICE.txt`. Asset paths are relative so the site can live under a subdirectory.
- `npm run preview` serves the production build locally.
- `npm run standalone` builds a separate, self-contained `standalone/noel.html` with the scripts, fonts, and images embedded.
- `npm run standalone:ornament` builds `standalone/ornament.html`. Each standalone scene works offline. The navigation links between scenes open the corresponding GitHub Pages URLs.

## Tree controls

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

### How the ornament works

The [Three.js portal example](https://threejs.org/examples/webgl_portal.html) demonstrates rendering a second world into a texture. Here, `ornament/world.js` builds a miniature scene with procedural mountains, houses, pines, a snowman and a decorated tree. The camera moves through one continuous 3D space. Foreground scenery sinks out of sight as the visitor rotates the ornament.

`ornament/lens.js` uses a [WebGL render target](https://threejs.org/docs/pages/WebGLRenderTarget.html) and a custom shader. It samples the scene at slightly different coordinates for each color channel, adds reflections near the rim, and uses lower mip levels for the glow around windows. The glass effect recedes during the flight. The inverse projection in `ornament/framing.js` keeps animated lights aligned with the tree. Snow and light trails continue animating between 3D redraws.

The fir branches behind the ornament were generated for this scene. The small globe on the tree is a still render of the 3D village. Both pages opt into [cross-document view transitions](https://developer.mozilla.org/en-US/docs/Web/CSS/@view-transition) when the browser supports them and the visitor allows motion. Ordinary links handle navigation everywhere.
