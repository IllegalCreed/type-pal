import { validateSceneIndex } from '@type-pal/content'
import { expect, test } from 'vitest'
import indexJson from '../../../projects/pal/content/scenes/index.json' with { type: 'json' }
import manifestJson from '../../../projects/pal/manifest.json' with { type: 'json' }
import { hash } from './__tests__/pal-auto-trace.js'
import author from './__tests__/pal-scene-revisions.json' with { type: 'json' }
import { palAuthorScenes as scenes } from './pal-scene-fixture.js'
import ledger from './pal-unified-steps-acceptance-ledger.json' with { type: 'json' }
import oracle from './pal-unified-steps-auto-oracle.json' with { type: 'json' }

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
  ['s041/e671', '蛇妖男'],
  ['s041/e679', '隐龙窟东南守敌'],
  ['s041/e682', '洞壁流水'],
  ['s047/e758', '隐龙窟后洞出口'],
  ['s047/e760', '妖狐女'],
  ['s047/e761', '奉茶少女'],
  ['s047/e762', '不知内情的少女'],
  ['s047/e763', '求援的少女'],
  ['s047/e764', '惊慌求饶的少女'],
  ['s047/e765', '黑水镇少女'],
  ['s047/e766', '催促离开的少女'],
  ['s047/e767', '附近村镇的少女'],
  ['s047/e768', '小玉'],
  ['s047/e769', '晓慧'],
  ['s047/e770', '门廊逃跑的少女'],
  ['s047/e771', '两次逃开的少女'],
  ['s047/e772', '受惊尖叫的少女'],
  ['s047/e773', '询问来客的少女'],
  ['s048/e789', '通往白河村的山道出口'],
  ['s048/e790', '右后方的获救少女'],
  ['s048/e791', '右前方的获救少女'],
  ['s048/e792', '后排中间的获救少女'],
  ['s048/e793', '左前方的获救少女'],
  ['s048/e794', '左侧的获救少女'],
  ['s048/e795', '老农夫'],
  ['s048/e796', '林中野鹿'],
  ['s049/e801', '白河村西桥出口'],
  ['s049/e802', '韩家院门'],
  ['s052/e885', '韩家堂屋入口'],
  ['s052/e897', '阿宝（煎药童子）'],
  ['s049/e800', '白河村西口（山林）'],
  ['s049/e803', '渔家入口'],
  ['s049/e819', '河中游动的鲤鱼'],
  ['s049/e830', '河岸钓点'],
  ['s049/e831', '村外追逐者'],
  ['s051/e870', '渔家出口'],
  ['s051/e876', '出借钓竿的村民'],
  ['s051/e877', '村民的钓竿'],
  ['s052/e884', '韩家院门（回村）'],
  ['s052/e886', '银杏树'],
  ['s052/e887', '林月如（带药回院）'],
  ['s053/e903', '韩家堂屋出口'],
  ['s053/e904', '赵灵儿（卧病在床）'],
  ['s053/e905', '韩医仙'],
  ['s053/e908', '韩梦慈（韩家屋内）'],
  ['s053/e909', '江少云（韩家屋内）'],
  ['s054/e926', '岔路西北口'],
  ['s054/e927', '山道老虎'],
  ['s054/e928', '蜂群与蛹'],
  ['s054/e929', '岔路蜜蜂'],
  ['s054/e930', '北路僵尸'],
  ['s056/e938', '智泽（山门）'],
  ['s056/e939', '山道上念佛的和尚'],
  ['s056/e940', '寺内念佛声'],
])

type Scene = (typeof scenes)[number]
const revisions = new Map(Object.entries(author.nonScript))
const q2SceneMetadata = new Map(Object.entries(oracle.q2.nonScript))
const sourceHashes = new Map(Object.entries(ledger.nonScriptSceneHashes))

test('the PAL index resolves all 294 scene addresses and each revision belongs to one baseline', () => {
  const ids = scenes.map(({ id }) => id)
  expect(ids).toHaveLength(294)
  expect(validateSceneIndex(indexJson).scenes.map(({ id, path }) => ({ id, path }))).toEqual(
    ids.map((id) => ({ id, path: `content/scenes/${id}.json` })),
  )
  expect([...sourceHashes.keys()].sort()).toEqual(ids)
  expect(new Set([...q2SceneMetadata.keys(), ...revisions.keys()]).size).toBe(
    q2SceneMetadata.size + revisions.size,
  )
  for (const id of [...q2SceneMetadata.keys(), ...revisions.keys()])
    expect(sourceHashes.has(id), id).toBe(true)
})
test('hostile victory transitions inherit the project fade and preserve teams and durations', async () => {
  const victoryFades: string[] = []
  expect(manifestJson.hostileVictoryTransition).toBe('fade')
  for (const scene of scenes) {
    for (const entity of scene.entities) {
      const address = `${scene.id}/${entity.id}`
      const hostile = entity.hostile
      if (hostile) {
        expect(hostile, address).not.toHaveProperty('victoryTransition')
        expect(hostile.onVictory.kind, address).toBe('hide')
        if (hostile.onVictory.kind !== 'hide') throw new Error(address)
        victoryFades.push(`${address}|${hostile.enemyTeamId}|${hostile.onVictory.ticks}`)
      }
    }
  }
  // Original event-object trigger joins the team and hide ticks in victory tails 41127/41176/41180.
  expect(victoryFades).toHaveLength(828)
  expect(await hash(victoryFades.sort())).toBe(
    '4da469bc35d56490f65813f71f8741b6e53405a2b80eb9aa3a786452f019f451',
  )
})

