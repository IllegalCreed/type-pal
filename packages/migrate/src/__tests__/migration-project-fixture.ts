import { rmSync } from 'node:fs'
import { join } from 'node:path'
import { onTestFinished } from 'vitest'
import { guardFixture, put } from './migration-guard-fixture.js'

/** Each test owns the repository and its external sibling until its last assertion. */
export function projectFixture() {
  const fixture = guardFixture()
  onTestFinished(() => rmSync(fixture.root, { recursive: true, force: true }))
  const project = join(fixture.repo, 'projects/pal')
  return {
    ...fixture,
    project,
    write(path: string, text: string) {
      put(join(project, path), text)
    },
  }
}
