import { resolve } from 'node:path'
import {
  type ActivePoison,
  type AssetId,
  buildWorld,
  effectiveSkills,
  type ItemData,
  type StartWorld,
} from '@type-pal/content'
import { authorProjectSource } from '../../../scripts/author-project-source.js'
import { SFX_DECODE_BUDGET } from '../src/audio/sfx.js'
import {
  collectBattleBaseSounds,
  collectSceneSoundAssets,
  collectTurnActionSounds,
} from '../src/audio/sfx-readiness.js'
import type { BattleAction } from '../src/battle/battle-core.js'
import { ORIGINAL_ROLE_TEMPLATES } from '../src/original-role-templates.js'
import { loadAllScenes, loadCurrentProjectFrom } from '../src/project-loader.js'
import { withStableProjectRead } from '../src/project-save-state.js'
import { projectItemsView } from '../src/runtime-project-view.js'
import { readOwnEntry } from '../src/scene-entity-values.js'
import { requireDefaultEntry } from '../src/startup-entry.js'

const repo = resolve(import.meta.dirname, '../../..')
const projectDir = resolve(repo, 'projects/pal')

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function visitObjects(value: unknown, visit: (value: Record<string, unknown>) => void): void {
  if (Array.isArray(value)) {
    for (const child of value) visitObjects(child, visit)
    return
  }
  if (!isRecord(value)) return
  visit(value)
  for (const child of Object.values(value)) visitObjects(child, visit)
}

function unique(values: readonly string[]): string[] {
  return [...new Set(values)]
}

function mergeSounds(...sets: readonly ReadonlySet<AssetId>[]): Set<AssetId> {
  const merged = new Set<AssetId>()
  for (const set of sets) for (const asset of set) merged.add(asset)
  return merged
}

const source = await authorProjectSource(projectDir)
const { project, scenes } = await withStableProjectRead(source, async () => {
  const project = await loadCurrentProjectFrom(source)
  return { project, scenes: await loadAllScenes(project) }
})
// 启动表保留作者指令。和游戏一样，背包传物品投影，私有脚本单独作为可执行根。
const itemsById = projectItemsView(project.items)
const itemScripts = Object.values(project.items).flatMap((item) =>
  (item.use?.effects ?? []).flatMap((effect) =>
    effect.kind === 'itemPrivateScript' ? [effect.script.body] : [],
  ),
)

const signal = new AbortController().signal

let maxScene = { id: '', sounds: 0 }
for (const scene of scenes) {
  const sounds = await collectSceneSoundAssets({
    scene,
    sharedScripts: project.sharedScripts,
    spritesById: project.spritesById,
    signal,
  })
  if (sounds.size > maxScene.sounds) maxScene = { id: scene.id, sounds: sounds.size }
}

const allObjects: unknown[] = [...scenes, ...Object.values(project.sharedScripts), ...itemScripts]
const startBattles: Array<{
  teamId: string
  choreography?: unknown[]
}> = []
const learnedByRole = new Map<number, Set<string>>()
let sceneOverrideCommands = 0
for (const root of allObjects)
  visitObjects(root, (object) => {
    if (object.kind === 'startBattle' && typeof object.enemyTeamId === 'string')
      startBattles.push({
        teamId: object.enemyTeamId,
        ...(Array.isArray(object.choreography) ? { choreography: object.choreography } : {}),
      })
    if (object.kind === 'setSceneOnEnter' || object.kind === 'setSceneOnTeleport')
      sceneOverrideCommands++
    if (
      object.kind === 'learnSkill' &&
      typeof object.role === 'number' &&
      Number.isInteger(object.role) &&
      typeof object.skill === 'string'
    ) {
      const role = object.role
      const skills = learnedByRole.get(role) ?? new Set<string>()
      skills.add(object.skill)
      learnedByRole.set(role, skills)
    }
  })

function enemyDefs(teamId: string) {
  const team = readOwnEntry(project.enemyTeamsById, teamId)
  if (!team) throw new Error(`readiness audit: 敌队不存在 ${teamId}`)
  return team.slots.flatMap((id) => {
    if (id === null) return []
    const enemy = readOwnEntry(project.enemiesById, id)
    if (!enemy) throw new Error(`readiness audit: ${teamId} 引用缺失敌人 ${id}`)
    return [enemy]
  })
}

