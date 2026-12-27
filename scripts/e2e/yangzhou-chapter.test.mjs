import assert from 'node:assert/strict'
import test from 'node:test'
import { repoRoot } from './browser-journey.mjs'
import { localDependencyGraph } from './evidence-dependencies.mjs'
import { forestHealing } from './mountain-aftermath.mjs'
import { releasedStride } from './mountain-dialogue.mjs'
import { stationaryUpdates } from './mountain-static.mjs'
import { bindSuzhouEntry } from './suzhou-stage-entry.mjs'
import {
  yangzhouChapters,
  yangzhouJourneyBudget,
  yangzhouMain,
  yangzhouPlan,
} from './yangzhou-chapter.mjs'
import { verifyBlackCaptions, verifyWakeKeys } from './yangzhou-forest-compare.mjs'
import { checkVoiceFrames, voicePixels } from './yangzhou-mountain-split.mjs'

test('089 松开左键后，只有下一次按键前的空闲拍能让两名队员站定', () => {
  const scene = 's103',
    facing = 'left',
    key = 'ArrowLeft'
  const party = { position: [928, 912], facing, walking: true }
  const edge = { key, trusted: true, repeat: false }
  const previous = {
    final: { tick: 75187, actors: { party } },
    inputs: [{ ...edge, type: 'keyup', frameParkInput: { route: 327 } }],
  }
  const ids = ['party', 'party-member-1']
  const cast = ids.map((id) => ({ id, facing, frame: 5 }))
  const film = { frames: [{ world: 0 }], worlds: [{ cast }] }
  const state = {
    position: party.position,
    facing,
    frame: 3,
    drawStatus: 'drawn',
    frameSource: 'drawn',
  }
  const trace = {
    gameRestores: [],
    restoreCommits: [],
    inputs: [{ ...edge, order: 125, type: 'keydown' }],
    events: [
      { kind: 'actor', id: 'party', order: 1, state: party },
      { kind: 'control', order: 2, sceneVisit: 1, state: true },
      {
        kind: 'actor',
        id: 'party',
        tick: 75188,
        order: 59,
        before: party,
        state: { ...party, walking: false },
      },
      { kind: 'actor-render', id: 'party', renderId: 1, throughRenderId: 2, state },
    ],
    causes: [32, 95].map((order, i) => ({
      phase: 'auto-batch-start',
      sceneVisit: 1,
      tick: 75188 + i,
      order,
    })),
    worldRenders: [63, 123].map((order, i) => ({
      scene,
      sceneVisit: 1,
      order,
      renderId: i + 1,
      atMs: 100 + i * 100,
    })),
  }
  bindSuzhouEntry(trace, { gs: {} }, 3, previous, film, 75187)
  const frames = () =>
    releasedStride([{ id: 0, atMs: 201 }], { engine: 'game' }, trace, {
      spec: { start: { scene, facing } },
    })
  assert.deepEqual(
    [...frames().get(0)],
    ids.map((id) => [id, 3]),
  )
  trace.causes.shift()
  assert.throws(frames, assert.AssertionError)
})

test('092 交接未读到战斗画面时仍逐拍核对胜利后隐藏的固定敌人', () => {
  const scene = 's104',
    actor = 1932,
    id = 'e1932'
  const batch = (batchId, tick, order) => ({
    phase: 'auto-batch-start',
    scene,
    batchId,
    tick,
    order,
  })
  const before = batch(4574, 75581, 1),
    after = batch(4575, 75650, 10)
  const visit = { ...after, phase: 'auto-visit', actor, order: 11, state: -2, vanish: 800 }
  const commands = { 41733: { opcode: 7, operands: [134, 41075, 41073] }, 41127: { opcode: 82 } }
  const trace = {
    causes: [
      before,
      { ...before, phase: 'auto-visit', actor, order: 2, state: 2, vanish: 0 },
      ...[41733, 41734, 41127, 41128, 41129].map((ip, i) => ({
        scene,
        actor,
        ip,
        channel: 'trigger',
        phase: 'command',
        order: [3, 4, 5, 7, 8][i],
        command: commands[ip],
      })),
      after,
      visit,
    ],
    events: [
      { kind: 'actor', id, order: 6, before: { state: 2 }, state: { state: -2, visible: false } },
    ],
  }
  const report = { encounters: [{ scene, id, team: 134 }] }
  const ticks = (down) =>
    stationaryUpdates(
      { commands, trace, story: trace, report },
      scene,
      { id: actor, triggerLabel: 'L_41733' },
      down,
    )
  assert.deepEqual(ticks(), [before])
  assert.deepEqual(ticks({ turn: 3 }), [before])
  assert.throws(() => ticks({ turn: 12 }), assert.AssertionError)
  visit.state = 2
  assert.throws(() => ticks(), assert.AssertionError)
})

test('双章分别计入连续执行时长，共用一个复核期限，拒绝跨过北门', () => {
  assert.equal(yangzhouJourneyBudget(yangzhouPlan('070')), 5 * 240_000)
  assert.equal(yangzhouJourneyBudget(yangzhouPlan('081')), 16 * 240_000)
  assert.equal(yangzhouJourneyBudget(yangzhouPlan()), 31 * 240_000)
  assert.equal(yangzhouJourneyBudget(yangzhouPlan(), true), 43_200_000)
  assert.throws(() =>
    yangzhouJourneyBudget(
      yangzhouPlan().filter((id) => id !== '081'),
      true,
    ),
  )
})

