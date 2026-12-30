import {
  type AuthorCommand,
  resolveAuthorDialogueTree,
  validateActors,
  validateAuthorScenes,
} from '@type-pal/content'
import { expect, test } from 'vitest'
import actorsJson from '../../../projects/pal/content/actors.json' with { type: 'json' }
import scene009 from '../../../projects/pal/content/scenes/s009.json' with { type: 'json' }
import scene023 from '../../../projects/pal/content/scenes/s023.json' with { type: 'json' }
import scene050 from '../../../projects/pal/content/scenes/s050.json' with { type: 'json' }
import scene084 from '../../../projects/pal/content/scenes/s084.json' with { type: 'json' }
import scene100 from '../../../projects/pal/content/scenes/s100.json' with { type: 'json' }
import scene111 from '../../../projects/pal/content/scenes/s111.json' with { type: 'json' }
import scene127 from '../../../projects/pal/content/scenes/s127.json' with { type: 'json' }
import scene148 from '../../../projects/pal/content/scenes/s148.json' with { type: 'json' }
import scene249 from '../../../projects/pal/content/scenes/s249.json' with { type: 'json' }
import scene250 from '../../../projects/pal/content/scenes/s250.json' with { type: 'json' }
import scene257 from '../../../projects/pal/content/scenes/s257.json' with { type: 'json' }
import scene277 from '../../../projects/pal/content/scenes/s277.json' with { type: 'json' }
import scene285 from '../../../projects/pal/content/scenes/s285.json' with { type: 'json' }
import { normalizeInteractiveWaits, traceVisits } from './__tests__/pal-interaction-trace.js'
import traces from './__tests__/pal-interaction-traces.json' with { type: 'json' }
import { expectDefined } from './defined.js'
import { sha256Bytes } from './hash.js'

const confirmations = [
  ['s023/e437/default', 1],
  ['s050/e845/default', 1],
  ['s050/e846/default', 1],
  ['s084/e1583/legacy-001', 1],
  ['s084/e1584/legacy-001', 1],
  ['s100/e1837/default', 1],
  ['s111/e2085/default', 1],
  ['s127/e2224/default', 1],
  ['s009/e188/default', 3],
  ['s100/e1817/default', 2],
  ['s100/e1825/default', 3],
  ['s148/e2433/default', 2],
] as const
const scenes = validateAuthorScenes([
  scene009,
  scene023,
  scene050,
  scene084,
  scene100,
  scene111,
  scene127,
  scene148,
  scene249,
  scene250,
  scene257,
  scene277,
  scene285,
])
const actors = Object.fromEntries(validateActors(actorsJson).map((actor) => [actor.id, actor]))
function source(key: keyof typeof traces) {
  const [sceneId, entityId, behaviorId] = key.split('/')
  const behavior = scenes
    .find((scene) => scene.id === sceneId)
    ?.entities.find((entity) => entity.id === entityId)?.behaviors?.trigger?.[
    expectDefined(behaviorId)
  ]
  if (!behavior || behavior.flow.kind !== 'stages') throw new Error(`missing ordinary flow ${key}`)
  return behavior.flow
}

const approvedStageLabels: Record<string, Record<string, string>> = {
  's023/e437/default': { initial: '确认购买并支付二十文' },
  's050/e845/default': { initial: '询问是否购买，核对一百文米钱' },
  's050/e846/default': { initial: '询问是否购买，核对一百文米钱' },
  's084/e1583/legacy-001': { initial: '确认交费后两名衙役放行' },
  's084/e1584/legacy-001': { initial: '确认交费后两名衙役放行' },
  's111/e2085/default': { initial: '确认购买并支付三十文' },
  's127/e2224/default': { initial: '确认买酒并支付一百文' },
  's100/e1825/default': {
    initial: '施舍半数钱财，打听刘府传闻',
    'legacy-002': '支付一百文，打听小莲儿',
    'legacy-003': '今日生意的复读',
  },
}

type Interaction = ReturnType<typeof source>

