import type { AuthorCommand } from '@type-pal/content'
import { expect, test } from 'vitest'
import { capitalReceiptBody } from './__tests__/pal-capital-waits.js'
import { miaoReceiptBody } from './__tests__/pal-miao-waits.js'
import { shushanReceiptBody } from './__tests__/pal-shushan-waits.js'
import receipt from './__tests__/pal-world-waits.json' with { type: 'json' }
import { yangzhouReceiptBody } from './__tests__/pal-yangzhou-waits.js'
import { sha256Bytes } from './hash.js'
import { palAuthorScenes } from './pal-scene-fixture.js'

// 此处比对作者正文。运行态场景夹具会先解析对白和奖励，改变被核对的正文。
const scenes = new Map(palAuthorScenes.map((scene) => [scene.id, scene]))

const hash = (value: unknown): Promise<string> =>
  sha256Bytes(new TextEncoder().encode(JSON.stringify(value)))

const envoyStage = 's007/e171/trigger/default/initial'
const palaceGuideTarget = { scene: 's019', entity: 'e270' }
const palaceGuideMove = {
  kind: 'moveEntity',
  speed: 'normal',
  to: { col: 77, height: 0, row: 17.75 },
  target: palaceGuideTarget,
}

type WaitStage = (typeof receipt.stages)[number]

function authorStage(key: string) {
  const [id, owner, ...path] = key.split('/')
  const scene = scenes.get(id ?? '')
  if (!scene) throw new Error(`missing scene ${key}`)
  const stage = path.at(-1)
  const variant = path.at(-2)
  if (!stage || !variant) throw new Error(`missing stage or variant ${key}`)
  const flow =
    owner === 'onEnter' && path.length === 2
      ? scene.hooks?.onEnter?.variants[variant]?.flow
      : path.length === 3 && path[0] === 'trigger'
        ? scene.entities.find((e) => e.id === owner)?.behaviors?.trigger?.[variant]?.flow
        : undefined
  if (flow?.kind !== 'stages') throw new Error(`missing stage flow ${key}`)
  const selected = flow.stages.find((item) => item.id === stage)
  if (!selected) throw new Error(`missing stage ${key}`)
  return selected
}

function authorBody(key: string): readonly AuthorCommand[] {
  return authorStage(key).body
}

function waitAt(body: readonly unknown[], at: readonly number[], key: string): object {
  const [index, ...nested] = at
  if (index === undefined || !Number.isSafeInteger(index) || index < 0)
    throw new Error(`invalid wait index ${key}/${at}`)
  const command = body[index]
  if (!command || typeof command !== 'object') throw new Error(`missing command ${key}/${at}`)
  if (!nested.length) return command
  if (!('body' in command) || !Array.isArray(command.body))
    throw new Error(`missing nested body ${key}/${at}`)
  return waitAt(command.body, nested, key)
}

// 仅还原复核过的改写，余下指令和原次序仍参加完整正文摘要比较。
function cryReceiptBody(body: readonly unknown[]) {
  const redraws = new Set([3, 6, 9, 14, 17, 21, 24, 27, 31, 34, 38])
  const beat = { kind: 'wait', ms: 100 }
  const clear = { kind: 'clearDialog' }
  const step = { kind: 'nudgeParty', dx: -8, dy: 4 }
  const cue = { identity: { kind: 'narration' }, rows: [{ text: 'dlg.2075' }], slot: 'narration' }
  return body.flatMap((command, i): unknown[] => {
    if (redraws.has(i)) {
      expect(body[i - 1]).toEqual(clear)
      expect(command).toEqual(beat)
      return []
    }
    if (i === 1) {
      expect(command).toEqual({ kind: 'dialog', cue: { ...cue, autoAdvance: 1400 } })
      return [{ kind: 'dialog', cue }]
    }
    if (i === 36) {
      expect(command).toEqual({ kind: 'repeat', count: 4, body: [beat, step] })
      return [{ kind: 'repeat', count: 4, body: [clear, step] }]
    }
    return [command]
  })
}

