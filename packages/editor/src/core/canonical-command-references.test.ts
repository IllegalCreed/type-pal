import { type AuthorCommand, validateAuthorScenes } from '@type-pal/content'
import { expect, test } from 'vitest'
import { referenceProject } from '../__tests__/current-project-reference-fixture.js'
import { stageFlow } from './__tests__/scene-reference-fixture.js'
import { collectCurrentProjectReferenceIndex } from './project-reference-adapters.js'

test('the named entry indexes every current script owner with its exact command location', async () => {
  const { state, canonical } = await referenceProject((files) => {
    const [scene] = validateAuthorScenes([files['content/scenes/start.json']])
    if (!scene) throw new Error('trial fixture has no entry scene')
    scene.entries = {
      west: { label: '西门', pos: { col: 1, row: 1, height: 0 } },
      east: { label: '东门', pos: { col: 2, row: 1, height: 0 } },
    }
    const load: AuthorCommand = { kind: 'loadScene', scene: scene.id, entryId: 'west' }
    scene.hooks = {
      onEnter: { variants: { arrive: { label: '进入', order: 0, flow: stageFlow([load]) } } },
      onTeleport: { variants: { leave: { label: '传送', order: 0, flow: stageFlow([load]) } } },
    }
    scene.entities.push({
      id: 'guard',
      zone: true,
      pos: { col: 1, row: 1, height: 0 },
      hostile: {
        enemyTeamId: 'practice',
        onLose: [load],
        onVictory: { kind: 'remove' },
        onPlayerFlee: { kind: 'remain' },
      },
      behaviors: {
        trigger: { talk: { label: '西门', order: 0, flow: stageFlow([load]) } },
      },
    })
    files['content/scenes/start.json'] = scene
    files['content/shared-scripts.json'] = {
      route: {
        name: '路线',
        self: 'none',
        body: [
          {
            kind: 'branch',
            cond: { kind: 'inParty', actorId: 'hero' },
            then: [load],
            else: [{ kind: 'loadScene', scene: scene.id }],
          },
        ],
      },
    }
  })
  const index = collectCurrentProjectReferenceIndex(state, canonical)
  const west = index.referencesTo({ kind: 'scene-entry', sceneId: 'start', entryId: 'west' })
  expect(west.map(({ where }) => where).sort()).toEqual([
    'scenes.start.entities.guard.behaviors.trigger.talk.flow.stages.initial.body[0].entryId',
    'scenes.start.entities.guard.hostile.onLose[0].entryId',
    'scenes.start.hooks.onEnter.variants.arrive.flow.stages.initial.body[0].entryId',
    'scenes.start.hooks.onTeleport.variants.leave.flow.stages.initial.body[0].entryId',
    'sharedScripts.route.body[0].then[0].entryId',
  ])
  expect(west.map(({ locator }) => locator.kind)).toEqual(Array<string>(5).fill('canonical-script'))
  expect(index.referencesTo({ kind: 'scene-entry', sceneId: 'start', entryId: 'east' })).toEqual([])
})

test('a shared call points to the exact canonical owner and an unused script has no caller', async () => {
  const { state, canonical } = await referenceProject((files) => {
    files['content/shared-scripts.json'] = {
      route: { name: '路线', self: 'none', body: [{ kind: 'callScript', script: 'helper' }] },
      helper: { name: '辅助', self: 'none', body: [{ kind: 'wait', ms: 10 }] },
    }
  })
  const before = structuredClone(canonical)
  const index = collectCurrentProjectReferenceIndex(state, canonical)
  expect(index.referencesTo({ kind: 'shared-script', id: 'helper' })).toMatchObject([
    {
      where: 'sharedScripts.route.body[0].script',
      source: {
        owner: { kind: 'script-owner', owner: { kind: 'shared-script', scriptId: 'route' } },
      },
      locator: { kind: 'canonical-script' },
    },
  ])
  expect(index.referencesTo({ kind: 'shared-script', id: 'route' })).toEqual([])
  expect(canonical).toEqual(before)
})
