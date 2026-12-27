import type { EntityDef, SpriteDef, WorldState } from '@type-pal/content'
import type { RleFrame } from '@type-pal/shared'
import { describe, expect, test } from 'vitest'
import type { LoadedSprite } from './assets.js'
import { WorldScenePresentation, type WorldSpriteInput } from './world-scene-presentation.js'

const pos = (col: number, row = 0) => ({ col, row, height: 0 })

function frame(width: number, height: number): RleFrame {
  return {
    width,
    height,
    pixels: new Uint8Array(width * height).fill(1),
    opaque: new Uint8Array(width * height).fill(1),
  }
}

function loaded(count: number): LoadedSprite {
  return {
    frames: Array.from({ length: count }, (_, index) => frame(index + 2, index + 5)),
    anchorX: 0,
    anchorY: 0,
  }
}

function member(template: string): WorldState['party'][number] {
  return {
    id: `${template}-instance`,
    template,
    level: 1,
    exp: 0,
    hp: 10,
    maxHP: 10,
    mp: 5,
    maxMP: 5,
    attack: 1,
    defense: 1,
    magicAttack: 1,
    speed: 1,
    luck: 1,
    equipment: {},
    tags: [],
  }
}

function presentation() {
  const drawingIsOutsideProjection = (): never => {
    throw new Error('sprite projection must not call the renderer')
  }
  return new WorldScenePresentation({
    get canvas() {
      return drawingIsOutsideProjection()
    },
    get context() {
      return drawingIsOutsideProjection()
    },
    worldScale: 1,
    createCanvas: drawingIsOutsideProjection,
    contextFor: drawingIsOutsideProjection,
    createRenderer: drawingIsOutsideProjection,
  })
}

function input(overrides: Partial<WorldSpriteInput> = {}): WorldSpriteInput {
  return {
    entities: [],
    visible: () => true,
    entitySprite: () => undefined,
    loadedSprite: () => undefined,
    entityGait: () => undefined,
    entityExplicitAnimation: () => undefined,
    entityActionFrame: () => undefined,
    entityLayer: () => undefined,
    party: [member('hero')],
    partyVisual: () => undefined,
    player: { pos: pos(0), facing: 'down', walking: false, stepFrame: 0, layer: 2 },
    followers: [],
    extraFollowerSpriteIds: [],
    extraFollowerPosition: () => ({ pos: pos(0), facing: 'down' }),
    spriteById: () => undefined,
    now: () => 750,
    ...overrides,
  }
}

const staticDef: SpriteDef = {
  id: 'static',
  label: '静物',
  asset: 'sprite.static',
  layout: { kind: 'static' },
}
const directional: SpriteDef = {
  id: 'walk',
  label: '行走',
  asset: 'sprite.walk',
  layout: { kind: 'directional', framesPerDir: 3 },
}