// 旧轨迹见 70cbe05f2，379304503 修订了 e1837 和 e2433 的同意分支。
// 先核准新演出，再在副本上还原历史字段，避免把后来改错的内容也一并滤掉。
function checkCandiedFruit(flow: Interaction, scene: 's023' | 's111') {
  const body = flow.stages[0]?.body
  const capital = scene === 's111'
  const target = { scene, entity: capital ? 'e2085' : 'e437' }
  expect(body?.splice(0, 2)).toEqual([
    { kind: 'faceEntityToParty', target },
    { kind: 'setEntityFrame', target, frame: 0 },
  ])
  const question = body?.[0]
  const payment = body?.[2]
  const shortfall = payment?.kind === 'branch' && payment.then[1]
  if (
    question?.kind !== 'dialog' ||
    body?.[1]?.kind !== 'confirm' ||
    !shortfall ||
    shortfall.kind !== 'dialog'
  )
    throw new Error('missing candied fruit question or price')
  expect(question.cue).toMatchObject({
    slot: 'top',
    autoAdvance: 0,
    identity: capital ? { kind: 'unbound', speaker: 'spk.小贩' } : { kind: 'narration' },
    rows: [{ text: capital ? 'dlg.5987' : 'dlg.2679' }],
  })
  expect(shortfall.cue).toMatchObject({
    slot: 'top',
    rows: capital ? [{ text: 'dlg.5989' }] : [{ text: 'dlg.2681' }, { text: 'dlg.2682' }],
  })
  delete question.cue.slot
  delete question.cue.autoAdvance
  delete shortfall.cue.slot
}

function checkRiceSeller(flow: Interaction, entity: string) {
  const body = expectDefined(flow.stages[0]).body
  const target = { scene: 's050', entity }
  const release = { kind: 'releaseEntity', target }
  const clear = { kind: 'clearDialog' }
  expect(body.splice(0, 3)).toEqual([
    { kind: 'takeEntity', target },
    { kind: 'faceEntityToParty', target },
    { kind: 'setEntityFrame', target, frame: 0 },
  ])
  expect(body.pop()).toEqual(release)
  const [prompt, choice, funds] = body
  if (prompt?.kind !== 'dialog' || choice?.kind !== 'confirm' || funds?.kind !== 'branch')
    throw new Error('missing rice purchase prompt or price check')
  expect(prompt.cue).toMatchObject({ slot: 'top', autoAdvance: 0 })
  delete prompt.cue.slot
  delete prompt.cue.autoAdvance
  expect(choice.onYes.splice(0)).toEqual([clear])
  expect(choice.onNo[0]).toEqual(clear)
  // Both refusals clear the same reply and give the attendant back to the village.
  // On insufficient funds the yes path has already cleared the question.
  for (const response of [choice.onNo, funds.then]) {
    const reply = response.at(-4)
    if (reply?.kind !== 'dialog') throw new Error('missing rice seller response')
    expect(reply.cue.slot).toBe('top')
    delete reply.cue.slot
    expect(response.splice(-3, 2)).toEqual([clear, release])
  }
  funds.then.unshift({ kind: 'clearDialog' })
}

function checkPrisonGate(flow: Interaction, entity: string) {
  const body = expectDefined(flow.stages[0]).body
  const target = { scene: 's084', entity }
  const retreat = [{ kind: 'clearDialog' }, { kind: 'releaseEntity', target }]
  expect(body.splice(0, 3)).toEqual([
    { kind: 'takeEntity', target },
    { kind: 'faceEntityToParty', target },
    { kind: 'setEntityFrame', target, frame: 0 },
  ])
  const [prompt, choice, funds, , , paid] = body
  if (
    prompt?.kind !== 'dialog' ||
    choice?.kind !== 'confirm' ||
    funds?.kind !== 'branch' ||
    paid?.kind !== 'dialog'
  )
    throw new Error('missing prison fee prompt or response')
  expect(prompt.cue).toMatchObject({ slot: 'top', autoAdvance: 0, rows: [{ text: 'dlg.4933' }] })
  expect(paid.cue).toMatchObject({ slot: 'top', rows: [{ text: 'dlg.4935' }] })
  delete prompt.cue.slot
  delete prompt.cue.autoAdvance
  delete paid.cue.slot
  expect(body.splice(6, 2)).toEqual(retreat)
  for (const response of [choice.onNo, funds.then]) {
    const denial = response[1]
    if (denial?.kind !== 'dialog') throw new Error('missing prison gate denial')
    expect(denial.cue).toEqual({
      identity: { kind: 'narration' },
      slot: 'top',
      rows: [{ text: 'dlg.4931' }],
    })
    delete denial.cue.slot
    denial.cue.identity = { kind: 'unbound', speaker: 'spk.衙役' }
    expect(response.splice(2, 2)).toEqual(retreat)
  }
}

