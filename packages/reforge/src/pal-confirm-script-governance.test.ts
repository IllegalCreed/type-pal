import {
  type FlowCursor,
  type RuntimeCommand,
  type RuntimeScriptFlow,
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
import scene091 from '../../../projects/pal/content/scenes/s091.json' with { type: 'json' }
import scene100 from '../../../projects/pal/content/scenes/s100.json' with { type: 'json' }
import scene111 from '../../../projects/pal/content/scenes/s111.json' with { type: 'json' }
import scene127 from '../../../projects/pal/content/scenes/s127.json' with { type: 'json' }
import scene148 from '../../../projects/pal/content/scenes/s148.json' with { type: 'json' }
import oracle from './__tests__/pal-interactive-governance-oracle.json' with { type: 'json' }
import { interactiveGovernanceTrace } from './__tests__/pal-interactive-governance-trace.js'
import { sha256Bytes } from './hash.js'
import { compileRuntimeScriptFlow, RuntimeSharedScriptResolver } from './runtime-script-compiler.js'
import { RuntimeScriptRunner, type ScriptRuntimeHost } from './runtime-script-runner.js'

// Historical machine structure lives in Git; current behavior is protected by captured traces.
const candidates = [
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
  scene091,
  scene100,
  scene111,
  scene127,
  scene148,
])
const actors = Object.fromEntries(validateActors(actorsJson).map((actor) => [actor.id, actor]))
const digest = 'c'.repeat(64)
function source(key: string) {
  const [sceneId, entityId, behaviorId] = key.split('/')
  const behavior = scenes
    .find((scene) => scene.id === sceneId)
    ?.entities.find((entity) => entity.id === entityId)?.behaviors?.trigger?.[behaviorId!]
  if (!behavior || behavior.flow.kind !== 'stages') throw new Error(`missing ordinary flow ${key}`)
  return behavior.flow
}

const approvedStageLabels: Record<string, Record<string, string>> = {
  's023/e437/default': { initial: '确认购买并支付二十文' },
  's050/e845/default': { initial: '确认购买并支付一百文' },
  's050/e846/default': { initial: '确认购买并支付一百文' },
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

async function activate(
  flow: RuntimeScriptFlow,
  cursor: FlowCursor | undefined,
  answers: readonly boolean[],
  condition: boolean,
) {
  const trace: unknown[] = []
  const commands: RuntimeCommand[] = []
  const commits: FlowCursor[] = []
  let answerIndex = 0
  const host: ScriptRuntimeHost = {
    execute(command) {
      commands.push(command)
      trace.push(['command', command])
    },
    evalCondition(value) {
      trace.push(['condition', value])
      return condition
    },
    async confirm() {
      const answer = answers[answerIndex++ % answers.length]!
      trace.push(['confirm', answer])
      return answer
    },
    async startBattle(request) {
      trace.push(['battle', request])
      return condition ? 'victory' : 'defeat'
    },
    teleportOut: async () => condition,
    async wait(ms) {
      trace.push(['wait', ms])
    },
    async waitWorldTick() {
      trace.push('worldTick')
    },
    async yieldMacroTask() {
      trace.push('macroTask')
    },
  }
  await new RuntimeScriptRunner(host, new AbortController().signal).runFlow(
    compileRuntimeScriptFlow(flow, { timing: 'interactive', canonicalContentDigest: digest }),
    {
      cursor,
      cursorController: {
        reachSafePoint(next) {
          commits.push(next)
          return 'continue'
        },
      },
    },
  )
  return { trace, commands, cursor: commits.at(-1) ?? cursor, commits }
}

test.each(
  candidates,
)('%s retains %i meaningful steps, original decisions and effective next activation', async (key, steps) => {
  const author = source(key)
  expect(author.stages).toHaveLength(steps)
  for (const stage of author.stages) {
    const label = approvedStageLabels[key]?.[stage.id]
    if (label !== undefined) expect(stage.label).toBe(label)
  }
  // Assert the E2E presentation changes before reversing them for the historical trace.
  const historicalAuthor = structuredClone(author)
  if (key === 's023/e437/default') {
    const body = historicalAuthor.stages[0]?.body
    const target = { scene: 's023', entity: 'e437' }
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
      identity: { kind: 'narration' },
      rows: [{ text: 'dlg.2679' }],
    })
    expect(shortfall.cue).toMatchObject({
      slot: 'top',
      rows: [{ text: 'dlg.2681' }, { text: 'dlg.2682' }],
    })
    delete question.cue.slot
    delete question.cue.autoAdvance
    delete shortfall.cue.slot
  }
  if (key === 's009/e188/default') {
    const [initial, reunion, farewell] = historicalAuthor.stages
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
    // D01 removed the corrupt fourth row.
    expect(lastSpeech.cue.rows.map((row) => ('text' in row ? row.text : undefined))).toEqual([
      'dlg.1501',
      'dlg.1502',
      'dlg.1503',
    ])
    lastSpeech.cue.rows.push({ text: 'dlg.1504' })
  }
  if (key === 's148/e2433/default') {
    const body = historicalAuthor.stages[0]?.body
    const opening = body?.[0]
    const response = body?.[2]
    const challenge = body?.[16]
    const battle = body?.[17]
    const narration = body?.[43]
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
    // Reverse the fields verified above for the historical decision and cursor oracle.
    delete opening.cue.slot
    delete response.cue.autoAdvance
    delete challenge.cue.autoAdvance
    delete battle.choreography
    narration.cue.identity = { kind: 'unbound', speaker: 'spk.李逍遥心里想' }
    narration.cue.rows.shift()
  }
  const current = resolveAuthorDialogueTree(historicalAuthor, actors)
  const hashes: string[] = []
  for (const condition of [false, true])
    for (let mask = 0; mask < 8; mask++) {
      const trace = await interactiveGovernanceTrace(current, condition, mask)
      hashes.push(await sha256Bytes(new TextEncoder().encode(JSON.stringify(trace))))
    }
  expect(hashes).toEqual(oracle.cases[key])
})