describe('当前大世界呈现的实体与队伍帧选择', () => {
  test('主角队伍触发局部前景透视，NPC/静物/编外跟随者仍保留普通遮挡与不透明本体', () => {
    const frames = loaded(1)
    frames.frames[0] = frame(8, 10)
    const sprites = presentation().sprites(
      input({
        entities: [
          { id: 'hero-npc', actor: 'hero', pos: pos(1) },
          { id: 'prop', sprite: staticDef.id, pos: pos(2) },
        ],
        entitySprite: () => staticDef,
        loadedSprite: () => frames,
        party: [member('hero'), member('friend')],
        partyVisual: () => ({ def: staticDef, frames }),
        followers: [undefined, { pos: pos(3), facing: 'up' }],
        extraFollowerSpriteIds: [staticDef.id],
        spriteById: () => staticDef,
      }),
    )
    expect(sprites.map((sprite) => sprite.occlusionTrigger)).toEqual([
      false,
      false,
      true,
      true,
      false,
    ])
    expect(sprites.map((sprite) => sprite.coverSortOffset)).toEqual([9, 9, 26, 26, 26])
    expect(sprites.every((sprite) => sprite.alpha === undefined)).toBe(true)
    const party = sprites.slice(2)
    expect(party.map((sprite) => sprite.baseYBias)).toEqual([2, 2, 2])
    expect(party.map((sprite) => sprite.coverILayer)).toEqual([22, 22, 22])
    expect(party.map((sprite) => sprite.anchorX)).toEqual([4, 4, 4])
    expect(party.map((sprite) => sprite.anchorY)).toEqual([10, 10, 10])
    expect(party.map((sprite) => sprite.worldX)).toEqual([0, 48, 0])
  })

  test('队伍换人不绑定旧Actor；队长无可绘帧时当前队友仍按队伍身份透视', () => {
    const hero = member('hero')
    const friend = member('friend')
    const heroFrames = loaded(1)
    const friendFrames = loaded(2)
    const presenter = presentation()
    const state = input({
      party: [hero, friend],
      partyVisual: (entry) => ({
        def: staticDef,
        frames: entry === hero ? heroFrames : friendFrames,
      }),
      followers: [undefined, { pos: pos(3), facing: 'down' }],
    })
    const original = presenter.sprites(state)
    const swapped = presenter.sprites({ ...state, party: [friend, hero] })
    expect(original[0]?.frame).toBe(heroFrames.frames[0])
    expect(original[1]?.frame).toBe(friendFrames.frames[0])
    expect(swapped[0]?.frame).toBe(friendFrames.frames[0])
    expect(swapped[1]?.frame).toBe(heroFrames.frames[0])
    expect(original.map((sprite) => sprite.occlusionTrigger)).toEqual([true, true])
    expect(swapped.map((sprite) => sprite.occlusionTrigger)).toEqual([true, true])
    const missingLeader = presenter.sprites({
      ...state,
      partyVisual: (entry) =>
        entry === hero ? undefined : { def: staticDef, frames: friendFrames },
    })
    expect(missingLeader).toHaveLength(1)
    expect(missingLeader[0]?.frame).toBe(friendFrames.frames[0])
    expect(missingLeader[0]?.occlusionTrigger).toBe(true)
  })

  test('隐藏、缺定义和空解码帧不进入绘制队列，只有合法可见精灵留下实际帧锚', () => {
    const entity = (id: string): EntityDef => ({ id, sprite: 'static', pos: pos(2) })
    const frames = loaded(1)
    const emptyDef: SpriteDef = { ...staticDef, id: 'empty', asset: 'sprite.empty' }
    const state = input({
      entities: [entity('hidden'), entity('unknown'), entity('empty'), entity('shown')],
      visible: (candidate) => candidate.id !== 'hidden',
      entitySprite: (id) => (id === 'unknown' ? undefined : id === 'empty' ? emptyDef : staticDef),
      loadedSprite: (definition) => (definition === emptyDef ? { ...frames, frames: [] } : frames),
    })
    const before = structuredClone(state.entities)
    const presenter = presentation()
    const result = presenter.sprites(state)
    expect(result).toHaveLength(1)
    expect(result.map((sprite) => sprite.frame)).toEqual([frames.frames[0]])
    expect(result.map((sprite) => [sprite.anchorX, sprite.anchorY])).toEqual([[1, 5]])
    expect(state.entities).toEqual(before)
    expect(presenter.renderedEntityFrame('shown')).toBe(0)
    for (const id of ['hidden', 'unknown', 'empty'])
      expect(presenter.renderedEntityFrame(id)).toBeUndefined()
  })

  test('explicit animation wins over the preset action while the entity provides the layer fallback', () => {
    const frames = loaded(4)
    const presenter = presentation()
    const state = input({
      entities: [{ id: 'animated', sprite: staticDef.id, pos: pos(1), zBias: 4 }],
      entitySprite: () => staticDef,
      loadedSprite: () => frames,
      entityActionFrame: () => 1,
    })
    const [explicit] = presenter.sprites({ ...state, entityExplicitAnimation: () => 2 })
    expect(explicit?.frame).toBe(frames.frames[2])
    expect(explicit).toMatchObject({
      coverILayer: 34,
      coverSortOffset: 41,
      baseYBias: 4,
      occlusionTrigger: false,
    })
    expect(presenter.sprites(state)[0]?.frame).toBe(frames.frames[1])
  })

  test('队长脚本姿势压过走帧；清姿势后恢复 3 帧步序，当前帧尺寸决定脚底锚', () => {
    const presenter = presentation()
    const frames = loaded(12)
    const shared = input({
      party: [member('hero')],
      partyVisual: () => ({ def: directional, frames }),
      player: { pos: pos(2, 1), facing: 'left', walking: true, stepFrame: 1, layer: 3 },
    })
    presenter.setPartyGesture(2)
    expect(presenter.partyGesture).toBe(2)
    const scripted = presenter.sprites(shared)
    expect(scripted[0]?.frame).toBe(frames.frames[5])
    expect([scripted[0]?.anchorX, scripted[0]?.anchorY]).toEqual([3, 10])
    presenter.setPartyGesture(null)
    const walking = presenter.sprites(shared)
    expect(walking[0]?.frame).toBe(frames.frames[4])
    expect([walking[0]?.anchorX, walking[0]?.anchorY]).toEqual([3, 9])
    expect(walking[0]?.baseYBias).toBe(3)
  })

  test('跟随者进入演出时覆盖最后一步，离场后恢复原有步序', () => {
    const presenter = presentation()
    const frames = loaded(12)
    const follower = member('friend')
    const arriving = input({
      party: [member('hero'), follower],
      partyVisual: () => ({ def: directional, frames }),
      player: { pos: pos(68, -17), facing: 'up', walking: true, stepFrame: 3, layer: 0 },
      followers: [undefined, { pos: pos(68, -14), facing: 'up' }],
    })
    const draw = () => presenter.sprites(arriving).map((sprite) => sprite.frame)
    for (const [direction, index] of [
      ['right', 9],
      ['down', 0],
      ['right', 9],
      ['up', 6],
    ] as const) {
      presenter.setFollowerPose(follower.id, direction, 0)
      expect(draw()).toEqual([frames.frames[8], frames.frames[index]])
    }
    presenter.clearPartyPoses()
    expect(draw()).toEqual([frames.frames[8], frames.frames[8]])
  })

  test('缺席队友不占绘制位；额外跟随源按身份筛选，步行队友取自身朝向组', () => {
    const presenter = presentation()
    const leaderFrames = loaded(12)
    const followerFrames = loaded(12)
    const extraFrames = loaded(1)
    const common = input({
      party: [member('hero'), member('friend')],
      partyVisual: (entry) => ({
        def: directional,
        frames: entry.template === 'hero' ? leaderFrames : followerFrames,
      }),
      player: { pos: pos(2), facing: 'down', walking: true, stepFrame: 3, layer: 2 },
      followers: [undefined, undefined],
      extraFollowerSpriteIds: ['missing', staticDef.id],
      spriteById: (id) => (id === staticDef.id ? staticDef : undefined),
      loadedSprite: (definition) => (definition.id === staticDef.id ? extraFrames : undefined),
      extraFollowerPosition: (partyIndex) => ({ pos: pos(partyIndex), facing: 'up' }),
    })
    const withoutFriend = presenter.sprites(common)
    expect(withoutFriend.map((sprite) => sprite.frame)).toEqual([
      leaderFrames.frames[2],
      extraFrames.frames[0],
    ])
    expect(withoutFriend.map((sprite) => sprite.baseYBias)).toEqual([2, 2])

    const withFriend = presenter.sprites({
      ...common,
      followers: [undefined, { pos: pos(2), facing: 'up' }],
    })
    expect(withFriend.map((sprite) => sprite.frame)).toEqual([
      leaderFrames.frames[2],
      followerFrames.frames[8],
      extraFrames.frames[0],
    ])
    // After a scripted reunion two party members can stand on the same pixel.
    const pair = withFriend.slice(0, 2)
    const depth = (s: (typeof pair)[number]) => s.worldY + (s.baseYBias ?? 0) + (s.sortOffset ?? 0)
    expect(pair.map((s) => s.worldX)).toEqual([32, 32])
    expect(pair.sort((a, b) => depth(a) - depth(b)).map((s) => s.frame)).toEqual([
      leaderFrames.frames[2],
      followerFrames.frames[8],
    ])
    expect(withFriend.map((sprite) => sprite.baseYBias)).toEqual([2, 2, 2])
  })

  test('the rendered frame receipt clears when an actor is hidden and resumes with its new pose', () => {
    const instance = presentation()
    const definition = directional
    const frames = loaded(12)
    const npc: EntityDef = { id: 'npc', sprite: directional.id, pos: pos(3) }
    const layer = input({
      entities: [npc],
      entitySprite: () => definition,
      loadedSprite: () => frames,
    })
    instance.setEntityFrame(npc.id, 1)
    expect(instance.sprites(layer).map(({ frame }) => frame)).toEqual([frames.frames[1]])
    expect(instance.renderedEntityFrame(npc.id)).toBe(1)

    expect(instance.sprites({ ...layer, visible: () => false })).toEqual([])
    expect(instance.renderedEntityFrame(npc.id)).toBeUndefined()

    instance.setEntityFrame(npc.id, 2)
    expect(instance.sprites(layer).map(({ frame }) => frame)).toEqual([frames.frames[2]])
    expect(instance.renderedEntityFrame(npc.id)).toBe(2)
  })

  test('clearing one frame override preserves the other entity until a full reset', () => {
    const presenter = presentation()
    const frames = loaded(12)
    const a: EntityDef = { id: 'a', sprite: directional.id, pos: pos(2) }
    const b: EntityDef = { id: 'b', sprite: directional.id, pos: pos(3) }
    const state = input({
      entities: [a, b],
      entitySprite: () => directional,
      loadedSprite: () => frames,
      entityGait: () => 1,
    })
    presenter.setEntityFrame(a.id, 2)
    presenter.setEntityFrame(b.id, 2)
    expect(presenter.hasEntityFrame(a.id)).toBe(true)
    expect(presenter.entityFrame(a.id)).toBe(2)
    expect(presenter.sprites(state).map(({ frame }) => frame)).toEqual([
      frames.frames[2],
      frames.frames[2],
    ])
    presenter.clearEntityFrame(a.id)
    expect(presenter.hasEntityFrame(a.id)).toBe(false)
    expect(presenter.entityFrame(a.id)).toBeUndefined()
    expect(presenter.sprites(state).map(({ frame }) => frame)).toEqual([
      frames.frames[1],
      frames.frames[2],
    ])
    presenter.clearEntityFrames()
    expect(presenter.hasEntityFrame(b.id)).toBe(false)
    expect(presenter.sprites(state).map(({ frame }) => frame)).toEqual([
      frames.frames[1],
      frames.frames[1],
    ])
  })

  test('rejects a hole in the projected extra follower list instead of shifting positions', () => {
    const frames = loaded(1)
    const presenter = presentation()
    const ids = [staticDef.id]
    const state = input({
      extraFollowerSpriteIds: ids,
      extraFollowerPosition: () => ({ pos: pos(2), facing: 'down' }),
      spriteById: () => staticDef,
      loadedSprite: () => frames,
    })
    expect(presenter.sprites(state)[0]?.frame).toBe(frames.frames[0])
    const sparse = [...ids]
    delete sparse[0]
    expect(() => presenter.sprites({ ...state, extraFollowerSpriteIds: sparse })).toThrow(
      new Error('Expected value to be defined'),
    )
  })
})

