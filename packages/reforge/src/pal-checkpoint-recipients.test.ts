import {
  type AuthorItemData,
  type BehaviorCursor,
  buildEntityLifecycleReferenceIndex,
  buildWorld,
  type RuntimeCommand,
  type RuntimeSceneDef,
  resolveAuthorDialogueTree,
  validateActors,
  validateAuthorItems,
  validateAuthorScenes,
  validateCurrentManifestStartup,
  validateRuntimeScenes,
} from '@type-pal/content'
import { expect, test } from 'vitest'
import actorsJson from '../../../projects/pal/content/actors.json' with { type: 'json' }
import itemsJson from '../../../projects/pal/content/items.json' with { type: 'json' }
import s003 from '../../../projects/pal/content/scenes/s003.json' with { type: 'json' }
import s083 from '../../../projects/pal/content/scenes/s083.json' with { type: 'json' }
import s097 from '../../../projects/pal/content/scenes/s097.json' with { type: 'json' }
import s100 from '../../../projects/pal/content/scenes/s100.json' with { type: 'json' }
import s107 from '../../../projects/pal/content/scenes/s107.json' with { type: 'json' }
import s118 from '../../../projects/pal/content/scenes/s118.json' with { type: 'json' }
import s137 from '../../../projects/pal/content/scenes/s137.json' with { type: 'json' }
import manifestJson from '../../../projects/pal/manifest.json' with { type: 'json' }
import { targetDefinition } from './checkpoint-captions.js'
import { projectProgramDigest, verifyCheckpointSource } from './checkpoint-content.js'
import { unchangedStateRead } from './checkpoint-state-read.js'
import { expectDefined } from './defined.js'
import { sha256Bytes } from './hash.js'
import { palScene } from './pal-scene-fixture.js'
import { normalizeCurrentSave, preflightCurrentSave } from './save/current-codec.js'
import { buildCurrentSavePayload } from './save/ops.js'

const manifest = validateCurrentManifestStartup(manifestJson).manifest
const actors = Object.fromEntries(validateActors(actorsJson).map((actor) => [actor.id, actor]))
const authorItems = validateAuthorItems(itemsJson)
const deliveryItems = authorItems.filter((item) => ['271', '287', '288'].includes(item.id))
function project(definitions: AuthorItemData[]) {
  const items = resolveAuthorDialogueTree(definitions, actors, 'items', { items: authorItems })
  return {
    manifest,
    items: Object.fromEntries(items.map((item) => [item.id, item])),
    sharedScripts: {},
  }
}
const program = project(deliveryItems)
const rooms = resolveAuthorDialogueTree(
  validateAuthorScenes([s003, s083, s097, s100, s107, s118, s137]),
  actors,
  'scenes',
  { items: authorItems },
)
const recipients = new Set(['e1782', 'e1814', 'e1817', 'e2165', 'e2167', 'e2332'])
function recipient(scenes: RuntimeSceneDef[], id: string) {
  return expectDefined(scenes.flatMap((scene) => scene.entities).find((actor) => actor.id === id))
}
function body(scenes: RuntimeSceneDef[], id: string, key = 'default', index = 0) {
  return expectDefined(recipient(scenes, id).behaviors?.trigger?.[key]?.flow.stages[index]?.body)
}

