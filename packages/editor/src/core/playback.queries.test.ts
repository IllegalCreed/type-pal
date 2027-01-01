import type { AuthorCondition } from '@type-pal/content'
import { describe, expect, test } from 'vitest'
import { flowOf, preview, settle, target } from './__tests__/playback-canonical-fixtures.js'
import { Playback } from './playback.js'
import { emptyScriptPreviewLibrary, parseScriptPreviewLibrary } from './script-preview-library.js'

describe('Canonical preview query and scratch boundaries', () => {
  test.each<{ name: string; cond: AuthorCondition; expected: number }>([
    { name: 'inventory', cond: { kind: 'hasItem', itemId: 'potion', atLeast: 2 }, expected: -1 },
    { name: 'ownership', cond: { kind: 'ownsItem', itemId: 'potion' }, expected: -1 },
    { name: 'equipment', cond: { kind: 'itemEquipped', itemId: 'potion' }, expected: -1 },
    { name: 'party', cond: { kind: 'inParty', actorId: 'hero' }, expected: -1 },
    { name: 'money', cond: { kind: 'hasMoney', atLeast: 1 }, expected: -1 },
    { name: 'full-health', cond: { kind: 'allFullHp' }, expected: 1 },
    { name: 'current-entity', cond: { kind: 'entityInScene', target }, expected: 1 },
    {
      name: 'foreign-entity',
      cond: { kind: 'entityInScene', target: { scene: 'elsewhere', entity: 'npc' } },
      expected: -1,
    },
    { name: 'facing-local', cond: { kind: 'facingEntity', target, range: 2 }, expected: -1 },
  ])('preview query $name selects the explicit arm', async ({ cond, expected }) => {
    const r = preview()
    await r.run([
      {
        kind: 'branch',
        cond,
        then: [{ kind: 'giveMoney', delta: 1 }],
        else: [{ kind: 'giveMoney', delta: -1 }],
      },
    ])
    expect(r.p.view.logs).toEqual([`💰 ${expected > 0 ? '+' : ''}${expected} 钱`])
  })

  test('party queries follow the preset and live replacements, including a replay', async () => {
    const { scene, authorScene } = preview()
    const actorsById = {
      hero: { id: 'hero', name: 'name.hero', spriteId: 'same' },
      guest: { id: 'guest', name: 'name.guest', spriteId: 'same' },
    }
    const preset = (party: string[]) =>
      parseScriptPreviewLibrary({
        ...emptyScriptPreviewLibrary(),
        states: [
          { id: 'city', name: '入城', scenes: [{ sceneId: scene.id, entities: [] }], party },
        ],
      }).states[0]!
    const check = (actorId: string) => ({
      kind: 'branch' as const,
      cond: { kind: 'inParty' as const, actorId },
      then: [{ kind: 'giveMoney' as const, delta: 1 }],
      else: [{ kind: 'giveMoney' as const, delta: -1 }],
    })
    const initialState = preset(['hero', 'guest'])
    const p = new Playback(scene, { initialState })
    const flow = flowOf([
      check('guest'),
      { kind: 'setParty', members: ['hero'] },
      check('guest'),
      check('hero'),
    ])
    const options = { scene: authorScene, sharedScripts: {}, actorsById }
    try {
      for (let i = 0; i < 2; i++) {
        p.playCanonical('gate', flow, options)
        await settle()
        expect(p.mode).toBe('done')
        expect(p.view.logs.filter((log) => log.startsWith('💰'))).toEqual([
          '💰 +1 钱',
          '💰 -1 钱',
          '💰 +1 钱',
        ])
        p.stop()
      }
      expect(initialState.party).toEqual(['hero', 'guest'])
    } finally {
      p.stop()
    }
    expect(() => preset(['hero', 'hero'])).toThrow('ID重复')
  })

  test('scratch flag and variable changes drive branches but are discarded on the next run', async () => {
    const r = preview()
    const query = flowOf([
      {
        kind: 'branch',
        cond: {
          kind: 'any',
          of: [
            { kind: 'flag', flag: 'visited', is: true },
            { kind: 'var', var: 'count', op: '==', value: 5 },
          ],
        },
        then: [{ kind: 'giveMoney', delta: 1 }],
        else: [{ kind: 'giveMoney', delta: -1 }],
      },
    ])
    await r.run([
      { kind: 'setFlag', flag: 'visited', value: true },
      { kind: 'setVar', var: 'count', value: 2 },
      { kind: 'addVar', var: 'count', delta: 3 },
      {
        kind: 'branch',
        cond: {
          kind: 'all',
          of: [
            { kind: 'flag', flag: 'visited', is: true },
            { kind: 'var', var: 'count', op: '==', value: 5 },
          ],
        },
        then: [{ kind: 'giveMoney', delta: 5 }],
      },
    ])
    expect(r.p.view.logs).toEqual(['💰 +5 钱'])
    await r.start(query)
    expect(r.p.view.logs).toEqual(['💰 -1 钱'])
    expect(r.p.mode).toBe('done')
    r.unchanged()
  })

  test('foreign relative placement fails visibly without committing a following command', async () => {
    const r = preview(),
      p = r.p
    await r.start(
      flowOf([
        {
          kind: 'setEntityPosRelParty',
          target: { scene: 'elsewhere', entity: 'npc' },
          dcol: 1,
          drow: 2,
        },
        { kind: 'giveMoney', delta: 99 },
      ]),
    )
    expect(p.mode).toBe('done')
    expect(p.activePath).toBeNull()
    expect(p.view.entity.size).toBe(0)
    expect(p.view.logs).toEqual(['⚠ 预览中断：预览相对摆位不属于当前场景: elsewhere/npc'])
    r.unchanged()
  })

  test('scene preview evaluates both live entity overlays after movement and keeps the strict fractional boundary', async () => {
    const r = preview()
    const to = { scene: target.scene, entity: 'other' }
    const cond = { kind: 'entitiesNear' as const, from: target, to, range: 0.5 }
    await r.start(
      flowOf([
        {
          kind: 'branch',
          cond,
          then: [{ kind: 'giveMoney', delta: 1000 }],
          else: [{ kind: 'giveMoney', delta: 1 }],
        },
        { kind: 'moveEntity', target: to, to: { col: 2.5, row: 3, height: 4 }, speed: 'normal' },
        {
          kind: 'branch',
          cond,
          then: [{ kind: 'giveMoney', delta: 1000 }],
          else: [{ kind: 'giveMoney', delta: 2 }],
        },
        { kind: 'nudgeEntity', target: to, dx: -4, dy: -2 },
        { kind: 'setEntityState', target: to, state: 0 },
        {
          kind: 'branch',
          cond,
          then: [{ kind: 'giveMoney', delta: 3 }],
          else: [{ kind: 'giveMoney', delta: 1000 }],
        },
      ]),
    )
    expect(r.p.view.logs).toEqual(['💰 +1 钱'])
    for (let turn = 0; turn < 40 && r.p.mode !== 'done'; turn++) {
      r.p.tick(130)
      await settle()
    }
    expect(r.p.mode).toBe('done')
    expect(r.p.view.logs.filter((line) => line.startsWith('💰'))).toEqual([
      '💰 +1 钱',
      '💰 +2 钱',
      '💰 +3 钱',
    ])
    r.unchanged()
  })
})