test('下一轮没有该实体时不沿用上一轮的帧记录', () => {
  const presenter = presentation()
  const frames = loaded(1)
  presenter.sprites(
    input({
      entities: [{ id: 'gate', sprite: staticDef.id, pos: pos(1) }],
      entitySprite: () => staticDef,
      loadedSprite: () => frames,
    }),
  )
  expect(presenter.renderedEntityFrame('gate')).toBe(0)
  presenter.sprites(input())
  expect(presenter.renderedEntityFrame('gate')).toBeUndefined()
})

test('实体定格压过运动和动作，帧锚、层和高度分别按真实帧与坐标计算', () => {
  const presenter = presentation()
  const frames = loaded(12)
  frames.frames[5] = frame(6, 15)
  const npc: EntityDef = {
    id: 'npc',
    actor: 'npc-actor',
    pos: { col: 3, row: 1, height: 2 },
    facing: 'left',
    zBias: 9,
  }
  presenter.setEntityFrame(npc.id, 2)
  const sprites = presenter.sprites(
    input({
      entities: [npc],
      entitySprite: () => directional,
      loadedSprite: () => frames,
      entityGait: () => 1,
      entityExplicitAnimation: () => 2,
      entityActionFrame: () => 8,
      entityLayer: () => 2,
    }),
  )
  // 向左的站姿从第 3 帧起，定格偏移 2；行走相位 1 会选到第 4 帧。
  expect(sprites).toEqual([
    expect.objectContaining({
      frame: frames.frames[5],
      worldX: 32,
      worldY: 0,
      anchorX: 3,
      anchorY: 15,
      coverILayer: 18,
      coverSortOffset: 25,
      baseYBias: 2,
      eventObject: true,
      occlusionTrigger: false,
    }),
  ])
  expect(presenter.renderedEntityFrame(npc.id)).toBe(5)
})