// Compare the original L_6975 wait and every unaffected cue against the archived body.
// Keep the seated sprite visible until setParty finishes loading the follower.
function wakeReceiptBody(body: readonly unknown[]) {
  const [
    hello,
    sleepy,
    clear,
    wait,
    promise,
    redraw,
    hideBed,
    pose,
    show,
    beat,
    answer,
    close,
    join,
    hide,
    exit,
  ] = body
  expect(body).toHaveLength(15)
  const seated = { scene: 's026', entity: 'e508' }
  expect([clear, redraw, close]).toEqual(Array(3).fill({ kind: 'clearDialog' }))
  expect(pose).toEqual({ kind: 'setEntityFrame', frame: 1, target: seated })
  expect(beat).toEqual({ kind: 'wait', ms: 100 })
  expect(join).toEqual({ kind: 'setParty', members: ['li-xiaoyao', 'zhao-linger'] })
  expect(hide).toEqual({ kind: 'setEntityState', state: 0, target: seated })
  return [hello, sleepy, wait, promise, hideBed, show, redraw, answer, hide, join, exit]
}

function revivalReceiptBody(body: readonly unknown[]) {
  const redraws = new Set([
    1, 5, 15, 19, 23, 26, 32, 41, 46, 55, 65, 128, 131, 135, 138, 143, 149, 154, 158, 165,
  ])
  const clears = new Set([28, 58, 61, 67, 126, 161])
  const target = { scene: 's021', entity: 'e397' }
  const beat = { kind: 'wait', ms: 100 }
  const clear = { kind: 'clearDialog' }
  // L_6026 spans sixteen beats. After the initial 100 ms, the sixteenth
  // stride lands at timeline +1500 ms and L_6027 hides e397 on that tick.
  const tail = { count: 14, intervalMs: 100 }
  const stride = (dx: number, dy: number) => [
    { kind: 'nudgeEntity', dx, dy },
    { kind: 'animEntity' },
  ]
  const lastStrideMs = 200 + (tail.count - 1) * tail.intervalMs
  expect(body.slice(47, 50)).toMatchObject([
    beat,
    {
      kind: 'sceneTimeline',
      tracks: [
        {
          target,
          cues: [
            { atMs: 0, body: stride(3, -1) },
            { atMs: 100, body: stride(5, -3) },
            { atMs: 200, repeat: tail, body: stride(8, -4) },
          ],
        },
      ],
    },
    { kind: 'setEntityState', target, state: 0 },
  ])
  return body.flatMap((command, i): unknown[] => {
    if (clears.has(i)) {
      expect(command).toEqual(clear)
      return []
    }
    if (redraws.has(i)) {
      expect(command).toEqual(beat)
      // L_6107 clears under black and holds once after the fade-in.
      if (i === 128) return [body[126]]
      expect(body[i - 1]).toEqual(clear)
      return []
    }
    if (i === 47)
      return [
        {
          kind: 'selectEntityBehavior',
          target,
          channel: 'auto',
          selection: { kind: 'use', value: 'legacy-001' },
        },
        { kind: 'wait', ms: beat.ms + lastStrideMs },
      ]
    if (i === 48) return []
    if (i === 60 || i === 66) {
      const rows = i === 60 ? [{ text: 'dlg.2130' }, { text: 'dlg.2131' }] : [{ text: 'dlg.2132' }]
      const cue = { rows, slot: 'top' }
      expect(command).toEqual({ kind: 'dialog', cue: { ...cue, identity: { kind: 'narration' } } })
      return [
        { cue: { ...cue, identity: { kind: 'unbound', speaker: 'spk.赵灵儿' } }, kind: 'dialog' },
      ]
    }
    return [command]
  })
}

