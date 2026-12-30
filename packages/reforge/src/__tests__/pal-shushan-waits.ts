import type { AuthorCommand, AuthorStagesFlow } from '@type-pal/content'
import { expect } from 'vitest'

const clear = { kind: 'clearDialog' }
const beat = { kind: 'wait', ms: 100 }

function upper(speaker: string, ...ids: number[]) {
  const rows = ids.map((n) => ({ text: `dlg.${n}` }))
  const cue = { rows, identity: { kind: 'unbound', speaker } }
  return {
    current: { cue: { ...cue, slot: 'top' }, kind: 'dialog' },
    old: { cue, kind: 'dialog' },
  }
}

function thinker(body: AuthorStagesFlow['stages'][number]['body']) {
  // The ghost speaks on a portrait-sized layout without borrowing Li's face.
  // The old receipt contains the eight borrowed portraits in this order.
  const portraits = new Map([
    [5, '005'],
    [9, '001'],
    [13, '001'],
    [17, '010'],
    [21, '005'],
    [25, '007'],
    [29, '022'],
    [36, '023'],
  ])
  const target = { scene: 's154', entity: 'e2495' }
  const auto = (kind: string) => ({
    kind: 'selectEntityBehavior',
    target,
    channel: 'auto',
    selection: { kind },
  })
  expect(body.slice(0, 2)).toStrictEqual([auto('disabled'), { kind: 'faceEntityToParty', target }])
  expect(body.slice(39, 41)).toStrictEqual([
    { kind: 'setEntityFacing', facing: 'down', target },
    auto('inherit'),
  ])
  // L23760 and L23771 still wait one and two beats. Only the clears are new.
  expect(body.slice(30, 32)).toStrictEqual([clear, beat])
  expect(body.slice(37, 39)).toStrictEqual([clear, { kind: 'wait', ms: 200 }])
  return body.flatMap((command, i): unknown[] => {
    if ([0, 1, 30, 37, 39, 40].includes(i)) return []
    const face = portraits.get(i)
    if (!face) return [command]
    if (command.kind !== 'dialog') throw new Error(`missing ghost dialogue #${i}`)
    const rows = command.cue.rows
    const speaker = 'spk.沉思鬼'
    const identity = { kind: 'unbound', speaker }
    expect(command).toStrictEqual({ kind: 'dialog', cue: { identity, rows, portraitLayout: true } })
    const portrait = { asset: `portrait.pal.${face}`, side: 'right' }
    return [{ cue: { identity: { kind: 'unbound', portrait, speaker }, rows }, kind: 'dialog' }]
  })
}

function approach(stage: AuthorStagesFlow['stages'][number]) {
  const up = { kind: 'nudgeParty', dx: 16, dy: -8, facing: 'up' }
  const right = { kind: 'nudgeParty', dx: 16, dy: 8, facing: 'right' }
  const left = { kind: 'nudgeParty', dx: -16, dy: -8, facing: 'left' }
  // L22681–84. The black approach and first lit pose precede the timed part.
  // Each corner joins two different instructions on a single world tick.
  expect(stage.entry).toStrictEqual({
    prepare: [up, up, { kind: 'cameraSnap' }],
    reveal: { kind: 'fade', outMs: 600, inMs: 600, color: 'black', withBody: true },
  })
  const cues = [
    { atMs: 100, body: [up], repeat: { count: 4, intervalMs: 100 } },
    { atMs: 500, body: [up, right] },
    { atMs: 600, body: [right, up] },
    { atMs: 700, body: [up], repeat: { count: 18, intervalMs: 100 } },
    { atMs: 2500, body: [up, left] },
    { atMs: 2600, body: [left, { kind: 'setPartyFacing', facing: 'left' }] },
  ]
  const { body } = stage
  expect(body[0]).toStrictEqual({
    kind: 'sceneTimeline',
    label: '二人走进大殿，在剑圣面前停步',
    tracks: [{ id: 'approach', label: '从中间绕右，折回剑圣正前方', cues }],
  })
  const redraws = new Map([
    [6, 22689],
    [24, 22708],
    [33, 22724],
    [43, 22746],
    [47, 22751],
    [53, 22761],
    [57, 22766],
    [72, 22789],
    [79, 22797],
  ])
  for (const [i, line] of redraws) {
    expect(body.slice(i - 1, i + 1), `L_${line}`).toStrictEqual([clear, beat])
  }
  // L22693 and L22706 release dialogue before their original waits.
  expect(body.slice(8, 10)).toStrictEqual([clear, { kind: 'wait', ms: 200 }])
  expect(body.slice(19, 21)).toStrictEqual([clear, { kind: 'wait', ms: 400 }])
  const move = (col: number, row: number) => ({
    kind: 'moveParty',
    speed: 'run',
    to: { col, height: 0, row },
  })
  return [
    move(112, 67),
    move(114, 67),
    move(114, 47),
    move(112, 47),
    ...body.filter((_, i) => i !== 0 && i !== 8 && i !== 19 && !redraws.has(i)),
  ]
}