test('驱逐时原地走用朝向组内的负相位，有预制动作时由动作选帧', () => {
  const presenter = presentation()
  const bee: EntityDef = {
    id: 'bee',
    sprite: 'bee-sprite',
    pos: pos(4, 1),
    facing: 'up',
    hostile: { enemyTeamId: 'team-bee', chase: { range: 8, speed: 6, floating: true } },
  }
  const definition: SpriteDef = {
    id: 'bee-sprite',
    label: 'Bee',
    asset: 'sprite.bee',
    layout: { kind: 'directional', framesPerDir: 2 },
  }
  const frames = loaded(8)
  const draw = (idlePhase?: number, actionFrame?: number) =>
    presenter.sprites(
      input({
        entities: [bee],
        entitySprite: () => definition,
        loadedSprite: () => frames,
        entityActionFrame: () => actionFrame,
        entityIdleWalkPhase: (entity) => (entity === bee ? idlePhase : undefined),
      }),
    )[0]?.frame
  expect(draw(-2)).toBe(frames.frames[4])
  expect(draw(-1)).toBe(frames.frames[5])
  expect(draw(-1, 7)).toBe(frames.frames[7])
  expect(draw()).toBe(frames.frames[4])
})

test('静态布局仅在敌对追逐时沿整条帧带前进，停步后恢复站姿', () => {
  const presenter = presentation()
  const frames = loaded(2)
  const draw = (phase?: number) =>
    presenter
      .sprites(
        input({
          entities: [
            { id: 'chaser', sprite: staticDef.id, pos: pos(3) },
            { id: 'performer', sprite: staticDef.id, pos: pos(4) },
          ],
          entitySprite: () => staticDef,
          loadedSprite: () => frames,
          entityGait: () => phase,
          entityGaitSource: (id) => (id === 'chaser' ? 'hostile' : 'script'),
        }),
      )
      .map((sprite) => sprite.frame)
  expect(draw(1)).toEqual([frames.frames[1], frames.frames[0]])
  expect(draw(2)).toEqual([frames.frames[0], frames.frames[0]])
  expect(draw(3)).toEqual([frames.frames[1], frames.frames[0]])
  expect(draw()).toEqual([frames.frames[0], frames.frames[0]])
})

