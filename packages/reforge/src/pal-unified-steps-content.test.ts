import type {
  AuthorCondition,
  FlowCursor,
  RuntimeCommand,
  RuntimeScriptFlow,
} from '@type-pal/content'
import {
  resolveAuthorDialogueTree,
  validateActors,
  validateAuthorItems,
  validateAuthorScenes,
  validateAuthorSharedScripts,
  validateSceneIndex,
} from '@type-pal/content'
import { expect, test } from 'vitest'
import actorsJson from '../../../projects/pal/content/actors.json' with { type: 'json' }
import itemsJson from '../../../projects/pal/content/items.json' with { type: 'json' }
import indexJson from '../../../projects/pal/content/scenes/index.json' with { type: 'json' }
import sharedJson from '../../../projects/pal/content/shared-scripts.json' with { type: 'json' }
import manifestJson from '../../../projects/pal/manifest.json' with { type: 'json' }
import motionTransitions from './__tests__/pal-auto-transitions.json' with { type: 'json' }
import { expectDefined } from './defined.js'
import { sha256Bytes } from './hash.js'
import ledger from './pal-unified-steps-acceptance-ledger.json' with { type: 'json' }
import ambientOracle from './pal-unified-steps-ambient-oracle.json' with { type: 'json' }
import oracle from './pal-unified-steps-auto-oracle.json' with { type: 'json' }
import { compileRuntimeScriptFlow, RuntimeSharedScriptResolver } from './runtime-script-compiler.js'
import { RuntimeScriptRunner, type ScriptRuntimeHost } from './runtime-script-runner.js'

const modules = import.meta.glob<unknown>('../../../projects/pal/content/scenes/*.json', {
  eager: true,
  import: 'default',
})
const index = validateSceneIndex(indexJson)
const scenes = validateAuthorScenes(
  index.scenes.map((entry) => {
    const scene = modules[`../../../projects/pal/${entry.path}`]
    if (!scene) throw new Error(`missing canonical scene ${entry.path}`)
    return scene
  }),
)
const actors = Object.fromEntries(validateActors(actorsJson).map((actor) => [actor.id, actor]))
const library = resolveAuthorDialogueTree(validateAuthorSharedScripts(sharedJson), actors)
const digest = 'f'.repeat(64)
const shared = new RuntimeSharedScriptResolver(library, digest)
const retiredPalaceGuideAuto = 's019/e270/auto/legacy-001'
const retiredYangzhouThiefAuto = 's093/e1759/auto/legacy-001'
const duetCallers = ['s006/e168/auto/default', 's007/e173/auto/default']
const retiredQ2Autos = new Set(oracle.q2.retired)
const changedQ2Autos = new Map(oracle.q2.changed.map((row) => [row.key, row]))
const q2SceneMetadata = new Map(Object.entries(oracle.q2.nonScript))
const miaoDepartures = [
  { entity: 'e59', auto: 'c8-9013d2e11d8c', firstMoveMs: 300, steps: [5, 9, 1] },
  { entity: 'e60', auto: 'c8-460397709cd4', firstMoveMs: 200, steps: [5, 13] },
  { entity: 'e61', auto: 'c8-714c2db7894a', firstMoveMs: 500, steps: [4, 9, 1, 2] },
]
// The original L_3969 slow walk advances a quarter grid cell every other eligible tick.
const envoyDepartures = ['e171', 'e172']
const retiredWeddingAutos = ['s020/e344/auto/legacy-001', 's020/e344/auto/default']
const retiredRowerAuto = 's005/e117/auto/legacy-001'
const retiredPondSlideAuto = 's016/e220/auto/default'
const rowerContinuationAuto = 's005/e117/auto/row-away'
const boundedAutoEffects = 90
const dingXiulanPatrol = 's008/e177/auto/default'
const suzhouArrivalAutos = new Set(['s021/e405/auto/default', 's021/e406/auto/default'])
const jinyuanForeground = ['s026/e505/auto/default', 's026/e509/auto/legacy-001']
const yueruDeparture = 's021/e397/auto/legacy-001'
const innRescueRetiredAutos = [
  's001/e25/auto/legacy-001',
  's001/e26/auto/legacy-001',
  's001/e25/auto/legacy-002',
  's001/e26/auto/legacy-002',
]
const innAmbushRetiredAutos = ['s003/e56/auto/legacy-005', 's003/e56/auto/legacy-001']
const innDepartureRetiredAutos = [
  's002/e38/auto/legacy-001',
  's003/e56/auto/legacy-002',
  's003/e56/auto/legacy-003',
  's003/e56/auto/legacy-004',
  's003/e68/auto/legacy-001',
]
const innDepartureArrivals = [
  { scene: 's001', hook: 'inn-departure-morning' },
  { scene: 's002', hook: 'inn-departure-aunt-room' },
]
const openingForegroundAutos = [
  ...retiredWeddingAutos,
  ...jinyuanForeground,
  retiredRowerAuto,
  retiredPondSlideAuto,
  ...miaoDepartures.map(({ entity, auto }) => `s003/${entity}/auto/${auto}`),
  ...innRescueRetiredAutos,
  ...innAmbushRetiredAutos,
  ...innDepartureRetiredAutos,
]
const openingLakeAutos = new Map<
  string,
  { entity: string; program: (typeof oracle.openingLake.programs)[number] }
>(
  oracle.openingLake.programs.flatMap((program) =>
    program.entities.map((entity) => [`s019/${entity}/auto/default`, { entity, program }] as const),
  ),
)
const governedAutoKeys = new Set([
  ...openingForegroundAutos,
  ...motionTransitions.map((row) => row.key),
  // The original chance gate and patrol ticks supersede the migrated trace.
  dingXiulanPatrol,
  // E2E006: the boat's retired auto is now exercised by main.ride-presentation.test.ts.
  's005/e116/auto/default',
  's016/e218/auto/default',
  's016/e218/auto/legacy-001',
  's048/e797/auto/default',
  // E2E010: pal-world-waits.test.ts checks the foreground guide movement.
  retiredPalaceGuideAuto,
  // Q2 scripted defeat: actual flight now belongs to the e1759 trigger.
  retiredYangzhouThiefAuto,
])
const governedSceneIds = new Set([
  's001',
  's002',
  's003',
  's005',
  's008',
  's011',
  's014',
  's016',
  's019',
  's020',
  's021',
  's022',
  's023',
  's025',
  's026',
  's027',
  's029',
  's032',
  's034',
  's038',
  's040',
  's041',
  's044',
  's045',
  's047',
  's048',
  's049',
  's052',
  's053',
  's058',
  's059',
  's064',
  's068',
  's069',
  's077',
  's081',
  's084',
  's089',
  's090',
  's093',
  's096',
  's097',
  's100',
  's101',
  's102',
  's104',
  's109',
  's110',
  's111',
  's115',
  's124',
  's126',
  's127',
  's128',
  's130',
  's131',
  's132',
  's134',
  's144',
  's145',
  's147',
  's148',
  's149',
  's154',
  's156',
  's159',
  's165',
  's166',
  's167',
  's168',
  's172',
  's176',
  's179',
  's180',
  's186',
  's189',
  's192',
  's193',
  's206',
  's208',
  's213',
  's215',
  's216',
  's218',
  's219',
  's220',
  's222',
  's223',
  's224',
  's231',
  's246',
  's247',
  's251',
  's252',
  's262',
  's266',
  's268',
  's291',
  's292',
])
const mazeAshuraStatues = new Map([
  ['e237', { label: '阿修罗石像 01', facing: 'right' }],
  ['e238', { label: '阿修罗石像 02', facing: 'right' }],
  ['e239', { label: '阿修罗石像 03', facing: 'down' }],
  ['e240', { label: '阿修罗石像 04', facing: 'down' }],
  ['e241', { label: '阿修罗石像 05', facing: 'up' }],
  ['e242', { label: '阿修罗石像 06', facing: 'left' }],
])
const storyEntityLabels = new Map([
  ['s001/e30', '赵灵儿（客房熟睡）'],
  ['s003/e57', '李大娘（被挟持姿态）'],
  ['s003/e58', '苗人头领（挟持与跌落姿态）'],
  ['s003/e68', '赵灵儿（伏击后在大厅）'],
  ['s006/e148', '十里坡出口（盛渔村）'],
  ['s007/e169', '庙外出口（十里坡）'],
  ['s007/e171', '白苗使者（问路）'],
  ['s007/e172', '白苗使者（同行）'],
  ['s011/e194', '山神庙门（出庙）'],
  ['s011/e195', '酒剑仙（山神庙）'],
  ['s019/e283', '墓前拜别·跪姿灵儿'],
  ['s020/e348', '水月宫宫门·姥姥'],
  ['s020/e349', '水月宫·重伤的姥姥'],
  ['s020/e350', '水月宫·跪在姥姥身旁的灵儿'],
  ['s020/e352', '水月宫·发现遇袭现场'],
  ['s015/e204', '仙灵岛迷宫入口'],
  ['s015/e206', '草妖（靠码头）'],
  ['s015/e207', '草妖（入口中段）'],
  ['s015/e208', '草妖（入口上段）'],
  ['s015/e209', '草妖（迷宫入口前）'],
  ['s017/e235', '雪莲子采集点'],
  ['s017/e236', '观音像'],
  ['s017/e243', '芦苇漂 01'],
  ['s017/e244', '芦苇漂 02'],
  ['s017/e245', '芦苇漂 03'],
  ['s017/e246', '芦苇漂 04'],
  ['s017/e247', '芦苇漂 05'],
  ['s017/e248', '芦苇漂 06'],
  ['s017/e249', '芦苇漂 07'],
  ['s017/e250', '芦苇漂 08'],
  ['s017/e251', '芦苇漂 09'],
  ['s017/e252', '芦苇漂 10'],
  ['s017/e253', '芦苇漂 11'],
  ['s017/e254', '芦苇漂 12'],
  ['s017/e255', '芦苇漂 13'],
  ['s017/e256', '芦苇漂 14'],
  ['s017/e257', '芦苇漂 15'],
  ['s017/e258', '芦苇漂 16'],
  ['s017/e259', '变轨芦苇漂'],
  ['s017/e262', '闪烁地板'],
  ['s017/e263', '五灵符宝箱'],
  ['s018/e265', '仙灵岛桃花林入口'],
  ['s023/e431', '路人甲（谈林月如的武艺）'],
  ['s023/e439', '报名者甲（抱怨拥挤）'],
  ['s023/e448', '报名者戊（等了三个时辰）'],
  ['s023/e449', '报名者丙（谈林家家财）'],
  ['s024/e466', '陪小狗玩耍的孩子'],
  ['s024/e467', '玩耍的小狗'],
  ['s024/e468', '为女儿祈福的居民'],
  ['s024/e473', '做饭的妻子'],
  ['s024/e474', '民居的净衣符'],
  ['s024/e475', '民居的腌肉'],
  ['s024/e476', '民居的珍珠'],
  ['s024/e477', '民居的十里香'],
  ['s025/e481', '苏州客栈掌柜'],
  ['s025/e484', '酒桌旁的客人（左）'],
  ['s025/e485', '酒桌旁的客人（右）'],
  ['s025/e486', '议论招亲来意的客人（左）'],
  ['s025/e487', '议论招亲来意的客人（右）'],
  ['s025/e488', '想见林家小姐的客人'],
  ['s025/e489', '彭霸天（等酒菜）'],
  ['s025/e490', '想夺魁的客人'],
  ['s027/e515', '客房里的木箱'],
  ['s027/e521', '铁面煞星'],
  ['s028/e524', '刘晋元与围殴他的恶徒'],
  ['s028/e525', '赌场老板'],
  ['s029/e535', '当铺老板'],
  ['s029/e537', '当铺里的居民'],
  ['s030/e539', '药铺老板'],
  ['s030/e540', '为母亲求药的少女'],
  ['s031/e542', '铁铺老板'],
  ['s031/e543', '谈论蛇妖的居民'],
  ['s031/e544', '挑选兵器的顾客'],
])
const autos = new Map<string, RuntimeScriptFlow>()
for (const scene of scenes)
  for (const entity of scene.entities)
    for (const [behavior, definition] of Object.entries(entity.behaviors?.auto ?? {}))
      autos.set(
        `${scene.id}/${entity.id}/auto/${behavior}`,
        resolveAuthorDialogueTree(definition.flow, actors),
      )