async function battleBaseSounds(
  start: StartWorld,
  teamId: string,
  choreography: readonly unknown[] = [],
): Promise<Set<AssetId>> {
  const world = buildWorld(start, project.actorsById, project.worldVariables, project.poisonsById)
  return collectBattleBaseSounds({
    playerSounds: world.party.map(
      (character) => readOwnEntry(project.actorsById, character.template)?.battler?.sounds,
    ),
    cooperativeSkillIds: world.party.flatMap((character) => {
      const skill = readOwnEntry(project.actorsById, character.template)?.battler
        ?.cooperativeMagicSkillId
      return skill ? [skill] : []
    }),
    enemyDefs: enemyDefs(teamId),
    enemiesById: project.enemiesById,
    skills: project.skills,
    itemsById,
    activePlayerPoisons: world.party.flatMap((character) => character.poisons ?? []),
    poisonDefs: project.poisonsById,
    roles: project.manifest.assets.roles,
    ...(choreography.length ? { encounterChoreography: choreography } : {}),
    sharedScripts: project.sharedScripts,
    signal,
  })
}

async function teamEnvelope(
  collect: (teamId: string) => Promise<ReadonlySet<AssetId>>,
): Promise<{ team: string; sounds: number }> {
  let maximum = { team: '', sounds: 0 }
  for (const teamId of Object.keys(project.enemyTeamsById)) {
    const sounds = await collect(teamId)
    if (sounds.size > maximum.sounds) maximum = { team: teamId, sounds: sounds.size }
  }
  return maximum
}

const entries = project.manifest.entryPoints
const defaultStartWorld = requireDefaultEntry(project.manifest).startWorld
const entryBaseEnvelopes = new Map<string, { team: string; sounds: number }>()
for (const entry of entries) {
  entryBaseEnvelopes.set(
    entry.id,
    await teamEnvelope((teamId) => battleBaseSounds(entry.startWorld, teamId)),
  )
}
const entryBaseMaximum = [...entryBaseEnvelopes].reduce(
  (maximum, [id, value]) => (value.sounds > maximum.sounds ? { entry: id, ...value } : maximum),
  { entry: '', team: '', sounds: 0 },
)

let startBattleBaseMaximum = { index: -1, team: '', sounds: 0 }
for (const [index, battle] of startBattles.entries()) {
  const team = battle.teamId
  const sounds = await battleBaseSounds(defaultStartWorld, team, battle.choreography)
  if (sounds.size > startBattleBaseMaximum.sounds)
    startBattleBaseMaximum = { index, team, sounds: sounds.size }
}

// 脚本中的角色号按 PAL 原始角色表解释，不随作者目录的排列变化。
const combatActorIds = project.authorContent.actors
  .filter((actor) => actor.battler)
  .map((actor) => actor.id)
if (
  combatActorIds.length !== ORIGINAL_ROLE_TEMPLATES.length ||
  ORIGINAL_ROLE_TEMPLATES.some((id) => !combatActorIds.includes(id))
)
  throw new Error('readiness audit: PAL 战斗角色集合与原始角色号不符')

function progressionSkills(actorId: string) {
  const actor = readOwnEntry(project.actorsById, actorId)
  if (!actor?.battler) throw new Error(`readiness audit: 角色不可参战 ${actorId}`)
  return unique([
    ...actor.battler.initialMagic,
    ...(readOwnEntry(project.levelUp, actorId) ?? []).map((entry) => entry.skillId),
  ])
}

function withScriptSkills(actorId: string): string[] {
  const role = ORIGINAL_ROLE_TEMPLATES.indexOf(actorId)
  return unique([...progressionSkills(actorId), ...(learnedByRole.get(role) ?? [])])
}

const progressionStart: StartWorld = {
  party: ['li-xiaoyao', 'zhao-linger', 'lin-yueru'],
  money: 0,
  inventory: [],
}
const allSixStart: StartWorld = {
  party: combatActorIds,
  money: 0,
  inventory: [],
}