test('运动覆盖动画及动作，动作优先于旧循环时钟', () => {
  const presenter = presentation()
  const loop: SpriteDef = {
    id: 'loop',
    label: 'Loop',
    asset: 'sprite.loop',
    layout: { kind: 'loop', frameCount: 4 },
  }
  const frames = loaded(12)
  let clockReads = 0
  const state = input({
    entities: [
      { id: 'first', sprite: directional.id, pos: pos(0), facing: 'up' },
      { id: 'second', sprite: loop.id, pos: pos(1) },
    ],
    entitySprite: (id) => (id === 'first' ? directional : loop),
    loadedSprite: () => frames,
    entityGait: (id) => (id === 'first' ? 1 : undefined),
    entityExplicitAnimation: (id) => (id === 'first' ? 2 : undefined),
    entityActionFrame: (id) => (id === 'second' ? 7 : 8),
    now: () => {
      clockReads++
      return 750
    },
  })
  const sprites = presenter.sprites(state)
  expect(sprites[0]?.frame).toBe(frames.frames[7])
  expect(sprites[1]?.frame).toBe(frames.frames[7])
  expect(clockReads).toBe(0)
  expect(presenter.sprites({ ...state, entityActionFrame: () => undefined })[1]?.frame).toBe(
    frames.frames[3],
  )
})

test('随行者按独立槽位取朝向，与队长交错迈步，停下归位，缺轨迹不叠在队长上', () => {
  const presenter = presentation()
  const sheet = loaded(12)
  const state = input({
    extraFollowerSpriteIds: [directional.id, directional.id],
    spriteById: () => directional,
    loadedSprite: () => sheet,
    extraFollowerPosition: (slot) => (slot === 0 ? { pos: pos(3), facing: 'up' } : undefined),
  })
  for (const [stepFrame, index] of [6, 8, 6, 7].entries()) {
    const sprites = presenter.sprites({
      ...state,
      player: { ...state.player, walking: true, stepFrame },
    })
    expect(sprites.map((s) => s.frame)).toEqual([sheet.frames[index]])
  }
  expect(
    presenter.sprites({ ...state, player: { ...state.player, stepFrame: 3 } }).map((s) => s.frame),
  ).toEqual([sheet.frames[6]])
})
