import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import {
  type AuthorCommand,
  type AuthorScriptFlow,
  type AuthorStagesFlow,
  validateAuthorScenes,
  validateSceneIndex,
} from '@type-pal/content'
import { describe, expect, test } from 'vitest'

const root = fileURLToPath(new URL('../../../', import.meta.url))
const readJson = (rel: string): unknown => JSON.parse(readFileSync(root + rel, 'utf8'))

const sceneIndex = validateSceneIndex(readJson('projects/pal/content/scenes/index.json'))
const scenes = validateAuthorScenes(
  sceneIndex.scenes.map((entry) => readJson(`projects/pal/${entry.path}`)),
)

function visitCommands(
  body: readonly AuthorCommand[],
  visit: (command: AuthorCommand) => void,
): void {
  for (const command of body) {
    visit(command)
    switch (command.kind) {
      case 'branch':
        visitCommands(command.then, visit)
        visitCommands(command.else ?? [], visit)
        break
      case 'loop':
      case 'repeat':
        visitCommands(command.body, visit)
        break
      case 'startBattle':
        visitCommands(command.onLose ?? [], visit)
        visitCommands(command.onFlee ?? [], visit)
        break
      case 'teleportOut':
        visitCommands(command.onFail ?? [], visit)
        break
      case 'confirm':
        visitCommands(command.onYes, visit)
        visitCommands(command.onNo, visit)
        break
    }
  }
}

function flowHasDither(flow: AuthorScriptFlow): boolean {
  // Acquisition stages hold recipe parameters. Authored commands live in staged flows.
  if (flow.kind === 'acquisition') return false
  let found = false
  const visit = (command: AuthorCommand) => {
    if (command.kind === 'ditherScreen') found = true
  }
  for (const stage of flow.stages) {
    visitCommands(stage.entry?.prepare ?? [], visit)
    visitCommands(stage.body, visit)
  }
  return found
}

interface EntrySite {
  targetScene: string
  ownerPath: string
  entry: NonNullable<AuthorStagesFlow['stages'][number]['entry']>
  body: AuthorCommand[]
}

function collectEntrySites(): EntrySite[] {
  const sites: EntrySite[] = []
  for (const scene of scenes)
    for (const [hookId, hook] of Object.entries(scene.hooks?.onEnter?.variants ?? {})) {
      for (const stage of hook.flow.stages)
        if (stage.entry)
          sites.push({
            targetScene: scene.id,
            ownerPath: `${scene.id}/onEnter/${hookId}/${stage.id}`,
            entry: stage.entry,
            body: stage.body,
          })
    }
  return sites
}

const expectedIndependentDitherScenes = [
  's003',
  's011',
  's017',
  's020',
  's058',
  's059',
  's064',
  's138',
  's144',
  's146',
  's147',
  's148',
  's154',
  's163',
  's201',
  's250',
  's252',
  's273',
  's278',
  's281',
]
const expectedNonEarlyOnEnterScenes = ['s203', 's230', 's233', 's251']