function guideReceiptBody(body: readonly unknown[]) {
  // L_4327 advances L_4330 for fourteen speed-3 steps before L_4328 hides the guide.
  // Reconstruct the frozen post-migration body to still check the rest of the stage.
  const hide = { kind: 'setEntityState', state: 0, target: palaceGuideTarget }
  const [clearAtTurn, faceRight, rightFrame, redrawWait, faceUp, upFrame] = body.slice(5, 11)
  // L_4313 redraws the right-facing pose before L_4314 turns the guide up.
  expect(clearAtTurn).toEqual({ kind: 'clearDialog' })
  expect(redrawWait).toEqual({ kind: 'wait', ms: 100 })
  expect(body.slice(-3)).toEqual([{ kind: 'clearDialog' }, palaceGuideMove, hide])
  return [
    ...body.slice(0, 5),
    faceRight,
    rightFrame,
    clearAtTurn,
    faceUp,
    upFrame,
    clearAtTurn,
    ...body.slice(11, -3),
    {
      kind: 'selectEntityBehavior',
      target: palaceGuideTarget,
      channel: 'auto',
      selection: { kind: 'use', value: 'legacy-001' },
    },
    { kind: 'wait', ms: 1400 },
    hide,
  ]
}

function checkEnvoy(body: readonly AuthorCommand[], stage: WaitStage) {
  // L3946、3948 交给时间线。L3967 清栏后先等一拍，再由实际移动占用后续世界拍。
  expect(stage.paths.map(({ source, beats }) => [source, beats])).toEqual([
    [[3946], 2],
    [[3948], 8],
    [[3967], 4],
  ])
  expect(body[10]).toMatchObject({
    kind: 'sceneTimeline',
    tracks: [{ target: { entity: 'e172' } }, { target: { entity: 'e171' } }],
  })
  expect(body[16]).toEqual({ kind: 'clearDialog' })
  for (const [i, entity] of ['e172', 'e171'].entries())
    expect(body[17 + i]).toEqual({
      kind: 'selectEntityBehavior',
      target: { scene: 's007', entity },
      channel: 'auto',
      selection: { kind: 'use', value: 'after-inn-question' },
    })
  expect(body.slice(19)).toEqual([
    { kind: 'wait', ms: 100, alignWorldCadence: true },
    { kind: 'setEntityFacing', target: { scene: 's007', entity: 'e172' }, facing: 'right' },
    { kind: 'nudgeEntity', target: { scene: 's007', entity: 'e172' }, dx: 4, dy: 2 },
    { kind: 'animEntity', target: { scene: 's007', entity: 'e172' } },
    {
      kind: 'moveEntity',
      target: { scene: 's007', entity: 'e171' },
      to: { col: 103.25, row: 12, height: 0 },
      speed: 'slow',
    },
    { kind: 'animEntity', target: { scene: 's007', entity: 'e171' } },
    {
      kind: 'moveEntity',
      target: { scene: 's007', entity: 'e172' },
      to: { col: 105.75, row: 12, height: 0 },
      speed: 'slow',
    },
    { kind: 'releaseEntity', target: { scene: 's007', entity: 'e172' } },
    {
      kind: 'moveEntity',
      target: { scene: 's007', entity: 'e171' },
      to: { col: 103.5, row: 12, height: 0 },
      speed: 'slow',
    },
    { kind: 'releaseEntity', target: { scene: 's007', entity: 'e171' } },
  ])
}

// L10081–10145. Acknowledge the patient first, redraw before each turn,
// and continue the three prescription pages without clearing in between.
// Rebuild the historical order only after checking every changed beat.
function bedsideReceiptBody(body: readonly AuthorCommand[]) {
  const target = { scene: 's053', entity: 'e905' }
  const beat = { kind: 'wait', ms: 100 }
  const clear = { kind: 'clearDialog' }
  expect(body.slice(0, 3)).toEqual([
    { kind: 'takeEntity', target },
    { kind: 'faceEntityToParty', target },
    beat,
  ])
  expect(body.slice(46)).toEqual([clear, { kind: 'releaseEntity', target }])
  const redraws = new Set([7, 10, 14, 18, 21, 24, 27, 30, 33, 43])
  const turns = new Set([12, 16])
  return body.flatMap((command, i): unknown[] => {
    if (i < 3 || i >= 46) return []
    if (redraws.has(i)) {
      expect(command).toEqual(beat)
      return []
    }
    if (turns.has(i) || i === 37) {
      expect(command).toEqual(clear)
      return []
    }
    if (turns.has(i - 1)) return [command, clear]
    if (i === 35 || i === 36 || i === 44) return [clear, command]
    return [command]
  })
}

