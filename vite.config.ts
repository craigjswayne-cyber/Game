import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import pkg from './package.json' with { type: 'json' }
import { R2 } from './src/game/release2'
// THE VERSION THE APP SHOWS (2.0 QA, 6 Dec 2026): the 2.0 build called itself
// v1.9.20, so a tester's report could not be told from a 1.9.20 one. The app
// shows displayVersion where package.json has one; `version` stays the store's
// last release, which Android's versionName and the landing page read, so no
// store number moves until 2.0 is released.
const version = (pkg as { displayVersion?: string }).displayVersion ?? pkg.version

// This file compiles under tsconfig.node.json, which has no @types/node: the
// project has never needed them and one string is not a reason to start. So the
// stamp is built from plain JavaScript and one environment variable, declared
// here rather than pulled in wholesale.
declare const process: { env: Record<string, string | undefined> }

/**
 * A BUILD STAMP, so a phone can say which build it is running.
 *
 * Two people play this game on two different phones, and the only way to tell a
 * stale tab from a fresh deploy was to hunt for a feature and see whether it had
 * arrived. The title screen now carries the version and the build time in small
 * grey type at the foot of the page.
 *
 * UTC, and it says so. A time that means two different things on two phones is
 * worse than no time at all. The commit comes from GITHUB_SHA, which the deploy
 * runner always sets and a local build never does, so the deployed build - the
 * only one anybody plays - is the one that carries it.
 */
function buildTag(): string {
  const p = (n: number) => String(n).padStart(2, '0')
  const d = new Date()
  const when = `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}`
    + ` ${p(d.getUTCHours())}:${p(d.getUTCMinutes())} UTC`
  const sha = (process.env.GITHUB_SHA ?? '').slice(0, 7)
  return `v${version} · ${when}${sha ? ` · ${sha}` : ''}`
}

/**
 * THE OFFLINE CACHE IS NAMED FOR THE BUILD (1.9.1). public/sw.js kept one
 * fixed cache name, so every build's hashed chunks piled up in the same cache
 * until somebody remembered to bump the name by hand. The copy in dist/ now
 * carries the build's own name, and the worker's activate step clears every
 * other cache when a new build takes over.
 */
function swCacheName() {
  let outDir = 'dist'
  return {
    name: 'sw-cache-name',
    apply: 'build' as const,
    // an absolute --outDir is used as given: joining it to the root sent the
    // stamp looking in a folder that did not exist (code audit, 19 Oct 2026)
    configResolved(c: { root: string; build: { outDir: string } }) {
      outDir = /^([a-zA-Z]:)?[\\/]/.test(c.build.outDir) ? c.build.outDir : `${c.root}/${c.build.outDir}`
    },
    async closeBundle() {
      // no @types/node in this project (see the note above), so the module is
      // named through a variable and typed by hand
      const fsName = 'node:fs/promises'
      const { readFile, writeFile, readdir } = await import(/* @vite-ignore */ fsName) as {
        readFile: (f: string, e: string) => Promise<string>
        writeFile: (f: string, d: string) => Promise<void>
        readdir: (d: string) => Promise<string[]>
      }
      const file = `${outDir}/sw.js`
      const src = await readFile(file, 'utf8').catch(() => null)
      // FAIL THE BUILD, never skip quietly: a build without a stamped sw.js
      // ships an old cache name and an empty precache, and players stay on
      // the previous version offline
      if (src == null) throw new Error(`sw-cache-name: no sw.js in ${outDir}`)
      const name = `rugby-manager-${buildTag().replace(/[^\w.]+/g, '-')}`
      // every script and stylesheet the game is built from, so a screen never
      // opened online still opens offline. AND EVERY LANGUAGE (2.0.1,
      // B-10/B-11): fetched only on first use, a language switched to offline
      // did nothing, and a French phone's first offline relaunch, or the first
      // after an update, came up in English. About 4.3 MB, 1.4 MB over the wire.
      // AND THE FONTS (1.9.4). A face is fetched the first time a screen uses
      // it, and the title screen's faces are fetched before the worker has
      // taken the page, so they were never in its cache, and an update's new
      // cache dropped the rest: offline, once the browser's own cache let them
      // go, the titles fell back to the phone's sans. 22 files, about 400 KB.
      const files = await readdir(`${outDir}/assets`).catch(() => [] as string[])
      // NOT THREE.JS (2.0, review I-7), NOR ANYTHING THAT LOADS IT. three-*.js
      // and the world code are only for the ground (the Infrastructure screen
      // and, since stage 6, the match screen). A new install would otherwise
      // download them in the background whether or not the player ever opens
      // either; the fetch handler caches them on first use. Read off the built
      // chunks themselves: every chunk that imports three-*.js, or imports one
      // that does, and so on (the chunk names are the bundler's to choose, and
      // the world code is shared between the two screens' chunks).
      const statics = new Map<string, string[]>()
      for (const f of files.filter(x => x.endsWith('.js'))) {
        const code = await readFile(`${outDir}/assets/${f}`, 'utf8')
        // from"./x.js" and import"./x.js"; a lazy import("./x.js") is a door, not a load
        statics.set(f, [...code.matchAll(/(?:from|import)\s*["']\.\/([^"']+\.js)["']/g)].map(m => m[1]))
      }
      const world = new Set(files.filter(f => /^three-/.test(f)))
      for (let grew = true; grew;) {
        grew = false
        for (const [f, deps] of statics) if (!world.has(f) && deps.some(d => world.has(d))) { world.add(f); grew = true }
      }
      // and the first download never carries it: an index that loads three is a broken split
      const boot = [...world].find(f => /^index-/.test(f))
      if (boot) throw new Error(`sw-cache-name: ${boot} loads three.js at boot`)
      const assets = files
        // and the title screen logo, which was a broken picture offline
        .filter(f => (/\.(js|css|woff2)$/.test(f) || /^phase-logo.*\.webp$/.test(f)) && !world.has(f))
        .map(f => `./assets/${f}`)
      await writeFile(file, src
        .replace(/const CACHE = '[^']*'/, `const CACHE = '${name}'`)
        .replace(/const PRECACHE = \[\]/, `const PRECACHE = ${JSON.stringify(assets)}`))
    },
  }
}