describe('PAL 作者工程的显式入场分类', () => {
  test('精确核对作者 onEnter 的显式入场位置与呈现类型', () => {
    const sites = collectEntrySites()
    const locations = sites
      .map(({ ownerPath, entry }) => `${ownerPath} ${entry.reveal.kind}`)
      .sort()
    expect(locations).toEqual([
      's001/onEnter/c8-731fd69bc3f4/stage-1 fade',
      's001/onEnter/default/initial dither',
      's001/onEnter/inn-departure-morning/initial fade',
      's001/onEnter/legacy-001/initial fade',
      's001/onEnter/legacy-002/initial fade',
      's002/onEnter/inn-departure-aunt-room/initial fade',
      's003/onEnter/miao-ambush-arrival/initial fade',
      's004/onEnter/legacy-002/initial fade',
      's005/onEnter/return-with-linger/initial fade',
      's014/onEnter/default/initial fade',
      's014/onEnter/legacy-001/initial fade',
      's018/onEnter/default/initial dither',
      's019/onEnter/legacy-001/initial fade',
      's021/onEnter/from-yuhang-ferry/initial fade',
      's026/onEnter/legacy-001/initial fade',
      's034/onEnter/default/initial fade',
      's034/onEnter/default/legacy-002 fade',
      's035/onEnter/default/initial fade',
      's036/onEnter/default/initial fade',
      's037/onEnter/legacy-002/initial cut',
      's038/onEnter/default/initial fade',
      's039/onEnter/default/initial fade',
      's042/onEnter/default/initial fade',
      's043/onEnter/default/initial fade',
      's044/onEnter/default/initial fade',
      's048/onEnter/default/initial fade',
      's053/onEnter/legacy-001/initial fade',
      's057/onEnter/default/initial dither',
      's059/onEnter/default/initial fade',
      's066/onEnter/default/initial cut',
      's077/onEnter/default/initial fade',
      's081/onEnter/default/initial fade',
      's081/onEnter/legacy-001/initial cut',
      's084/onEnter/legacy-001/initial fade',
      's084/onEnter/legacy-002/initial fade',
      's085/onEnter/default/initial fade',
      's090/onEnter/default/initial dither',
      's092/onEnter/default/initial fade',
      's100/onEnter/default/initial fade',
      's101/onEnter/legacy-001/initial fade',
      's103/onEnter/after-revisit/initial fade',
      's106/onEnter/legacy-001/initial fade',
      's108/onEnter/default/after-checkpoint fade',
      's108/onEnter/default/initial fade',
      's108/onEnter/legacy-001/initial fade',
      's108/onEnter/legacy-001/legacy-002 fade',
      's110/onEnter/legacy-001/initial cut',
      's114/onEnter/default/initial fade',
      's114/onEnter/legacy-001/initial fade',
      's114/onEnter/legacy-002/initial fade',
      's115/onEnter/legacy-001/initial fade',
      's115/onEnter/legacy-002/initial fade',
      's116/onEnter/legacy-001/initial fade',
      's117/onEnter/legacy-001/initial fade',
      's118/onEnter/default/initial fade',
      's118/onEnter/legacy-001/initial fade',
      's118/onEnter/legacy-002/initial fade',
      's119/onEnter/legacy-001/initial fade',
      's119/onEnter/legacy-002/initial fade',
      's120/onEnter/legacy-001/initial fade',
      's121/onEnter/default/initial fade',
      's121/onEnter/legacy-001/initial fade',
      's122/onEnter/legacy-001/initial fade',
      's123/onEnter/legacy-001/initial fade',
      's123/onEnter/legacy-002/initial fade',
      's124/onEnter/legacy-001/initial fade',
      's124/onEnter/legacy-002/initial fade',
      's125/onEnter/default/initial fade',
      's126/onEnter/default/initial fade',
      's130/onEnter/revisit/initial fade',
      's131/onEnter/legacy-001/initial fade',
      's133/onEnter/default/initial fade',
      's140/onEnter/default/initial fade',
      's140/onEnter/default/legacy-002 fade',
      's140/onEnter/default/legacy-003 fade',
      's141/onEnter/default/initial fade',
      's142/onEnter/default/initial fade',
      's143/onEnter/default/initial fade',
      's144/onEnter/default/initial fade',
      's145/onEnter/legacy-001/initial fade',
      's146/onEnter/default/initial fade',
      's149/onEnter/default/initial cut',
      's150/onEnter/default/initial fade',
      's151/onEnter/default/initial fade',
      's152/onEnter/default/initial cut',
      's153/onEnter/default/initial cut',
      's154/onEnter/default/initial fade',
      's155/onEnter/default/initial fade',
      's156/onEnter/default/initial fade',
      's158/onEnter/legacy-001/initial fade',
      's159/onEnter/default/initial fade',
      's164/onEnter/default/initial fade',
      's168/onEnter/default/initial fade',
      's169/onEnter/default/initial fade',
      's169/onEnter/default/legacy-002 dither',
      's170/onEnter/default/initial dither',
      's171/onEnter/default/initial dither',
      's173/onEnter/default/initial fade',
      's174/onEnter/default/initial cut',
      's174/onEnter/default/legacy-002 fade',
      's174/onEnter/default/legacy-003 fade',
      's175/onEnter/default/initial fade',
      's180/onEnter/default/initial dither',
      's182/onEnter/legacy-001/initial dither',
      's183/onEnter/default/initial fade',
      's184/onEnter/default/initial fade',
      's188/onEnter/default/initial fade',
      's193/onEnter/default/initial fade',
      's194/onEnter/default/initial fade',
      's195/onEnter/default/initial fade',
      's196/onEnter/default/initial dither',
      's197/onEnter/default/initial dither',
      's198/onEnter/default/initial dither',
      's199/onEnter/default/initial fade',
      's200/onEnter/default/initial dither',
      's201/onEnter/default/initial fade',
      's206/onEnter/default/initial fade',
      's212/onEnter/default/initial fade',
      's227/onEnter/default/initial fade',
      's227/onEnter/default/legacy-002 fade',
      's231/onEnter/default/initial fade',
      's243/onEnter/default/initial cut',
      's244/onEnter/default/initial fade',
      's245/onEnter/default/initial fade',
      's268/onEnter/c8-e8b842591a52/stage-1 cut',
      's273/onEnter/c8-440a584eee79/stage-1 fade',
    ])
    const boarding = sites.find(({ ownerPath }) => ownerPath === 's014/onEnter/legacy-001/initial')
    expect(boarding?.entry).toEqual({
      prepare: [
        { kind: 'setParty', members: ['zhao-linger', 'li-xiaoyao'] },
        { kind: 'playMusic', asset: 'music.pal.070' },
      ],
      reveal: { kind: 'fade', outMs: 260, inMs: 260 },
    })
    expect(boarding?.body).toEqual([])
    const guestRoom = sites.find(({ ownerPath }) => ownerPath === 's026/onEnter/legacy-001/initial')
    expect(guestRoom?.entry.reveal).toEqual({ kind: 'fade', outMs: 600, inMs: 600 })
    expect(guestRoom?.entry.prepare.slice(-4)).toEqual([
      { kind: 'teleportParty', pos: { col: 43, row: 7, height: 0 } },
      { kind: 'setActorSprite', actor: 'li-xiaoyao', sprite: 'sprite-236' },
      { kind: 'setParty', members: ['li-xiaoyao'] },
      { kind: 'setPartyFacing', facing: 'down' },
    ])
    expect(guestRoom?.body[0]).toEqual({ kind: 'wait', ms: 200 })
    for (const { entry } of sites) {
      expect(entry.prepare.some((command) => command.kind === 'ditherScreen')).toBe(false)
    }
  })

  test('s001 准备参数与呈现后正文边界精确', () => {
    const site = collectEntrySites().find(
      (candidate) => candidate.ownerPath === 's001/onEnter/default/initial',
    )
    expect(site?.entry).toEqual({
      prepare: [
        { kind: 'playMusic', asset: 'music.pal.031' },
        { kind: 'teleportParty', pos: { col: 59, row: -23, height: 0 } },
      ],
      reveal: { kind: 'dither', ms: 2160, source: 'previousPresentedFrame' },
    })
    expect(site?.body[0]?.kind).toBe('dialog')
    expect(site?.body.some((command) => command.kind === 'ditherScreen')).toBe(false)
  })

  test('R13 checkpoint 重建只保留一次 scene entry，正文从 reveal 后继续', () => {
    const expected = [
      {
        sceneId: 's057',
        prepareKinds: ['teleportParty'],
        bodyKinds: ['selectEntityBehavior', 'dialog', 'playMusic'],
      },
      {
        sceneId: 's180',
        prepareKinds: ['stopMusic', 'playSound'],
        bodyKinds: ['dialog', 'playMusic'],
      },
    ] as const
    for (const { sceneId, prepareKinds, bodyKinds } of expected) {
      const scene = scenes.find((candidate) => candidate.id === sceneId)
      const flow = scene?.hooks?.onEnter?.variants.default?.flow
      expect(flow?.kind, sceneId).toBe('stages')
      if (flow?.kind !== 'stages') throw new Error(`${sceneId}: expected ordinary author steps`)
      expect(flow.initial, sceneId).toBe('initial')
      expect(
        flow.stages.map((stage) => stage.id),
        sceneId,
      ).toEqual(['initial', 'after-checkpoint'])
      const initial = flow.stages.find((stage) => stage.id === 'initial')
      const afterCheckpoint = flow.stages.find((stage) => stage.id === 'after-checkpoint')
      expect(initial?.entry, sceneId).toMatchObject({
        reveal: { kind: 'dither', ms: 2160, source: 'previousPresentedFrame' },
      })
      expect(
        initial?.entry?.prepare.map((command) => command.kind),
        `${sceneId}/entry.prepare`,
      ).toEqual(prepareKinds)
      expect(
        initial?.body.map((command) => command.kind),
        `${sceneId}/initial.body`,
      ).toEqual(bodyKinds)
      expect(initial?.next, `${sceneId}/initial.next`).toBe('after-checkpoint')
      expect(
        afterCheckpoint?.body.map((command) => command.kind),
        `${sceneId}/after-checkpoint.body`,
      ).toEqual(['playMusic'])
      expect(afterCheckpoint?.entry, `${sceneId}/after-checkpoint.entry`).toBeUndefined()
      expect(afterCheckpoint?.next, `${sceneId}/after-checkpoint.next`).toBeUndefined()
    }
  })

  test('塔内与回忆场景先淡入，随后的逐像素过渡仍在正文原位', () => {
    const sites = collectEntrySites()
    for (const [id, positions] of [
      ['s151', [2, 6, 20]],
      ['s164', [14]],
      ['s173', [11]],
    ] as const) {
      const site = sites.find(({ ownerPath }) => ownerPath === `${id}/onEnter/default/initial`)
      expect(site?.entry.reveal.kind, id).toBe('fade')
      expect(
        site?.body.flatMap((cmd, index) => (cmd.kind === 'ditherScreen' ? [[index, cmd.ms]] : [])),
        id,
      ).toEqual(positions.map((index) => [index, 720]))
    }
  })

  test('苗疆首次亮屏前先落定队伍、村民与熔岩波纹', () => {
    const sites = collectEntrySites()
    const prepare = (id: string) => {
      const site = sites.find(({ ownerPath }) => ownerPath === `${id}/onEnter/default/initial`)
      expect(site?.entry.reveal, id).toEqual({
        kind: 'fade',
        color: 'black',
        outMs: 600,
        inMs: 600,
      })
      return site?.entry.prepare
    }
    const frames = (scene: string, frame: number, entities: string[]) =>
      entities.map((entity) => ({ kind: 'setEntityFrame', target: { scene, entity }, frame }))
    expect(prepare('s175')).toEqual([
      ...frames('s175', 1, [
        'e2894',
        'e2895',
        'e2900',
        'e2901',
        'e2904',
        'e2905',
        'e2906',
        'e2907',
      ]),
      { kind: 'playMusic', asset: 'music.pal.056' },
    ])
    // L26600 moves the party one cell before the first visible tree-hole frame.
    expect(prepare('s184')).toEqual([
      { kind: 'stopMusic' },
      { kind: 'teleportParty', pos: { col: 49, row: 28, height: 0 } },
      { kind: 'setParty', members: ['anu', 'li-xiaoyao'] },
      { kind: 'setPartyFacing', facing: 'up' },
      { kind: 'setPartyFacing', facing: 'up', member: 1 },
      ...frames('s184', 2, ['e3036', 'e3040', 'e3041']),
      { kind: 'clearDialog' },
    ])
    expect(prepare('s206')).toEqual([
      ...frames('s206', 16, ['e3488']),
      { kind: 'playMusic', asset: 'music.pal.055' },
    ])
    for (const id of ['s201', 's212']) {
      expect(prepare(id), id).toEqual([
        { kind: 'setScreenWave', level: 2, progression: 0 },
        { kind: 'playMusic', asset: 'music.pal.083' },
      ])
    }
  })

  test('实体独立 dither 与无显式入场的 onEnter 保持通用命令', () => {
    const independent = scenes
      .filter((scene) =>
        scene.entities.some((entity) =>
          [entity.behaviors?.trigger, entity.behaviors?.auto].some((channel) =>
            Object.values(channel ?? {}).some((behavior) => flowHasDither(behavior.flow)),
          ),
        ),
      )
      .map((scene) => scene.id)
      .sort()
    const entryScenes = new Set(collectEntrySites().map((site) => site.targetScene))
    const nonEarlyOnEnter = scenes
      .filter(
        (scene) =>
          !entryScenes.has(scene.id) &&
          Object.values(scene.hooks?.onEnter?.variants ?? {}).some((hook) =>
            flowHasDither(hook.flow),
          ),
      )
      .map((scene) => scene.id)
      .sort()

    expect(independent).toEqual(expectedIndependentDitherScenes)
    expect(nonEarlyOnEnter).toEqual(expectedNonEarlyOnEnterScenes)
  })
})
