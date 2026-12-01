import type { LoadSceneCommand, SceneTransitionProfile } from '@type-pal/content'
import { checkCommands } from '@type-pal/content'
import { describe, expect, test } from 'vitest'
import { makeLoadScene, retargetLoadScene } from './command-form-world.js'

const sourceTiming: SceneTransitionProfile = {
  kind: 'source',
  outMs: 180,
  inMs: 240,
  color: 'black',
  evidenceId: 'fixture.scene-transition',
}

describe('makeLoadScene field preservation', () => {
  test('default mode carries only the scene and optional patches', () => {
    const bare = makeLoadScene('other', { mode: 'default' })
    expect(bare).toEqual({ kind: 'loadScene', scene: 'other' })
    const full = makeLoadScene('other', { mode: 'default' }, 'left', sourceTiming)
    expect(full).toEqual({
      kind: 'loadScene',
      scene: 'other',
      facing: 'left',
      transition: sourceTiming,
    })
    checkCommands([full], 'sceneTarget.makeLoadScene')
  })

  test('entry mode keeps the named entry and optional fields', () => {
    const command = makeLoadScene('other', { mode: 'entry', entryId: 'door' }, 'up', sourceTiming)
    expect(command).toEqual({
      kind: 'loadScene',
      scene: 'other',
      entryId: 'door',
      facing: 'up',
      transition: sourceTiming,
    })
    checkCommands([command], 'sceneTarget.makeLoadScene')
  })

  test('pos mode deep-copies the temporary position so later mutation cannot leak in', () => {
    const pos = { col: 3, row: 5, height: 2 }
    const command = makeLoadScene('other', { mode: 'pos', pos })
    pos.col = 99
    expect(command).toEqual({
      kind: 'loadScene',
      scene: 'other',
      pos: { col: 3, row: 5, height: 2 },
    })
    checkCommands([command], 'sceneTarget.makeLoadScene')
  })
})

describe('retargetLoadScene field preservation', () => {
  const expectations: readonly {
    name: string
    input: LoadSceneCommand
    expected: LoadSceneCommand
  }[] = [
    {
      name: 'default target keeps facing and source timing',
      input: {
        kind: 'loadScene',
        scene: 'start',
        facing: 'right',
        transition: sourceTiming,
      },
      expected: { kind: 'loadScene', scene: 'other', facing: 'right', transition: sourceTiming },
    },
    {
      name: 'named entry resets to the default landing without carrying the old entry',
      input: {
        kind: 'loadScene',
        scene: 'start',
        entryId: 'door',
        facing: 'up',
        transition: sourceTiming,
      },
      expected: { kind: 'loadScene', scene: 'other', facing: 'up', transition: sourceTiming },
    },
    {
      name: 'temporary coordinates reset to the default landing without carrying the old pos',
      input: {
        kind: 'loadScene',
        scene: 'start',
        pos: { col: 7, row: 8, height: 1 },
        facing: 'up',
        transition: sourceTiming,
      },
      expected: { kind: 'loadScene', scene: 'other', facing: 'up', transition: sourceTiming },
    },
  ]

  test.each(expectations)('$name', ({ input, expected }) => {
    const before = structuredClone(input)
    const next = retargetLoadScene(input, 'other')
    expect(next).toEqual(expected)
    expect(input, 'input was mutated').toEqual(before)
    checkCommands([next], 'sceneTarget.retargetLoadScene')
  })
})