/* THE 2.0.0 BRAND IN THE FIRST PAINT (release2.ts `brand`): the html carries
   data-brand="2" from the first byte, so the boot splash already shows the new
   art and the logo before any script runs (01-base.css, 07-title.css). Off, the
   page is 1.9.22's exactly. */
function release2Html() {
  return {
    name: 'release2-html',
    transformIndexHtml: {
      order: 'pre' as const,
      handler(html: string) {
        if (!R2.brand) return html
        return html
          .replace('<html lang="en">', '<html lang="en" data-brand="2">')
          .replace(/<img class="bs-mark"[^>]*\/>\s*<hr class="bs-rule" \/>\s*<div class="bs-word">.*?<\/div>/,
            '<img class="bs-logo" src="/src/ui/phase-logo.webp" width="859" height="381" alt="" />')
      },
    },
  }
}

export default defineConfig({
  plugins: [react(), swCacheName(), release2Html()],
  // the dictionaries are 700 to 840 KB each: shipped as a JSON.parse of one
  // string rather than a JavaScript object literal, which a phone parses
  // several times faster (1.9.1)
  json: { stringify: true, namedExports: false },
  base: './',
  define: { __BUILD_TAG__: JSON.stringify(buildTag()) },
  build: {
    target: 'es2020',
    // JUST ABOVE WHAT THE BUILD IS, so growth warns (1.9.1, measured on the
    // build, minified, before gzip): index 1,295 kB (421 kB gzip), the five
    // lazy dictionaries 728 to 803 kB each (fr the largest), lang-en 686 kB,
    // data 278 kB, vendor 140 kB. The index is that size on purpose: the engine
    // and the store are needed at boot, with the screens a session opens on
    // (title, new game, Home, inbox, match day, the wire, saves, the day room),
    // and the other screens are lazy chunks already. The dictionaries are lazy per
    // language, so a phone downloads one of them, never all five. It was 1500,
    // which hid the index growing by another fifth; at 1350 a regression of
    // about 55 kB on the index says so in the build output.
    chunkSizeWarningLimit: 1350,
    rollupOptions: {
      output: {
        // split the stable stuff out so routine updates only invalidate the
        // app chunk: vendor (react etc) and data (the squad database) change
        // far less often than game code
        manualChunks(id) {
          // THREE.JS IS NEVER IN THE FIRST DOWNLOAD (2.0): only the ground on the
          // Infrastructure screen uses it, through import(), so it is its own chunk
          if (id.includes('/node_modules/three/')) return 'three'
          if (id.includes('node_modules')) return 'vendor'
          if (id.includes('/src/data/')) return 'data'
          // English is read by every career, including the engine's stored
          // English, so it loads at boot; its own chunk means a code-only
          // update does not make every phone download it again
          if (id.endsWith('/src/locales/en.json')) return 'lang-en'
        },
      },
    },
  },
})