// Rebuild only the changed ranges of the 096 archive. Compare all six
// actors to the archived digest, including unchanged code and editor labels.
function historicalRooms() {
  const scenes = structuredClone(rooms)
  for (const [id, ...labels] of [
    ['e1814', '默认触发行为', '玉佩剧情方案 2'],
    ['e1817', '默认触发行为', '触发行为 1', '玉佩剧情方案 3'],
    ['e2165', '默认触发行为', '玉佩剧情方案', '情书剧情方案 2'],
    ['e2167', '默认触发行为', '情书剧情方案'],
    ['e2332', '默认触发行为', '布包剧情方案'],
  ] as const) {
    const actor = recipient(scenes, id)
    delete actor.label
    for (const [i, trigger] of Object.values(expectDefined(actor.behaviors?.trigger)).entries()) {
      trigger.label = expectDefined(labels[i])
      for (const stage of trigger.flow.stages) delete stage.label
    }
    const automatic = actor.behaviors?.auto?.default
    if (automatic) {
      automatic.label = '默认自动行为'
      expectDefined(automatic.flow.stages[0]).label = '持续自动动作'
    }
  }
  const say = (name: string, ...lines: number[]): RuntimeCommand => ({
    kind: 'dialog',
    cue: { speaker: `spk.${name}`, rows: lines.map((n) => ({ text: `dlg.${n}` })) },
  })
  const notice = (line: number): RuntimeCommand => ({
    kind: 'dialog',
    cue: { rows: [{ text: `dlg.${line}` }], slot: 'narration' },
  })
  const clear: RuntimeCommand = { kind: 'clearDialog' }
  body(scenes, 'e1814').splice(0, 2, say('守卫阿德', 7151, 7152))
  body(scenes, 'e1814', 'c8-111ec5fb644a', 1).splice(0, 2, say('守卫阿德', 7253, 7254))
  body(scenes, 'e1817').splice(
    0,
    9,
    say('守卫阿辉', 7175, 7176),
    {
      kind: 'confirm',
      onNo: [clear, say('守卫阿辉', 7173), { kind: 'finishStep', next: { kind: 'stay' } }],
      onYes: [],
    },
    clear,
    say('守卫阿辉', 7178, 7179, 7180),
    clear,
    { kind: 'giveItem', itemId: '287' },
    notice(7181),
  )
  body(scenes, 'e1817', 'default', 1).splice(0, 2, say('守卫阿辉', 7186, 7187, 7188))
  body(scenes, 'e1817', 'c8-bbe7bfb24978', 1).splice(0, 2, say('守卫阿辉', 7238, 7239))
  body(scenes, 'e2165').splice(0, 2, say('婢女阿香', 7202))
  body(scenes, 'e2165', 'c8-b88cfe32b808')[4] = {
    kind: 'dialog',
    cue: {
      speaker: 'spk.阿香低声道',
      portrait: { asset: 'portrait.pal.076', side: 'left' },
      rows: [{ text: 'dlg.7207' }, { text: 'dlg.7208' }, { text: 'dlg.7209' }],
      slot: 'top',
    },
  }
  body(scenes, 'e2332').splice(0, 4, say('宋氏', 5732), clear, say('宋氏', 5733, 5734, 5735))
  body(scenes, 'e2332', 'c8-33211f0dd717', 1).splice(0, 2, say('宋氏', 5792))
  const parcel = body(scenes, 'e2332', 'c8-33211f0dd717')
  parcel.splice(42, 2, notice(5790))
  parcel.splice(35, 2, notice(5783))
  parcel.splice(15, 1)
  parcel.splice(9, 2, { kind: 'wait', ms: 80 })
  parcel.shift()
  return validateRuntimeScenes(scenes)
}
// At checkpoint 065, the merchant's parcel route still had a looping exit
// and a named second line. Keep the original waits,
// including the unreachable tail after the merchant vanishes.
function beforeYangzhou(capital: RuntimeSceneDef[]) {
  const scenes = structuredClone(capital)
  const merchant = expectDefined(recipient(scenes, 'e1782').behaviors)
  const trigger = expectDefined(merchant.trigger)
  const page = expectDefined(trigger.default)
  page.label = '默认触发行为'
  const line = (start: number): RuntimeCommand => ({
    kind: 'dialog',
    cue: { speaker: 'spk.古董商', rows: [{ text: `dlg.${start}` }, { text: `dlg.${start + 1}` }] },
  })
  for (const [i, stage] of page.flow.stages.entries()) {
    delete stage.label
    stage.body = [line(i ? 4699 : 4696)]
  }
  const stolen = expectDefined(trigger['legacy-001']).flow.stages
  expectDefined(stolen[0]).body = [line(4702)]
  expectDefined(stolen[1]).body = [
    {
      kind: 'dialog',
      cue: {
        speaker: 'spk.古董商',
        rows: [{ text: 'dlg.4704' }, { text: 'dlg.4705' }],
        slot: 'top',
      },
    },
  ]
  const parcel = expectDefined(trigger['c8-4ddfec39e30e'])
  parcel.label = '布包剧情方案 5'
  const stage = expectDefined(parcel.flow.stages[0])
  delete stage.label
  for (const i of [24, 11, 2]) stage.body.splice(i, 1)
  for (const [i, ms] of [
    [3, 160],
    [5, 160],
    [8, 240],
    [11, 200],
    [25, 520],
    [27, 80],
    [29, 600],
  ] as const)
    stage.body[i] = { kind: 'wait', ms }
  const automatic = expectDefined(merchant.auto)
  for (const [i, variant] of Object.values(automatic).entries()) {
    variant.label = `布包剧情方案 ${4 - i}`
    expectDefined(variant.flow.stages[0]).label = i ? '完成本段自动动作' : '持续自动动作'
  }
  const exit = expectDefined(automatic['c8-aa132f81f20b']?.flow.stages[0]).body
  const target = { scene: 's097', entity: 'e1782' }
  exit.splice(
    3,
    5,
    { kind: 'wait', ms: 180 },
    {
      kind: 'loop',
      mode: 'forever',
      body: [
        { kind: 'moveEntity', to: { col: 68, row: -12, height: 0 }, speed: 'normal', target },
        { kind: 'wait', ms: 100 },
        { kind: 'setEntityState', state: 0, target },
        { kind: 'wait', ms: 140 },
      ],
    },
  )
  return validateRuntimeScenes(scenes)
}
const source = historicalRooms()
const archives = { '065': beforeYangzhou(source), '096': source }
const originals = source.filter((scene) => ['s100', 's118', 's137'].includes(scene.id))

