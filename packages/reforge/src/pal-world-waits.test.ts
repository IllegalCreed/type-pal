import type { AuthorCommand } from '@type-pal/content'
import { expect, test } from 'vitest'
import receipt from './__tests__/pal-world-waits.json' with { type: 'json' }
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

function authorBody(key: string): readonly AuthorCommand[] {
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
  const body = flow.stages.find((item) => item.id === stage)?.body
  if (!body) throw new Error(`missing stage ${key}`)
  return body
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

function migratedBody(stage: WaitStage, body: readonly AuthorCommand[]): readonly unknown[] {
  switch (stage.key) {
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
      return body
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
  const current = authorBody(stage.key)
  const rewritten = receipt.rewritten.find((r) => r.key === stage.key)
  if (rewritten) {
    expect(await hash(current)).toBe(rewritten.body)
    const waits = current.flatMap((command, index) =>
      command.kind === 'wait' ? [[index, command.ms]] : [],
    )
    expect(waits).toEqual(rewritten.waits)
    if (stage.key === envoyStage) checkEnvoy(current, stage)
    return
  }
  const body = structuredClone(migratedBody(stage, current))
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
