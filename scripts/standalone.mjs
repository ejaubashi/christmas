import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { build } from 'vite'

// A single, self-contained holiday card for opening directly via file://.
const ornament = process.argv.includes('--ornament')
const bundle = await build({
  configFile: false,
  build: {
    write: false,
    assetsInlineLimit: Infinity,
    modulePreload: false,
    rolldownOptions: {
      input: ornament ? 'ornament/index.html' : 'index.html',
      output: { codeSplitting: false },
    },
  },
})
const file = (kind) => bundle.output.find((f) => f.fileName.endsWith(kind))
const dataUrl = async (name, mime) =>
  'data:' + mime + ';base64,' + (await readFile('public/' + name)).toString('base64')
const js = file('.js').code.replace(/<\/script/gi, '<\\/script')
const css = file('.css').source
const html = file('.html')
  .source.replace(
    /<script type="module"[^>]*><\/script>/,
    () => '<script type="module">' + js + '</script>',
  )
  .replace(/<link rel="stylesheet"[^>]*>/, () => '<style>' + css + '</style>')
  .replace(/<link rel="preload"[^>]*>/, '')
  .replace('href="./ornament/"', 'href="https://ejaubashi.github.io/christmas/ornament/"')
  .replace('href="../#tree"', 'href="https://ejaubashi.github.io/christmas/#tree"')
  .replaceAll('/night.webp', await dataUrl('night.webp', 'image/webp'))
  .replaceAll('/snowflake.svg', await dataUrl('snowflake.svg', 'image/svg+xml'))
  .replace(
    '</body>',
    '<template id="licenses">' +
      (await readFile('public/NOTICE.txt', 'utf8')) +
      '</template></body>',
  )
await mkdir('standalone', { recursive: true })
await writeFile(ornament ? 'standalone/ornament.html' : 'standalone/noel.html', html)