// Both checkpoints retain the same loop / branch / wait on s003/e63. Keep both
// serialized owners independent and bind the cursor to this reduced project.
async function checkpoint(
  id: keyof typeof archives = '096',
  project = program,
  scenes = archives[id],
) {
  const yangzhou = id === '065'
  const party = yangzhou ? ['li-xiaoyao', 'lin-yueru'] : ['lin-yueru', 'li-xiaoyao']
  const world = buildWorld({ party, inventory: [], money: 0 }, actors)
  const script = expectDefined(world.script)
  const digest = await projectProgramDigest(project, scenes)
  const cursor: BehaviorCursor = {
    behavior: 'default',
    at: { kind: 'stage', stage: 'initial' },
    resume: {
      digest,
      frames: [
        { index: 0, control: { kind: 'loop', phase: 'body' } },
        { index: 0, control: { kind: 'branch', arm: 'then' } },
        { index: 1 },
      ],
    },
  }
  script.behaviors.entities = { s003: { e63: { auto: { cursor } } } }
  script.entityPos = { s003: { e63: { col: 138, row: 73, height: 0 } } }
  const payload = buildCurrentSavePayload(
    world,
    yangzhou
      ? { sceneId: 's083', pos: { col: 101, row: -7, height: 0 }, facing: 'up' }
      : { sceneId: 's107', pos: { col: 83, row: 22, height: 0 }, facing: 'up' },
    manifest.id,
    {
      s003: {
        entities: { e63: { motion: {} } },
        actions: [],
        automatic: { e63: { cursor: structuredClone(cursor) } },
        chaseClaims: [],
      },
    },
  )
  const resolver = await preflightCurrentSave({ manifest, payload })
  return normalizeCurrentSave(payload, resolver, buildEntityLifecycleReferenceIndex(rooms))
}