function checkHuangfu(flow: Interaction) {
  const [initial, reunion, farewell] = flow.stages
  if (!initial || !reunion || !farewell) throw new Error('missing Huangfu conversation steps')
  const target = { scene: 's009', entity: 'e188' }
  expect(initial.body.splice(0, 2)).toEqual([
    { kind: 'faceEntityToParty', target },
    { kind: 'setEntityFrame', target, frame: 0 },
  ])
  const firstDecision = initial.body[1]
  const secondDecision = initial.body[4]
  if (firstDecision?.kind !== 'confirm' || secondDecision?.kind !== 'confirm') {
    throw new Error('missing Huangfu confirmation prompts')
  }
  for (const prompt of [initial.body[0], initial.body[3]]) {
    if (prompt?.kind !== 'dialog') throw new Error('missing Huangfu question')
    expect(prompt.cue.autoAdvance).toBe(0)
    delete prompt.cue.autoAdvance
  }
  const lastSpeech = farewell.body[0]
  const topPanel = [
    initial.body[0],
    firstDecision.onNo[1],
    initial.body[3],
    secondDecision.onNo[1],
    initial.body[6],
    initial.body[8],
    initial.body[10],
    reunion.body[0],
    lastSpeech,
  ]
  for (const dialogue of topPanel) {
    if (dialogue?.kind !== 'dialog') throw new Error('missing Huangfu top-panel dialogue')
    expect(dialogue.cue.slot).toBe('top')
    delete dialogue.cue.slot
  }
  for (const position of [14, 16, 18, 20, 22]) {
    const dialogue = initial.body[position]
    if (dialogue?.kind !== 'dialog') throw new Error('missing Huangfu recollection dialogue')
    expect(dialogue.cue.portraitLayout).toBe(true)
    expect(dialogue.cue.identity).toEqual({ kind: 'unbound', speaker: 'spk.中年人' })
    delete dialogue.cue.portraitLayout
    dialogue.cue.identity = {
      kind: 'unbound',
      speaker: 'spk.中年人',
      portrait: { asset: 'portrait.pal.001', side: 'right' },
    }
  }
  if (lastSpeech?.kind !== 'dialog') throw new Error('missing corrected farewell')
  // 旧轨迹包含损坏的第四行，现行告别对白只显示前三行。
  expect(lastSpeech.cue.rows.map((row) => ('text' in row ? row.text : undefined))).toEqual([
    'dlg.1501',
    'dlg.1502',
    'dlg.1503',
  ])
  lastSpeech.cue.rows.push({ text: 'dlg.1504' })
}

function checkBattleIntro(flow: Interaction) {
  const body = flow.stages[0]?.body
  const opening = body?.[0]
  const response = body?.[2]
  // L23524 redraws after the fade and before Tian Gui Huang speaks.
  expect(body?.slice(10, 13)).toStrictEqual([
    { kind: 'fade', dir: 'in', ms: 600 },
    { kind: 'clearDialog' },
    { kind: 'wait', ms: 60 },
  ])
  const challenge = body?.[17]
  const battle = body?.[18]
  const narration = body?.[44]
  if (
    opening?.kind !== 'dialog' ||
    response?.kind !== 'dialog' ||
    challenge?.kind !== 'dialog' ||
    battle?.kind !== 'startBattle' ||
    narration?.kind !== 'dialog'
  )
    throw new Error('missing Tian Gui Huang dialogue or battle')
  expect(opening.cue.slot).toBe('top')
  expect(response.cue.autoAdvance).toBe(0)
  expect(challenge.cue.autoAdvance).toBe(0)
  expect(battle.choreography).toEqual([
    {
      at: 'battleStart',
      body: [
        {
          kind: 'dialog',
          cue: {
            identity: {
              kind: 'unbound',
              speaker: 'spk.天鬼皇',
              portrait: { asset: 'portrait.pal.043', side: 'left' },
            },
            rows: [
              { text: 'dlg.8692', speed: 0 },
              { text: 'dlg.8693', speed: 0 },
            ],
            slot: 'top',
          },
        },
        { kind: 'clearDialog' },
      ],
    },
  ])
  expect(narration.cue).toEqual({
    identity: { kind: 'narration' },
    rows: [{ text: 'dlg.8731' }, { text: 'dlg.8732' }, { text: 'dlg.8733.v-cd81cb9e' }],
    slot: 'center',
  })
  delete opening.cue.slot
  delete response.cue.autoAdvance
  delete challenge.cue.autoAdvance
  delete battle.choreography
  narration.cue.identity = { kind: 'unbound', speaker: 'spk.李逍遥心里想' }
  narration.cue.rows.shift()
}