type Stage = AuthorStagesFlow['stages'][number]

function beforeRedraws(
  body: Stage['body'],
  redraws: [at: number, ip: number][],
  clears: number[],
  inserts: [at: number, command: AuthorCommand][] = [],
) {
  const removed = new Set(clears)
  for (const i of clears) {
    expect(body[i - 1]?.kind).toBe('dialog')
    expect(body[i]).toStrictEqual(clear)
  }
  // A bare 0x05 holds the newly drawn frame for 60 ms. Only the new
  // wait leaves the receipt. Its preceding clear was already present.
  for (const [i, ip] of redraws) {
    expect(body.slice(i - 1, i + 1), `L_${ip}`).toStrictEqual([clear, { kind: 'wait', ms: 60 }])
    removed.add(i)
  }
  for (const [i, command] of inserts) {
    expect(body[i]).toStrictEqual(command)
    removed.add(i)
  }
  return body.filter((_, i) => !removed.has(i))
}

function cliff(stage: Stage) {
  // L25030 and L25032 play RNG 4 in two parts. Preserve the original
  // asset, split, rates and intervening shake in the historical digest.
  const body = structuredClone(stage.body)
  const first = body[32]
  const last = body[34]
  if (first?.kind !== 'playFrameAnimation' || last?.kind !== 'playFrameAnimation')
    throw new Error('missing split movie on the cliff')
  expect(first.initialFadeInMs).toBe(600)
  expect(first.holdLastFrame).toBe(true)
  expect(last.holdLastFrame).toBe(true)
  delete first.initialFadeInMs
  delete first.holdLastFrame
  delete last.holdLastFrame
  // L25020–21 swaps the standing master for the flying pose.
  const target = { scene: 's150', entity: 'e2466' }
  return beforeRedraws(
    body,
    [
      [6, 25004],
      [13, 25010],
      [16, 25014],
    ],
    [8, 18],
    [[23, { kind: 'setEntityFrame', target, frame: 1 }]],
  )
}

function search(stage: Stage) {
  // L28717–19 prepare the night scene under black. L28721 runs 32
  // updates into the warm palette. Release the lamp before L28723.
  const night = { ambience: 'night', kind: 'setAmbience' }
  const arrival = { kind: 'teleportParty', pos: { col: 76, height: 0, row: 10 } }
  const target = { scene: 's195', entity: 'e3337' }
  const selection = { kind: 'use', value: 'default' }
  const start = { kind: 'selectEntityBehavior', target, channel: 'auto', selection }
  expect(stage.entry).toStrictEqual({
    prepare: [night, arrival, start],
    reveal: { kind: 'fade', outMs: 1800, inMs: 1600 },
  })
  expect(stage.body[1]).toStrictEqual({ kind: 'setAmbience', ambience: 'warm', fadeMs: 3200 })
  const lamp = { scene: 's195', entity: 'e3340' }
  const body = beforeRedraws(
    stage.body,
    [
      [6, 28727],
      [10, 28729],
    ],
    [],
    [
      [
        3,
        {
          kind: 'selectEntityBehavior',
          channel: 'auto',
          target: lamp,
          selection: { kind: 'inherit' },
        },
      ],
    ],
  )
  return [
    night,
    arrival,
    { dir: 'in', kind: 'fade', ms: 1600 },
    body[0],
    { kind: 'toggleDayNight', ms: 3200 },
    ...body.slice(2),
  ]
}

