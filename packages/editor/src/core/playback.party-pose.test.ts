import { validateActors } from '@type-pal/content'
import { describe, expect, test } from 'vitest'
import actorsJson from '../../../../projects/pal/content/actors.json' with { type: 'json' }
import { flowOf, preview, settle } from './__tests__/playback-canonical-fixtures.js'
import { Playback } from './playback.js'

describe('the preview leader pose', () => {
  test.each([
    { members: ['li-xiaoyao'], first: 0 },
    { members: ['anu', 'li-xiaoyao'], first: 0.5 },
  ])('only rejoining a follower shares the first stride with setParty ($members)', async ({
    members,
    first,
  }) => {
    const actors = validateActors(structuredClone(actorsJson))
    const actorsById = Object.fromEntries(actors.map((actor) => [actor.id, actor]))
    const r = preview()
    const to = { col: 1, row: 0, height: 2 }
    await r.start(
      flowOf([
        { kind: 'setParty', members },
        { kind: 'moveParty', to, speed: 'fast' },
      ]),
      { actorsById },
    )
    expect(r.p.view.player.pos).toEqual({ ...to, col: first })
    r.p.tick(100)
    await settle()
    expect(r.p.view.player.pos).toEqual({ ...to, col: first + 0.5 })
    if (first === 0) r.p.tick(100)
    await settle()
    expect(r.p.mode).toBe('done')
    r.unchanged()
  })

  test('carrying the meal and restoring the body change only the live preview', async () => {
    const r = preview()
    const actor = validateActors(structuredClone(actorsJson)).find(({ id }) => id === 'li-xiaoyao')
    if (!actor) throw new Error('PAL preview fixture requires Li Xiaoyao')
    const before = structuredClone(actor)
    await r.start(
      flowOf([
        { kind: 'setActorAppearance', actor: 'li-xiaoyao', spriteId: 'sprite-208' },
        { kind: 'setActorAppearance', actor: 'li-xiaoyao', portrait: 'portrait.pal.001' },
        { kind: 'setActorAppearance', actor: 'li-xiaoyao', spriteId: 'li-xiaoyao' },
      ]),
      { paused: true, actorsById: { [actor.id]: actor } },
    )
    r.p.step()
    await settle()
    expect(r.p.presentation.view.player.spriteId).toBe('sprite-208')
    expect(actor).toEqual(before)
    r.p.step()
    await settle()
    expect(r.p.presentation.view.player.spriteId).toBe('sprite-208')
    expect(actor).toEqual(before)
    r.p.step()
    await settle()
    expect(r.p.mode).toBe('done')
    expect(r.p.view.player.spriteId).toBe('li-xiaoyao')
    expect(r.p.presentation.view.player.spriteId).toBeNull()
    expect(actor).toEqual(before)
    expect(r.p.view.logs).toEqual([
      '🎭 li-xiaoyao 换精灵 sprite-208',
      '🎭 li-xiaoyao 换精灵 li-xiaoyao',
    ])
    r.unchanged()
  })

  test('a follower pose does not change the rendered preview leader; leader default and nudge clear its gesture', async () => {
    const r = preview(),
      p = r.p
    await r.start(
      flowOf([
        { kind: 'setPartyFacing', facing: 'left', gesture: 3 },
        { kind: 'setPartyFacing', facing: 'up', gesture: 8, member: 1 },
        { kind: 'wait', ms: 10 },
        { kind: 'setPartyFacing', facing: 'right' },
        { kind: 'wait', ms: 10 },
        { kind: 'setPartyFacing', facing: 'down', gesture: 4 },
        { kind: 'nudgeParty', dx: 16, dy: 8 },
      ]),
    )
    expect(p.view.player.gesture).toBe(3)
    expect(p.view.player.facing).toBe('left')
    p.tick(10)
    await settle()
    expect(p.view.player.gesture).toBeNull()
    p.tick(10)
    await settle()
    expect(p.view.player).toEqual({
      pos: { col: 1, row: 0, height: 2 },
      facing: 'down',
      gesture: null,
      spriteId: null,
      walkStep: 1,
    })
    expect(p.mode).toBe('done')
    r.unchanged()
  })

  test('reselecting the default leader preserves the visible pose until an actual change', async () => {
    const { scene, authorScene } = preview()
    const actorsById = {
      hero: { id: 'hero', name: 'name.hero', spriteId: 'blue' },
      friend: { id: 'friend', name: 'name.friend', spriteId: 'gold' },
    }
    const initialPlayer = { pos: scene.entry.pos, facing: 'down' as const, frame: 2 }
    const playback = new Playback(scene, { initialPlayer, leaderSpriteId: 'blue' })
    const flow = flowOf([
      { kind: 'setParty', members: ['hero', 'friend'] },
      { kind: 'wait', ms: 100 },
      { kind: 'setParty', members: ['friend', 'hero'] },
      { kind: 'wait', ms: 100 },
    ])
    try {
      playback.playCanonical('implicit-leader', flow, {
        scene: authorScene,
        sharedScripts: {},
        actorsById,
      })
      await settle()
      expect(playback.activePath).toBe('main/1')
      expect(playback.presentation.view.player.gesture).toBe(2)
      playback.tick(100)
      await settle()
      expect(playback.activePath).toBe('main/3')
      expect(playback.presentation.view.player).toMatchObject({ spriteId: 'gold', gesture: null })
    } finally {
      playback.stop()
    }
    expect(playback.presentation.view.player).toMatchObject({ spriteId: null, gesture: 2 })
    expect(initialPlayer).not.toHaveProperty('spriteId')
  })

  test('a configured leader frame seeds presentation and returns on reset after a script pose', async () => {
    const { scene, authorScene } = preview()
    const start = {
      pos: { col: 4, row: 5, height: 0 },
      facing: 'down' as const,
      frame: 7,
      spriteId: 'sprite-193',
    }
    const playback = new Playback(scene, { initialPlayer: start })
    const { frame, ...startPose } = start
    const player = () => playback.presentation.view.player
    expect(player()).toEqual({ ...startPose, gesture: frame })

    const flow = flowOf([
      { kind: 'setPartyFacing', facing: 'left', gesture: 2 },
      { kind: 'wait', ms: 100 },
    ])
    try {
      playback.playCanonical('leader-preview-frame', flow, {
        scene: authorScene,
        sharedScripts: {},
        actorsById: {},
        paused: true,
      })
      await settle()
      expect(player()).toEqual({ ...startPose, gesture: frame })
      playback.step()
      await settle()
      expect(player()).toEqual({ ...startPose, facing: 'left', gesture: 2 })
    } finally {
      playback.stop()
    }
    expect(player()).toEqual({ ...startPose, gesture: frame })
    expect(new Playback(scene, { initialPlayer: startPose }).presentation.view.player).toEqual({
      ...startPose,
      gesture: null,
    })
  })

  test('teleport without facing retains facing and actor sprite swap only changes preview', async () => {
    const r = preview(),
      p = r.p
    await r.run([
      { kind: 'setPartyFacing', facing: 'up' },
      { kind: 'teleportParty', pos: { col: 6, row: 9, height: 3 } },
      { kind: 'setActorSprite', actor: 'hero', sprite: 'hero.night' },
    ])
    expect(p.view.player).toEqual({
      pos: { col: 6, row: 9, height: 3 },
      facing: 'up',
      gesture: null,
      spriteId: 'hero.night',
    })
    expect(p.view.logs).toEqual(['🎭 hero 换精灵 hero.night'])
  })
})
