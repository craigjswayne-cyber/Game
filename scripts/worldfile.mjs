// Folds the dist-world build of the 2.0 technical test into one HTML file.
//   npx vite build -c vite.world.config.ts && node scripts/worldfile.mjs [out]
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
const dist = resolve('dist-world')
const out = process.argv[2] ?? resolve(dist, 'phase-2-world-test.html')
let html = readFileSync(resolve(dist, 'world-test.html'), 'utf8')
const js = readFileSync(resolve(dist, html.match(/src="\.\/(assets\/[^"]+\.js)"/)[1]), 'utf8')
const cssM = html.match(/href="\.\/(assets\/[^"]+\.css)"/)
const css = cssM ? readFileSync(resolve(dist, cssM[1]), 'utf8') : ''
html = html
  .replace(/<script[^>]*src="[^"]+"[^>]*><\/script>/, () => `<script type="module">${js.replace(/<\/script/gi, '<\\/script')}</script>`)
  .replace(/<link[^>]*rel="stylesheet"[^>]*>/, () => `<style>${css.replace(/<\/style/gi, '<\\/style')}</style>`)
  .replace(/<link[^>]*rel="modulepreload"[^>]*>\s*/g, '')
writeFileSync(out, html)
console.log(out, (html.length / 1024).toFixed(0) + ' KB')