const hash = (value: unknown): Promise<string> =>
  sha256Bytes(new TextEncoder().encode(JSON.stringify(value)))

function walkCommands(
  body: RuntimeCommand[],
  visit: (
    command: RuntimeCommand,
    siblings: RuntimeCommand[],
    index: number,
    path: (string | number)[],
  ) => void,
  path: (string | number)[] = [],
): void {
  for (const [index, command] of body.entries()) {
    const current = [...path, index]
    visit(command, body, index, current)
    switch (command.kind) {
      case 'branch':
        walkCommands(command.then, visit, [...current, 'then'])
        if (command.else) walkCommands(command.else, visit, [...current, 'else'])
        break
      case 'confirm':
        walkCommands(command.onYes, visit, [...current, 'onYes'])
        walkCommands(command.onNo, visit, [...current, 'onNo'])
        break
      case 'loop':
      case 'repeat':
        walkCommands(command.body, visit, [...current, 'body'])
        break
      case 'startBattle':
        if (command.onLose) walkCommands(command.onLose, visit, [...current, 'onLose'])
        if (command.onFlee) walkCommands(command.onFlee, visit, [...current, 'onFlee'])
        break
      case 'teleportOut':
        if (command.onFail) walkCommands(command.onFail, visit, [...current, 'onFail'])
        break
    }
  }
}

async function observe(
  flow: RuntimeScriptFlow,
  options: {
    seed: number
    environment: boolean
    effects?: number
    milliseconds?: number
    rolls?: number[]
    timing?: 'interactive'
    onEnter?: true
  },
) {
  let now = 0,
    random = options.seed,
    effects = 0,
    cursor: FlowCursor | undefined,
    bounded = false
  const controller = new AbortController()
  const trace: {
    at: number
    command?: RuntimeCommand
    condition?: AuthorCondition
    chance?: number
    result?: boolean
  }[] = []
  let rollIndex = 0
  const stop = () => {
    bounded = true
    controller.abort()
  }
  const advance = (milliseconds: number) => {
    now += milliseconds
    if (now >= (options.milliseconds ?? 30000)) stop()
  }
  const evaluate = (condition: AuthorCondition): boolean => {
    if (condition.kind === 'not') return !evaluate(condition.cond)
    if (condition.kind === 'all') return condition.of.every(evaluate)
    if (condition.kind === 'any') return condition.of.some(evaluate)
    if (condition.kind === 'chance') {
      let result: boolean
      if (options.rolls) {
        const roll = options.rolls[rollIndex++]
        if (roll === undefined) throw new Error('exhausted the directed source rolls')
        result = roll <= condition.percent
      } else {
        random ^= random << 13
        random ^= random >>> 17
        random ^= random << 5
        result = ((random >>> 0) / 2 ** 32) * 100 < condition.percent
      }
      trace.push({ at: now, chance: condition.percent, result })
      return result
    }
    trace.push({ at: now, condition, result: options.environment })
    return options.environment
  }
  const host: ScriptRuntimeHost = {
    execute(command) {
      if (command.kind === 'wait') {
        advance(command.ms)
        return
      }
      trace.push({ at: now, command: structuredClone(command) })
      if (['moveEntity', 'stepEntity', 'chasePlayer'].includes(command.kind)) advance(100)
      if (++effects >= (options.effects ?? boundedAutoEffects)) stop()
    },
    evalCondition: evaluate,
    gameplayNow: () => now,
    confirm: async () => false,
    startBattle: async () => 'victory',
    teleportOut: async () => true,
    wait: async (milliseconds) => advance(milliseconds),
    waitWorldTick: async () => advance(100),
    yieldMacroTask: async () => {},
  }
  const executable = compileRuntimeScriptFlow(flow, {
    timing: options.timing ?? 'auto',
    canonicalContentDigest: digest,
    allowSceneEntry: options.onEnter === true,
  })
  for (let activation = 0; activation < 2000 && !bounded; activation++) {
    try {
      await new RuntimeScriptRunner(host, controller.signal, shared).runFlow(executable, {
        ...(cursor ? { cursor } : {}),
        cursorController: {
          checkpointEnabled: options.timing !== 'interactive',
          reachSafePoint(value) {
            cursor = value
            return 'continue'
          },
        },
      })
    } catch (error) {
      if (!bounded) throw error
    }
    if (options.timing === 'interactive' || cursor?.kind === 'completed') break
  }
  return { trace, hash: await hash(trace), now, cursor }
}

test('all current scene scripts project to steps; automatic phases are inside one step', () => {
  const runtimeScenes = resolveAuthorDialogueTree(scenes, actors, 'scenes', {
    items: validateAuthorItems(itemsJson),
  })
  expect(scenes).toHaveLength(294)
  expect(autos.has(retiredRowerAuto)).toBe(false)
  expect(autos.has(rowerContinuationAuto)).toBe(true)
  const foreground = [...openingForegroundAutos, yueruDeparture]
  const autoDelta = envoyDepartures.length + 1 - foreground.length
  expect(autos.size).toBe(oracle.q2.autoCount + autoDelta)
  let flows = 0
  for (const scene of runtimeScenes) {
    for (const entity of scene.entities)
      for (const group of [entity.behaviors?.trigger ?? {}, entity.behaviors?.auto ?? {}])
        for (const behavior of Object.values(group)) {
          flows++
          expect(behavior.flow.kind).toBe('stages')
        }
    for (const group of Object.values(scene.hooks ?? {}))
      for (const hook of Object.values(group.variants)) {
        flows++
        expect(hook.flow.kind).toBe('stages')
      }
  }
  const maze = scenes.find((scene) => scene.id === 's017')
  const hammerTargets = maze?.entities
    .filter((entity) => entity.behaviors?.trigger?.['break-with-hammer'])
    .map((entity) => entity.id)
  expect(hammerTargets).toEqual([...mazeAshuraStatues.keys()])
  const ferryReturn = scenes.find((scene) => scene.id === 's005')?.hooks?.onEnter?.variants[
    'return-with-linger'
  ]
  expect(ferryReturn?.flow.stages[0]?.entry?.prepare).toEqual([
    { kind: 'playMusic', asset: 'music.pal.049' },
  ])
  for (const { scene, hook } of innDepartureArrivals) {
    const definition = scenes.find(({ id }) => id === scene)
    expect(definition?.hooks?.onEnter?.variants[hook]?.flow.stages[0]?.entry?.prepare).toHaveLength(
      1,
    )
  }
  const wharf = scenes.find(({ id }) => id === 's005')
  const islandFerry = wharf?.entities.find(({ id }) => id === 'e116')
  const islandTrip = islandFerry?.behaviors?.trigger?.['legacy-001']?.flow
  if (islandTrip?.kind !== 'stages') throw new Error('missing island ferry boarding trigger')
  expect(islandTrip.stages[0]?.body.at(-1)).toEqual({
    kind: 'selectEntityBehavior',
    target: { scene: 's005', entity: 'e117' },
    channel: 'auto',
    selection: { kind: 'use', value: 'row-away' },
  })
  const yuhangFerry = wharf?.entities.find(({ id }) => id === 'e126')
  const voyage = yuhangFerry?.behaviors?.trigger?.default?.flow
  if (voyage?.kind !== 'stages') throw new Error('missing foreground ferry voyage')
  const trip = voyage.stages[0]
  expect(trip?.body[0]?.kind).toBe('ride')
  expect(trip?.next).toEqual({ kind: 'complete' })
  expect(yuhangFerry?.behaviors?.auto).toBeUndefined()
  const suzhou = scenes.find(({ id }) => id === 's021')?.hooks?.onEnter?.variants[
    'from-yuhang-ferry'
  ]
  expect(suzhou?.flow.stages[0]?.entry?.reveal).toEqual({ kind: 'fade', outMs: 0, inMs: 600 })

  // L_1301 selects L_1256. Its reset at L_1261 returns to the L_1252 invitation.
  const village = scenes.find(({ id }) => id === 's004')
  const xianglan = village?.entities.find(({ id }) => id === 'e83')
  const xiulan = village?.entities.find(({ id }) => id === 'e84')
  const missingSack = xianglan?.behaviors?.trigger?.['missing-sack']?.flow
  const invitation = xianglan?.behaviors?.trigger?.['legacy-001']?.flow
  const boots = xiulan?.behaviors?.trigger?.['legacy-001']?.flow
  if (missingSack?.kind !== 'stages' || invitation?.kind !== 'stages' || boots?.kind !== 'stages')
    throw new Error('missing Ding sisters follow-up')
  const [notice, reminder] = missingSack.stages
  const target = { scene: 's004', entity: 'e83' }
  const talkPose = [
    { kind: 'takeEntity', target },
    { kind: 'faceEntityToParty', target },
    { kind: 'setEntityFrame', target, frame: 0 },
  ]
  expect(notice?.body.slice(0, 3)).toEqual(talkPose)
  expect(reminder?.body.slice(0, 3)).toEqual(talkPose)
  const message = notice?.body[3]
  if (message?.kind !== 'dialog') throw new Error('missing sack notice')
  expect(message.cue.rows).toEqual([{ text: 'dlg.466' }, { text: 'dlg.467' }, { text: 'dlg.468' }])
  expect(notice?.next).toBe('laba-reminder')
  expect(reminder?.id).toBe('laba-reminder')
  expect(reminder?.body.slice(3)).toEqual(
    invitation.stages.find(({ id }) => id === 'laba-reminder')?.body,
  )
  expect(reminder?.next).toBeUndefined()
  expect(boots.stages.find(({ id }) => id === 'keep-the-gift-private')?.body.at(-1)).toEqual({
    kind: 'selectEntityBehavior',
    target: { scene: 's004', entity: 'e83' },
    channel: 'trigger',
    selection: { kind: 'use', value: 'missing-sack' },
  })
  expect(flows).toBe(oracle.q2.flowCount + autoDelta + 1 + innDepartureArrivals.length + 2 + 1)
  for (const flow of autos.values()) expect(flow.stages).toHaveLength(1)
  const text = JSON.stringify(scenes)
  for (const retired of ['stateMachine', 'cursorHandoff', 'stopScript', 'commandOutcome'])
    expect(text).not.toContain(`"${retired}"`)
  expect(text).not.toContain('maxIterations')
})