// 041 智泽首次通报和折返由前台执行。逐段核实新增的清页、转向和位移后，
// 仅将这些改写投回原盘等待表，其余对白、队员动作和末次退场原样参与摘要。
function jadeGateReceiptBody(body: readonly AuthorCommand[]) {
  const target = { scene: 's056', entity: 'e938' }
  const clear = { kind: 'clearDialog' }
  const beat = { kind: 'wait', ms: 100 }
  const stand = { kind: 'setEntityFrame', target, frame: 0 }
  const face = (facing: 'up' | 'down') => ({ kind: 'setEntityFacing', target, facing })
  const nudge = (dx: number) => ({ kind: 'nudgeEntity', target, dx, dy: -dx / 2 })
  const advance = [nudge(6), { kind: 'animEntity', target }]
  const walk = (label: string, count: number, steps = advance) => ({
    kind: 'repeat',
    label,
    count,
    intervalMs: 100,
    body: steps,
  })
  const select = (value: string) => ({
    kind: 'selectEntityBehavior',
    target,
    channel: 'auto',
    selection: { kind: 'use', value },
  })
  const historical: unknown[] = []
  let cursor = 0
  function restore(at: number, current: object[], ...original: object[]) {
    expect(body.slice(at, at + current.length), `智泽通报指令索引 ${at}`).toEqual(current)
    historical.push(...body.slice(cursor, at), ...original)
    cursor = at + current.length
  }
  for (const at of [6, 10, 15, 19]) restore(at, [beat])
  // L11145、L11147 与 L11153 分别走八、四、一拍，途中队员依次回头。
  restore(
    21,
    [
      clear,
      beat,
      face('up'),
      walk('智泽先行，逍遥与灵儿回头', 8),
      { kind: 'setPartyFacing', facing: 'left' },
    ],
    select('legacy-001'),
    { kind: 'wait', ms: 800 },
  )
  restore(27, [beat, walk('月如看着智泽走远', 4)], { kind: 'wait', ms: 400 })
  restore(30, [clear])
  restore(33, advance)
  restore(37, [clear])
  // L11163、L11165 共十拍。最后八像素落到门内，站定后余两拍。
  restore(39, [beat, walk('灵儿察看寺门', 4)], { kind: 'wait', ms: 400 })
  restore(42, [beat, walk('智泽走进山门', 3), beat, nudge(8), stand, { kind: 'wait', ms: 200 }], {
    kind: 'wait',
    ms: 600,
  })
  for (const at of [52, 56, 60]) restore(at, [clear])
  // L11193 八拍回到原处，保留 L11195 的两拍和 L11219 的自动退场。
  restore(
    64,
    [
      clear,
      beat,
      face('down'),
      walk('智泽快步折返谢客', 8, [nudge(-16), { kind: 'animEntity', target }]),
      stand,
    ],
    select('legacy-002'),
    { kind: 'wait', ms: 800 },
  )
  for (const at of [73, 76, 80, 83]) restore(at, [beat])
  restore(85, [clear])
  return [...historical, ...body.slice(cursor)]
}

