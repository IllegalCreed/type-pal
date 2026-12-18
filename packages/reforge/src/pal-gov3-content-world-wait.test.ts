import { type AuthorSceneDef, validateAuthorScenes } from '@type-pal/content'
import { expect, test } from 'vitest'
import { sha256Bytes } from './hash.js'
import receipt from './pal-gov3-content-world-wait-receipt.json' with { type: 'json' }

const sceneModules = import.meta.glob<{ default: unknown }>(
  '../../../projects/pal/content/scenes/s*.json',
  { eager: true },
)
const scenes = new Map(
  validateAuthorScenes(Object.values(sceneModules).map((module) => module.default)).map((scene) => [
    scene.id,
    scene,
  ]),
)

const hash = (value: unknown): Promise<string> =>
  sha256Bytes(new TextEncoder().encode(JSON.stringify(value)))

const palaceGuideWaitPath = 's019/e270/trigger/default/initial/body/17'
const revivalFirstWait = 's021/e396/trigger/default/initial/body/7'
const wakeFirstWait = 's026/e507/trigger/default/initial/body/2'
const firstCryWait = 's021/e404/trigger/default/initial/body/8'
const envoyStage = 's007/e171/trigger/default/initial'
const envoyFirstWait = `${envoyStage}/body/8`
const palaceGuideTarget = { scene: 's019', entity: 'e270' }
const palaceGuideMove = {
  kind: 'moveEntity',
  speed: 'normal',
  to: { col: 77, height: 0, row: 17.75 },
  target: palaceGuideTarget,
}

function stageFor(path: string) {
  const parts = path.split('/')
  const scene: AuthorSceneDef | undefined = scenes.get(parts[0] ?? '')
  if (!scene) throw new Error(`missing scene ${path}`)
  let flow: { stages: readonly { id: string; body: readonly unknown[] }[] } | undefined
  let stageIndex: number
  if (parts[1] === 'onEnter') {
    flow = scene.hooks?.onEnter?.variants[parts[2] ?? '']?.flow
    stageIndex = 4
  } else {
    const entity = scene.entities.find((candidate) => candidate.id === parts[1])
    const candidate = entity?.behaviors?.trigger?.[parts[3] ?? '']?.flow
    if (candidate?.kind !== 'stages') throw new Error(`missing ordinary flow ${path}`)
    flow = candidate
    stageIndex = 5
  }
  const stage = flow?.stages.find((candidate) => candidate.id === parts[stageIndex - 1])
  if (!stage) throw new Error(`missing stage ${path}`)
  let body: readonly unknown[] = stage.body
  for (let index = stageIndex; index < parts.length; index += 2) {
    if (parts[index] !== 'body') throw new Error(`invalid body path ${path}`)
    const command = body[Number(parts[index + 1])]
    if (index + 2 === parts.length) return { stage, command }
    if (!command || typeof command !== 'object' || !('body' in command))
      throw new Error(`missing nested body ${path}`)
    body = command.body as readonly unknown[]
  }
  throw new Error(`unterminated body path ${path}`)
}

