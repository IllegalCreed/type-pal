import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  type AuthorSceneDef,
  type AuthorStagesFlow,
  type GridPos,
  MAP_INDEX_PATH,
  type ProjectMap,
  SCENE_INDEX_PATH,
  validateAuthorScenes,
  validateMapIndex,
  validateProjectMap,
  validateSceneIndex,
  type WalkSpeed,
} from '@type-pal/content'
import { isBlockedAt } from '../src/collision.js'
import { walkTick } from '../src/entity-walk.js'
import { motionFootprintsOverlap, motionTerrainSweepBlocked } from '../src/motion-geometry.js'

type JsonObject = Record<string, unknown>

type Actor = AuthorSceneDef['entities'][number]
interface CommandHit {
  command: JsonObject
  path: string
}

const project = resolve(import.meta.dirname, '../../../projects/pal')
const motionKinds = new Set(['moveEntity', 'stepEntity', 'nudgeEntity', 'chasePlayer'])

function readJson(path: string): unknown {
  return JSON.parse(readFileSync(resolve(project, path), 'utf8'))
}

function object(value: unknown): value is JsonObject {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function visitCommands(value: unknown, path: string, hits: CommandHit[]): void {
  if (Array.isArray(value)) {
    value.forEach((child, index) => {
      visitCommands(child, `${path}.${index}`, hits)
    })
    return
  }
  if (!object(value)) return
  if (typeof value.kind === 'string') hits.push({ command: value, path })
  for (const [key, child] of Object.entries(value)) visitCommands(child, `${path}.${key}`, hits)
}

function commandPos(command: JsonObject): GridPos | undefined {
  const to = command.to
  if (!object(to) || typeof to.col !== 'number' || typeof to.row !== 'number') return undefined
  return { col: to.col, row: to.row, height: typeof to.height === 'number' ? to.height : 0 }
}

// Count walkTick proposals. A slow walk can have rest ticks between them.
function firstBlockedProposal(
  map: ProjectMap,
  from: GridPos,
  to: GridPos,
  speed: WalkSpeed,
): { from: GridPos; proposed: GridPos; tick: number } | undefined {
  let cursor = from
  for (let tick = 1; tick <= 100_000; tick++) {
    const proposal = walkTick(cursor, to, speed)
    if (
      motionTerrainSweepBlocked(cursor, proposal.pos, [{ dcol: 0, drow: 0 }], (pos) =>
        isBlockedAt(map, pos),
      )
    )
      return { from: cursor, proposed: proposal.pos, tick }
    cursor = proposal.pos
    if (proposal.done) return undefined
  }
  throw new Error(`walkTick 未在 100000 tick 内收敛: ${JSON.stringify({ from, to, speed })}`)
}

function currentAutoBehaviorId(entity: Actor) {
  const pages = entity.pages ?? []
  return (pages.find((page) => page.id === entity.initialPage) ?? pages[0])?.auto
}

function stableCompare(first: string, second: string): number {
  return first < second ? -1 : first > second ? 1 : 0
}

const sceneIndex = validateSceneIndex(readJson(SCENE_INDEX_PATH))
const scenes = validateAuthorScenes(sceneIndex.scenes.map(({ path }) => readJson(path)))
for (const [i, scene] of scenes.entries()) {
  if (scene.id !== sceneIndex.scenes[i]?.id)
    throw new Error(`PAL 场景目录与正文 ID 不符: ${scene.id}`)
}
const mapPaths = new Map(
  validateMapIndex(readJson(MAP_INDEX_PATH)).maps.map(({ id, path }) => [id, path]),
)
const maps = new Map<string, ProjectMap>()
function sceneMap(scene: AuthorSceneDef): ProjectMap {
  const cached = maps.get(scene.mapId)
  if (cached) return cached
  const path = mapPaths.get(scene.mapId)
  if (!path) throw new Error(`PAL 场景 ${scene.id} 缺少地图 ${scene.mapId}`)
  const loaded = validateProjectMap(readJson(path))
  maps.set(scene.mapId, loaded)
  return loaded
}

let enabledAutoEntities = 0
let registryMovers = 0
let registrySolidMovers = 0
let pageEnabledMovers = 0
let pageEnabledSolidMovers = 0
let currentMovers = 0
let currentSolidMovers = 0
const selectorReferences = new Map<string, { sourceScene: string; path: string }[]>()
const motionAddresses = new Map<string, string>()
const entityKindSets = new Map<string, Set<string>>()
const entityKindOwners = new Map<string, Set<string>>()
const solidEntityKindSets = new Map<string, Set<string>>()
const commandCounts = new Map<string, number>()
const endpointTerrainBlocked: JsonObject[] = []
const segmentTerrainBlocked: JsonObject[] = []
const initialSolidOverlaps: JsonObject[] = []
const chasePlayerSites: JsonObject[] = []
const registryMoverRecords: Array<{
  scene: string
  entity: string
  solid: boolean
  pageEnabled: boolean
  behaviors: string[]
}> = []
const unknownOriginMoves: JsonObject[] = []

function indexSelectors(scene: AuthorSceneDef) {
  const hits: CommandHit[] = []
  visitCommands(scene, `scene.${scene.id}`, hits)
  for (const { command, path } of hits) {
    if (command.kind !== 'selectEntityBehavior' || command.channel !== 'auto') continue
    const { selection, target } = command
    if (!object(selection) || selection.kind !== 'use' || !object(target)) continue
    const key = JSON.stringify([target.scene, target.entity, selection.value])
    const refs = selectorReferences.get(key) ?? []
    refs.push({ sourceScene: scene.id, path })
    selectorReferences.set(key, refs)
  }
}

function inspectSolids(scene: AuthorSceneDef) {
  const solids = scene.entities.filter((entity) => entity.collide === true)
  for (const [i, a] of solids.entries()) {
    for (const b of solids.slice(i + 1)) {
      if (motionFootprintsOverlap(a.pos, b.pos))
        initialSolidOverlaps.push({ scene: scene.id, actors: [a.id, b.id], a: a.pos, b: b.pos })
    }
  }
}

// A geometric dry run starts at the authored spawn. Only an absolute move of
// this actor re-establishes a known origin after a branch or relative action.
function sequentialOrigins(flow: AuthorStagesFlow, scene: string, actor: Actor, behavior: string) {
  const origins = new Map<string, { from: GridPos; speed: WalkSpeed }>()
  const i = flow.stages.findIndex((stage) => stage.id === flow.initial)
  const stage = flow.stages[i]
  if (!stage) return origins
  let cursor: GridPos | undefined = actor.pos
  for (const [index, command] of stage.body.entries()) {
    if (command.kind === 'moveEntity') {
      if (command.target.scene !== scene || command.target.entity !== actor.id) continue
      if (cursor)
        origins.set(`behaviors.auto.${behavior}.flow.stages.${i}.body.${index}`, {
          from: cursor,
          speed: command.speed,
        })
      cursor = command.to
    } else if (
      ![
        'wait',
        'setEntityFacing',
        'setEntityFrame',
        'playSound',
        'setEntityTriggerActivation',
        'setEntityState',
        'selectEntityBehavior',
      ].includes(command.kind)
    ) {
      cursor = undefined
    }
  }
  return origins
}

interface BehaviorSite {
  scene: string
  entity: string
  behavior: string
  current: boolean
  solid: boolean
}

function inspectMove(
  scene: AuthorSceneDef,
  site: BehaviorSite,
  hit: CommandHit,
  origin: { from: GridPos; speed: WalkSpeed } | undefined,
) {
  const { command, path } = hit
  const to = commandPos(command)
  if (!to || !object(command.target)) throw new Error(`PAL 移动缺少终点或目标: ${path}`)
  const target = command.target
  const self = target.scene === scene.id && target.entity === site.entity
  const map = sceneMap(scene)
  const location = { ...site, map: scene.mapId, path }
  if (self && isBlockedAt(map, to)) endpointTerrainBlocked.push({ ...location, to })
  if (!self || !origin) {
    unknownOriginMoves.push({
      ...location,
      target: target.entity,
      to,
      reason: '控制流或目标实体的运行时起点未被证明',
    })
    return
  }
  const { from, speed } = origin
  const blocked = firstBlockedProposal(map, from, to, speed)
  if (blocked)
    segmentTerrainBlocked.push({
      ...location,
      from,
      to,
      speed,
      firstBlockedFrom: blocked.from,
      firstBlockedProposal: blocked.proposed,
      runtimeTick: blocked.tick,
    })
}

function recordKind(index: Map<string, Set<string>>, kind: string, key: string) {
  const set = index.get(kind) ?? new Set<string>()
  set.add(key)
  index.set(kind, set)
}

function inspectBehavior(
  scene: AuthorSceneDef,
  actor: Actor,
  site: BehaviorSite,
  flow: AuthorStagesFlow,
) {
  const hits: CommandHit[] = []
  visitCommands(flow, `behaviors.auto.${site.behavior}.flow`, hits)
  const motion = hits.filter(({ command }) => motionKinds.has(String(command.kind)))
  if (!motion.length) return false
  const address = [site.scene, site.entity, site.behavior]
  const key = JSON.stringify(address)
  motionAddresses.set(key, address.join('/'))
  const origins = sequentialOrigins(flow, scene.id, actor, site.behavior)
  const owner = JSON.stringify([site.scene, site.entity])
  for (const hit of motion) {
    const kind = String(hit.command.kind)
    commandCounts.set(kind, (commandCounts.get(kind) ?? 0) + 1)
    recordKind(entityKindSets, kind, key)
    recordKind(entityKindOwners, kind, owner)
    if (site.solid) recordKind(solidEntityKindSets, kind, key)
    if (kind === 'chasePlayer') chasePlayerSites.push({ ...site, path: hit.path })
    if (kind === 'moveEntity') inspectMove(scene, site, hit, origins.get(hit.path))
  }
  return true
}

for (const scene of scenes) {
  sceneMap(scene)
  indexSelectors(scene)
  inspectSolids(scene)
  for (const actor of scene.entities) {
    const pageEnabled = actor.pages?.some((page) => page.auto !== undefined) ?? false
    if (pageEnabled) enabledAutoEntities++
    const current = currentAutoBehaviorId(actor)
    const solid = actor.collide === true
    const behaviors: string[] = []
    for (const [behavior, { flow }] of Object.entries(actor.behaviors?.auto ?? {})) {
      const site = {
        scene: scene.id,
        entity: actor.id,
        solid,
        behavior,
        current: current === behavior,
      }
      if (inspectBehavior(scene, actor, site, flow)) behaviors.push(behavior)
    }
    if (!behaviors.length) continue
    registryMoverRecords.push({
      scene: scene.id,
      entity: actor.id,
      solid,
      pageEnabled,
      behaviors: behaviors.sort(stableCompare),
    })
    registryMovers++
    if (solid) registrySolidMovers++
    if (pageEnabled) {
      pageEnabledMovers++
      if (solid) pageEnabledSolidMovers++
    }
    if (current !== undefined && behaviors.includes(current)) {
      currentMovers++
      if (solid) currentSolidMovers++
    }
  }
}

const registryOnlyMoverSelectors = registryMoverRecords
  .filter((record) => !record.pageEnabled)
  .map((record) => {
    const selections = record.behaviors.flatMap((behavior) =>
      (selectorReferences.get(JSON.stringify([record.scene, record.entity, behavior])) ?? []).map(
        (reference) => ({ behavior, ...reference }),
      ),
    )
    return { ...record, selections }
  })
  .sort((a, b) => stableCompare(`${a.scene}/${a.entity}`, `${b.scene}/${b.entity}`))

const perKind = Object.fromEntries(
  [...motionKinds].map((kind) => [
    kind,
    {
      commands: commandCounts.get(kind) ?? 0,
      entities: entityKindOwners.get(kind)?.size ?? 0,
      entityBehaviors: entityKindSets.get(kind)?.size ?? 0,
      solidEntityBehaviors: solidEntityKindSets.get(kind)?.size ?? 0,
    },
  ]),
)

const report = {
  generatedBy: 'pnpm --filter @type-pal/reforge audit:entity-motion',
  sceneCount: scenes.length,
  enabledAutoEntities,
  registryMovers,
  registrySolidMovers,
  registryNonSolidMovers: registryMovers - registrySolidMovers,
  pageEnabledMovers,
  pageEnabledSolidMovers,
  pageEnabledNonSolidMovers: pageEnabledMovers - pageEnabledSolidMovers,
  currentMovers,
  currentSolidMovers,
  currentNonSolidMovers: currentMovers - currentSolidMovers,
  perKind,
  endpointTerrainBlocked: endpointTerrainBlocked.sort((a, b) =>
    stableCompare(JSON.stringify(a), JSON.stringify(b)),
  ),
  sequentialSegmentTerrainBlocked: segmentTerrainBlocked.sort((a, b) =>
    stableCompare(JSON.stringify(a), JSON.stringify(b)),
  ),
  chasePlayerSites: chasePlayerSites.sort((a, b) =>
    stableCompare(JSON.stringify(a), JSON.stringify(b)),
  ),
  initialSolidOverlaps,
  unknownOriginMoves: unknownOriginMoves.sort((a, b) =>
    stableCompare(JSON.stringify(a), JSON.stringify(b)),
  ),
  registryOnlyMoverSelectors,
  registryOnlyMoversAllSelectorReferenced: registryOnlyMoverSelectors.every(
    (record) => record.selections.length > 0,
  ),
  selectorActivatedMotionBehaviors: [...selectorReferences.entries()]
    .flatMap(([key, references]) => {
      const behavior = motionAddresses.get(key)
      return behavior === undefined ? [] : [{ behavior, references }]
    })
    .sort((a, b) => stableCompare(a.behavior, b.behavior)),
  interpretation: {
    endpointTerrainBlocked:
      '仅表示 authored 路线端点与地图 collision 相交；moveEntity/stepEntity 按原版语义为 scriptedBypass，不是 runtime blocker 或改线依据。',
    sequentialSegmentTerrainBlocked:
      '按初始站位推演，runtimeTick 只计位移尝试，不含慢走休息。仅表示 authored 路线几何上穿过地图 collision；用于演出审计，不得冒充 runtime 阻塞证据或迁移改线依据。',
    nonSolid:
      'dynamic chase 中 collide:false 只是不形成 actor body，仍查 terrain；floating 才跳过 terrain。authored move/step 是否 bypass 与 collide 无关。',
  },
}

const golden = {
  sceneCount: 294,
  registryMovers: 364,
  registrySolidMovers: 114,
  pageEnabledMovers: 276,
  pageEnabledSolidMovers: 64,
  currentMovers: 266,
  currentSolidMovers: 59,
  chasePlayerSites: 7,
  registryOnlyMovers: 88,
} as const
const actualGolden = {
  sceneCount: report.sceneCount,
  registryMovers: report.registryMovers,
  registrySolidMovers: report.registrySolidMovers,
  pageEnabledMovers: report.pageEnabledMovers,
  pageEnabledSolidMovers: report.pageEnabledSolidMovers,
  currentMovers: report.currentMovers,
  currentSolidMovers: report.currentSolidMovers,
  chasePlayerSites: report.chasePlayerSites.length,
  registryOnlyMovers: report.registryOnlyMoverSelectors.length,
}
if (JSON.stringify(actualGolden) !== JSON.stringify(golden))
  throw new Error(
    `D15 PAL census golden 漂移: expected=${JSON.stringify(golden)} actual=${JSON.stringify(actualGolden)}`,
  )
// Retained plans without a direct scene selector. Compare the full set in both
// directions: a new selector, a renamed plan and a missing owner all need review.
const retainedPlans = [
  ['s021', 'e401', ['legacy-001']],
  ['s021', 'e402', ['legacy-001']],
  ['s032', 'e548', ['legacy-001', 'legacy-002', 'legacy-003', 'legacy-004']],
  ['s181', 'e2981', ['default']],
  ['s181', 'e2982', ['default', 'legacy-001', 'legacy-002', 'legacy-003']],
  ['s185', 'e3113', ['default', 'legacy-001', 'legacy-002']],
  ['s185', 'e3114', ['default', 'legacy-001']],
  ['s185', 'e3116', ['default', 'legacy-001']],
  ['s185', 'e3117', ['default']],
]
const unselected = registryOnlyMoverSelectors
  .filter(({ selections }) => selections.length === 0)
  .map(({ scene, entity, behaviors }) => [scene, entity, behaviors])
if (JSON.stringify(unselected) !== JSON.stringify(retainedPlans))
  throw new Error(
    `PAL 未直接启用的移动方案变化: expected=${JSON.stringify(retainedPlans)} actual=${JSON.stringify(unselected)}`,
  )

export { report }

console.log(JSON.stringify(report, null, 2))