test('non-script definitions preserve the source except for explicitly asserted author corrections', async () => {
  const sourceHashes = new Map(Object.entries(ledger.nonScriptSceneHashes))
  const victoryFades: string[] = []
  expect(manifestJson.hostileVictoryTransition).toBe('fade')
  for (const scene of scenes) {
    const withoutScripts = {
      ...scene,
      hooks: undefined,
      entities: scene.entities.map(({ behaviors: _behaviors, ...entity }): typeof entity => {
        const address = `${scene.id}/${entity.id}`
        const hostile = entity.hostile
        if (hostile) {
          expect(hostile, address).not.toHaveProperty('victoryTransition')
          expect(hostile.onVictory.kind, address).toBe('hide')
          if (hostile.onVictory.kind !== 'hide') throw new Error(address)
          victoryFades.push(`${address}|${hostile.enemyTeamId}|${hostile.onVictory.ticks}`)
        }
        const statue = scene.id === 's017' ? mazeAshuraStatues.get(entity.id) : undefined
        if (address === 's004/e84') {
          // Original event object 84 starts facing up (direction 2), before L_1350 advances.
          expect(entity.facing, address).toBe('up')
          const { facing: _facing, ...original } = entity
          return original
        }
        if (scene.id === 's003' && ['e69', 'e72'].includes(entity.id)) {
          expect(entity.initialPage, address).toBe('open')
          expect(entity.pages, address).toEqual([
            {
              id: 'open',
              label: '常开',
              animation: { sprite: 'sprite-54', action: 'open', loop: false },
            },
          ])
          const { initialPage: _page, pages: _pages, ...original } = entity
          return original
        }
        const label = statue?.label ?? storyEntityLabels.get(address)
        if (!label) return entity

        // Verify the author fields before projecting the entity back to the historical snapshot.
        expect(entity.label, address).toBe(label)
        const { label: _label, ...withoutLabel } = entity
        if (!statue) return withoutLabel

        expect(withoutLabel.facing, address).toBe(statue.facing)
        expect(withoutLabel.initialPage, address).toBe('default')
        expect(withoutLabel.pages, address).toEqual([
          { id: 'default', label: '完整石像', trigger: 'break-with-hammer' },
        ])
        const {
          facing: _facing,
          initialPage: _initialPage,
          pages: _pages,
          ...original
        } = withoutLabel
        return original
      }),
    }
    if (scene.id === 's004') {
      const grain = withoutScripts.entities.find((entity) => entity.id === 'e88')
      if (!grain) throw new Error('missing landed-grain entity')
      expect(grain.initialPage).toBe('default')
      expect(grain.pages).toEqual([
        {
          id: 'default',
          label: '歇息',
          animation: { sprite: 'sprite-43', action: 'resting', loop: false },
        },
      ])
      // The independently approved idle page is checked above; every other field
      // still has to match the original non-script snapshot, including this entity.
      withoutScripts.entities = withoutScripts.entities.map((entity) => {
        if (entity.id !== grain.id) return entity
        const { pages: _pages, initialPage: _initialPage, ...original } = entity
        return original
      })
    }
    // GAME-SCRIPT-CORRECTIONS-1: narrow approved author fields, not a scene-wide exemption.
    if (scene.id === 's182') {
      withoutScripts.entities = withoutScripts.entities.map((entity) => {
        if (entity.id !== 'e2984') return entity
        expect(entity.hidden).toBe(true)
        const { hidden: _hidden, ...original } = entity
        return original
      })
    }
    if (scene.id === 's226') {
      const entries = withoutScripts.entries
      if (!entries) throw new Error('missing trial arrivals')
      expect(entries['trial-center-east']).toEqual({
        label: '中央独立区东侧落点',
        pos: { col: 128, row: 59, height: 0 },
      })
      expect(entries['trial-center-west']).toEqual({
        label: '中央独立区西侧落点',
        pos: { col: 119, row: 57, height: 0 },
      })
      const { 'trial-center-east': _east, 'trial-center-west': _west, ...original } = entries
      withoutScripts.entries = original
    }
    if (['s249', 's260', 's285', 's286'].includes(scene.id)) {
      const room = scene.id === 's260' || scene.id === 's286'
      const entryId = room ? 'palace-isolated-room' : 'palace-upper-return'
      const entries = withoutScripts.entries
      if (!entries) throw new Error('missing palace arrivals')
      expect(entries[entryId]).toEqual({
        label: room ? '独立宝箱房入口' : '独立宝箱房返回上层',
        pos: { col: room ? 80 : 82, row: room ? 22 : -5, height: 0 },
      })
      const { [entryId]: _arrival, ...original } = entries
      withoutScripts.entries = original
    }
    if (scene.id === 's286') {
      expect(scene.entities.find((entity) => entity.id === 'e4841')).toEqual({
        id: 'e4841',
        pos: { col: 63, row: -5, height: 0 },
        sprite: 'sprite-548',
        collide: true,
        hostile: {
          chase: { range: 8, speed: 4 },
          onVictory: { kind: 'hide', ticks: 800 },
          onPlayerFlee: { kind: 'suspend', ticks: 15 },
          enemyTeamId: 'team-267',
        },
      })
      expect(scene.entities.filter((entity) => entity.id === 'palace-isolated-exit')).toEqual([
        {
          id: 'palace-isolated-exit',
          pos: { col: 80, row: 25, height: 0 },
          zone: true,
          pages: [
            {
              id: 'default',
              label: '独立房间出口',
              trigger: 'default',
              triggerActivation: { on: 'touch', range: 1 },
            },
          ],
          initialPage: 'default',
          behaviors: {
            trigger: {
              default: {
                label: '返回地下宫殿上层',
                order: 0,
                flow: {
                  kind: 'stages',
                  initial: 'initial',
                  stages: [
                    {
                      id: 'initial',
                      body: [
                        {
                          kind: 'loadScene',
                          scene: 's285',
                          entryId: 'palace-upper-return',
                          transition: {
                            kind: 'source',
                            outMs: 600,
                            inMs: 600,
                            color: 'black',
                            evidenceId: 'pal-script-correction-D10',
                          },
                        },
                      ],
                    },
                  ],
                },
              },
            },
          },
        },
      ])
      // Only the independently added zone is absent from the historical source. The restored
      // original enemy stays in the comparison, so its complete historical hash still applies.
      withoutScripts.entities = withoutScripts.entities.filter(
        (entity) => entity.id !== 'palace-isolated-exit',
      )
    }
    const expected = q2SceneMetadata.get(scene.id)
    if (scene.id === 's004') {
      // The early village entry scripts play track 49. On 012 the returning party retains track 8.
      expect(scene.music).toBeUndefined()
      const tracks = Object.fromEntries(
        Object.entries(scene.hooks?.onEnter?.variants ?? {}).map(([id, hook]) => [
          id,
          hook.flow.stages.flatMap((stage) =>
            stage.body.flatMap((command) => (command.kind === 'playMusic' ? [command.asset] : [])),
          ),
        ]),
      )
      expect(tracks).toEqual({
        default: ['music.pal.049'],
        'legacy-001': ['music.pal.049'],
        'legacy-002': [],
        'legacy-003': [],
      })
      // Restore the sole historical field at its source position for the full-scene digest.
      const { id, mapId, ...rest } = withoutScripts
      expect(await hash({ id, mapId, music: 'music.pal.049', ...rest }), scene.id).toBe(
        expected ?? sourceHashes.get(scene.id),
      )
    } else if (expected !== undefined || !governedSceneIds.has(scene.id)) {
      expect(await hash(withoutScripts), scene.id).toBe(expected ?? sourceHashes.get(scene.id))
    }
  }
  // Original event-object trigger joins the team and hide ticks in victory tails 41127/41176/41180.
  expect(victoryFades).toHaveLength(828)
  expect(await hash(victoryFades.sort())).toBe(
    '4da469bc35d56490f65813f71f8741b6e53405a2b80eb9aa3a786452f019f451',
  )
})

test('shared sound routines are self-free and use only sound and local control', async () => {
  const soundIds = Object.keys(library).filter((id) => id.startsWith('environment-sound-'))
  expect(soundIds.sort()).toEqual(ledger.sharedSources.map((row) => row.id).sort())
  for (const row of ledger.sharedSources) {
    const definition = library[row.id]
    if (!definition) throw new Error(row.id)
    expect(definition.self).toBe('none')
    expect(await hash(definition.body)).toBe(
      row.id === 'environment-sound-duet'
        ? '44ff42930b359cbef9fbb82fa841ef8409881beab3db317b0a172e31616f3365'
        : row.bodyHash,
    )
    const kinds = new Set<string>()
    walkCommands(definition.body, (command) => kinds.add(command.kind))
    expect([...kinds].sort()).toEqual(
      row.id === 'environment-sound-duet'
        ? ['branch', 'continueLoop', 'loop', 'playSound', 'wait']
        : row.kinds,
    )
    expect(
      [...kinds].every((kind) =>
        ['playSound', 'wait', 'branch', 'loop', 'repeat', 'continueLoop', 'breakLoop'].includes(
          kind,
        ),
      ),
    ).toBe(true)
    const callers: string[] = []
    for (const [key, flow] of autos) {
      let invokes = false
      for (const stage of flow.stages)
        walkCommands(stage.body, (command) => {
          if (command.kind === 'callScript' && command.script === row.id) invokes = true
        })
      if (invokes) callers.push(key)
    }
    expect(callers.sort()).toEqual(row.sourceCallers.map((caller) => caller.key).sort())
    expect(new Set(row.sourceCallers.map((caller) => caller.flowHash)).size).toBe(1)
  }
})

// The frozen host budgets 100 ms per move, independent of its distance. The
// three original routes only wait for scripted holds and the final hide tick.
const suzhouDepartures = new Map([
  [
    's024/e466/auto/legacy-001', // L_7541–7552: face left, stand, hold three beats.
    {
      sourceWaits: [100, 100, 100, 100, 100, 320, 100, 100, 100, 100, 100],
      dispatch: [0, 100, 200, 300, 500, 500, 800, 900, 1000, 1100, 1200, 1400],
    },
  ],
  [
    's024/e467/auto/legacy-001', // L_7554–7564: four beats, six beats, then run.
    {
      sourceWaits: [100, 100, 100, 360, 440, 100, 100, 100],
      dispatch: [0, 100, 200, 300, 800, 1500, 1600, 1700, 1900],
    },
  ],
  [
    's029/e536/auto/legacy-001', // L_7492–7495: three consecutive runs.
    { sourceWaits: [100, 100, 100], dispatch: [0, 100, 200, 400] },
  ],
])

function historicalDeparture(body: RuntimeCommand[], sourceWaits: number[]) {
  const effects = body.filter((command) => command.kind !== 'wait')
  expect(effects).toHaveLength(sourceWaits.length + 2)
  const previous: RuntimeCommand[] = []
  for (const [index, command] of effects.entries()) {
    // Preserve the original JSON property order for the two L_7545 commands.
    if (command.kind === 'setEntityFacing')
      previous.push({ facing: command.facing, kind: command.kind, target: command.target })
    else if (command.kind === 'setEntityFrame')
      previous.push({ frame: command.frame, kind: command.kind, target: command.target })
    else previous.push(command)
    const ms = sourceWaits[index]
    if (ms !== undefined) previous.push({ kind: 'wait', ms })
  }
  return previous
}

test.each(
  ledger.removedTerminalWaits.filter(
    (row) => !governedAutoKeys.has(row.key) && !retiredQ2Autos.has(row.key),
  ),
)('settles directly after self state 0 at the generated completion tail: $key', (row) => {
  const flow = autos.get(row.key)
  const stage = flow?.stages.find((value) => value.id === row.stage)
  if (!stage) throw new Error(row.key)
  const arrivalHold = suzhouArrivalAutos.has(row.key)
  if (arrivalHold) expect(stage.body[0]).toEqual({ kind: 'wait', ms: 100 })
  let found = false
  const timing = suzhouDepartures.get(row.key)
  let body = arrivalHold ? stage.body.slice(1) : stage.body
  if (timing) {
    const [scene, entity] = row.key.split('/')
    expect(row.sourceOccurrences).toBe(1)
    expect(body.slice(-3)).toEqual([
      { kind: 'wait', ms: 100 },
      { kind: 'setEntityState', state: 0, target: { scene, entity } },
      { kind: 'finishStep', next: { kind: 'complete' } },
    ])
    body = historicalDeparture(body, timing.sourceWaits)
  }
  walkCommands(body, (command, siblings, index, path) => {
    if (JSON.stringify(path) !== JSON.stringify(row.path)) return
    found = true
    expect(command).toMatchObject({ kind: 'setEntityState', state: 0 })
    expect(siblings[index + 1]?.kind).toBe('finishStep')
    expect(row.removedMilliseconds).toBe(100)
  })
  expect(found).toBe(true)
})

