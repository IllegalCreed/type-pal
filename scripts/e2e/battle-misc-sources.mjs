import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { battleFoundationInputSources } from './battle-foundation-scenarios.mjs'

/** The two status pages use RGM portraits, separate from the battle HUD faces. */
export async function battleMiscSources(root, members) {
  const json = async (path) => JSON.parse(await readFile(resolve(root, path), 'utf8'))
  const [common, { roles }, actors, { assets }] = await Promise.all([
    battleFoundationInputSources(root),
    json('data/extracted/data/player-roles.json'),
    json('projects/pal/content/actors.json'),
    json('projects/pal/assets/index.json'),
  ])
  const portraits = members.map(({ gameRole, actorId }) => {
    const actor = actors.find(({ id }) => id === actorId)
    const asset = assets[actor.portraits.default]
    assert.equal(asset?.kind, 'portrait')
    const raw = `images/portraits/${String(roles[gameRole].avatar).padStart(2, '0')}.png`
    assert.equal(asset.origin.ref, raw)
    return [`data/extracted/${raw}`, `projects/pal/${asset.path}`]
  })
  const ui = 'packages/reforge/src/engine-chrome/assets/ui'
  const digits = [
    [19, 'num'],
    [29, 'num-blue'],
    [56, 'num-cyan'],
  ].flatMap(([first, style]) =>
    Array.from({ length: 10 }, (_, index) => [
      `data/extracted/images/ui/frame-${first + index}.png`,
      `${ui}/${style}/${index}.png`,
    ]).flat(),
  )
  return [
    ...common,
    ...portraits.flat(),
    ...digits,
    'data/extracted/images/battle/bg/000.png',
    `${ui}/status/bg.png`,
    `${ui}/num/slash.png`,
    'scripts/e2e/battle-game.config.mts',
    'scripts/e2e/battle-reforge.config.mts',
    'scripts/e2e/battle-reforge-adapter.mjs',
    'packages/game/src/present/menu/draw-player-status.ts',
    'packages/reforge/src/menu/menu-box.ts',
  ]
}