test.each([
  ['065', 'bad4c2dd17675f19d03b5c8a28b54d4a98b35c54aaea02414a828ac17fb0b63f'],
  ['096', 'bcf75c20acf6a1c871a9a72a172831aecb4541d185986a9e649ace0e2a9eeeeb'],
] as const)('PAL %s restores the two copies of the inn cursor after proving the six recipient definitions', async (id, expected) => {
  const history = archives[id]
  expect(Object.keys(program.items)).toEqual(['271', '287', '288'])
  const selected = history
    .map(({ id, entities }) => ({
      id,
      entities: entities.filter((actor) => recipients.has(actor.id)),
    }))
    .filter((scene) => scene.entities.length)
  expect(await sha256Bytes(new TextEncoder().encode(JSON.stringify(selected)))).toBe(expected)
  const saved = await checkpoint(id)
  const snapshot = structuredClone(saved)
  const current = structuredClone(rooms)
  const priorScenes =
    id === '065'
      ? history.filter((scene) => ['s097', 's100', 's118', 's137'].includes(scene.id))
      : originals
  const archive = structuredClone(priorScenes)
  const proof = await verifyCheckpointSource(program, current, saved, archive)
  await checkInnResume(proof, saved, snapshot, await projectProgramDigest(program, current))
  expect(current).toEqual(rooms)
  expect(archive).toEqual(priorScenes)
})

async function checkInnResume(
  proof: Awaited<ReturnType<typeof verifyCheckpointSource>>,
  saved: Awaited<ReturnType<typeof checkpoint>>,
  snapshot: typeof saved,
  digest: string,
) {
  const signal = new AbortController().signal
  const mirror = expectDefined(saved.sceneRuntime.s003)
  await proof.preflight.validateAutomaticContinuations(
    saved.world,
    signal,
    [],
    saved.position.sceneId,
  )
  await proof.preflight.validateAutomaticContinuations(
    saved.world,
    signal,
    mirror.chaseClaims,
    's003',
  )
  await proof.preflight.validateSceneRuntimeContinuations(saved.world, signal, 's003', mirror)
  expect(saved).toEqual(snapshot)
  const prior = expectDefined(snapshot.sceneRuntime.s003?.automatic.e63?.cursor.resume)
  expect(digest).not.toBe(prior.digest)
  proof.enter(saved.world, saved.sceneRuntime)
  const active = saved.world.script?.behaviors.entities?.s003?.e63?.auto?.cursor?.resume
  expect(active).toEqual({ digest, frames: prior.frames })
  expect(mirror.automatic.e63?.cursor.resume).toEqual(active)
}

function bookPrograms() {
  const book = expectDefined(authorItems.find((item) => item.id === '290'))
  const oldBook = structuredClone(book)
  delete expectDefined(oldBook.use).menuAfterUse
  const previous = project(validateAuthorItems([...deliveryItems, oldBook]))
  const current = project([...deliveryItems, book])
  return { current, previous, archive: { scenes: originals, items: previous.items } }
}

test('未取得天书时可同时核验旧物品菜单和交付场景，再恢复客栈的两个游标', async () => {
  const { current, previous, archive } = bookPrograms()
  const saved = await checkpoint('096', previous)
  const snapshot = structuredClone(saved)
  const proof = await verifyCheckpointSource(current, rooms, saved, archive)
  await checkInnResume(proof, saved, snapshot, await projectProgramDigest(current, rooms))
})

test('背包已持有天书时拒绝沿用旧菜单的存档，原有游标保持不变', async () => {
  const { current, previous, archive } = bookPrograms()
  const saved = await checkpoint('096', previous)
  saved.world.inventory.push({ itemId: '290', count: 1 })
  const snapshot = structuredClone(saved)
  await expect(verifyCheckpointSource(current, rooms, saved, archive)).rejects.toThrow(
    'checkpoint item dependency changed: 290',
  )
  expect(saved).toEqual(snapshot)
})