const cases = oracle.cases
  .flatMap((row) =>
    oracle.scenarios.map((scenario, index) => ({
      ...scenario,
      key: row.key === retiredRowerAuto ? rowerContinuationAuto : row.key,
      expected: changedQ2Autos.get(row.key)?.hashes[index] ?? row.hashes[index],
    })),
  )
  .filter(
    (entry) =>
      !governedAutoKeys.has(entry.key) &&
      !retiredQ2Autos.has(entry.key) &&
      !duetCallers.includes(entry.key),
  )

test.each(
  miaoDepartures,
)('014 stages the departure of $entity in the inn conversation', (departure) => {
  const { entity, auto, firstMoveMs, steps } = departure
  const key = `s003/${entity}/auto/${auto}`
  expect(oracle.cases.find((row) => row.key === key)?.hashes).toHaveLength(4)
  expect(autos.has(key)).toBe(false)
  const owner = scenes.find(({ id }) => id === 's003')?.entities.find(({ id }) => id === 'e59')
  const flow = owner?.behaviors?.trigger?.['c8-ed1d621e396b']?.flow
  const body = flow?.kind === 'stages' ? flow.stages[0]?.body : undefined
  if (!body) throw new Error('missing nighttime inn trigger L_1838')
  expect(body.slice(0, 3)).toContainEqual({ kind: 'takeEntity', target: { scene: 's003', entity } })
  const movement = body.flatMap((command) =>
    command.kind === 'sceneTimeline'
      ? command.tracks
          .filter((track) => track.target?.entity === entity)
          .map((track) =>
            track.cues.filter((cue) => cue.body.some((effect) => effect.kind === 'nudgeEntity')),
          )
      : [],
  )
  expect(movement.map((section) => section.length)).toEqual(steps)
  expect(movement[0]?.[0]?.atMs).toBe(firstMoveMs)
  expect(
    body.flatMap((command) =>
      command.kind === 'setEntityState' && command.state === 0 ? [command.target.entity] : [],
    ),
  ).toEqual(['e60', 'e59', 'e61'])
})

test('017 continues both envoys after their own handoff during the four-beat wait and retains the saved legacy entries', async () => {
  const owner = scenes.find(({ id }) => id === 's007')?.entities.find(({ id }) => id === 'e171')
  const foreground = owner?.behaviors?.trigger?.default?.flow
  if (foreground?.kind !== 'stages') throw new Error('missing envoy question trigger L_3930')
  const selections = foreground.stages.flatMap((stage) =>
    stage.body.flatMap((command) =>
      command.kind === 'selectEntityBehavior' &&
      command.channel === 'auto' &&
      command.selection.kind === 'use' &&
      command.selection.value === 'after-inn-question'
        ? [command.target]
        : [],
    ),
  )
  expect(selections).toEqual([
    { scene: 's007', entity: 'e172' },
    { scene: 's007', entity: 'e171' },
  ])
  for (const entity of envoyDepartures) {
    const target = { scene: 's007', entity }
    const prefix = `s007/${entity}/auto/`
    // Old saves select legacy-001 at "initial"; the original bounded cases still execute that flow.
    expect(autos.get(`${prefix}legacy-001`)?.initial).toBe('initial')
    const flow = autos.get(`${prefix}after-inn-question`)
    if (!flow) throw new Error(`missing new envoy departure for ${entity}`)
    const actual = await observe(flow, { seed: 1, environment: false })
    // This recording host models a move as one scheduling request. The shell integration
    // verifies the live quarter strides, one rest after handoff and the continuing gait.
    expect(actual.trace).toEqual([
      {
        at: 0,
        command: {
          kind: 'moveEntity',
          target,
          to: { col: 112, row: 12, height: 0 },
          speed: 'slow',
        },
      },
      { at: 100, command: { kind: 'setEntityFrame', target, frame: 0 } },
      { at: 200, command: { kind: 'setEntityState', target, state: 0 } },
    ])
    expect(actual.cursor?.kind).toBe('completed')
  }
})

test('011 runs Xiaoyao’s wedding-room walk once in the palace-door trigger', () => {
  for (const key of retiredWeddingAutos) {
    expect(oracle.cases.find((row) => row.key === key)?.hashes).toHaveLength(
      oracle.scenarios.length,
    )
    expect(autos.has(key)).toBe(false)
  }
  const scene = scenes.find(({ id }) => id === 's020')
  const owner = scene?.entities.find(({ id }) => id === 'e348')
  const xiaoyao = scene?.entities.find(({ id }) => id === 'e344')
  if (!xiaoyao) throw new Error('missing Xiaoyao wedding-room actor L_5604')
  const page = owner?.pages?.find(({ id }) => id === owner.initialPage)
  expect(page?.triggerActivation).toEqual({ on: 'touch', range: 1 })
  expect(page?.trigger).toBe('default')
  expect(xiaoyao.pages?.find(({ id }) => id === xiaoyao.initialPage)?.auto).toBeUndefined()
  expect(xiaoyao.behaviors?.auto ?? {}).toEqual({})
  const flow = owner?.behaviors?.trigger?.default?.flow
  const body = flow?.kind === 'stages' ? flow.stages[0]?.body : undefined
  if (!body) throw new Error('missing palace gate trigger L_4415')
  const timelines = body.filter((command) => command.kind === 'sceneTimeline')
  expect(timelines).toHaveLength(1)
  const [timeline] = timelines
  if (!timeline) throw new Error('missing wedding-room timeline')
  const target = { scene: 's020', entity: 'e344' }
  const reveal = body.indexOf(timeline)
  expect(body.slice(reveal - 4, reveal)).toEqual([
    { kind: 'setEntityState', state: 1, target },
    { kind: 'setActorSprite', actor: 'li-xiaoyao', sprite: 'sprite-232' },
    { kind: 'setPartyFacing', facing: 'down' },
    { kind: 'teleportParty', pos: { col: 108, row: 34, height: 0 } },
  ])
  expect(body[reveal + 1]).toMatchObject({
    kind: 'dialog',
    cue: { rows: [{ text: 'dlg.1728' }, { text: 'dlg.1729' }] },
  })
  // PAL L_5604–L_5615: two eight-stride legs, then four strides and a final turn right.
  const up = [{ kind: 'nudgeEntity', dx: 4, dy: -2 }, { kind: 'animEntity' }]
  const down = [{ kind: 'nudgeEntity', dx: -4, dy: 2 }, { kind: 'animEntity' }]
  const rest = (facing: 'right' | 'up') => [
    { kind: 'setEntityFacing', facing },
    { kind: 'setEntityFrame', frame: 0 },
  ]
  expect(timeline.tracks.map(({ label: _label, ...track }) => track)).toEqual([
    {
      id: 'xiaoyao',
      target,
      cues: [
        { atMs: 100, body: [{ kind: 'setEntityFacing', facing: 'up' }, ...up] },
        { atMs: 300, repeat: { count: 7, intervalMs: 200 }, body: up },
        { atMs: 1900, body: rest('right') },
        { atMs: 2500, body: [{ kind: 'setEntityFacing', facing: 'down' }, ...down] },
        { atMs: 2700, repeat: { count: 7, intervalMs: 200 }, body: down },
        { atMs: 4000, body: rest('right') },
        { atMs: 4200, body: rest('up') },
        { atMs: 4700, repeat: { count: 4, intervalMs: 200 }, body: up },
        { atMs: 5500, body: rest('right') },
      ],
    },
    { id: 'reveal', cues: [{ atMs: 100, body: [{ kind: 'fade', dir: 'in', ms: 6300 }] }] },
  ])
})

test('011 hands Xiaoyao’s wedding-room pose from e344 to e345 after Ling’er cries', () => {
  const owner = scenes.find(({ id }) => id === 's020')?.entities.find(({ id }) => id === 'e348')
  const flow = owner?.behaviors?.trigger?.default?.flow
  const body = flow?.kind === 'stages' ? flow.stages[0]?.body : undefined
  if (!body) throw new Error('missing palace gate trigger L_4415')
  const crying = body.findIndex(
    (c) =>
      c.kind === 'dialog' && c.cue.rows.some((row) => 'text' in row && row.text === 'dlg.1764'),
  )
  expect(crying).toBeGreaterThanOrEqual(0)
  const target = { scene: 's020', entity: 'e344' }
  expect(body.slice(crying + 1, crying + 15)).toEqual([
    { kind: 'clearDialog' },
    { kind: 'setEntityFrame', target, frame: 0 },
    {
      kind: 'repeat',
      count: 4,
      body: [
        { kind: 'nudgeEntity', target, dx: -6, dy: -3 },
        { kind: 'animEntity', target },
        { kind: 'wait', ms: 100 },
      ],
    },
    { kind: 'nudgeEntity', target, dx: -8, dy: -4 },
    { kind: 'setEntityFrame', target, frame: 0 },
    { kind: 'wait', ms: 280 },
    { kind: 'nudgeEntity', target, dx: 4, dy: -2 },
    { kind: 'wait', ms: 100 },
    { kind: 'setEntityFacing', target, facing: 'down' },
    { kind: 'wait', ms: 100 },
    { kind: 'setEntityFrame', target, frame: 0 },
    { kind: 'wait', ms: 100 },
    { kind: 'setEntityState', target, state: 0 },
    { kind: 'setEntityState', target: { scene: 's020', entity: 'e345' }, state: 1 },
  ])
})

test('Q2 keeps one-time choreography out of recurring behavior registrations', async () => {
  expect(retiredQ2Autos.size).toBe(oracle.q2.retired.length)
  const recorded = new Set([
    ...oracle.cases.map((row) => row.key),
    ...ledger.primarySource.s231.firstMovement.map(
      ({ entity }) => `s231/${entity}/auto/${entity === 'e4168' ? 'legacy-004' : 'legacy-001'}`,
    ),
  ])
  for (const key of retiredQ2Autos) {
    expect(recorded.has(key), key).toBe(true)
    expect(autos.has(key), key).toBe(false)
  }
  for (const [key, binding] of changedQ2Autos) {
    const flow = autos.get(key)
    expect(flow, key).toBeDefined()
    expect(await hash(flow), key).toBe(binding.flowSha256)
    expect(binding.hashes, key).toHaveLength(oracle.scenarios.length)
  }
})

test('转入专门演出的自动动作逐项核旧采样与现行归属', async () => {
  expect(new Set(motionTransitions.map((row) => row.key)).size).toBe(13)
  for (const row of motionTransitions) {
    const previous = oracle.cases.find((entry) => entry.key === row.key)
    expect(row.oldOracleHashes, row.key).toHaveLength(oracle.scenarios.length)
    expect(
      row.oldOracleHashes.every((value) => /^[a-f0-9]{64}$/.test(value)),
      row.key,
    ).toBe(true)
    expect(previous?.hashes, row.key).toEqual(row.oldOracleHashes)
    const current = autos.get(row.key)
    if (row.currentFlowHash === null) expect(current, row.key).toBeUndefined()
    else expect(await hash(expectDefined(current)), row.key).toBe(row.currentFlowHash)
  }
  for (const key of [
    retiredPalaceGuideAuto,
    retiredYangzhouThiefAuto,
    retiredPondSlideAuto,
    yueruDeparture,
    ...innRescueRetiredAutos,
    ...innAmbushRetiredAutos,
    ...innDepartureRetiredAutos,
  ]) {
    expect(oracle.cases.find((row) => row.key === key)?.hashes).toHaveLength(
      oracle.scenarios.length,
    )
    expect(autos.has(key)).toBe(false)
  }
})