// Project only the reviewed 026 edits back onto the frozen GOV3 bodies. Their
// hashes and every original wait path still have to match the migration receipt.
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
  const lastStrideMs = 200 + (tail.count - 1) * tail.intervalMs
  expect(body.slice(47, 50)).toMatchObject([
    beat,
    {
      kind: 'sceneTimeline',
      tracks: [
        {
          target,
          cues: [{ atMs: 0 }, { atMs: 100 }, { atMs: 200, repeat: tail }],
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

test('OP_WAIT_FRAMES accounts for all 389 source sites and explicitly reauthored stages', async () => {
  expect(receipt.counts).toMatchObject({ appliedSites: 389, appliedStages: 81, appliedScenes: 66 })
  const sites = new Set<string>()
  const authored = new Map(receipt.q2.stages.map((stage) => [stage.originalFirstPath, stage]))
  // L3946/L3948 belong to the earlier timeline. L3967 covers four beats:
  // an initial ten-Hz pause after clearing the line, then movement on each real world beat.
  authored.set(envoyFirstWait, {
    originalFirstPath: envoyFirstWait,
    stagePath: envoyStage,
    afterBodyHash: '2931e4a247ee6a7a222fe7c98b81ff92707de59de5547229db3e3eba80cc0043',
    waits: [[19, 100]],
  })
  for (const stage of receipt.stages) {
    const first = stage.paths[0]
    if (!first) throw new Error(`empty receipt stage ${stage.owner}`)
    for (const { path } of stage.paths) {
      expect(sites.has(path), path).toBe(false)
      sites.add(path)
    }
    const replacement = authored.get(first.path)
    if (replacement) {
      const { stage: current } = stageFor(`${replacement.stagePath}/body/0`)
      expect(await hash(current.body), replacement.stagePath).toBe(replacement.afterBodyHash)
      if (first.path === envoyFirstWait) {
        expect(stage.paths.map(({ source, afterMs }) => [source, afterMs])).toEqual([
          [[3946], 200],
          [[3948], 800],
          [[3967], 400],
        ])
        expect(current.body[10]).toMatchObject({
          kind: 'sceneTimeline',
          tracks: [{ target: { entity: 'e172' } }, { target: { entity: 'e171' } }],
        })
        expect(current.body[16]).toEqual({ kind: 'clearDialog' })
        for (const [i, entity] of ['e172', 'e171'].entries())
          expect(current.body[17 + i]).toEqual({
            kind: 'selectEntityBehavior',
            target: { scene: 's007', entity },
            channel: 'auto',
            selection: { kind: 'use', value: 'after-inn-question' },
          })
        expect(current.body.slice(19)).toEqual([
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
      const waits = current.body.flatMap((command, index) => {
        if (command && typeof command === 'object' && 'kind' in command && command.kind === 'wait')
          return [[index, Reflect.get(command, 'ms')]]
        return []
      })
      expect(waits, replacement.stagePath).toEqual(replacement.waits)
      authored.delete(first.path)
      continue
    }
    const resolved = stageFor(first.path)
    let previousBody = resolved.stage.body
    if (first.path === wakeFirstWait) {
      expect(stage.paths).toHaveLength(1)
      expect(first).toMatchObject({ source: [6975], beforeMs: 320, afterMs: 800 })
      previousBody = wakeReceiptBody(previousBody)
    }
    if (first.path === revivalFirstWait) {
      expect(stage.paths).toHaveLength(35)
      expect(stage.paths[3]).toMatchObject({ source: [6026], beforeMs: 640, afterMs: 1600 })
      previousBody = revivalReceiptBody(previousBody)
    }
    if (first.path === firstCryWait) {
      expect(stage.paths).toHaveLength(1)
      expect(first).toMatchObject({ source: [5854], beforeMs: 320, afterMs: 800 })
      previousBody = cryReceiptBody(previousBody)
      // The second cry's L_5907 has six beats, outside the 389-site migration.
      expect(stageFor('s021/e404/trigger/legacy-001/initial/body/14').command).toEqual({
        kind: 'wait',
        ms: 600,
      })
    }
    if (first.path === palaceGuideWaitPath) {
      // L_4327 advances L_4330 for fourteen speed-3 steps before L_4328 hides the guide.
      // Reconstruct the frozen post-migration body to still check the rest of the stage.
      expect(stage.paths).toHaveLength(1)
      expect(first).toMatchObject({ source: [4327], beforeMs: 560, afterMs: 1400 })
      const hide = { kind: 'setEntityState', state: 0, target: palaceGuideTarget }
      const [clearAtTurn, faceRight, rightFrame, redrawWait, faceUp, upFrame] = previousBody.slice(
        5,
        11,
      )
      // L_4313 redraws the right-facing pose before L_4314 turns the guide up.
      expect(clearAtTurn).toEqual({ kind: 'clearDialog' })
      expect(redrawWait).toEqual({ kind: 'wait', ms: 100 })
      expect(previousBody.slice(-3)).toEqual([{ kind: 'clearDialog' }, palaceGuideMove, hide])
      previousBody = [
        ...previousBody.slice(0, 5),
        faceRight,
        rightFrame,
        clearAtTurn,
        faceUp,
        upFrame,
        clearAtTurn,
        ...previousBody.slice(11, -3),
        {
          kind: 'selectEntityBehavior',
          target: palaceGuideTarget,
          channel: 'auto',
          selection: { kind: 'use', value: 'legacy-001' },
        },
        { kind: 'wait', ms: first.afterMs },
        hide,
      ]
    }
    expect(await hash(previousBody), stage.owner).toBe(stage.afterBodyHash)
    for (const entry of stage.paths) {
      const command =
        first.path === revivalFirstWait ||
        first.path === firstCryWait ||
        first.path === wakeFirstWait
          ? previousBody[Number(entry.path.split('/').at(-1))]
          : stageFor(entry.path).command
      expect(command).toEqual(
        entry.path === palaceGuideWaitPath ? palaceGuideMove : { kind: 'wait', ms: entry.afterMs },
      )
    }
  }
  expect(authored.size).toBe(0)
  expect(sites.size).toBe(receipt.counts.appliedSites)
})