// Event-object auto labels L41105 and L41114 independently identify the
// periodic chasers. Verify every cadence before projecting the old metadata.
const periodicChases = new Map<string, number>()
function registerChases(moveTicks: number, groups: Record<string, number[]>) {
  for (const [scene, ids] of Object.entries(groups))
    for (const id of ids) periodicChases.set(`${scene}/e${id}`, moveTicks)
}
registerChases(4, {
  s054: [927],
  s060: [1148, 1150, 1152, 1159, 1160, 1161, 1165],
  s061: [1183],
  s063: [1207, 1209, 1211, 1216, 1217],
  s065: [1307, 1312, 1315, 1319, 1321],
  s139: [2348, 2354],
  s147: [2412, 2418, 2420],
  s154: [2498, 2505, 2510],
  s156: [2568],
  s165: [2712, 2717, 2722],
  s166: [2742, 2747, 2752, 2753],
  s167: [2776, 2780, 2783, 2786, 2788, 2792, 2795],
  s168: [2808, 2813],
  s201: [3363, 3365, 3366, 3369, 3370, 3372, 3374, 3376, 3377, 3379, 3380, 3381],
  s212: [3587, 3588, 3589, 3590, 3591, 3593, 3596, 3597, 3599, 3600, 3601, 3602, 3604, 3605],
})
registerChases(2, {
  s180: [2964, 2967],
  s189: [3166, 3168, 3176, 3183],
})

function historicalEntity(
  scene: Scene,
  { behaviors: _behaviors, ...entity }: Scene['entities'][number],
): typeof entity {
  const address = `${scene.id}/${entity.id}`
  const moveTicks = periodicChases.get(address)
  if (moveTicks !== undefined) {
    const hostile = entity.hostile
    if (!hostile?.chase) throw new Error(`missing chase at ${address}`)
    const { cadence, ...chase } = hostile.chase
    expect(cadence, address).toEqual({ moveTicks, restTicks: 4 })
    entity.hostile = { ...hostile, chase }
  }
  const statue = scene.id === 's017' ? mazeAshuraStatues.get(entity.id) : undefined
  // A reviewed label may coexist with an animation migration (s041/e682).
  const label = statue?.label ?? storyEntityLabels.get(address)
  if (label) {
    expect(entity.label, address).toBe(label)
    delete entity.label
  }
  if (address === 's047/e757') {
    const [locked, open] = entity.pages ?? []
    if (!locked || !open || entity.pages?.length !== 2) throw new Error('missing stone gate')
    expect(open.id).toBe('open')
    expect(open.trigger).toBeUndefined()
    expect(open.triggerActivation).toBeUndefined()
    const { animation, ...base } = open
    return {
      ...entity,
      pages: [
        locked,
        { ...base, trigger: 'default', triggerActivation: { on: 'interact', range: 1 }, animation },
      ],
    }
  }
  // L_8271, L_8467, L_8857 and L_10708 own these entrances. Restore only old page bindings
  // for the original non-script digest after asserting they cannot run on arrival.
  if (
    [
      's034/e576',
      's037/e617',
      's037/e618',
      's037/e619',
      's038/e623',
      's038/e624',
      's048/e790',
      's048/e791',
      's048/e792',
      's048/e793',
      's048/e794',
    ].includes(address)
  ) {
    expect(entity.pages, address).toBeUndefined()
    expect(entity.initialPage, address).toBeUndefined()
    return {
      ...entity,
      pages: [{ id: 'default', label: '默认模式', auto: 'default' }],
      initialPage: 'default',
    }
  }
  if (address === 's034/e581') {
    // L_8735 now owns Dongmei's entrance. Only the return runs after control resumes.
    const page = entity.pages?.[0]
    if (!page || entity.pages?.length !== 1) throw new Error('missing Dongmei page')
    expect(page.auto, address).toBeUndefined()
    const { triggerActivation, ...base } = page
    return { ...entity, pages: [{ ...base, auto: 'default', triggerActivation }] }
  }
  if (
    (scene.id === 's040' &&
      ['e656', 'e657', 'e658', 'e659', 'e660', 'e661', 'e662', 'e663', 'e664'].includes(
        entity.id,
      )) ||
    (scene.id === 's041' && ['e681', 'e682'].includes(entity.id)) ||
    (scene.id === 's044' &&
      ['e715', 'e716', 'e717', 'e718', 'e719', 'e720', 'e721', 'e722'].includes(entity.id))
  ) {
    // L_35627 starts at frame zero. Restore only the migrated 100 ms phase
    // for this digest. pal-page-animation checks both sides of every live tick.
    const page = entity.pages?.[0]
    if (!page?.animation || entity.pages?.length !== 1) throw new Error(`missing strip ${address}`)
    expect(page.animation.startAtMs, address).toBeUndefined()
    return { ...entity, pages: [{ ...page, animation: { ...page.animation, startAtMs: 100 } }] }
  }
  if (scene.id === 's036' && ['e604', 'e605', 'e606'].includes(entity.id)) {
    // Original event objects point left before their first 0x14 tick.
    expect(entity.facing, address).toBe('left')
    const { facing: _facing, ...original } = entity
    return original
  }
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
  if (!statue) return entity
  expect(entity.facing, address).toBe(statue.facing)
  expect(entity.initialPage, address).toBe('default')
  expect(entity.pages, address).toEqual([
    { id: 'default', label: '完整石像', trigger: 'break-with-hammer' },
  ])
  const { facing: _facing, initialPage: _initialPage, pages: _pages, ...original } = entity
  return original
}