test('the inn ambush owns both of the aunt’s retired automatic walks', () => {
  const inn = scenes.find(({ id }) => id === 's003')
  const references = ['e59', 'e60', 'e61'].map((id) => {
    const actor = inn?.entities.find((entity) => entity.id === id)
    const flow = actor?.behaviors?.trigger?.['legacy-002']?.flow
    if (flow?.kind !== 'stages') throw new Error(`missing ambush trigger for ${id}`)
    const [call] = flow.stages[0]?.body ?? []
    if (call?.kind !== 'callScript') throw new Error(`missing shared ambush caller for ${id}`)
    return call.script
  })
  expect(new Set(references).size).toBe(1)
  const program = library[references[0] ?? '']
  if (!program) throw new Error('missing shared inn ambush')
  const target = { scene: 's003', entity: 'e56' }
  const motions = program.body
    .flatMap((command) =>
      command.kind === 'repeat'
        ? Array.from({ length: command.count }, () => command.body).flat()
        : [command],
    )
    .filter(
      (command) =>
        (command.kind === 'moveEntity' || command.kind === 'nudgeEntity') &&
        command.target.scene === target.scene &&
        command.target.entity === target.entity,
    )
  const step = (dx: number, dy: number) => ({ kind: 'nudgeEntity', target, dx, dy })
  expect(motions).toEqual([
    ...Array.from({ length: 12 }, () => step(6, -3)),
    step(8, -4),
    step(6, -3),
    step(10, -5),
    ...Array.from({ length: 4 }, () => step(-6, -3)),
    step(-8, -4),
    step(0, 16),
  ])
})

test('the Yangzhou defeat trigger stages the scene before loading the new party', async () => {
  const target = { scene: 's093', entity: 'e1759' }
  const thief = scenes
    .find(({ id }) => id === target.scene)
    ?.entities.find(({ id }) => id === target.entity)
  const page = thief?.pages?.find(({ id }) => id === thief.initialPage)
  const trigger = page?.trigger && thief?.behaviors?.trigger?.[page.trigger]
  if (!thief || !trigger) throw new Error('missing Yangzhou thief touch trigger')
  expect(Object.keys(thief.behaviors?.trigger ?? {})).toEqual(['default'])
  expect(thief.behaviors?.auto ?? {}).toEqual({})

  const trace: RuntimeCommand[] = []
  const unexpected = (): never => {
    throw new Error('unexpected host action in the Yangzhou defeat trigger')
  }
  const host: ScriptRuntimeHost = {
    execute(command) {
      if (command.kind !== 'dialog' && command.kind !== 'clearDialog') trace.push(command)
    },
    async startBattle(request) {
      trace.push({ kind: 'startBattle', ...request })
      return 'defeat'
    },
    async wait(ms) {
      trace.push({ kind: 'wait', ms })
    },
    evalCondition: unexpected,
    confirm: unexpected,
    teleportOut: unexpected,
    waitWorldTick: unexpected,
    yieldMacroTask: async () => {},
  }
  const flow = compileRuntimeScriptFlow(resolveAuthorDialogueTree(trigger.flow, actors), {
    canonicalContentDigest: digest,
    timing: 'interactive',
  })
  await new RuntimeScriptRunner(host, new AbortController().signal, shared).runFlow(flow, {
    self: target,
    cursorController: { reachSafePoint: () => 'continue' },
  })

  // The party reload can suspend the trigger, so the first returning frame needs these poses first.
  expect(trace).toEqual([
    { kind: 'setEntityTriggerActivation', target, selection: { kind: 'disabled' } },
    { kind: 'startBattle', enemyTeamId: 'team-29', fieldId: 24, boss: true },
    { kind: 'setEntityState', target: { scene: 's093', entity: 'e1758' }, state: 0 },
    { kind: 'teleportParty', pos: { col: 57, row: 8, height: 0 } },
    { kind: 'nudgeEntity', target, dx: -32, dy: -16 },
    { kind: 'setEntityFacing', target, facing: 'right' },
    { kind: 'setEntityFrame', target, frame: 0 },
    { kind: 'setParty', members: ['lin-yueru', 'li-xiaoyao'] },
    { kind: 'wait', ms: 60 },
    { kind: 'setEntityLayer', target, layer: 13 },
    { kind: 'wait', ms: 100 },
    { kind: 'setEntityFacing', target, facing: 'down' },
    { kind: 'setEntityFrame', target, frame: 12 },
    { kind: 'playSound', asset: 'sound.pal.201' },
    ...Array.from({ length: 12 }, () => [
      { kind: 'wait', ms: 100 },
      { kind: 'nudgeEntity', target, dx: -6, dy: -12 },
    ]).flat(),
    { kind: 'setEntityState', target, state: 0 },
    { kind: 'moveParty', speed: 'run', to: { col: 55, row: 8, height: 0 } },
    { kind: 'setPartyFacing', facing: 'right' },
  ])
})

test('009 keeps the pool reveal and each slide pose in one foreground step', () => {
  const scene = scenes.find(({ id }) => id === 's016')
  if (!scene) throw new Error('missing peach grove')
  expect(scene.entities.some(({ id }) => id === 'e220')).toBe(false)
  const landing = scene.entities.find(({ id }) => id === 'e213')
  const flow = landing?.behaviors?.trigger?.default?.flow
  if (flow?.kind !== 'stages') throw new Error('missing the second pool encounter')
  const body = flow.stages[0]?.body ?? []
  const landingPoses = body.slice(0, 10).map((command) => {
    if (command.kind === 'wait') return command.ms
    if (command.kind === 'setPartyFacing') return command.facing
    return command.kind
  })
  expect(landingPoses).toEqual([
    'setEntityState',
    'down',
    600,
    'right',
    100,
    'up',
    800,
    'right',
    'clearDialog',
    100,
  ])

  const timelineIndex = body.findIndex(({ kind }) => kind === 'sceneTimeline')
  const timeline = body[timelineIndex]
  if (timeline?.kind !== 'sceneTimeline') throw new Error('missing Ling’er arrival timeline')
  const target = { scene: 's016', entity: 'e219' }
  expect(body.slice(timelineIndex - 5, timelineIndex)).toEqual([
    { kind: 'clearDialog' },
    { kind: 'wait', ms: 600 },
    { kind: 'takeEntity', target },
    { kind: 'setEntityState', target, state: 2 },
    { kind: 'playSound', asset: 'sound.pal.170' },
  ])
  expect(timeline.tracks).toHaveLength(1)
  const [arrival] = timeline.tracks
  expect(arrival).toMatchObject({ id: 'linger-arrival', target })
  // L_5572–L_5579: one unmoved frame, ten full steps, one stationary beat,
  // two half steps and four quarter steps. L_5582–L_5586 advances one pose per beat.
  const stride = [0, ...Array<number>(10).fill(8), 0, 4, 4, 2, 2, 2, 2]
  const cues = Array.from({ length: 33 }, (_, beat) => {
    const dx = stride[beat] ?? 0
    const frame = beat === 0 ? 0 : (beat - 1) % 4
    return {
      atMs: beat * 100,
      body: [
        ...(beat === 0 ? [{ kind: 'setEntityFacing', facing: 'down' }] : []),
        ...(dx ? [{ kind: 'nudgeEntity', dx, dy: dx / 2 }] : []),
        ...(beat !== 1 ? [{ kind: 'setEntityFrame', frame }] : []),
      ],
    }
  })
  expect(arrival?.cues).toEqual(cues)
  expect(body[timelineIndex + 1]).toMatchObject({
    kind: 'dialog',
    cue: { rows: [{ text: 'dlg.1941' }, { text: 'dlg.1942' }] },
  })
  const lastThunder = body
    .map((command) => command.kind === 'playSound' && command.asset === 'sound.pal.107')
    .lastIndexOf(true)
  expect(lastThunder).toBeGreaterThan(timelineIndex + 1)
  expect(
    body.filter((command) => command.kind === 'releaseEntity' && command.target?.entity === 'e219'),
  ).toEqual([{ kind: 'releaseEntity', target }])
  expect(body[lastThunder + 1]).toEqual({ kind: 'releaseEntity', target })
})

// L_5582–L_5586 resumes from the held frame3 on the next exploration beat.
const pondAutoPoses = new Map([
  [
    's016/e219/auto/default',
    {
      frames: [0, 1, 2, 3, 0, 1, 2, 3],
      frameIntervalMs: 100,
      windowMs: 900,
      elapsedMs: 900,
      completes: false,
    },
  ],
  [
    's016/e219/auto/legacy-001',
    {
      frames: [4, 5, 6, 7, 8, 9, 10],
      frameIntervalMs: 200,
      windowMs: 1500,
      elapsedMs: 1400,
      completes: true,
    },
  ],
])

test('Ding Xiulan patrol rolls on the original gate and completes both legs on the world clock', async () => {
  const patrol = autos.get(dingXiulanPatrol)
  if (!patrol) throw new Error('missing Ding Xiulan patrol')
  const target = { scene: 's008', entity: 'e177' }
  // L_2039–L_2052. At L_2040 a roll of 10 jumps, while 9 advances to the walk.
  const actual = await observe(patrol, {
    seed: 1,
    environment: false,
    rolls: [10, 9, 10],
    milliseconds: 2200,
  })
  // The host logs step dispatch one world tick before each committed step.
  expect(actual.trace).toEqual([
    { at: 100, chance: 9, result: false },
    { at: 200, chance: 9, result: true },
    ...[200, 300, 400, 500].map((at) => ({
      at,
      command: { kind: 'stepEntity', target, dir: 'down' },
    })),
    ...[1000, 1100, 1200, 1300].map((at) => ({
      at,
      command: { kind: 'stepEntity', target, dir: 'up' },
    })),
    { at: 1800, command: { kind: 'setEntityFacing', target, facing: 'right' } },
    { at: 1800, command: { kind: 'setEntityFrame', target, frame: 0 } },
    { at: 2100, chance: 9, result: false },
  ])
  expect(actual.now).toBe(2200)
  expect(actual.cursor?.kind).not.toBe('completed')
})

async function verifyYueruDeparture(entry: (typeof cases)[number]) {
  const owner = scenes.find((s) => s.id === 's021')?.entities.find((e) => e.id === 'e396')
  const flow = owner?.behaviors?.trigger?.default?.flow
  if (flow?.kind !== 'stages') throw new Error('missing L_5981 revival trigger')
  expect(owner?.pages?.[0]).toMatchObject({
    trigger: 'default',
    triggerActivation: { on: 'touch', range: 3 },
  })
  const target = { scene: 's021', entity: 'e397' }
  // L_6181–6184: two opening strides then the repeated (8,-4) stride.
  // Reproduce the bounded oracle before applying L_6027's visible lifetime.
  const source = Array.from({ length: boundedAutoEffects / 2 }, (_, i) => {
    const at = i * 100
    const dx = [3, 5][i] ?? 8
    const dy = [-1, -3][i] ?? -4
    return [
      { at, command: { kind: 'nudgeEntity', target, dx, dy } },
      { at, command: { kind: 'animEntity', target } },
    ]
  }).flat()
  expect(await hash(source)).toBe(entry.expected)
  const actual = await observe(resolveAuthorDialogueTree(flow, actors), {
    ...entry,
    timing: 'interactive',
  })
  const drop = actual.trace.find(
    ({ command }) => command?.kind === 'playSound' && command.asset === 'sound.pal.014',
  )
  if (!drop) throw new Error('missing L_6022 sword drop')
  const departure = actual.trace.filter(
    ({ command }) =>
      command &&
      'target' in command &&
      command.target !== 'self' &&
      command.target?.entity === target.entity,
  )
  // L_6024 redraws the up pose. L_6026 advances all sixteen movements at
  // 10 Hz. L_6027 runs after the last animEntity and before the next draw.
  expect(departure.map(({ at, command }) => ({ at: at - drop.at, command }))).toEqual([
    { at: -100, command: { kind: 'setEntityState', target, state: 1 } },
    { at: -100, command: { kind: 'setEntityFacing', target, facing: 'left' } },
    { at: -100, command: { kind: 'setEntityFrame', target, frame: 0 } },
    { at: 0, command: { kind: 'setEntityFacing', target, facing: 'up' } },
    { at: 0, command: { kind: 'setEntityFrame', target, frame: 0 } },
    ...source.slice(0, 16 * 2).map(({ at, command }) => ({ at: at + 200, command })),
    { at: 1700, command: { kind: 'setEntityState', target, state: 0 } },
  ])
  // The 025 save retains e397 at [93,34.5] after six quarter steps.
  let x = 936,
    y = 1020
  const positions = departure.flatMap(({ at, command }) => {
    if (command?.kind !== 'nudgeEntity') return []
    x += command.dx
    y += command.dy
    return [[at - drop.at, x, y]]
  })
  expect(positions.slice(-2)).toEqual([
    [1600, 1048, 964], // last visible draw
    [1700, 1056, 960], // final committed position on the hide tick
  ])
  expect(actual.trace.some(({ chance, condition }) => chance !== undefined || condition)).toBe(
    false,
  )
}

