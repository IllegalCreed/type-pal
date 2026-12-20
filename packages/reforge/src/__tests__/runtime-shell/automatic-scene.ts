import type { AuthorCommand, AuthorSceneDef, SpriteDef } from '@type-pal/content'
import { expect, onTestFinished } from 'vitest'
import { loadCurrentProjectFrom } from '../../project-loader.js'
import { installShellHost } from './dom-host.js'
import { drain } from './driver.js'
import { projectData, shellProject } from './project.js'

export const target = { scene: 'a', entity: 'target' }
export const neighbor = { scene: 'a', entity: 'neighbor' }
export const sprite: SpriteDef = {
  id: 'walker',
  label: 'Walker',
  asset: 'sprite',
  layout: { kind: 'static' },
  poses: {
    gesture: {
      label: 'Gesture',
      steps: [
        { frame: 2, durationMs: 600 },
        { frame: 3, durationMs: 600 },
      ],
    },
  },
}

export function automatic(id: string, body: AuthorCommand[]): AuthorSceneDef['entities'][number] {
  return {
    id,
    sprite: 'walker',
    pos: { col: id === 'neighbor' ? 6 : 4, row: 4, height: 0 },
    facing: 'down',
    pages: [{ id: 'normal', label: 'Normal', auto: 'routine' }],
    initialPage: 'normal',
    behaviors: {
      auto: {
        routine: {
          label: 'Routine',
          order: 0,
          flow: {
            kind: 'stages',
            initial: 'one',
            stages: [{ id: 'one', body, next: { kind: 'complete' } }],
          },
        },
      },
    },
  }
}

export async function bootAutomaticScene(
  first: AuthorSceneDef,
  {
    second,
    observe,
    presentationSprite = sprite,
  }: {
    second?: AuthorSceneDef
    observe?: () => Promise<void>
    presentationSprite?: SpriteDef
  } = {},
) {
  const host = await installShellHost()
  onTestFinished(() => host.close())
  await observe?.()
  const fixture = await shellProject()
  fixture.files['content/scenes/a.json'] = first
  if (second) fixture.files['content/scenes/b.json'] = second
  fixture.files['content/sprites.json'] = [presentationSprite]
  const input = structuredClone(fixture.files)
  const project = await loadCurrentProjectFrom(fixture.source)
  const pristine = structuredClone(projectData(project))
  await (await import('../../main.js')).bootGame(project, {
    kind: 'project',
    projectId: 'shell-project',
  })
  await host.frame(100)
  await drain()
  return {
    h: host,
    fixture,
    unchanged() {
      expect(fixture.files).toEqual(input)
      expect(projectData(project)).toEqual(pristine)
    },
  }
}