// L11251–11355：原盘两名僧人的逐拍移动改由剧情时间线驱动。
// 先核每次转身、末步收脚和队伍并行动作，再还原旧等待及阻塞移动。
function courtyardReceiptBody(body: readonly AuthorCommand[]) {
  expect(body).toHaveLength(65)
  const wait = (beats: number) => ({ kind: 'wait', ms: beats * 100 })
  const clear = { kind: 'clearDialog' }
  const turn = (facing: string) => ({ kind: 'setEntityFacing', facing })
  const face = (facing: string) => ({ facing, kind: 'setPartyFacing' })
  const nudge = (dx: number, dy: number) => ({ kind: 'nudgeEntity', dx, dy })
  const walk = { kind: 'animEntity' }
  const stand = { kind: 'setEntityFrame', frame: 0 }
  const cue = (beat: number, commands: object[], count = 1) => ({
    atMs: beat * 100,
    body: commands,
    ...(count === 1 ? {} : { repeat: { count, intervalMs: 100 } }),
  })
  const run = (
    at: number,
    facing: string,
    dx: number,
    dy: number,
    count: number,
    finalX = dx,
    finalY = dy,
  ) => [
    cue(at, [turn(facing), nudge(dx, dy), walk]),
    ...(count > 2 ? [cue(at + 1, [nudge(dx, dy), walk], count - 2)] : []),
    cue(at + count - 1, [nudge(finalX, finalY), stand]),
  ]
  const ze = (cues: object[]) => ({
    id: 'zhize',
    label: '智泽',
    cues,
    target: { entity: 'e942', scene: 's056' },
  })
  const zhang = (cues: object[]) => ({
    id: 'zhizhang',
    label: '智杖',
    cues,
    target: { entity: 'e943', scene: 's056' },
  })
  const party = (cues: object[]) => ({ id: 'party', label: '逍遥一行', cues })
  const timeline = (label: string, ...tracks: object[]) => ({
    kind: 'sceneTimeline',
    label,
    tracks,
  })
  expect(body[3]).toEqual(
    timeline(
      '智杖追赶智泽',
      ze([...run(1, 'right', 16, 8, 10), cue(11, [turn('up')]), cue(12, [turn('left')])]),
      zhang([cue(1, [nudge(16, 8), walk], 12)]),
    ),
  )
  const shout = structuredClone(body[4])
  if (shout?.kind !== 'dialog') throw new Error('missing monk shout')
  expect(shout.cue.autoAdvance).toBe(600)
  expect(shout.cue.slot).toBe('top')
  delete shout.cue.slot
  shout.cue.autoAdvance = 342
  expect(body[5]).toEqual(clear)
  const up = { kind: 'nudgeParty', dx: 8, dy: -4, facing: 'up' }
  const left = { ...up, dx: -8, facing: 'left' }
  expect(body[7]).toEqual(
    timeline(
      '逍遥上前劝阻',
      ze([
        ...run(4, 'up', 16, -8, 3),
        ...run(7, 'left', -16, -8, 3),
        ...run(10, 'down', -16, 8, 8),
        cue(18, [turn('right')]),
        cue(19, [turn('up')]),
      ]),
      zhang([
        cue(1, [nudge(16, 8), walk], 3),
        cue(4, [nudge(16, 8), stand]),
        cue(6, [turn('up')]),
        ...run(10, 'up', 16, -8, 3),
        ...run(13, 'left', -16, -8, 3),
        ...run(16, 'down', -16, 8, 2),
      ]),
      party([
        cue(0, [up], 9),
        cue(9, [up, face('up')]),
        cue(17, [left]),
        cue(18, [left, face('up')]),
      ]),
    ),
  )
  expect(body[10]).toEqual(wait(3))
  const redraws = new Set([13, 16, 19, 22, 25, 28, 31, 36, 39, 42, 45, 48, 51, 54, 57])
  for (const i of redraws) {
    expect(body[i - 1]).toEqual(clear)
    expect(body[i]).toEqual(wait(1))
  }
  expect(body[59]).toEqual(clear)
  expect(body[60]).toEqual(
    timeline(
      '智泽走近逍遥，转身引路',
      ze([
        ...run(1, 'left', -6, -3, 5, -8, -4),
        ...run(6, 'up', 6, -3, 10, 10, -5),
        cue(16, [turn('right')]),
        cue(19, [turn('up'), nudge(6, -3), walk]),
        cue(20, [nudge(6, -3), walk]),
      ]),
    ),
  )
  expect(body[62]).toEqual(clear)
  expect(body[63]).toEqual(
    timeline(
      '逍遥回头望向大殿',
      ze([
        cue(1, [nudge(6, -3), walk], 2),
        cue(3, [nudge(8, -4), stand]),
        cue(4, [turn('left'), nudge(-16, -8), walk]),
        cue(5, [nudge(-16, -8), walk], 6),
      ]),
      party([cue(0, [face('left')]), cue(6, [face('up')]), cue(10, [face('left')])]),
    ),
  )
  const move = (col: number) => ({
    kind: 'moveParty',
    speed: 'fast',
    to: { col, height: 0, row: 7 },
  })
  return [
    ...body.slice(0, 3),
    wait(12),
    shout,
    body[6],
    move(98),
    wait(8),
    move(97),
    face('up'),
    body[8],
    body[9],
    wait(4),
    ...body.slice(11, 59).filter((_, i) => !redraws.has(i + 11)),
    body[64],
    wait(20),
    body[61],
    face('left'),
    wait(6),
    face('up'),
    wait(4),
    face('left'),
  ]
}