test('出北门划章保留同一页面，拒绝在 082 偷换同坐标的读档或在放行前结束', () => {
  const edges = yangzhouMain.map(([spec]) => ({
    fragment: spec.fragment,
    engines: ['game', 'reforge'].map((engine, i) => ({
      engine,
      document: 1234 + i,
      receipt: spec.fragment.padStart(64, '0'),
      end: { ...spec.end, controlReturned: true },
    })),
  }))
  const [city, hill] = yangzhouChapters(edges)
  assert.deepEqual(
    [city.fragments.length, city.end.fragment, hill.fragments[0], hill.end.fragment],
    [16, '081', '082', '096'],
  )
  const switched = structuredClone(edges)
  for (const edge of switched.slice(16)) edge.engines[1].document++
  assert.throws(() => yangzhouChapters(switched))
  edges[15].engines[0].end.controlReturned = false
  assert.throws(() => yangzhouChapters(edges))
})

test('野店的两页画外音必须落在原版黑幕，恢复室内的下一页不能借用黑幕凭据', () => {
  const speech = [['何方妖孽　在此逞凶！', '　　饶你不得．．．看飞剑'], ['不！　他们不是我杀的！']]
  const source = {
    facts: {
      return: speech.map((lines, i) => ({
        rows: lines.map((text, j) => ({ text, ip: i ? 16984 : 16980 + j })),
      })),
    },
  }
  const report = {
    pages: [
      { sampledFrame: 1 },
      ...[2, 4, 5, 6, 7].map((sampledFrame) => ({ id: 'forest-wake', sampledFrame })),
    ],
  }
  const rows = [speech[0], ...speech, ['屋外传来一声惊叫之后']].map((lines, i) => ({
    id: i + 2,
    atMs: 100 + i * 16,
    dialogue: i < 2 ? 1 : i,
    dialogueWait: 'center',
    marks: lines.map((text, n) => ['text', text, 80, 40 + n * 18]),
    world: { scene: 's110' },
    cast: [{ id: 'party', asset: 232, position: [0, 0], facing: 'down', frame: 0 }],
    painted: true,
    effects: { battle: false },
    fading: false,
    backdropImage: { luma: Buffer.alloc(640) },
    slots: [{ slot: 'center', portrait: null, speaker: null, lines }],
  }))
  const first = { atMs: 119 }
  const delivered = new Map(
    [first, ...[137, 160, 185, 207].map((atMs) => ({ atMs }))].map((key) => [
      { phase: 'forest-wake' },
      key,
    ]),
  )
  const check = () => verifyWakeKeys({ r: report, rows, steps: { delivered } })
  assert.deepEqual([...verifyBlackCaptions(report, rows, source)], [2, 3, 4])
  check()
  first.atMs = 110
  assert.throws(check, /persisted/)
  rows[1].backdropImage.luma[1] = 12
  assert.throws(() => verifyBlackCaptions(report, rows, source))
  rows[1].backdropImage.luma[1] = 0
  rows[1].slots = rows[2].slots
  assert.throws(() => verifyBlackCaptions(report, rows, source))
  rows[1].slots = rows[0].slots
  rows[2].slots = rows[3].slots
  assert.throws(() => verifyBlackCaptions(report, rows, source))
})

test('沿用 065 的三项属性差值仍须满血满气，多一点身法也拒绝', () => {
  const restored = (hp, mp, dex) => [
    { level: 15, hp, mp, maxHP: hp, maxMP: mp, stats: [93, 88, 75, dex, 60] },
    { level: 14, hp: 375, maxHP: 375, mp: 207, maxMP: 207 },
  ]
  const game = restored(364, 254, 64)
  const reforge = restored(363, 258, 65)
  assert.deepEqual(forestHealing(game, 'game'), forestHealing(reforge, 'reforge'))
  assert.throws(() => forestHealing(restored(363, 258, 66), 'reforge'))
  game[0].hp--
  assert.throws(() => forestHealing(game, 'game'))
})

test('野店两句画外音只验清字前的完整字幕，不能空黑、漏第二行或在外侧露出场景', () => {
  const spans = [
    { id: 'dlg.5928', start: 1.72, end: 2 },
    { id: 'dlg.5930', start: 2.72, end: 3 },
  ]
  const rows = (ready, count) => {
    const pixels = new Uint8Array(4000)
    for (let y = 10; y < 10 + 4 * count; y++) pixels.fill(48, y * 80 + 20, y * 80 + 48)
    return [0.3, 0.2, 0.1, 0].map((t) => ({ seconds: ready - t, ...voicePixels(pixels) }))
  }
  const first = rows(1, 2),
    last = rows(2, 1)
  const check = (a, b) => checkVoiceFrames([...a, ...b], spans, 1)
  assert.deepEqual(
    check(first, last).map((r) => r.checkedFrames),
    [3, 3],
  )
  assert.throws(() => check(rows(1, 1), last), /background-hidden/)
  assert.throws(() => check(first, rows(2, 0)), /background-hidden/)
  assert.throws(() => check(first, rows(2, 2)), /5930/)
  const flash = new Uint8Array(4000).fill(64)
  assert.throws(
    () => check([first[0], { ...first[1], ...voicePixels(flash) }, ...first.slice(2)], last),
    /5928/,
  )
})

test('扬州联跑只装入操控入口，环境声和分章比较器保留离线复算能力', async () => {
  const { files } = await localDependencyGraph(repoRoot, [
    'scripts/e2e/continuous-story-replay-engine.mjs',
  ])
  assert(files.includes('scripts/e2e/yangzhou-mountain-routes.mjs'))
  for (const name of [
    'yangzhou-mountain',
    'yangzhou-eaves',
    'yangzhou-ambient',
    'mountain-audio',
  ]) {
    assert(!files.includes(`scripts/e2e/${name}.mjs`), `comparator imported by recorder: ${name}`)
  }
})
