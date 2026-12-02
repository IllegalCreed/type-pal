import assert from 'node:assert/strict'
import base from '../../packages/reforge/vite.config'
import { islandEntranceTracePlugin } from './island-entrance-trace.mjs'
import { teachingFilmPlugin } from './jiu-jianxian-film.mjs'
import { withPalacePresentation } from './palace-overnight-presentation.mjs'

const config = withPalacePresentation(
  {
    ...base,
    plugins: [...base.plugins, islandEntranceTracePlugin(['s011']), teachingFilmPlugin()],
  },
  { auditAmbience: true },
)

config.plugins.push({
  name: 'e2e-016-bind-film-to-frame',
  enforce: 'pre',
  apply: 'serve',
  transform(source, id) {
    if (!id.endsWith('/packages/reforge/src/main.ts')) return
    const anchor = 'dither: ditherTransition.active?.lastStep ?? null, tint: ambienceShown,'
    assert.equal(
      source.split(anchor).length,
      2,
      '016 film/dither probe lost the presentation commit',
    )
    return source.replace(
      anchor,
      'dither: globalThis.__teachingFilm?.takeDither(), film: globalThis.__teachingFilm?.takeDrawn(), tint: ambienceShown,',
    )
  },
})

export default config