test.each([
  'e44',
  'e1991',
])('旧档所涉场景的 %s 能发放天书时，空背包也不能证明未使用', async (id) => {
  const { current, previous, archive } = bookPrograms()
  const before = structuredClone(source)
  const after = structuredClone(rooms)
  for (const scenes of [before, after]) {
    body(scenes, id).unshift({ kind: 'giveItem', itemId: '290' })
    validateRuntimeScenes(scenes)
  }
  const saved = await checkpoint('096', previous, before)
  await expect(verifyCheckpointSource(current, after, saved, archive)).rejects.toThrow(
    'checkpoint item dependency changed: 290',
  )
})

test('天书菜单证明拒绝目录缺项、无变更和夹带的改名', async () => {
  const { current, previous, archive } = bookPrograms()
  const saved = await checkpoint('096', previous)
  const verify = (items: typeof archive.items) =>
    verifyCheckpointSource(current, rooms, saved, { ...archive, items })
  await expect(verify(program.items)).rejects.toThrow('checkpoint item catalogue changed')
  await expect(verify(current.items)).rejects.toThrow('expected a single checkpoint menu edit')
  const edited = structuredClone(archive.items)
  expectDefined(edited['290']).name = '旧天书'
  await expect(verify(edited)).rejects.toThrow('checkpoint item changed beyond its menu')
})

test('天书关闭菜单的兼容证明只允许从旧版升级', async () => {
  const { current, previous } = bookPrograms()
  const saved = await checkpoint('096', current)
  await expect(
    verifyCheckpointSource(previous, rooms, saved, {
      scenes: originals,
      items: current.items,
    }),
  ).rejects.toThrow('checkpoint use is not a reusable scripted item')
})

test('a stale archive cannot be made authoritative by harmless changes to old editor captions', async () => {
  const tampered = structuredClone(originals)
  recipient(tampered, 'e2165').label = '阿香'
  await expect(
    verifyCheckpointSource(program, rooms, await checkpoint(), tampered),
  ).rejects.toThrow('checkpoint source digest mismatch')
})

async function rejectsRecipient(scene: string, change: (current: RuntimeSceneDef[]) => void) {
  const current = structuredClone(rooms)
  change(current)
  validateRuntimeScenes(current)
  const saved = await checkpoint()
  const before = structuredClone(saved)
  await expect(verifyCheckpointSource(program, current, saved, originals)).rejects.toThrow(
    `checkpoint dependency changed: ${scene}`,
  )
  expect(saved).toEqual(before)
}

test('mistaken delivery of the letter cannot skip the second stage of the hostess reply', async () => {
  await rejectsRecipient('s118', (scenes) => {
    const stages = expectDefined(recipient(scenes, 'e2167').behaviors?.trigger?.['c8-a8371e99d252'])
      .flow.stages
    expectDefined(stages[0]).next = 'stage-3'
  })
})

test('the jade guard must still ask manually and a refusal cannot end his quest', async () => {
  await rejectsRecipient('s100', (scenes) => {
    const page = expectDefined(recipient(scenes, 'e1817').pages?.[0])
    page.triggerActivation = { on: 'touch', range: 1 }
  })
  await rejectsRecipient('s100', (scenes) => {
    const ask = body(scenes, 'e1817')[2]
    if (ask?.kind !== 'confirm') throw new Error('missing jade decision')
    ask.onNo[2] = { kind: 'finishStep', next: { kind: 'complete' } }
  })
  await rejectsRecipient('s100', (scenes) => {
    const ask = body(scenes, 'e1817')[2]
    if (ask?.kind !== 'confirm') throw new Error('missing jade decision')
    ask.onYes.push({ kind: 'giveMoney', delta: 1 })
  })
})