const authorBattleBaseMaximum = await teamEnvelope((teamId) =>
  battleBaseSounds(allSixStart, teamId),
)
const allItems = Object.values(itemsById)
const allPoisons = project.poisons.map((poison) => ({ poisonId: poison.id, tickIndex: 0 }))

function turnSounds(
  pendingActions: Iterable<BattleAction>,
  activePlayerPoisons: readonly ActivePoison[] = [],
  activeEnemyPoisons: readonly ActivePoison[] = [],
): Set<AssetId> {
  return collectTurnActionSounds({
    pendingActions,
    skills: project.skills,
    itemsById,
    poisonDefs: project.poisonsById,
    activePlayerPoisons,
    activeEnemyPoisons,
  })
}

function fullLoadActions(skillIds: readonly string[], items: readonly ItemData[]): BattleAction[] {
  const actions: BattleAction[] = skillIds.map((skillId) => ({ kind: 'cast', skillId }))
  for (const item of items) {
    if (item.use) actions.push({ kind: 'item', itemId: item.id })
    if (item.throw) actions.push({ kind: 'throw', itemId: item.id, targetEnemyIdx: 0 })
  }
  return actions
}

function effectiveSkillIds(start: StartWorld, learnedSkills: (id: string) => string[]): string[] {
  const world = buildWorld(start, project.actorsById, project.worldVariables, project.poisonsById)
  return unique(
    world.party.flatMap((character) =>
      effectiveSkills(learnedSkills(character.template), character, itemsById),
    ),
  )
}

async function legacyFullLoadSounds(
  start: StartWorld,
  teamId: string,
  skillIds: readonly string[],
): Promise<number> {
  const base = await battleBaseSounds(start, teamId)
  const dynamic = turnSounds(fullLoadActions(skillIds, allItems), allPoisons, allPoisons)
  return mergeSounds(base, dynamic).size
}

const legacyFullLoadEvidence = {
  'progression-three': await legacyFullLoadSounds(
    progressionStart,
    'team-291',
    effectiveSkillIds(progressionStart, progressionSkills),
  ),
  'progression-three+script-learn': await legacyFullLoadSounds(
    progressionStart,
    'team-291',
    effectiveSkillIds(progressionStart, withScriptSkills),
  ),
  'author-intent-six': await teamEnvelope(async (teamId) => {
    const base = await battleBaseSounds(allSixStart, teamId)
    return mergeSounds(
      base,
      turnSounds(
        fullLoadActions(unique(combatActorIds.flatMap(withScriptSkills)), allItems),
        allPoisons,
        allPoisons,
      ),
    )
  }),
}

let maxSingleAction = { kind: '', id: '', sounds: 0 }
for (const skill of Object.values(project.skills)) {
  const sounds = turnSounds([{ kind: 'cast', skillId: skill.id }]).size
  if (sounds > maxSingleAction.sounds) maxSingleAction = { kind: 'skill', id: skill.id, sounds }
}
for (const item of allItems) {
  if (item.use) {
    const sounds = turnSounds([{ kind: 'item', itemId: item.id }]).size
    if (sounds > maxSingleAction.sounds) maxSingleAction = { kind: 'item-use', id: item.id, sounds }
  }
  if (item.throw) {
    const sounds = turnSounds([{ kind: 'throw', itemId: item.id, targetEnemyIdx: 0 }]).size
    if (sounds > maxSingleAction.sounds)
      maxSingleAction = { kind: 'item-throw', id: item.id, sounds }
  }
}

const activePoisonUpper = turnSounds([], allPoisons, allPoisons).size
const fivePlayerTurnUpper =
  authorBattleBaseMaximum.sounds + 5 * maxSingleAction.sounds + activePoisonUpper
// 当前 runtime 没有玩家人数上限；PAL 作者数据共六角色，额外保留更强的六人包络门禁。
const authorSixTurnUpper =
  authorBattleBaseMaximum.sounds +
  combatActorIds.length * maxSingleAction.sounds +
  activePoisonUpper

let maxSceneWithItems = { id: '', sounds: 0 }
for (const scene of scenes) {
  const sounds = await collectSceneSoundAssets({
    scene,
    inventoryItems: allItems,
    additionalRoots: itemScripts,
    sharedScripts: project.sharedScripts,
    spritesById: project.spritesById,
    signal,
  })
  if (sounds.size > maxSceneWithItems.sounds)
    maxSceneWithItems = { id: scene.id, sounds: sounds.size }
}

