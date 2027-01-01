import {
  type Facing,
  type SceneDef,
  type SpriteLayout,
  validateAuthorScenes,
  type WalkSpeed,
} from '@type-pal/content'
import { describe, expect, test } from 'vitest'
import { flowOf, preview, settle, target } from './__tests__/playback-canonical-fixtures.js'
import { Playback } from './playback.js'

describe('Canonical preview movement', () => {
  test.each<{ speed: WalkSpeed; step: number }>([
    { speed: 'slow', step: 200 },
    { speed: 'normal', step: 130 },
    { speed: 'fast', step: 100 },
    { speed: 'run', step: 50 },
  ])('party speed $speed accumulates partial ticks and finishes at exact endpoint', async ({
    speed,
    step,
  }) => {
    const r = preview(),
      p = r.p
    const to = { col: 1, row: 0, height: 5 }
    await r.start(
      flowOf([
        { kind: 'setPartyFacing', facing: 'left', gesture: 3 },
        { kind: 'moveParty', to, speed },
        { kind: 'giveMoney', delta: 1 },
      ]),
    )
    expect(p.tick(step - 1)).toBe(true)
    expect(p.view.player.pos).toEqual({ col: 0, row: 0, height: 2 })
    expect(p.view.player.gesture).toBe(3)
    p.tick(1)
    expect(p.view.player).toEqual({
      pos: { col: 0.5, row: 0, height: 2 },
      facing: 'right',
      gesture: null,
      spriteId: null,
      walkStep: 1,
    })
    expect(p.view.logs).toEqual([])
    p.tick(step)
    await settle()
    expect(p.view.player.pos).toEqual(to)
    expect(p.view.logs).toEqual(['💰 +1 钱'])
    expect(p.mode).toBe('done')
    expect(p.tick(step)).toBe(false)
    r.unchanged()
  })

  test.each([
    { scenario: 'second stride', frame: 2, landed: true, expected: 0 },
    { scenario: 'first stride', frame: 1, landed: true, expected: 2 },
    { scenario: 'ambiguous standing pose', frame: 0, landed: true, expected: 1 },
    { scenario: 'out-of-cycle pose', frame: 7, landed: true, expected: 1 },
    { scenario: 'no touch', frame: 2, landed: false, expected: 1 },
    { scenario: 'different position', frame: 2, landed: true, wrongTile: true, expected: 1 },
    { scenario: 'four-frame layout', frame: 2, landed: true, otherLayout: true, expected: 1 },
    { scenario: 'explicit pose first', frame: 2, landed: true, staticPose: true, expected: 1 },
  ])('field landing with $scenario advances from frame $frame to step $expected', async (fixture) => {
    const { scene, authorScene } = preview()
    const { pos } = scene.entry
    const player = { pos, facing: 'right' as const, frame: fixture.frame }
    const p = new Playback(scene, { initialPlayer: player })
    const layout: SpriteLayout = { kind: 'directional', framesPerDir: fixture.otherLayout ? 4 : 3 }
    const position = fixture.wrongTile ? { ...pos, col: pos.col + 0.5 } : pos
    const opening = fixture.staticPose
      ? [{ kind: 'setPartyFacing' as const, facing: 'right' as const, gesture: 2 }]
      : []
    const flow = flowOf([
      ...opening,
      {
        kind: 'repeat',
        count: 2,
        body: [
          { kind: 'nudgeParty', dx: 10, dy: 10, facing: 'right' },
          { kind: 'wait', ms: 100 },
        ],
      },
    ])
    try {
      expect(p.view.player).toMatchObject({ pos, facing: 'right', gesture: fixture.frame })
      p.playCanonical('field-landing', flow, {
        scene: authorScene,
        sharedScripts: {},
        actorsById: {},
        ...(fixture.landed ? { touchLanding: { position, layout } } : {}),
      })
      await settle()
      expect(p.view.player).toMatchObject({
        facing: 'right',
        gesture: null,
        walkStep: fixture.expected,
      })
      // A (10, 10) pixel nudge on the 32×16 isometric grid.
      expect(p.view.player.pos).toEqual({ col: 15 / 16, row: 5 / 16, height: 2 })
      p.tick(100)
      await settle()
      expect(p.view.player.pos).toEqual({ col: 15 / 8, row: 5 / 8, height: 2 })
      expect(p.view.player.walkStep).toEqual((fixture.expected + 1) % 4)
      p.stop()
      expect(p.view.player).toMatchObject({ pos, facing: 'right', gesture: fixture.frame })
      expect(p.view.player.walkStep).toBeUndefined()
    } finally {
      p.stop()
    }
  })

  test('turning in place between nudges settles the previous stride before the next step', async () => {
    const r = preview()
    const p = r.p
    const wait = { kind: 'wait', ms: 100 } as const
    await r.start(
      flowOf([
        { kind: 'nudgeParty', dx: 16, dy: -8 },
        wait,
        { kind: 'nudgeParty', dx: 0, dy: 0, facing: 'left' },
        wait,
        { kind: 'nudgeParty', dx: -16, dy: 8, facing: 'left' },
        wait,
      ]),
    )
    const landing = { col: 0, row: -1, height: 2 }
    expect(p.view.player).toMatchObject({ pos: landing, facing: 'down', walkStep: 1 })
    p.tick(100)
    await settle()
    expect(p.view.player).toMatchObject({ pos: landing, facing: 'left' })
    expect(p.view.player.walkStep).toBeUndefined()
    p.tick(100)
    await settle()
    expect(p.view.player).toMatchObject({ pos: r.scene.entry.pos, facing: 'left', walkStep: 3 })
    r.unchanged()
  })

  test('party nudges advance real gait through waits and leave explicit poses to the author', async () => {
    const r = preview()
    const p = r.p
    const step = { kind: 'nudgeParty', dx: 16, dy: -8 } as const
    const wait = { kind: 'wait', ms: 100 } as const
    const pose = { kind: 'setPartyFacing', facing: 'down', gesture: 2 } as const
    const script = flowOf([
      pose,
      { kind: 'nudgeParty', dx: 0, dy: 0 },
      wait,
      step,
      wait,
      step,
      wait,
      step,
      wait,
      step,
      wait,
      pose,
      wait,
    ])
    await r.start(script)
    expect(p.view.player.gesture).toBe(2)
    expect(p.view.player.walkStep).toBeUndefined()
    for (const [index, phase] of [1, 2, 3, 0].entries()) {
      p.tick(100)
      await settle()
      expect(p.view.player.pos).toEqual({ col: 0, row: -(index + 1), height: 2 })
      expect(p.view.player.walkStep).toBe(phase)
      expect(p.view.player.gesture).toBeNull()
    }
    p.tick(100)
    await settle()
    expect(p.view.player.gesture).toBe(2)
    expect(p.view.player.walkStep).toBeUndefined()
    p.stop()
    await r.start(flowOf([step, wait]))
    expect(p.view.player.walkStep).toBe(1)
    r.unchanged()
  })

  test('fast entity walks half a tile on beats one and three', async () => {
    const r = preview(),
      p = r.p
    const to = { col: 2, row: 2, height: 4 }
    await r.start(flowOf([{ kind: 'moveEntity', target, to, speed: 'fast' }]), { ownerId: 'npc' })
    p.tick(100)
    expect(p.entityPos('npc')).toEqual({ col: 2, row: 2.5, height: 4 })
    p.tick(199)
    expect(p.view.entity.get('npc')?.walkStep).toBe(1)
    p.tick(1)
    await settle()
    expect(p.entityPos('npc')).toEqual(to)
    expect(p.mode).toBe('done')
    r.unchanged()
  })

  test.each<{ col: number; row: number; facing: Facing }>([
    { col: -1, row: -2, facing: 'up' },
    { col: -2, row: -1, facing: 'left' },
    { col: 1, row: 2, facing: 'down' },
    { col: 2, row: 1, facing: 'right' },
  ])('pixel-axis quadrant faces $facing on the first entity step', async ({ col, row, facing }) => {
    const r = preview(),
      p = r.p
    await r.start(
      flowOf([
        { kind: 'setEntityFrame', target, frame: 7 },
        {
          kind: 'moveEntity',
          target,
          to: { col: 2 + col, row: 3 + row, height: 9 },
          speed: 'normal',
        },
      ]),
      { ownerId: 'npc' },
    )
    expect(p.poiPos()).toEqual({ col: 2, row: 3, height: 4 })
    p.tick(130)
    expect(p.view.entity.get('npc')).toEqual({
      frame: undefined,
      walkStep: 1,
      facing,
      pos: { col: 2 + Math.sign(col) * 0.5, row: 3 + Math.sign(row) * 0.5, height: 4 },
    })
    expect(p.poiPos()).toEqual(p.entityPos('npc'))
    p.tick(390)
    await settle()
    expect(p.entityPos('npc')).toEqual({ col: 2 + col, row: 3 + row, height: 9 })
    expect(p.view.entity.get('npc')?.walkStep).toBe(4)
    expect(p.view.entity.has('other')).toBe(false)
    expect(p.mode).toBe('done')
    r.unchanged()
  })

  test.each([
    2, 8,
  ])('a move without planar displacement preserves facing at height %s', async (height) => {
    const r = preview(),
      p = r.p
    const to = { col: 0, row: 0, height }
    await r.start(flowOf([{ kind: 'moveParty', to, speed: 'fast' }]))
    p.tick(100)
    await settle()
    expect(p.view.player.pos).toEqual(to)
    expect(p.view.player.facing).toBe('down')
    expect(p.mode).toBe('done')
    r.unchanged()
  })

  test('preview of a skew approach stops the shorter projected component on its own beat', async () => {
    const r = preview()
    const to = { col: -1, row: 2, height: 5 }
    await r.start(flowOf([{ kind: 'moveParty', to, speed: 'fast' }]))
    r.p.tick(200)
    expect(r.p.view.player.pos).toEqual({ col: 0, row: 1, height: 2 })
    r.p.tick(100)
    expect(r.p.view.player.pos).toEqual({ col: -0.25, row: 1.25, height: 2 })
    r.p.tick(300)
    await settle()
    expect(r.p.view.player.pos).toEqual(to)
    expect(r.p.view.player.facing).toBe('down')
    expect(r.p.mode).toBe('done')
    r.unchanged()
  })

  test('adjacent party walks share the corner tick in playback', async () => {
    const r = preview()
    const to = { col: 1, row: 1, height: 2 }
    await r.start(
      flowOf([
        { kind: 'moveParty', to: { ...to, row: 0 }, speed: 'fast' },
        { kind: 'moveParty', to, speed: 'fast' },
      ]),
    )
    r.p.tick(200)
    await settle()
    expect(r.p.view.player.pos).toEqual({ ...to, row: 0.5 })
    r.p.tick(100)
    await settle()
    expect(r.p.view.player.pos).toEqual(to)
    expect(r.p.mode).toBe('done')
    r.unchanged()
  })

  test('quarter-grid final steps update facing for the entity and the party', async () => {
    const r = preview(),
      p = r.p
    const entityEnd = { col: 2.25, row: 3, height: 4 }
    const partyEnd = { col: 0, row: -0.25, height: 2 }
    await r.start(
      flowOf([
        { kind: 'moveEntity', target, to: entityEnd, speed: 'slow' },
        { kind: 'moveParty', to: partyEnd, speed: 'fast' },
      ]),
    )

    p.tick(199)
    expect(p.entityPos(target.entity)).toEqual({ col: 2, row: 3, height: 4 })
    p.tick(1)
    await settle()
    expect(p.entityPos(target.entity)).toEqual(entityEnd)

    p.tick(100)
    await settle()
    expect(p.view.player.pos).toEqual(partyEnd)
    expect([p.view.entity.get(target.entity)?.facing, p.view.player.facing]).toEqual([
      'right',
      'up',
    ])
    expect(p.mode).toBe('done')
    r.unchanged()
  })

  test('moves an authored entity named player without moving the party leader', async () => {
    const initial = { col: 0, row: 0, height: 0 }
    const endpoint = { col: 2.5, row: 3, height: 4 }
    const scene = {
      id: 'village',
      mapId: 'map-village',
      entry: { pos: initial, facing: 'down' },
      entities: [{ id: 'player', zone: true, pos: { col: 2, row: 3, height: 4 } }],
    } satisfies SceneDef
    const author = validateAuthorScenes([scene])[0]
    if (!author) throw new Error('Expected a valid authored scene')
    const p = new Playback(scene)
    try {
      p.playCanonical(
        'entity-movement',
        flowOf([
          {
            kind: 'moveEntity',
            target: { scene: scene.id, entity: 'player' },
            to: endpoint,
            speed: 'normal',
          },
        ]),
        { scene: author, sharedScripts: {}, actorsById: {} },
      )
      await settle()
      p.tick(780)
      await settle()

      expect(p.mode).toBe('done')
      expect(p.view.player.pos).toEqual({ col: 0, row: 0, height: 0 })
      expect(p.entityPos('player')).toEqual({ col: 2.5, row: 3, height: 4 })
      expect(author.entities[0]?.pos).toEqual({ col: 2, row: 3, height: 4 })
    } finally {
      p.stop()
      await settle()
    }
  })

  test('global speed scales movement and a subsequent timer, not authored coordinates', async () => {
    const r = preview(),
      p = r.p
    p.speed = 2
    await r.start(
      flowOf([
        { kind: 'moveParty', to: { col: 1, row: 0, height: 2 }, speed: 'normal' },
        { kind: 'wait', ms: 100 },
        { kind: 'giveMoney', delta: 2 },
      ]),
    )
    p.tick(130)
    await settle()
    expect(p.view.player.pos.col).toBe(1)
    p.tick(49)
    await settle()
    expect(p.view.logs).toEqual([])
    p.tick(1)
    await settle()
    expect(p.view.logs).toEqual(['💰 +2 钱'])
    expect(p.mode).toBe('done')
    r.unchanged()
  })
})
