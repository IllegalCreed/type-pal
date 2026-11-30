import {
  type AuthorCommand,
  validateActors,
  validateAssetCatalog,
  validateAuthorEnemies,
} from '@type-pal/content'
import { expect, test } from 'vitest'
import { referenceProject } from '../__tests__/current-project-reference-fixture.js'
import { originalPortrait, pngBytes } from './__tests__/portrait-bytes.js'
import { collectEditorDialoguePortraitReferences } from './actor-references.js'
import { sha256Hex } from './binary-signature.js'
import { assertProjectSaveValid } from './project-diagnostics.js'

test('shared and defeat dialogue keep distinct portrait locations in the saved author projection', async () => {
  const bytes = pngBytes(originalPortrait)
  const sha256 = await sha256Hex(bytes)
  const { state } = await referenceProject((files) => {
    const portrait = 'portrait.trial'
    const path = 'assets/authored/portraits/trial.png'
    const catalog = validateAssetCatalog(files['assets/index.json'])
    catalog.assets[portrait] = {
      kind: 'portrait',
      path,
      mediaType: 'image/png',
      bytes: bytes.byteLength,
      sha256,
      origin: { kind: 'authored' },
    }
    files['assets/index.json'] = catalog
    files[path] = bytes

    const actors = validateActors(files['content/actors.json'])
    const hero = actors.find(({ id }) => id === 'hero')
    if (!hero) throw new Error('trial fixture has no hero')
    hero.portraits = { default: portrait }
    files['content/actors.json'] = actors
    const cue = {
      kind: 'dialog',
      cue: {
        identity: { kind: 'actor', actor: hero.id, portrait: { kind: 'default', side: 'left' } },
        rows: [{ text: hero.name }],
        slot: 'bottom',
      },
    } satisfies AuthorCommand
    files['content/shared-scripts.json'] = {
      trial: { name: '试炼对白', self: 'none', body: [cue] },
    }

    const [enemy] = validateAuthorEnemies(files['content/enemies.json'])
    if (!enemy) throw new Error('trial fixture has no enemy')
    files['content/enemies.json'] = [{ ...enemy, onDefeated: [cue] }]
  })
  assertProjectSaveValid(state)
  expect(collectEditorDialoguePortraitReferences(state)).toEqual([
    {
      actorId: 'hero',
      portraitKind: 'default',
      where: 'sharedScripts.trial.body[0].cue.identity.portrait',
      label: '共享脚本 试炼对白',
      locator: { kind: 'shared-script', scriptId: 'trial' },
    },
    {
      actorId: 'hero',
      portraitKind: 'default',
      where: 'enemies[0](dummy).onDefeated[0].cue.identity.portrait',
      label: '敌人 dummy',
      locator: { kind: 'enemy', enemyId: 'dummy' },
    },
  ])
  expect(state.scriptChunks).toEqual({})
})