function arrival(scene: string) {
  const flow = scenes.get(scene)?.hooks?.onEnter?.variants.default?.flow
  if (flow?.kind !== 'stages') throw new Error(`missing arrival for ${scene}`)
  const stage = flow.stages[0]
  if (stage?.id !== 'initial' || !stage.entry) throw new Error(`missing preparation for ${scene}`)
  return stage.entry
}

// L12182–12189 移到首帧前，最后七条仍须逐字节匹配旧正文。L12212–12215 补清屏。
function bloodPoolReceiptBody(body: readonly AuthorCommand[]) {
  const entry = arrival('s059')
  const prepare = entry.prepare
  if (!prepare) throw new Error('missing blood pool preparation')
  const bridges = [
    985, 987, 988, 989, 990, 993, 996, 998, 999, 1000, 1001, 1002, 1005, 1008, 1011, 1014, 1015,
    1019, 1020, 1024, 1025, 1029, 1032, 1035, 1037, 1038, 1039, 1042, 1044, 1045,
  ]
  expect(entry).toEqual({ prepare, reveal: { kind: 'fade', outMs: 600, inMs: 600 } })
  expect(prepare.slice(0, -7)).toEqual([
    { kind: 'shakeScreen', frames: 0, level: 4 },
    ...bridges.map((id) => ({
      kind: 'setEntityFrame',
      target: { scene: 's059', entity: `e${id}` },
      frame: 4,
    })),
  ])
  expect(body[25]).toEqual({ kind: 'clearDialog' })
  return [...prepare.slice(-7), ...body.slice(0, 25), ...body.slice(26)]
}

// L12173 的末三拍延续世界节拍，L12175 的第 0 号动画保持末帧到 L12179 换场。
function collapseReceiptBody(body: readonly AuthorCommand[]) {
  expect(arrival('s066')).toEqual({
    prepare: [
      { kind: 'teleportParty', pos: { col: 33, height: 0, row: 3 } },
      { actor: 'li-xiaoyao', kind: 'setActorSprite', sprite: 'sprite-232' },
      { kind: 'setParty', members: ['li-xiaoyao'] },
      { facing: 'down', kind: 'setPartyFacing' },
      { frames: 90, kind: 'shakeScreen', level: 4 },
      { asset: 'music.pal.026', kind: 'playMusic' },
    ],
    reveal: { kind: 'cut' },
  })
  const wait = body[1]
  const film = body[3]
  if (wait?.kind !== 'wait' || film?.kind !== 'playFrameAnimation')
    throw new Error('missing collapse transition')
  expect(wait.alignWorldCadence).toBe(true)
  expect(film.holdLastFrame).toBe(true)
  const { alignWorldCadence: _cadence, ...originalWait } = wait
  const { holdLastFrame: _hold, ...originalFilm } = film
  return body.map((op, i) => (i === 1 ? originalWait : i === 3 ? originalFilm : op))
}