// L_6781 and L_6846 hand the cup and the farewell to the foreground.
// Keep the old save keys accounted for, and check the effects in their new owner.
test('027 raises the cup once and completes both halves of the farewell inside the room entry', async () => {
  for (const key of jinyuanForeground) {
    expect(oracle.cases.find((row) => row.key === key)?.hashes).toHaveLength(4)
    expect(autos.has(key)).toBe(false)
  }
  const room = scenes.find((s) => s.id === 's026')
  const hook = room?.hooks?.onEnter?.variants['legacy-001']
  if (!hook) throw new Error('missing L_6781')
  const cup = { scene: 's026', entity: 'e505' }
  const guest = { scene: 's026', entity: 'e509' }
  expect(hook.flow.stages[0]?.entry?.prepare).toContainEqual({
    kind: 'setEntityState',
    target: cup,
    state: 1,
  })
  const { trace } = await observe(resolveAuthorDialogueTree(hook.flow, actors), {
    onEnter: true,
    effects: 180,
    timing: 'interactive',
    seed: 1,
    environment: false,
  })
  const drinks = trace.filter(
    ({ command: c }) =>
      c && 'target' in c && c.target !== 'self' && c.target?.entity === cup.entity,
  )
  // The host advances authored waits only. The first exchange starts at
  // 200 + 300, then three one-beat pauses separate the remaining toasts.
  expect(drinks).toEqual([
    { at: 200, command: { kind: 'setEntityFrame', target: cup, frame: 1 } },
    { at: 800, command: { kind: 'setEntityState', target: cup, state: 0 } },
  ])
  const farewell = trace.filter(
    ({ command: c }) =>
      c && 'target' in c && c.target !== 'self' && c.target?.entity === guest.entity,
  )
  const turn = (at: number, facing: string) => ({
    at,
    command: { kind: 'setEntityFacing', target: guest, facing },
  })
  const leave = (start: number, n: number) =>
    Array.from({ length: n }, (_, i) => {
      const at = start + 200 * i
      return [
        { at, command: { kind: 'nudgeEntity', target: guest, dx: -4, dy: 2 } },
        { at, command: { kind: 'animEntity', target: guest } },
      ]
    }).flat()
  // The odd-tick L_6942 walk starts one beat after activation. At the door
  // Liu faces Li (up) before speaking. Key dwell is excluded from this clock.
  expect(farewell).toEqual([
    { at: 900, command: { kind: 'setEntityState', target: guest, state: 2 } },
    turn(1100, 'down'),
    ...leave(1100, 12),
    turn(3500, 'right'),
    turn(3600, 'up'),
    turn(3900, 'right'),
    turn(4000, 'down'),
    ...leave(4200, 4),
    { at: 4900, command: { kind: 'setEntityState', target: guest, state: 0 } },
  ])
  expect(trace.filter((row) => row.at === 3600)).toEqual([
    turn(3600, 'up'),
    {
      at: 3600,
      command: {
        kind: 'dialog',
        cue: {
          speaker: 'spk.刘晋元',
          portrait: { asset: 'portrait.pal.040', side: 'left' },
          rows: [{ text: 'dlg.2493' }],
          slot: 'top',
        },
      },
    },
    { at: 3600, command: { kind: 'clearDialog' } },
  ])
  expect(trace.filter((row) => row.command?.kind === 'nudgeParty')).toEqual(
    Array.from({ length: 12 }, (_, i) => ({
      at: 1400 + 100 * i,
      command: { kind: 'nudgeParty', dx: 4, dy: 2 },
    })),
  )
})

type AutoCase = (typeof cases)[number]

// L_7267 and L_7284 hold eight and four beats. The following slow
// stride waits for the eligible world parity, adding one beat to each hold.
async function verifyCityPatrol(entry: AutoCase, flow: RuntimeScriptFlow) {
  const previous = structuredClone(flow)
  const loop = previous.stages[0]?.body[0]
  if (loop?.kind !== 'loop') throw new Error(entry.key)
  const first = loop.body[0]
  if (first?.kind !== 'moveEntity') throw new Error(entry.key)
  const father = entry.key === 's022/e410/auto/default'
  const original = father ? 520 : 360
  const pause = father ? 900 : 500
  expect(loop.body[1]).toEqual({ kind: 'wait', ms: pause })
  loop.body[1] = { kind: 'wait', ms: original }
  const old = await observe(previous, entry)
  expect(old.hash).toBe(entry.expected)
  let shift = 0
  const expected = old.trace.map((row) => {
    const at = row.at + shift
    const command = row.command
    if (
      command?.kind === 'moveEntity' &&
      command.to.col === first.to.col &&
      command.to.row === first.to.row
    )
      shift += pause - original
    return { ...row, at }
  })
  // Keep every original effect even when the new stops cross the host's 30 s limit.
  const actual = await observe(flow, { ...entry, milliseconds: 30_000 + shift })
  expect(actual.trace).toEqual(expected)
}

// L_36477–36489. The migrated script repeated one pose on each taken
// branch. Game jumps immediately and repeats the entire idle or bark cycle.
function cityDogTrace(seed: number, migrated: boolean) {
  const target = { scene: 's023', entity: 'e460' }
  const rows: unknown[] = []
  let at = 0
  let effects = 0
  let random = seed
  const emit = (command: RuntimeCommand, ms: number) => {
    if (effects >= boundedAutoEffects) return
    rows.push({ at, command })
    effects++
    at += ms
  }
  const roll = (chance: number) => {
    if (effects >= boundedAutoEffects) return false
    random ^= random << 13
    random ^= random >>> 17
    random ^= random << 5
    const result = ((random >>> 0) / 2 ** 32) * 100 < chance
    rows.push({ at, chance, result })
    return result
  }
  const pose = (frame: number, ms: number) => emit({ frame, kind: 'setEntityFrame', target }, ms)
  const bark = (tail: number) => {
    pose(0, 100)
    for (const ms of [100, 100, tail]) emit({ kind: 'animEntity', target }, ms)
  }
  if (migrated) {
    pose(0, 140)
    pose(1, 140)
    if (roll(69)) pose(0, 100)
    at += 100
    bark(140)
  }
  while (effects < boundedAutoEffects) {
    if (migrated) {
      if (roll(51)) bark(100)
    } else {
      do {
        pose(0, 200)
        pose(1, 200)
      } while (roll(69))
      at += 100
      do {
        bark(200)
      } while (roll(51))
    }
    at += 100
    emit(
      {
        kind: 'setEntityTriggerActivation',
        target,
        selection: { kind: 'use', value: { on: 'touch', range: 3 } },
      },
      100,
    )
    if (migrated) pose(0, 140)
  }
  return rows
}

// L_7101–7236 on the bounded host. A movement slot costs one beat.
// 0x006c writes the offset and advances the gait in the *same* beat.
// Retain the historical trace hash, including the migrated split animation,
// then check both flights and the first step of the next circuit.
function porterTrip(entry: AutoCase, historical: boolean) {
  const target = { scene: 's025', entity: 'e480' }
  const rows: unknown[] = []
  const rolls: number[] = []
  let at = 0
  let effects = 0
  const emit = (command: RuntimeCommand, ms: number) => {
    if (!historical || effects < boundedAutoEffects) rows.push({ at, command })
    effects++
    at += ms
  }
  const pause = (chance: number) => {
    // Both original seeds hit both legacy gates. A hit consumed the
    // roll but skipped the backward jump. Exercise real retries now.
    const retries = historical ? 1 : Number(entry.environment) + (entry.seed === 1 ? 0 : 2)
    for (let i = 0; i < retries; i++) {
      rolls.push(chance)
      rows.push({ at, chance, result: true })
      if (!historical) at += 100
    }
    if (!historical) {
      rolls.push(chance + 1)
      rows.push({ at, chance, result: false })
    }
  }
  const walk = (col: number, row: number, wait = 100) =>
    emit({ kind: 'moveEntity', speed: 'slow', to: { col, height: 0, row }, target }, 100 + wait)
  const turn = (facing: 'down' | 'left', wait: number) => {
    emit({ facing, kind: 'setEntityFacing', target }, historical ? 100 : 0)
    emit({ frame: 0, kind: 'setEntityFrame', target }, wait)
  }
  const stairs = (down: boolean) => {
    for (let i = 0; i < 24; i++) {
      const dx = (down ? 1 : -1) * (i % 2 === 0 ? 5 : 3)
      emit({ dx, dy: dx, kind: 'nudgeEntity', target }, historical ? 100 : 0)
      // L_7155/7156 are consecutive. L_7226 is an empty beat.
      const tail = down && i >= 22
      const rest = tail ? (23 - i) * 100 : i === 23 ? 100 : 200
      emit({ kind: 'animEntity', target }, historical ? (tail ? 100 : 140) : rest)
    }
  }
  const first = () => {
    at += historical ? 40 : 100
    pause(91)
    at += 100
    walk(65, 5, historical ? 140 : 200)
  }
  first()
  turn('down', historical ? 480 : 700)
  walk(56, 5)
  walk(56, 9)
  walk(59, 9, historical ? 140 : 200)
  stairs(true)
  walk(72, 12)
  walk(72, 9)
  walk(77, 9)
  walk(77, 12, historical ? 140 : 200)
  pause(97)
  at += historical ? 360 : 400
  walk(78, 12)
  walk(78, 10)
  walk(72, 10)
  walk(72, 18)
  walk(69, 18)
  walk(69, 24)
  walk(62, 24)
  walk(62, 30)
  turn('left', historical ? 320 : 300)
  walk(69, 30)
  walk(69, 12)
  walk(68, 12)
  walk(67, 12, historical ? 140 : 200)
  stairs(false)
  walk(53, 9)
  walk(53, 24, 600)
  walk(54, 24, 1200)
  walk(54, 11)
  walk(56, 11)
  walk(56, 5)
  walk(77, 5, 200)
  if (!historical) first()
  return { rows, rolls, effects }
}

