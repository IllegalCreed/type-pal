import assert from 'node:assert/strict'
import base from '../../packages/reforge/vite.config'
import { islandEntranceTracePlugin } from './island-entrance-trace.mjs'
import { teachingFilmPlugin } from './jiu-jianxian-film.mjs'
import { withPalacePresentation } from './palace-overnight-presentation.mjs'
import { storyTraceSource } from './story-trace-source.mjs'

const config = withPalacePresentation(
  {
    ...base,
    plugins: [...base.plugins, islandEntranceTracePlugin(['s011']), teachingFilmPlugin()],
  },
  { auditAmbience: true },
)

export const teachingFilmBinding = {
  name: 'e2e-016-bind-film-to-frame',
  enforce: 'pre' as const,
  apply: 'serve' as const,
  transform(source: string, id: string) {
    if (storyTraceSource(id) !== 'packages/reforge/src/main.ts') return
    const anchor = 'dither: ditherTransition.active?.lastStep ?? null, tint: ambienceShown,'
    assert.equal(
      source.split(anchor).length,
      2,
      '016 film/dither probe lost the presentation commit',
    )
    return source.replace(
      anchor,
      'dither: globalThis.__teachingFilm ? globalThis.__teachingFilm.takeDither() : (ditherTransition.active?.lastStep ?? null), film: globalThis.__teachingFilm?.takeDrawn(), tint: ambienceShown,',
    )
  },
}

config.plugins.push(teachingFilmBinding)

export default config