// L12824/26 share 36 updates, including the one in entry.prepare. L12836
// redraws once before L12838 waits ten more. Verify both boundaries before
// projecting the retired registration and old role captions for the archive.
function guiyinReceiptBody(body: readonly AuthorCommand[]) {
  const arrival = body[0],
    treatment = body[9]
  if (arrival?.kind !== 'sceneTimeline' || treatment?.kind !== 'sceneTimeline')
    throw new Error('missing rescue timelines')
  const [doctor, daughter] = arrival.tracks
  if (!doctor || !daughter) throw new Error('missing rescue roles')
  expect(arrival.tracks.map((t) => [t.id, t.label, t.target?.entity])).toEqual([
    ['doctor-arrival', '韩医仙', 'e1488'],
    ['daughter-at-bedside', '韩梦慈', 'e1487'],
    ['escort-middle', '中间的随行者', 'e1489'],
    ['escort-right', '右侧的随行者', 'e1490'],
    ['escort-left', '左侧的随行者', 'e1491'],
  ])
  expect(arrival.label).toBe('韩医仙带人赶到女儿身旁')
  expect(treatment.label).toBe('韩医仙走近李逍遥，转身救治')
  expect(treatment.tracks.map((t) => [t.id, t.label, t.target])).toEqual([
    ['doctor-treatment', '韩医仙', { scene: 's077', entity: 'e1488' }],
  ])
  expect(body[1]).toEqual({ kind: 'wait', ms: (16 + 20 - 1 - 33) * 100 })
  expect(body[10]).toEqual({ kind: 'wait', ms: (1 + 10 - 7) * 100 })
  return [
    {
      ...arrival,
      label: '韩梦慈走到榻前',
      tracks: [
        { ...doctor, id: 'han-mengci', label: '韩梦慈' },
        { ...daughter, id: 'han-yixian', label: '韩医仙' },
      ],
    },
    { kind: 'wait', ms: 1200 },
    ...body.slice(2, 9),
    {
      kind: 'selectEntityBehavior',
      target: { scene: 's077', entity: 'e1488' },
      channel: 'auto',
      selection: { kind: 'use', value: 'legacy-001' },
    },
    { kind: 'wait', ms: 1000 },
    ...body.slice(11),
  ]
}

function migratedBody(stage: WaitStage, body: readonly AuthorCommand[]): readonly unknown[] {
  switch (stage.key) {
    case 's101/e1846/trigger/default/initial': {
      // The two routes depart with the page already erased. Restore only
      // the old addresses for the historical 40 → 100 ms checks below.
      const restored = body.slice()
      for (const [at, route] of [
        [28, 'legacy-002'],
        [11, 'legacy-001'],
      ] as const) {
        expect(restored[at - 1]?.kind).toBe('dialog')
        expect(restored.splice(at, 1)).toEqual([{ kind: 'clearDialog' }])
        expect(restored[at]).toEqual({
          kind: 'selectEntityBehavior',
          channel: 'auto',
          target: { scene: 's101', entity: 'e1847' },
          selection: { kind: 'use', value: route },
        })
      }
      return restored
    }
    case 's056/e941/trigger/default/initial':
      return courtyardReceiptBody(body)
    case 's059/onEnter/default/initial':
      return bloodPoolReceiptBody(body)
    case 's056/e938/trigger/default/initial':
      return jadeGateReceiptBody(body)
    case 's053/e905/trigger/default/initial':
      return bedsideReceiptBody(body)
    case 's026/e507/trigger/default/initial':
      return wakeReceiptBody(body)
    case 's021/e396/trigger/default/initial':
      return revivalReceiptBody(body)
    case 's021/e404/trigger/default/initial':
      // 第二次哭泣的 L5907 在原清单之外，另核六拍。
      expect(authorBody('s021/e404/trigger/legacy-001/initial')[14]).toEqual({
        kind: 'wait',
        ms: 600,
      })
      return cryReceiptBody(body)
    case 's019/e270/trigger/default/initial':
      return guideReceiptBody(body)
    default:
      return yangzhouReceiptBody(stage.key, body)
  }
}