// L_7253/7257: the old branch consumed a roll but did not loop.
async function verifyShopWalk(entry: AutoCase, flow: RuntimeScriptFlow) {
  const previous = structuredClone(flow)
  const root = previous.stages[0]?.body[0]
  if (root?.kind !== 'loop') throw new Error(entry.key)
  const expected = [97, 97]
  const gates = []
  for (const [i, cmd] of root.body.entries()) {
    if (cmd.kind !== 'loop') continue
    if (cmd.mode !== 'while' || cmd.cond.kind !== 'chance') throw new Error(entry.key)
    expect(cmd.body).toEqual([{ kind: 'wait', ms: 100 }])
    gates.push(cmd.cond.percent)
    root.body[i] = { kind: 'branch', cond: cmd.cond, then: [] }
  }
  expect(gates).toEqual(expected)
  const old = await observe(previous, entry)
  expect(old.hash).toBe(entry.expected)
  const rolls: number[] = []
  const expanded = []
  let shift = 0
  for (const row of old.trace) {
    if (row.chance === undefined) {
      expanded.push({ ...row, at: row.at + shift })
      continue
    }
    const repeats = Number(entry.environment) + Number(row.result)
    for (let i = 0; i < repeats; i++) {
      rolls.push(row.chance)
      expanded.push({ at: row.at + shift, chance: row.chance, result: true })
      shift += 100
    }
    rolls.push(row.chance + 1)
    expanded.push({ at: row.at + shift, chance: row.chance, result: false })
  }
  const actual = await observe(flow, { ...entry, rolls, milliseconds: 30_000 + shift })
  expect(actual.trace).toEqual(expanded)
}

const streetAutos = new Set([
  's022/e408/auto/default',
  's022/e409/auto/default',
  's023/e425/auto/default',
  's023/e427/auto/default',
  's023/e434/auto/default',
  's025/e482/auto/default',
  's028/e524/auto/default',
])

// Expected world beats from SSS. The stub advances a movement slot on
// dispatch, whereas a turn or a frame write does not consume that slot.
async function verifyStreetAuto(entry: AutoCase, flow: RuntimeScriptFlow) {
  const [scene, entity] = entry.key.split('/')
  const target = { scene, entity }
  const rows: unknown[] = []
  const rolls: number[] = []
  let at = 0,
    effects = 0
  const emit = (command: Record<string, unknown>) => {
    if (at >= 30_000 || effects >= boundedAutoEffects) return
    rows.push({ at, command: { ...command, target } })
    effects++
  }
  const draw = (chance: number, result: boolean) => {
    if (at >= 30_000 || effects >= boundedAutoEffects) return
    rolls.push(chance + Number(!result))
    rows.push({ at, chance, result })
  }
  const pause = (chance: number) => {
    for (let j = 0; j < entry.seed; j++) {
      draw(chance, true)
      at += 100
    }
    draw(chance, false)
  }
  const frame = (value: number) => emit({ kind: 'setEntityFrame', frame: value })
  const turn = (facing: string) => {
    emit({ kind: 'setEntityFacing', facing })
    frame(0)
  }
  const walk = (dir: string, count: number, spacing = 100) => {
    for (let i = 0; i < count; i++) {
      emit({ kind: 'stepEntity', dir })
      at += spacing
    }
  }
  while (at < 30_000 && effects < boundedAutoEffects) {
    switch (entity) {
      case 'e408': {
        // L_36058–36122, two random stops, four quarter steps per tile.
        const three = (d: string) => {
          for (const delay of [100, 100, 200]) {
            walk(d, 4)
            at += delay
          }
        }
        emit({ kind: 'animEntity' })
        at += 140
        three('right')
        walk('down', 4)
        at += 100
        walk('down', 4)
        at += 100
        pause(81)
        at += 100
        walk('left', 4)
        at += 100
        walk('left', 4)
        walk('down', 4)
        at += 100
        pause(81)
        at += 100
        three('up')
        walk('left', 4)
        at += 100
        break
      }
      case 'e425':
        // L_7030 commits the eighth step, L_7035 turns five beats later.
        walk('down', 3, 200)
        walk('down', 4, 300)
        walk('down', 1)
        at += 500
        turn('right')
        draw(49, entry.environment)
        if (entry.environment) {
          at += 200
          pause(99)
          at += 100
        }
        walk('up', 2, 300)
        // L_7061 moves, L_7062 advances the cursor, L_7063 turns.
        // The movement stub has already consumed the first 100 ms.
        walk('up', 9, 200)
        walk('up', 1, 300)
        turn('left')
        at += 100
        walk('down', 4, 200)
        break
      case 'e482':
        // At L_35711 the taken arm immediately executes L_35715.
        frame(0)
        at += 100
        pause(96)
        at += 100
        draw(51, entry.environment)
        if (entry.environment) {
          frame(2)
          at += 800
          frame(3)
          at += 1700
          frame(2)
          at += 700
          frame(0)
          at += 600
        } else at += 100
        frame(1)
        at += 1100
        break
      case 'e524':
        // L_7329–7333, before the approach transfers control to the trigger.
        frame(0)
        at += 300
        frame(1)
        at += 300
        break
      default:
        // L_36124/36132, same delays and a different second heading.
        at += 100
        pause(96)
        at += 100
        turn('up')
        at += 200
        pause(93)
        at += 100
        turn(entity === 'e409' ? 'left' : 'right')
        at += 200
    }
  }
  const actual = await observe(flow, { ...entry, rolls })
  expect(actual.trace).toEqual(rows)
}

// L_7039 starts midway through the street circuit. A bounded prefix alone
// would also accept a bystander who walks north forever after the prediction.
async function verifyFortuneReturn(entry: AutoCase, flow: RuntimeScriptFlow) {
  const target = { scene: 's023', entity: 'e425' }
  const step = (at: number, dir: string) => ({ at, command: { kind: 'stepEntity', target, dir } })
  const expected = [
    step(0, 'up'),
    step(300, 'up'),
    ...Array.from({ length: 10 }, (_, i) => step(600 + i * 200, 'up')),
    { at: 2700, command: { kind: 'setEntityFacing', target, facing: 'left' } },
    { at: 2700, command: { kind: 'setEntityFrame', target, frame: 0 } },
    ...Array.from({ length: 4 }, (_, i) => step(2800 + i * 200, 'down')),
    {
      at: 3600,
      command: {
        kind: 'selectEntityBehavior',
        target,
        channel: 'auto',
        selection: { kind: 'use', value: 'default' },
      },
    },
  ]
  // This host runs one flow and has no owner coordinator. Stop on the
  // actual binding write, then resolve its target for the random patrol.
  const actual = await observe(flow, { ...entry, effects: expected.length })
  expect(actual.trace).toEqual(expected)
  expect(actual.now).toBe(3600)
  const change = actual.trace.at(-1)?.command
  if (change?.kind !== 'selectEntityBehavior' || change.selection.kind !== 'use')
    throw new Error('missing patrol activation')
  const resumed = autos.get(
    `${change.target.scene}/${change.target.entity}/${change.channel}/${change.selection.value}`,
  )
  if (!resumed) throw new Error('missing return to the street circuit')
  // Both random arms and their repeat counts are governed by the resumed route.
  await verifyStreetAuto(entry, resumed)
}

test.each(
  cases,
)('preserves bounded auto effects, RNG and time: $key seed=$seed env=$environment', async (entry) => {
  if (entry.key === yueruDeparture) return verifyYueruDeparture(entry)
  const flow = autos.get(entry.key)
  if (!flow || !entry.expected) throw new Error(`missing oracle case ${entry.key}`)

  const departure = suzhouDepartures.get(entry.key)
  if (departure) {
    const original = structuredClone(flow)
    const stage = original.stages[0]
    if (!stage) throw new Error(entry.key)
    stage.body = historicalDeparture(stage.body, departure.sourceWaits)
    const before = await observe(original, entry)
    expect(before.hash).toBe(entry.expected)
    expect(before.trace).toHaveLength(departure.dispatch.length)
    const current = await observe(flow, entry)
    expect(current.trace).toEqual(
      before.trace.map((row, i) => ({ ...row, at: departure.dispatch[i] })),
    )
    expect(current.now).toBe(departure.dispatch.at(-1))
    expect(current.cursor?.kind).toBe('completed')
    return
  }
  if (entry.key === 's022/e410/auto/default' || entry.key === 's022/e411/auto/default')
    return verifyCityPatrol(entry, flow)
  if (entry.key === 's023/e460/auto/default') {
    expect(await hash(cityDogTrace(entry.seed, true))).toBe(entry.expected)
    const actual = await observe(flow, entry)
    expect(actual.trace).toEqual(cityDogTrace(entry.seed, false))
    return
  }
  if (entry.key === 's023/e425/auto/legacy-001') return verifyFortuneReturn(entry, flow)
  if (streetAutos.has(entry.key)) return verifyStreetAuto(entry, flow)
  if (entry.key === 's025/e480/auto/default') {
    expect(await hash(porterTrip(entry, true).rows)).toBe(entry.expected)
    const { rows, effects, rolls } = porterTrip(entry, false)
    const actual = await observe(flow, { ...entry, effects, rolls })
    expect(actual.trace).toEqual(rows)
    return
  }
  if (entry.key === 's023/e429/auto/default') return verifyShopWalk(entry, flow)
  const openingWait = suzhouArrivalAutos.has(entry.key) ? 100 : 0
  if (openingWait) {
    // At Suzhou the first free frame precedes L_7316 and L_7335.
    expect(flow.stages[0]?.body[0]).toEqual({ kind: 'wait', ms: openingWait })
    const actual = await observe(flow, { ...entry, milliseconds: 30_000 + openingWait })
    expect(actual.trace[0]?.at).toBe(openingWait)
    expect(await hash(actual.trace.map((row) => ({ ...row, at: row.at - openingWait })))).toBe(
      entry.expected,
    )
    return
  }
  if (entry.key === rowerContinuationAuto) {
    const target = { scene: 's005', entity: 'e117' }
    // 006 and 019 leave the jetty at L_36154. Nine unanimated strides precede the old cycle.
    const remaining = Array.from({ length: 9 }, (_, index) => ({
      at: index * 100,
      command: { kind: 'nudgeEntity', target, dx: 4, dy: -2 },
    }))
    const resumeMs = remaining.length * 100
    const actual = await observe(flow, {
      ...entry,
      effects: boundedAutoEffects + remaining.length,
      milliseconds: 30_000 + resumeMs,
    })
    expect(actual.trace.slice(0, remaining.length)).toEqual(remaining)
    const originalCycle = actual.trace.slice(remaining.length).map((row) => ({
      ...row,
      at: row.at - resumeMs,
    }))
    expect(await hash(originalCycle)).toBe(entry.expected)
    return
  }
  const lake = openingLakeAutos.get(entry.key)
  if (lake) {
    const actual = await observe(flow, entry)
    const committed = actual.trace.map(({ at, command, chance, result }) => {
      if (!command) return [at, 'chance', chance, result]
      if (!('target' in command)) throw new Error(`unexpected lake command ${command.kind}`)
      expect(command.target).toEqual({ scene: 's019', entity: lake.entity })
      switch (command.kind) {
        // The host logs dispatch before advancing its 100ms motion slot. Original SSS logs the committed step.
        case 'stepEntity':
          return [at + 100, command.kind, command.dir]
        case 'nudgeEntity':
          return [at, command.kind, command.dx, command.dy]
        case 'animEntity':
          return [at, command.kind]
        case 'setEntityFacing':
          return [at, command.kind, command.facing]
        case 'setEntityFrame':
          return [at, command.kind, command.frame]
        default:
          throw new Error(`unexpected lake command ${command.kind}`)
      }
    })
    const scenario = oracle.openingLake.seeds.indexOf(entry.seed)
    expect(scenario).toBeGreaterThanOrEqual(0)
    expect(await hash(committed)).toBe(lake.program.scenarioHashes[scenario])
    return
  }
  const pose = pondAutoPoses.get(entry.key)
  const actual = await observe(flow, { ...entry, ...(pose ? { milliseconds: pose.windowMs } : {}) })
  if (entry.key === 's004/e83/auto/legacy-002') {
    const target = { scene: 's004', entity: 'e83' }
    const settled = { col: 140, row: 44, height: 0 }
    const face = { kind: 'setEntityFacing', target, facing: 'right' }
    const still = { kind: 'setEntityFrame', target, frame: 0 }
    // L_888–L_890: face right, stop on the last half-step, then reach the L_890 destination.
    expect(actual.trace.slice(0, 4)).toEqual([
      { at: 200, command: face },
      { at: 200, command: still },
      {
        at: 300,
        command: {
          kind: 'moveEntity',
          target,
          to: { col: 139.5, row: 43.5, height: 0 },
          speed: 'slow',
        },
      },
      { at: 500, command: { kind: 'moveEntity', target, to: settled, speed: 'fast' } },
    ])
    // Rebuild the old three-effect lead-in to verify the entire unchanged tail against its oracle.
    const previousTrace = [
      { at: 100, command: face },
      { at: 100, command: still },
      { at: 100, command: { kind: 'moveEntity', target, to: settled, speed: 'slow' } },
      ...actual.trace.slice(4).map((row) => ({ ...row, at: row.at - 400 })),
    ]
    expect(await hash(previousTrace)).toBe(entry.expected)
    expect(actual.cursor?.kind).toBe('completed')
    return
  }
  if (entry.key === 's020/e342/auto/legacy-001') {
    // PAL 4949–4950 advance the position and pose together on each 100 ms world tick.
    const target = { scene: 's020', entity: 'e342' }
    const expected = Array.from({ length: 45 }, (_, index) => {
      const at = (index + 1) * 100
      return [
        { at, command: { kind: 'nudgeEntity', target, dx: 12, dy: -6 } },
        { at, command: { kind: 'animEntity', target } },
      ]
    }).flat()
    expect(actual.trace).toEqual(expected)
    expect(actual.now).toBe(4500)
    expect(actual.cursor?.kind).not.toBe('completed')
    return
  }
  if (!pose) {
    expect(actual.hash).toBe(entry.expected)
    return
  }

  const target = { scene: 's016', entity: 'e219' }
  const expected = [
    { at: 0, command: { kind: 'setEntityFacing', target, facing: 'down' } },
    ...pose.frames.map((frame, index) => ({
      at: 100 + index * pose.frameIntervalMs,
      command: { kind: 'setEntityFrame', target, frame },
    })),
  ]
  expect(actual.trace).toEqual(expected)
  expect(actual.now).toBe(pose.elapsedMs)
  expect(actual.cursor?.kind === 'completed').toBe(pose.completes)
})