// 计数回归与 64 项硬预算独立核验。现版包含敌方召唤首帧音效。
const expected = {
  entryBaseMaximum: 41,
  startBattleBaseMaximum: 41,
  authorBattleBaseMaximum: 63,
  maxSceneWithItems: 26,
  maxSingleAction: 2,
  activePoisonUpper: 0,
  fivePlayerTurnUpper: 73,
  authorSixTurnUpper: 75,
  // 全预载反证计入初始技能。脚本组还包含物品私有指令（物品 293 教授两种技能）。
  legacyProgressionThree: 78,
  legacyProgressionThreeWithScripts: 85,
  legacyAuthorIntentSix: 102,
} as const
const actual = {
  maxSceneWithItems: maxSceneWithItems.sounds,
  entryBaseMaximum: entryBaseMaximum.sounds,
  startBattleBaseMaximum: startBattleBaseMaximum.sounds,
  authorBattleBaseMaximum: authorBattleBaseMaximum.sounds,
  maxSingleAction: maxSingleAction.sounds,
  activePoisonUpper,
  fivePlayerTurnUpper,
  authorSixTurnUpper,
  legacyProgressionThree: legacyFullLoadEvidence['progression-three'],
  legacyProgressionThreeWithScripts: legacyFullLoadEvidence['progression-three+script-learn'],
  legacyAuthorIntentSix: legacyFullLoadEvidence['author-intent-six'].sounds,
} satisfies Record<keyof typeof expected, number>

const violations: string[] = []
for (const [key, value] of Object.entries(actual)) {
  const reference = readOwnEntry<number>(expected, key)
  if (reference !== value) violations.push(`${key}: expected=${reference}, actual=${value}`)
}
for (const [id, value] of entryBaseEnvelopes)
  if (value.sounds > SFX_DECODE_BUDGET) violations.push(`entryBase:${id}=${value.sounds}`)
if (startBattleBaseMaximum.sounds > SFX_DECODE_BUDGET)
  violations.push(`startBattleBase:${startBattleBaseMaximum.team}=${startBattleBaseMaximum.sounds}`)
if (authorBattleBaseMaximum.sounds > SFX_DECODE_BUDGET)
  violations.push(`battleBase:${authorBattleBaseMaximum.team}=${authorBattleBaseMaximum.sounds}`)
if (maxSingleAction.sounds > SFX_DECODE_BUDGET)
  violations.push(
    `singleAction:${maxSingleAction.kind}:${maxSingleAction.id}=${maxSingleAction.sounds}`,
  )
if (fivePlayerTurnUpper > SFX_DECODE_BUDGET)
  violations.push(`fivePlayerTurnUpper=${fivePlayerTurnUpper}`)
if (authorSixTurnUpper > SFX_DECODE_BUDGET)
  violations.push(`authorSixTurnUpper=${authorSixTurnUpper}`)
if (maxScene.sounds > SFX_DECODE_BUDGET) violations.push(`scene:${maxScene.id}=${maxScene.sounds}`)
if (maxSceneWithItems.sounds > SFX_DECODE_BUDGET)
  violations.push(`sceneWithItems:${maxSceneWithItems.id}=${maxSceneWithItems.sounds}`)
const report = {
  budget: SFX_DECODE_BUDGET,
  scenes: scenes.length,
  enemyTeams: Object.keys(project.enemyTeamsById).length,
  sharedScripts: Object.keys(project.sharedScripts).length,
  startBattles: startBattles.length,
  sceneOverrideCommands,
  maxScene,
  maxSceneWithItems,
  entryBaseEnvelopes: Object.fromEntries(entryBaseEnvelopes),
  entryBaseMaximum,
  startBattleBaseMaximum,
  authorBattleBaseMaximum,
  maxSingleAction,
  activePoisonUpper,
  fivePlayerTurnUpper,
  authorSixTurnUpper,
  legacyFullLoadEvidence,
  violations,
}
process.stdout.write(`${JSON.stringify(report, null, 2)}\n`)
if (violations.length) process.exitCode = 1
