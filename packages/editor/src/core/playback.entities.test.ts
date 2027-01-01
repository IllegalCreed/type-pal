import { type Facing, validateAuthorScenes } from '@type-pal/content'
import { describe, expect, test } from 'vitest'
import {
  dialogue,
  flowOf,
  preview,
  settle,
  target,
} from './__tests__/playback-canonical-fixtures.js'

describe('Canonical preview entity overlays', () => {
  test('a shared pose in a running preview updates and focuses its effective caller', async () => {
    const r = preview()
    const other = { scene: target.scene, entity: 'other' }
    await r.start(
      flowOf([{ kind: 'callScript', script: 'opening', self: other }, dialogue('Opened')]),
      {
        self: target,
        ownerId: target.entity,
        sharedScripts: {
          opening: {
            name: 'Opening',
            self: 'required',
            body: [
              { kind: 'setEntityFacing', target: 'self', facing: 'down' },
              { kind: 'setEntityFrame', target: 'self', frame: 1 },
            ],
          },
        },
      },
    )

    expect(r.p.view.dialog?.cue.rows[0]).toMatchObject({ text: 'Opened' })
    expect([...r.p.view.entity]).toEqual([['other', { facing: 'down', frame: 1 }]])
    expect(r.p.poi).toEqual({ kind: 'entity', id: 'other' })
    r.unchanged()
  })

  test.each<{ col: number; row: number; facing: Facing }>([
    { col: 8, row: 7, facing: 'up' },
    { col: 8, row: 9, facing: 'down' },
    { col: 7, row: 8, facing: 'left' },
    { col: 9, row: 8, facing: 'right' },
    { col: 8, row: 8, facing: 'left' },
    { col: 7, row: 7, facing: 'left' },
    { col: 9, row: 9, facing: 'down' },
    { col: 9, row: 7, facing: 'up' },
    { col: 7, row: 9, facing: 'left' },
  ])('faceEntityToParty uses the current preview overlays at $col/$row', async ({
    col,
    row,
    facing,
  }) => {
    const r = preview()
    await r.run([
      { kind: 'setEntityPos', target, pos: { col: 8, row: 8, height: 7 } },
      { kind: 'setEntityFacing', target, facing: 'left' },
      { kind: 'setEntityFrame', target, frame: 1 },
      { kind: 'teleportParty', pos: { col, row, height: 0 }, facing: 'left' },
      { kind: 'faceEntityToParty', target },
    ])
    expect(r.p.view.entity.get('npc')).toEqual({
      pos: { col: 8, row: 8, height: 7 },
      facing,
      frame: 1,
    })
    expect(r.p.view.entity.has('other')).toBe(false)
    r.unchanged()
  })

  test('a side-cell speaker follows the live trigger until the script disables it', async () => {
    const r = preview()
    const scene = structuredClone(r.authorScene)
    const flow = flowOf([
      { kind: 'setEntityPos', target, pos: { col: 120, row: 87, height: 0 } },
      { kind: 'teleportParty', pos: { col: 121, row: 88, height: 0 }, facing: 'left' },
      { kind: 'faceEntityToParty', target },
      dialogue('first'),
      { kind: 'setEntityTriggerActivation', target, selection: { kind: 'disabled' } },
      { kind: 'faceEntityToParty', target },
      dialogue('second'),
    ])
    scene.entities[0] = {
      ...scene.entities[0]!,
      initialPage: 'talking',
      pages: [
        { id: 'idle', label: 'Idle' },
        {
          id: 'talking',
          label: 'Talking',
          trigger: 'talk',
          triggerActivation: { on: 'interact', range: 2 },
        },
      ],
      behaviors: { trigger: { talk: { order: 0, label: 'Talk', flow } } },
    }
    validateAuthorScenes([scene])
    await r.start(flow, { scene, self: target, timing: 'interactive' })
    expect(r.p.view.dialog?.cue.rows).toEqual([{ text: 'first' }])
    expect(r.p.view.entity.get(target.entity)?.facing).toBe('right')
    r.p.confirmDialog()
    await settle()
    expect(r.p.view.dialog?.cue.rows).toEqual([{ text: 'second' }])
    expect(r.p.view.entity.get(target.entity)?.facing).toBe('down')
    r.unchanged()
  })

  test.each<{ dir: Facing; col: number; row: number }>([
    { dir: 'up', col: 2, row: 2.5 },
    { dir: 'down', col: 2, row: 3.5 },
    { dir: 'left', col: 1.5, row: 3 },
    { dir: 'right', col: 2.5, row: 3 },
  ])('single step $dir followed by pixel nudge composes on the existing overlay', async ({
    dir,
    col,
    row,
  }) => {
    const r = preview(),
      p = r.p
    await r.run([
      { kind: 'stepEntity', target, dir },
      { kind: 'nudgeEntity', target, dx: 16, dy: 8 },
      { kind: 'animEntity', target },
      { kind: 'animEntity', target },
    ])
    expect(p.view.entity.get('npc')).toEqual({
      pos: { col: col + 1, row, height: 4 },
      facing: dir,
      anim: 3,
    })
    expect(p.entityPos('other')).toEqual({ col: 7, row: 8, height: 1 })
    expect(p.view.entity.has('other')).toBe(false)
    r.unchanged()
  })

  test('first nudge starts at scene baseline and zero/positive states hide/show only the target', async () => {
    const r = preview(),
      p = r.p
    await r.start(
      flowOf([
        { kind: 'nudgeEntity', target, dx: -16, dy: 8 },
        { kind: 'setEntityState', target, state: 0 },
        { kind: 'wait', ms: 10 },
        { kind: 'setEntityState', target, state: 2 },
        { kind: 'setEntityFacing', target, facing: 'up' },
      ]),
    )
    expect(p.view.entity.get('npc')).toEqual({ pos: { col: 2, row: 4, height: 4 }, hidden: true })
    p.tick(10)
    await settle()
    expect(p.view.entity.get('npc')).toEqual({
      pos: { col: 2, row: 4, height: 4 },
      hidden: false,
      facing: 'up',
    })
    expect(p.mode).toBe('done')
    r.unchanged()
  })

  test('current lifecycle hide/restore/suspend/remove preserves scene definitions', async () => {
    const r = preview(),
      p = r.p
    await r.start(
      flowOf([
        { kind: 'setEntityFrame', target, frame: 8 },
        { kind: 'hideEntity', target, ticks: 5 },
        { kind: 'wait', ms: 10 },
        { kind: 'restoreEntity', target },
        { kind: 'wait', ms: 10 },
        { kind: 'suspendEntity', target, ticks: 2 },
        { kind: 'wait', ms: 10 },
        { kind: 'removeEntity', target },
      ]),
    )
    expect(p.view.entity.get('npc')).toEqual({ frame: 8, hidden: true })
    p.tick(10)
    await settle()
    expect(p.view.entity.get('npc')).toEqual({ frame: 0, hidden: false })
    p.tick(10)
    await settle()
    expect(p.view.entity.get('npc')).toEqual({ frame: 0, hidden: false })
    p.tick(10)
    await settle()
    expect(p.view.entity.get('npc')).toEqual({ frame: 0, hidden: true })
    expect(p.mode).toBe('done')
    expect(p.view.entity.size).toBe(1)
    r.unchanged()
  })

  test.each([
    false,
    true,
  ])('action loop=%s clears a fixed frame and records stop reset semantics', async (loop) => {
    const r = preview(),
      p = r.p
    await r.run([
      { kind: 'setEntityFrame', target, frame: 5 },
      { kind: 'playEntityAction', target, sprite: 'hero', action: 'walk', loop },
      { kind: 'stopEntityAction', target, reset: loop },
    ])
    expect(p.view.entity.get('npc')).toEqual({ frame: undefined })
    expect(p.view.logs).toEqual([
      `▶ npc 播放动作 hero/walk${loop ? '（循环）' : '（单次）'}`,
      `■ npc 停止动作${loop ? '并重置默认动作' : ''}`,
    ])
    r.unchanged()
  })

  test('owner camera follows its overlay during playback and returns after completion or reset', async () => {
    const r = preview(),
      p = r.p
    expect(p.entityPos('absent')).toBeUndefined()
    await r.start(flowOf([]), { ownerId: 'absent' })
    expect(p.poiPos()).toEqual(r.scene.entry.pos)
    await r.start(
      flowOf([
        { kind: 'nudgeEntity', target, dx: 16, dy: 8 },
        { kind: 'wait', ms: 10 },
      ]),
      { ownerId: 'npc' },
    )
    expect(p.poiPos()).toEqual({ col: 3, row: 3, height: 4 })
    p.tick(10)
    await settle()
    expect(p.presentation.view.player.pos).toEqual(r.scene.entry.pos)
    expect(p.poi).toBeNull()
    p.stop()
    await settle()
    expect(p.entityPos('npc')).toEqual({ col: 2, row: 3, height: 4 })
    expect(p.poiPos()).toEqual(r.scene.entry.pos)
    r.unchanged()
  })
})