// 379304503 的 389 处等待对应 407 次来源引用，包括重复体中合并的原盘地址。
// 两组摘要分别来自按 40 ms 和 100 ms 解释每拍的旧迁移前后，正文只允许这些等待变化。
test('原盘等待来源按完整阶段和嵌套位置唯一登记，改写必须命中原阶段', async () => {
  const keys = receipt.stages.map((s) => s.key)
  expect(keys).toHaveLength(81)
  expect(new Set(keys).size).toBe(81)
  expect(new Set(keys.map((key) => key.split('/')[0])).size).toBe(66)
  const sites = receipt.stages.flatMap(({ key, paths }) =>
    paths.map(({ at }) => [key, ...at].join('/')),
  )
  expect(sites).toHaveLength(389)
  expect(new Set(sites).size).toBe(389)
  const changed = receipt.rewritten.map((row) => row.key)
  // The hall and east room now stage Liu and both maids on the foreground clock.
  // pal-foreground-scenes also checks their actual movements across the dialogue waits.
  expect(changed).toHaveLength(13)
  expect(new Set(changed).size).toBe(13)
  for (const key of changed) expect(keys).toContain(key)
  expect(await hash(receipt.stages)).toBe(
    '5206308fea4adc38f89518e15a9b12db890980e1f2f21becd251dd8a07569d04',
  )
})

test.each(receipt.stages)('$key 核对等待及同一阶段内的其它指令', async (stage) => {
  const selected = authorStage(stage.key)
  const current = selected.body
  const projected =
    (await capitalReceiptBody(stage.key, selected)) ??
    shushanReceiptBody(stage.key, selected) ??
    miaoReceiptBody(stage.key, current)
  const rewritten = receipt.rewritten.find((r) => r.key === stage.key)
  if (rewritten) {
    const rescue = stage.key === 's077/onEnter/default/initial'
    const original =
      projected ??
      (rescue
        ? guiyinReceiptBody(current)
        : stage.key === 's066/onEnter/default/initial'
          ? collapseReceiptBody(current)
          : current)
    expect(await hash(original)).toBe(rewritten.body)
    const waits = (rescue || projected ? original : current).flatMap((command, index) =>
      command &&
      typeof command === 'object' &&
      'kind' in command &&
      command.kind === 'wait' &&
      'ms' in command
        ? [[index, command.ms]]
        : [],
    )
    expect(waits).toEqual(rewritten.waits)
    if (stage.key === envoyStage) checkEnvoy(current, stage)
    return
  }
  const body = structuredClone(projected ?? migratedBody(stage, current))
  expect(await hash(body)).toBe(stage.after)
  for (const { at, source, beats } of stage.paths) {
    const command = waitAt(body, at, stage.key)
    expect(command, `L_${source.join(',')}`).toEqual({ kind: 'wait', ms: beats * 100 })
    if (!('ms' in command)) throw new Error('expected wait duration')
    command.ms = beats * 40
  }
  expect(await hash(body)).toBe(stage.before)
})

test.each([
  ['s036/e601/trigger/default/initial', [3015, 3018, 3021, 3027, 3033]],
  [
    's035/e590/trigger/default/initial',
    [3046, 3048, 3050, 3056, 3058, 3060, 3063, 3067, 3073, 3078, 3080, 3085],
  ],
  [
    's034/e573/trigger/legacy-001/initial',
    [3108, 3113, 3119, 3122, 3124, 3126, 3128, 3131, 3137, 3139, 3142],
  ],
  // L_9143–9174, L_9283–9288 and L_9297–9303. L_9151 overlays
  // Li's reply with Lin's portrait. L_9307 keeps Zhang's title.
  ['s042/e687/trigger/default/initial', [3247, 3249, 3253, 3255, 3258, 3261, 3263]],
  ['s043/e696/trigger/default/initial', [3312, 3316]],
  ['s043/e696/trigger/default/legacy-002', [3321, 3324]],
] as const)('Suzhou redraws hold one beat at each SSS 0x05 in %s', (key, source) => {
  const body = authorBody(key)
  let message: string | undefined
  const redraws = []
  for (const [i, command] of body.entries()) {
    if (command.kind === 'dialog') {
      const row = command.cue.rows[0]
      message = row && 'text' in row ? row.text : undefined
    }
    if (command.kind !== 'wait') continue
    expect(body[i - 1]).toEqual({ kind: 'clearDialog' })
    expect(command.ms).toBe(100)
    redraws.push(message)
  }
  // L_8692 and L_8695 (0x8e) continue the speaker without an extra beat.
  expect(redraws).toEqual(source.map((id) => `dlg.${id}`))
})