test('the widow keeps her two-page greeting, turn to the left and skill beneficiary', async () => {
  await rejectsRecipient('s137', (scenes) => {
    const second = body(scenes, 'e2332')[3]
    if (second?.kind !== 'dialog') throw new Error('missing second greeting')
    second.cue.speaker = 'spk.林月如'
  })
  await rejectsRecipient('s137', (scenes) => {
    const turn = body(scenes, 'e2332', 'c8-33211f0dd717')[16]
    if (turn?.kind !== 'setEntityFacing') throw new Error('missing widow turn')
    turn.facing = 'right'
  })
  await rejectsRecipient('s137', (scenes) => {
    const lesson = body(scenes, 'e2332', 'c8-33211f0dd717').at(-1)
    if (lesson?.kind !== 'learnSkill') throw new Error('missing lesson')
    lesson.role = 1
  })
})

// The same item program participates in both digests. A changed item identity
// would reject even a broken facing guard and hide the actual defect.
test.each([
  'empty redraw',
  'duplicate cost',
] as const)('a letter with an invalid delivery path (%s) cannot isolate the hall', async (change) => {
  const definitions = structuredClone(deliveryItems)
  const effect = definitions.find((item) => item.id === '287')?.use?.effects[0]
  if (effect?.kind !== 'itemPrivateScript') throw new Error('missing letter')
  const [first, , cost] = effect.script.body
  const second = first?.kind === 'branch' ? first.then[0] : undefined
  if (second?.kind !== 'branch' || cost?.kind !== 'loseItem') throw new Error('missing recipients')
  if (change === 'empty redraw') second.then.splice(1, 1)
  else effect.script.body.splice(2, 0, structuredClone(cost))
  const altered = project(validateAuthorItems(definitions))
  await expect(
    verifyCheckpointSource(altered, rooms, await checkpoint('096', altered), originals),
  ).rejects.toThrow('checkpoint dependency changed: s118')
})

// Reconstruct only the changed ranges of the two recipients. The independent
// digests below are the full runtime targets at ceb8975bb, without editor labels.
function forestArchive(current: RuntimeSceneDef[]) {
  const scenes = structuredClone(current)
  for (const entity of ['e3300', 'e3301']) {
    const target = { scene: 's192', entity }
    const wait = (ms: number): RuntimeCommand => ({ kind: 'wait', ms })
    const pose = (frame: number, ms: number): RuntimeCommand[] => [
      { facing: 'down', kind: 'setEntityFacing', target },
      wait(100),
      { frame, kind: 'setEntityFrame', target },
      wait(ms),
    ]
    const idle = expectDefined(recipient(scenes, entity).behaviors?.auto?.default?.flow.stages[0])
    idle.body = [
      {
        kind: 'loop',
        mode: 'forever',
        body: [
          ...pose(7, 140),
          ...pose(6, 140),
          {
            kind: 'loop',
            mode: 'forever',
            body: [
              { kind: 'branch', cond: { kind: 'chance', percent: 81 }, then: pose(7, 100) },
              wait(100),
              ...pose(0, 100),
              {
                kind: 'branch',
                cond: { kind: 'chance', percent: 93 },
                then: [wait(40), { kind: 'continueLoop' }],
              },
              wait(100),
              { kind: 'breakLoop' },
            ],
          },
          wait(40),
        ],
      },
    ]
  }
  body(scenes, 'e3300').splice(2, 1)
  const reply = body(scenes, 'e3300', 'default', 1)
  reply.splice(2, 1)
  reply[4] = { kind: 'wait', ms: 160 }
  const first = body(scenes, 'e3300', 'c8-7e64ec2dc136')
  // The first script originally waited immediately after each half-step.
  for (const [from, to] of [
    [55, 54],
    [50, 49],
    [45, 44],
    [40, 38],
    [34, 33],
    [29, 28],
    [24, 22],
    [18, 17],
    [10, 5],
  ] as const)
    first.splice(to, 0, ...first.splice(from, 1))
  for (const i of [9, 3, 1]) first.splice(i, 1)
  const hello = body(scenes, 'e3301')[3]
  if (hello?.kind !== 'dialog') throw new Error('missing second greeting')
  delete hello.cue.slot
  const second = body(scenes, 'e3301', 'c8-ace628880e93')
  for (const i of [18, 16, 7, 4]) second.splice(i, 1)
  return validateRuntimeScenes(scenes)
}