// SSS 38641–38656, PAL_RunAutoScript and the original 10 fps world clock.
// An authored branch can run immediately; the source only advances free of
// charge on a nonzero jump, so compare both draw and sound clocks.
function sourceDuetTrace(seed: number): Record<string, unknown>[] {
  const opcodes = [
    [9, 8],
    [71, 66],
    [6, 60, 38648],
    [9, 6],
    [6, 20],
    [71, 66],
    [9, 8],
    [6, 8],
    [6, 33, 38641],
    [9, 20],
    [71, 73],
    [9, 20],
    [6, 70, 38641],
    [71, 73],
    [6, 2],
    [2, 38641],
  ] as const
  const trace: Record<string, unknown>[] = []
  let ip = 38641
  let at = 0
  let effects = 0
  let random = seed
  while (at < 180_000 && effects < 180) {
    const row = opcodes[ip - 38641]
    if (!row) throw new Error(`unexpected source entry ${ip}`)
    const [opcode, operand] = row
    if (opcode === 6) {
      random ^= random << 13
      random ^= random >>> 17
      random ^= random << 5
      const roll = 1 + Math.floor(((random >>> 0) / 2 ** 32) * 100)
      const result = roll < operand
      trace.push({ at, chance: operand - 1, result })
      if (result) ip++
      else if (row[2]) {
        ip = row[2]
        continue
      }
    } else if (opcode === 9) {
      at += operand * 100
      ip++
      continue
    } else if (opcode === 71) {
      trace.push({
        at,
        command: { kind: 'playSound', asset: `sound.pal.${String(operand).padStart(3, '0')}` },
      })
      effects++
      ip++
    } else {
      ip = operand
    }
    at += 100
  }
  return trace
}

test.each([
  ...ambientOracle.cases,
  { key: 's007/e173/auto/default', seed: 4, environment: false, expected: '' },
])('preserves long sound sequences and RNG: $key seed=$seed', async (entry) => {
  const flow = autos.get(entry.key)
  if (!flow) throw new Error(entry.key)
  const actual = await observe(flow, { ...entry, effects: 180, milliseconds: 180000 })
  if (duetCallers.includes(entry.key)) expect(actual.trace).toEqual(sourceDuetTrace(entry.seed))
  else expect(actual.hash).toBe(entry.expected)
})

test.each([
  {
    caller: duetCallers[0],
    label: '60 and 33 jump without an extra frame',
    rolls: [60, 7, 33],
    cues: [
      [800, 66],
      [1800, 66],
    ],
  },
  {
    caller: duetCallers[0],
    label: '59 plays the second 66, after a failed 20',
    rolls: [59, 20, 19],
    cues: [
      [800, 66],
      [1800, 66],
    ],
  },
  {
    caller: duetCallers[0],
    label: '8 retries and 7 reaches the 73 branch',
    rolls: [60, 8, 7, 32],
    cues: [
      [800, 66],
      [3200, 73],
    ],
  },
  {
    caller: duetCallers[0],
    label: '70 restarts instead of replaying 73',
    rolls: [60, 7, 32, 70],
    cues: [
      [800, 66],
      [3100, 73],
      [6000, 66],
    ],
  },
  {
    caller: duetCallers[1],
    label: '69 plays a second 73',
    rolls: [60, 7, 32, 69],
    cues: [
      [800, 66],
      [3100, 73],
      [5300, 73],
    ],
  },
  {
    caller: duetCallers[1],
    label: '2 retries without replaying the sound',
    rolls: [60, 7, 32, 69, 2, 100, 1],
    cues: [
      [800, 66],
      [3100, 73],
      [5300, 73],
      [6600, 66],
    ],
  },
  {
    caller: duetCallers[1],
    label: '1 succeeds and reset consumes its own tick',
    rolls: [60, 7, 32, 69, 1],
    cues: [
      [800, 66],
      [3100, 73],
      [5300, 73],
      [6400, 66],
    ],
  },
  {
    caller: duetCallers[1],
    label: 'a second 66 keeps the entire next wait',
    rolls: [59, 20, 19, 8, 7, 32],
    cues: [
      [800, 66],
      [1800, 66],
      [5000, 73],
    ],
  },
])('PAL ambient source boundary: $label', async ({ caller, rolls, cues }) => {
  const flow = autos.get(caller ?? '')
  if (!flow) throw new Error(`missing ambient caller ${caller}`)
  const actual = await observe(flow, {
    seed: 1,
    environment: false,
    effects: cues.length,
    milliseconds: 10_000,
    rolls,
  })
  expect(actual.trace.filter(({ command }) => command)).toEqual(
    cues.map(([at, asset]) => ({
      at,
      command: { kind: 'playSound', asset: `sound.pal.${String(asset).padStart(3, '0')}` },
    })),
  )
})

test.each(
  ledger.primarySource.s231.firstMovement,
)('altar departure $entity observes the source wait before its first foreground step', (row) => {
  const body = scenes.find(({ id }) => id === 's231')?.hooks?.onEnter?.variants.default?.flow
    .stages[0]?.body
  const start = body?.findIndex(
    (command) => command.kind === 'sceneTimeline' && command.label === '地魔兽出土与祭坛疏散',
  )
  if (body === undefined || start === undefined || start < 0)
    throw new Error('missing altar retreat')
  const timeline = body[start]
  if (timeline?.kind !== 'sceneTimeline') throw new Error('missing first retreat timeline')
  const actor = timeline.tracks.find((track) => track.target?.entity === row.entity)
  const firstStep = actor?.cues.find((cue) =>
    cue.body.some((command) => command.kind === 'nudgeEntity'),
  )
  // Original activation and the first advancing world beat are consecutive 100 ms ticks.
  expect(row.firstMovementMilliseconds).toBe(row.ticksBeforeMove * 100)
  expect(firstStep?.atMs).toBe(row.firstMovementMilliseconds + 100)
  expect(firstStep?.body.map((command) => command.kind)).toEqual([
    'setEntityFacing',
    'nudgeEntity',
    'animEntity',
  ])
  expect(
    body
      .slice(0, start)
      .some(
        (command) =>
          command.kind === 'selectEntityBehavior' &&
          command.target.entity === row.entity &&
          command.channel === 'auto' &&
          command.selection.kind === 'disabled',
      ),
  ).toBe(true)
})

test.each([
  ['s021/e405/auto/legacy-001', 140],
  ['s273/e4723/auto/c8-3278127a7af6', 320],
  ['s273/e4726/auto/c8-119ab4af0281', 320],
  ['s273/e4727/auto/c8-0c47a1f79fad', 320],
  ['s273/e4728/auto/c8-900c5edf30b3', 320],
] as const)('source-defined departure %s starts at its beginning and performs %i increments', async (key, count) => {
  const flow = autos.get(key)
  if (!flow) throw new Error(key)
  const result = await observe(flow, {
    seed: 1,
    environment: false,
    effects: 1000,
    milliseconds: 100000,
  })
  const nudges = result.trace.filter(
    (event) =>
      typeof event.command === 'object' &&
      event.command !== null &&
      'kind' in event.command &&
      event.command.kind === 'nudgeEntity',
  )
  expect(nudges).toHaveLength(count)
  const hide = result.trace.find(
    (event) =>
      event.command &&
      typeof event.command === 'object' &&
      'kind' in event.command &&
      event.command.kind === 'setEntityState',
  )
  expect(hide?.at).toBe(key.startsWith('s021') ? 14100 : 32100)
  expect(result.now).toBe(hide?.at)
  expect(result.cursor).toEqual({ kind: 'completed' })
})

test.each([
  's250/e4409',
  's252/e4440',
])('%s has four complete reaction cycles before restoring touch and pursuit', async (address) => {
  const flow = autos.get(`${address}/auto/legacy-001`)
  if (!flow) throw new Error(address)
  const result = await observe(flow, {
    seed: 1,
    environment: false,
    effects: 100,
    milliseconds: 20000,
  })
  const effects = result.trace.flatMap((event) => {
    if (!event.command || typeof event.command !== 'object' || !('kind' in event.command)) return []
    return [{ at: event.at, command: event.command }]
  })
  expect(effects.filter((event) => event.command.kind === 'nudgeEntity')).toHaveLength(32)
  expect(effects.find((event) => event.command.kind === 'setEntityTriggerActivation')?.at).toBe(
    9200,
  )
  expect(effects.at(-1)?.at).toBe(9300)
  expect(effects.at(-1)?.command).toMatchObject({
    kind: 'selectEntityBehavior',
    selection: {
      kind: 'use',
      value: address.startsWith('s252') ? 'post-collision-pursuit' : 'default',
    },
  })
})

test('water maze preserves the distinct slow initial and faster post-collision pursuit', async () => {
  for (const [behavior, speed] of [
    ['default', 2],
    ['post-collision-pursuit', 4],
  ] as const) {
    const flow = autos.get(`s252/e4440/auto/${behavior}`)
    if (!flow) throw new Error(behavior)
    const result = await observe(flow, { seed: 1, environment: false, effects: 1 })
    expect(result.trace[0]?.command).toMatchObject({ kind: 'chasePlayer', speed })
  }
})