test('declining retains the same step, cannot grant the gift, and accepting advances once', async () => {
  const flow = resolveAuthorDialogueTree(source('s100/e1817/default'), actors)
  const declined = await activate(flow, undefined, [false], false)
  expect(declined.cursor).toEqual({ kind: 'stage', stage: 'initial' })
  expect(declined.commands.some((command) => command.kind === 'giveItem')).toBe(false)
  const accepted = await activate(flow, declined.cursor, [true], false)
  expect(accepted.commands.filter((command) => command.kind === 'giveItem')).toEqual([
    { kind: 'giveItem', itemId: '287' },
  ])
  expect(accepted.cursor).toEqual({ kind: 'stage', stage: 'legacy-002' })
  const repeat = await activate(flow, accepted.cursor, [true], false)
  expect(repeat.commands.some((command) => command.kind === 'giveItem')).toBe(false)
})

test('different confirmation outcomes explicitly select different future steps', async () => {
  const flow = resolveAuthorDialogueTree(source('s091/e1682/default'), actors)
  expect((await activate(flow, undefined, [true], false)).cursor).toEqual({
    kind: 'stage',
    stage: 'legacy-002',
  })
  expect((await activate(flow, undefined, [false], false)).cursor).toEqual({
    kind: 'stage',
    stage: 'recovered-001',
  })
})

test('银钗赠送与跳过赠送均接回上栏招呼，开店前清屏', async () => {
  const flow = resolveAuthorDialogueTree(source('s023/e433/default'), actors)
  const target = { scene: 's023', entity: 'e433' }
  for (const stage of ['after-checkpoint', 'after-checkpoint-002']) {
    const visit = await activate(flow, { kind: 'stage', stage }, [], false)
    expect(visit.commands).toEqual([
      { kind: 'takeEntity', target },
      { kind: 'faceEntityToParty', target },
      { kind: 'setEntityFrame', target, frame: 0 },
      {
        kind: 'dialog',
        cue: { rows: [{ text: 'dlg.2271' }], speaker: 'spk.杂货小贩', slot: 'top' },
      },
      { kind: 'clearDialog' },
      { kind: 'openShop', mode: 'buy', shop: 7 },
    ])
    expect(visit.cursor).toEqual({ kind: 'stage', stage })
  }
})

test('shared return cannot substitute for ending its caller’s declined step', async () => {
  const commands: string[] = []
  const host: ScriptRuntimeHost = {
    execute(command) {
      commands.push(command.kind)
    },
    evalCondition: () => false,
    confirm: async () => false,
    startBattle: async () => 'victory',
    teleportOut: async () => false,
    wait: async () => {},
    waitWorldTick: async () => {},
    yieldMacroTask: async () => {},
  }
  const shared = new RuntimeSharedScriptResolver(
    { decline: { name: 'decline', self: 'none', body: [{ kind: 'returnScript' }] } },
    digest,
  )
  const flow: RuntimeScriptFlow = {
    kind: 'stages',
    initial: 'initial',
    stages: [
      {
        id: 'initial',
        body: [
          { kind: 'confirm', onYes: [], onNo: [{ kind: 'callScript', script: 'decline' }] },
          { kind: 'giveMoney', delta: -100 },
        ],
        next: 'repeat',
      },
      { id: 'repeat', body: [] },
    ],
  }
  const cursors: FlowCursor[] = []
  await new RuntimeScriptRunner(host, new AbortController().signal, shared).runFlow(
    compileRuntimeScriptFlow(flow, { timing: 'interactive', canonicalContentDigest: digest }),
    {
      cursorController: {
        reachSafePoint: (cursor) => {
          cursors.push(cursor)
          return 'continue'
        },
      },
    },
  )
  expect(commands).toEqual(['giveMoney'])
  expect(cursors).toEqual([{ kind: 'stage', stage: 'repeat' }])
})