function sword(stage: Stage) {
  // Keep Lin's pose across L28740. Li's movement starts after
  // the opening line and before the seven world beats at L28744.
  const lin = { scene: 's196', entity: 'e3341' }
  expect(stage.entry).toStrictEqual({
    prepare: [
      { kind: 'teleportParty', pos: { col: 92, row: 36, height: 0 } },
      { kind: 'setEntityFrame', target: lin, frame: 6 },
    ],
    reveal: { kind: 'dither', ms: 3600, source: 'previousPresentedFrame' },
  })
  const target = { scene: 's196', entity: 'e3343' }
  return beforeRedraws(
    stage.body,
    [[13, 28752]],
    [1, 8],
    [
      [
        2,
        {
          kind: 'selectEntityBehavior',
          target,
          channel: 'auto',
          selection: { kind: 'use', value: 'default' },
        },
      ],
    ],
  )
}

// Reconstruct only the edited instructions. The original 100 ms and 40 ms
// receipts still cover every unmodified command and nested wait address.
export function shushanReceiptBody(
  key: string,
  stage: AuthorStagesFlow['stages'][number],
): readonly unknown[] | undefined {
  const { body } = stage
  switch (key) {
    case 's145/e2399/trigger/default/initial':
      // L23956 submits the new viewport for one beat before the next portrait.
      return beforeRedraws(body, [[33, 23969]], [7, 21, 25], [[23, { kind: 'wait', ms: 100 }]])
    case 's150/onEnter/default/initial':
      return cliff(stage)
    case 's177/onEnter/default/initial':
      return beforeRedraws(
        body,
        [
          [5, 27958],
          [8, 27962],
          [13, 27972],
          [16, 27978],
          [19, 27983],
          [22, 27987],
          [25, 27992],
          [34, 28000],
        ],
        [27, 36],
      )
    case 's195/onEnter/default/initial':
      return search(stage)
    case 's196/onEnter/default/initial':
      return sword(stage)
    case 's198/onEnter/default/initial':
      return beforeRedraws(
        body,
        [
          [4, 28786],
          [7, 28791],
          [14, 28800],
          [30, 28815],
        ],
        [16, 32, 36],
      )
    case 's146/e2404/trigger/default/initial': {
      const first = upper('spk.镇狱明王', 8742)
      expect(body[5]).toStrictEqual(first.current)
      return body.map((command, i) => (i === 5 ? first.old : command))
    }
    case 's154/e2495/trigger/default/initial':
      return thinker(body)
    case 's158/e2645/trigger/default/initial': {
      const first = upper('spk.青衣弟子', 8368, 8369)
      expect(body.slice(0, 2)).toStrictEqual([first.current, clear])
      return [first.old, ...body.slice(2)]
    }
    case 's159/onEnter/default/initial':
      return approach(stage)
    case 's160/e2676/trigger/default/initial':
      // L22925 releases the page. L22956 holds the turn for one redraw.
      expect(body.slice(1, 3)).toStrictEqual([clear, { kind: 'wait', ms: 200 }])
      expect(body.slice(16, 18)).toStrictEqual([clear, beat])
      return body.filter((_, i) => i !== 1 && i !== 17)
    default:
      return undefined
  }
}