function projectScene(scene: Scene) {
  const withoutScripts = {
    ...scene,
    hooks: undefined,
    entities: scene.entities.map((entity) => historicalEntity(scene, entity)),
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

  restoreEntries(withoutScripts)
  return withoutScripts
}

function restoreEntries(withoutScripts: ReturnType<typeof projectScene>) {
  const { id } = withoutScripts
  if (id === 's226') {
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
  if (['s249', 's260', 's285', 's286'].includes(id)) {
    const room = id === 's260' || id === 's286'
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
}

function checkPalaceExit(scene: Scene) {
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
}

function restoreVillageMusic(scene: Scene, withoutScripts: ReturnType<typeof projectScene>) {
  expect(scene.music).toBeUndefined()
  const tracks = Object.fromEntries(
    Object.entries(scene.hooks?.onEnter?.variants ?? {}).map(([id, hook]) => [
      id,
      hook.flow.stages.flatMap((stage) =>
        stage.body.flatMap((command) => (command.kind === 'playMusic' ? [command.asset] : [])),
      ),
    ]),
  )
  const { id, mapId, ...rest } = withoutScripts
  if (id === 's049') {
    // L11110: after the clinic discussion, keep track 55 instead of
    // briefly starting the village's default track 12 on entry.
    expect(scene.hooks?.onEnter?.initial).toBe('default')
    expect(tracks).toEqual({
      default: ['music.pal.012'],
      'c8-9d186873b205': ['music.pal.055'],
    })
    return { id, mapId, music: 'music.pal.012', ...rest }
  }
  // The early village entry scripts play track 49. On 012 the returning party retains track 8.
  expect(tracks).toEqual({
    default: ['music.pal.049'],
    'legacy-001': ['music.pal.049'],
    'legacy-002': [],
    'legacy-003': [],
  })
  // Restore the sole historical field at its source position for the full-scene digest.
  return { id, mapId, music: 'music.pal.049', ...rest }
}
// The historical ledger, Q2 data and reviewed non-script revisions are
// immutable inputs. An edited scene can never opt itself out of comparison.
test.each(
  scenes,
)('non-script definitions preserve the source and approved author edits in $id', async (scene) => {
  if (scene.id === 's286') checkPalaceExit(scene)
  const projected = projectScene(scene)
  if (scene.id === 's286')
    projected.entities = projected.entities.filter((e) => e.id !== 'palace-isolated-exit')
  if (scene.id === 's041') {
    // The original switches to 040 only after L_9493. Keep checking the
    // original track and every other field against the unmodified snapshot.
    expect(projected.battleMusicStage).toEqual({
      entity: 'e671',
      behavior: 'default',
      stage: 'legacy-002',
    })
    delete projected.battleMusicStage
  }
  const record =
    scene.id === 's004' || scene.id === 's049' ? restoreVillageMusic(scene, projected) : projected
  const expected =
    revisions.get(scene.id) ?? q2SceneMetadata.get(scene.id) ?? sourceHashes.get(scene.id)
  expect(await hash(record), scene.id).toBe(expected)
})

test('only the six ashura statues expose the hammer trigger', () => {
  const maze = scenes.find((scene) => scene.id === 's017')
  const hammerTargets = maze?.entities
    .filter((entity) => entity.behaviors?.trigger?.['break-with-hammer'])
    .map((entity) => entity.id)
  expect(hammerTargets).toEqual([...mazeAshuraStatues.keys()])
})
