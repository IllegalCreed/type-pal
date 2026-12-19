import { expect, test } from 'vitest'
import bindings from './__tests__/pal-monster-bindings.json' with { type: 'json' }
import { palPresentationHost } from './pal-presentation-host.js'
import { palScenes } from './pal-scene-fixture.js'

// The PAL common tail (41127–41129) is shared by a specific set of triggers.
// Check membership separately from execution so a substitution cannot hide a missing case.
const expected = Object.entries(bindings).flatMap(([scene, ids]) =>
  ids.map((entity) => ({ scene, entity })),
)
const monsterCases = palScenes.flatMap((scene) =>
  scene.entities.flatMap((entity) => {
    const body = entity.behaviors?.trigger?.default?.flow.stages[0]?.body
    if (
      body?.[0]?.kind !== 'startBattle' ||
      body[1]?.kind !== 'hideEntity' ||
      body[2]?.kind !== 'fade' ||
      body[2].dir !== 'out' ||
      body[2].ms !== 600
    )
      return []
    return [{ scene: scene.id, entity: entity.id }]
  }),
)

test('消怪尾的 93 个场景实体地址与原清单一致', () => {
  const addresses = (list: typeof monsterCases) => list.map((e) => `${e.scene}/${e.entity}`).sort()
  expect(new Set(addresses(expected)).size).toBe(93)
  expect(expected).toHaveLength(93)
  expect(addresses(monsterCases)).toEqual(addresses(expected))
})

for (const target of expected) {
  test.each([
    'victory',
    'playerFled',
    'defeat',
  ] as const)(`${target.scene}/${target.entity} %s 只提交对应结局`, async (battleResult) => {
    const run = palPresentationHost(target.scene, { battleResult })
    expect(await run.activate(target.entity)).toBe(true)
    const commands = run.effects.map((e) => e.command)
    const life = run.world.entityLifecycles?.[target.scene]?.[target.entity]
    switch (battleResult) {
      case 'victory':
        expect(commands).toEqual([
          { kind: 'hideEntity', target, ticks: 800 },
          { kind: 'fade', dir: 'out', ms: 600 },
          { kind: 'fade', dir: 'in', ms: 600 },
        ])
        expect(life).toEqual({ phase: 'despawned', remainingTicks: 800 })
        expect(run.fade.value).toBe(0)
        break
      case 'playerFled':
        expect(commands).toEqual([{ kind: 'suspendEntity', target, ticks: 15 }])
        expect(life).toEqual({ phase: 'suspended', remainingTicks: 15 })
        expect(run.fade.value).toBe(0)
        break
      case 'defeat':
        expect(commands).toEqual([
          { kind: 'playMusic', asset: 'music.pal.001' },
          { kind: 'fade', color: 'red', dir: 'out', ms: 900 },
          expect.objectContaining({ kind: 'dialog' }),
          { kind: 'loadLastSave' },
        ])
        expect(life).toBeUndefined()
        expect(run.fade.value).toBe(1)
        break
    }
  })
}