// 对照 Game 首屏和逐页录制核新增的栏位、自动翻页和登场动作后，
// 仅在用于回放的深拷贝上复原旧指令，继续复核四次交互的历史摘要。
function dialogueAt(command: AuthorCommand | undefined) {
  if (command?.kind !== 'dialog') throw new Error('missing capital dialogue')
  return command.cue
}
function upper(command: AuthorCommand | undefined) {
  const cue = dialogueAt(command)
  expect(cue.slot).toBe('top')
  delete cue.slot
}
function autoAdvance(command: AuthorCommand | undefined, value = 0) {
  const cue = dialogueAt(command)
  expect(cue.autoAdvance).toBe(value)
  delete cue.autoAdvance
}
function declined(command: AuthorCommand | undefined) {
  if (command?.kind !== 'confirm') throw new Error('missing capital question')
  return command.onNo
}

function checkGuardGift(flow: Interaction) {
  const [first, next] = flow.stages.map((stage) => stage.body)
  const greeting = expectDefined(first)
  const orders = expectDefined(next)
  for (const body of [greeting, orders]) {
    expect(body.shift()).toEqual({
      kind: 'faceEntityToParty',
      target: { scene: 's100', entity: 'e1817' },
    })
    upper(body[0])
  }
  autoAdvance(greeting[0])
  upper(declined(greeting[1])[1])
  upper(greeting[3])
  expect(greeting.splice(5, 1)).toEqual([{ kind: 'wait', ms: 100 }])
  autoAdvance(greeting[6], 1400)
}

function checkBeggar(flow: Interaction) {
  const [story, paid, after] = flow.stages.map((stage) => stage.body)
  const tale = expectDefined(story)
  const price = expectDefined(paid)
  const target = { scene: 's100', entity: 'e1825' }
  const release = [{ kind: 'clearDialog' }, { kind: 'releaseEntity', target }]
  for (const body of [tale, price, expectDefined(after)]) {
    expect(body.shift()).toEqual({ kind: 'takeEntity', target })
    expect(body.splice(-2)).toEqual(release)
    upper(body[0])
  }
  autoAdvance(tale[0])
  autoAdvance(tale[7])
  upper(tale[3])
  for (const i of [1, 8]) {
    const no = declined(tale[i])
    expect(no.splice(2, 2)).toEqual(release)
    if (i === 1) upper(no[1])
  }
  // 乞丐让出画面后，中间六页为无署名叙述，随后恢复问话。
  const listener = { scene: 's100', entity: 'e1808' }
  expect(tale.splice(10, 1)).toEqual([{ kind: 'takeEntity', target: listener }])
  expect(tale.splice(-2)).toEqual([
    { kind: 'clearDialog' },
    { kind: 'releaseEntity', target: listener },
  ])
  for (const i of [11, 13, 15, 17, 19, 21]) {
    const cue = dialogueAt(tale[i])
    expect(cue.identity).toEqual({ kind: 'narration' })
    cue.identity = { kind: 'unbound', speaker: 'spk.乞丐' }
  }
  autoAdvance(price[0])
  upper(price[3])
  upper(price[7])
  expect(declined(price[1]).splice(0, 2)).toEqual(release)
  const balance = price[4]
  if (balance?.kind !== 'branch') throw new Error('missing information price check')
  expect(balance.then.splice(0, 2)).toEqual(release)
}

function checkRiverbank(flow: Interaction) {
  const body = expectDefined(flow.stages[0]).body
  autoAdvance(body[0])
  const wait = (ms: number) => ({ kind: 'wait', ms }) as const
  const clear = { kind: 'clearDialog' }
  // L20379 后的独立停顿和清页。由后向前处理，索引均指向现行作者步骤。
  for (const index of [71, 64]) expect(body.splice(index, 1)).toEqual([wait(100)])
  expect(body.splice(57, 2, wait(320))).toEqual([clear, wait(800)])
  expect(body.splice(55, 1)).toEqual([wait(100)])
  expect(body.splice(33, 1, wait(200))).toEqual([wait(500)])
  expect(body.splice(27, 1)).toEqual([clear])
  const child = { scene: 's100', entity: 'e1834' }
  const priest = { scene: 's100', entity: 'e1838' }
  const at = [800, 1300, 1900, 2300]
  const turns = ['down', 'left', 'down', 'right'] as const
  const timeline = body[24]
  if (timeline?.kind !== 'sceneTimeline') throw new Error('missing rescue timeline')
  expect(timeline.tracks.map((track) => track.target)).toEqual([child, priest])
  expect(timeline.tracks[1]?.cues).toEqual(
    turns.map((facing, i) => ({
      atMs: at[i],
      body: [
        { kind: 'setEntityFacing', facing },
        { kind: 'setEntityFrame', frame: 0 },
      ],
    })),
  )
  // 小童退场由自动行为历史测试逐拍核验。旧版本通过切换其自动方案起跑。
  const gaps = [200, 240, 160, 80]
  const restore: AuthorCommand[] = [
    {
      kind: 'selectEntityBehavior',
      target: child,
      channel: 'auto',
      selection: { kind: 'use', value: 'legacy-001' },
    },
    wait(320),
  ]
  for (const [i, facing] of turns.entries()) {
    restore.push(
      { kind: 'setEntityFacing', facing, target: priest },
      { kind: 'setEntityFrame', frame: 0, target: priest },
      wait(expectDefined(gaps[i])),
    )
  }
  expect(body.splice(23, 3, ...restore)).toEqual([clear, timeline, wait(200)])
  expect(body.splice(19, 1)).toEqual([wait(100)])
  expect(body.splice(15, 1, wait(400))).toEqual([wait(900)])
}