test('两次香蕉递交的演出改动可续用未到过神木林的旧档，任一受赠者的行为偏离则拒绝', async () => {
  const banana = project([expectDefined(authorItems.find((it) => it.id === '291'))])
  const current = [...rooms, palScene('s192')]
  const history = forestArchive(current)
  for (const [id, expected] of [
    ['e3300', '4c1c81042695f5bdb10107435db6bc3bc950f35d6c656f6c1965d98f63cd15cd'],
    ['e3301', 'bafd55565e09b10960197da97a22ff07a0ea3838e71d8de53fdb70fd76a6d882'],
  ] as const) {
    const definition = targetDefinition(recipient(history, id), true)
    expect(await sha256Bytes(new TextEncoder().encode(definition)), id).toBe(expected)
  }
  const saved = await checkpoint('096', banana, history)
  const snapshot = structuredClone(saved)
  const archive = history.filter((scene) => scene.id === 's192')
  async function reject(edit: (scenes: RuntimeSceneDef[]) => void) {
    const altered = structuredClone(current)
    edit(altered)
    await expect(
      verifyCheckpointSource(banana, validateRuntimeScenes(altered), saved, archive),
    ).rejects.toThrow('checkpoint dependency changed: s192')
  }
  // The gift and the ordinary greeting are separate entry points. Validate both,
  // including the pose loop which remains active before a banana is given.
  await reject((next) => {
    body(next, 'e3300', 'c8-7e64ec2dc136')[18] = { kind: 'wait', ms: 200 }
  })
  await reject((next) => {
    body(next, 'e3301', 'c8-ace628880e93')[7] = { kind: 'wait', ms: 200 }
  })
  await reject((next) => {
    const idle = recipient(next, 'e3300').behaviors?.auto?.default?.flow.stages[0]?.body[0]
    if (idle?.kind !== 'loop') throw new Error('missing idle loop')
    idle.body[2] = { kind: 'wait', ms: 100 }
  })
  await reject((next) => {
    body(next, 'e3300')[2] = { kind: 'wait', ms: 100 }
  })
  await reject((next) => {
    const page = body(next, 'e3301')[3]
    if (page?.kind !== 'dialog') throw new Error('missing ordinary greeting')
    page.cue.slot = 'bottom'
  })
  const proof = await verifyCheckpointSource(banana, current, saved, archive)
  await checkInnResume(proof, saved, snapshot, await projectProgramDigest(banana, current))
})

test('读取异地守卫状态允许对话时站定，改动地址、站姿或对白不能沿用旧证明', () => {
  const target = { scene: 's205', entity: 'e3456' }
  const condition = { kind: 'entityState', target, is: 2 }
  const rooms = [structuredClone(palScene(target.scene))]
  const prior = structuredClone(rooms)
  const past = body(prior, target.entity)
  // The first revision added the greeting. The next held it for one page.
  const page = expectDefined(past[3])
  const current = new Map(rooms.map((s) => [s.id, s]))
  const originals = new Map(prior.map((s) => [s.id, s]))
  const verify = () => unchangedStateRead(condition, current, originals)
  expect(verify()).toEqual(target)
  past.splice(4, 1)
  past.splice(0, 1)
  expect(verify()).toEqual(target)
  past.splice(0, 2)
  expect(verify()).toEqual(target)
  const now = body(rooms, target.entity)
  now[2] = { kind: 'setEntityFrame', target, frame: 1 }
  expect(verify()).toBeUndefined()
  now[2] = { kind: 'setEntityFrame', target, frame: 0 }
  now[0] = { kind: 'takeEntity', target: { ...target, entity: 'e3457' } }
  expect(verify()).toBeUndefined()
  now[0] = { kind: 'takeEntity', target }
  if (page.kind !== 'dialog') throw new Error('missing guard greeting')
  page.cue.slot = 'bottom'
  expect(verify()).toBeUndefined()
})