async function expectHistory(key: keyof typeof traces, author: Interaction) {
  const flow = resolveAuthorDialogueTree(author, actors)
  expect(traces[key].length).toBeGreaterThan(0)
  for (const sample of traces[key]) {
    const visits = await traceVisits(flow, sample)
    if (key === 's148/e2433/default' && sample.answers[0]) {
      // Both battle outcomes execute this hold only on the first visit.
      // Compare the original four cursors and every other event unchanged.
      const first = expectDefined(visits[0])
      expect(first.events.splice(12, 1)).toStrictEqual([['command', { kind: 'wait', ms: 60 }]])
    }
    const hash = await sha256Bytes(new TextEncoder().encode(JSON.stringify(visits)))
    expect(hash, JSON.stringify({ answers: sample.answers, condition: sample.condition })).toBe(
      sample.sha256,
    )
  }
}

test.each(
  confirmations,
)('%s 的 %i 步确认交互保留四次访问的指令、选择与下次入口', async (key, steps) => {
  const flow = structuredClone(source(key))
  expect(flow.stages).toHaveLength(steps)
  for (const [id, label] of Object.entries(approvedStageLabels[key] ?? {})) {
    expect(flow.stages.find((stage) => stage.id === id)?.label).toBe(label)
  }
  if (key === 's023/e437/default') checkCandiedFruit(flow, 's023')
  if (key === 's111/e2085/default') checkCandiedFruit(flow, 's111')
  if (key === 's050/e845/default') checkRiceSeller(flow, 'e845')
  if (key === 's050/e846/default') checkRiceSeller(flow, 'e846')
  if (key === 's084/e1583/legacy-001') checkPrisonGate(flow, 'e1583')
  if (key === 's084/e1584/legacy-001') checkPrisonGate(flow, 'e1584')
  if (key === 's100/e1817/default') checkGuardGift(flow)
  if (key === 's100/e1825/default') checkBeggar(flow)
  if (key === 's100/e1837/default') checkRiverbank(flow)
  if (key === 's127/e2224/default') {
    const body = expectDefined(flow.stages[0]).body
    upper(body[0])
    autoAdvance(body[0])
    upper(body[7])
  }
  if (key === 's009/e188/default') checkHuangfu(flow)
  if (key === 's148/e2433/default') checkBattleIntro(flow)
  await expectHistory(key, flow)
})

test.each([
  's249/e4394/default',
  's250/e4411/default',
  's257/e4550/default',
  's277/e4736/default',
  's285/e4807/default',
] as const)('%s 单步交互连续四次访问的指令与游标', async (key) => {
  const flow = source(key)
  expect(flow.initial).toBe('initial')
  expect(flow.stages).toHaveLength(1)
  const stage = expectDefined(flow.stages[0])
  expect(stage.id).toBe('initial')
  expect(stage.next).toBeUndefined()
  expect(stage.entry).toBeUndefined()
  expect(stage.body.length).toBeGreaterThan(0)
  await expectHistory(key, flow)
})

test('只合并相邻的显式等待，保留叶指令、条件和宿主等待的边界', () => {
  expect(
    normalizeInteractiveWaits([
      ['command', { kind: 'wait', ms: 40 }],
      ['command', { kind: 'wait', ms: 320 }],
      ['command', { kind: 'giveMoney', delta: 1 }],
      ['command', { kind: 'wait', ms: 100 }],
      ['condition', { kind: 'chance', percent: 10 }],
      ['command', { kind: 'wait', ms: 200 }],
      ['wait', 100],
      ['command', { kind: 'wait', ms: 40 }],
    ]),
  ).toEqual([
    ['command', { kind: 'wait', ms: 360 }],
    ['command', { kind: 'giveMoney', delta: 1 }],
    ['command', { kind: 'wait', ms: 100 }],
    ['condition', { kind: 'chance', percent: 10 }],
    ['command', { kind: 'wait', ms: 200 }],
    ['wait', 100],
    ['command', { kind: 'wait', ms: 40 }],
  ])
})
