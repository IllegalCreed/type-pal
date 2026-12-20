/**
 * 战后按顺序处理存活角色的主经验、隐藏经验与补学技能，返回金额供宿主入账。
 * 主升级后的体力与真气回满到隐藏成长后的上限。半恢复可由宿主推迟到战后脚本完成。
 * SDLPal 对照见 battle.c 的 PAL_BattleWon 和 global.c 的 PAL_PlayerLevelUp。
 */
import type { ActorDef } from './actor.js'
import { type CharacterInstance, HIDDEN_STAT_KEYS, type HiddenStatKey } from './character.js'
import { checkLevelGrowthCount, MAX_GROWTH_STEPS } from './growth-limit.js'
import type { LevelUpSkill } from './skill.js'

const MAX_LEVEL = 99
const STAT_CAP = 999

/** One draw per growth roll from a [0, 1) source, with both integer endpoints included. */
function rollGrowth(rng: () => number, minimum: number, maximum: number): number {
  return minimum + Math.floor(rng() * (maximum - minimum + 1))
}

/** 原版 PAL_PlayerLevelUp 会修改的最小持久属性集合；战斗核可用快照复用同一成长公式。 */
export interface LevelGrowthTarget {
  level: number
  maxHP: number
  maxMP: number
  attack: number
  magicAttack: number
  defense: number
  speed: number
  luck: number
}

export interface LevelGrowthDelta {
  level: number
  maxHP: number
  maxMP: number
  attack: number
  magicAttack: number
  defense: number
  speed: number
  luck: number
}

/**
 * 原版角色成长唯一实现。每次请求都掷一轮成长，即使角色已经 99 级也保留属性成长，
 * 但等级本身钳在 99；本函数不处理经验、技能或 HP/MP 回满。
 */
export function applyLevelGrowth(
  target: LevelGrowthTarget,
  levels: number,
  rng: () => number = Math.random,
): LevelGrowthDelta {
  const count = Math.max(0, Math.floor(levels))
  checkLevelGrowthCount(count)
  const before = { ...target }
  for (let index = 0; index < count; index++) {
    target.level = Math.min(MAX_LEVEL, target.level + 1)
    target.maxHP = Math.min(STAT_CAP, target.maxHP + 10 + rollGrowth(rng, 0, 7))
    target.maxMP = Math.min(STAT_CAP, target.maxMP + 8 + rollGrowth(rng, 0, 5))
    target.attack = Math.min(STAT_CAP, target.attack + 4 + rollGrowth(rng, 0, 1))
    target.magicAttack = Math.min(STAT_CAP, target.magicAttack + 4 + rollGrowth(rng, 0, 1))
    target.defense = Math.min(STAT_CAP, target.defense + 2 + rollGrowth(rng, 0, 1))
    target.speed = Math.min(STAT_CAP, target.speed + 2 + rollGrowth(rng, 0, 1))
    target.luck = Math.min(STAT_CAP, target.luck + 2)
  }
  return {
    level: target.level - before.level,
    maxHP: target.maxHP - before.maxHP,
    maxMP: target.maxMP - before.maxMP,
    attack: target.attack - before.attack,
    magicAttack: target.magicAttack - before.magicAttack,
    defense: target.defense - before.defense,
    speed: target.speed - before.speed,
    luck: target.luck - before.luck,
  }
}

/** 抓属性快照(升级屏 old/cur;体力/真气原版显 cur/max)。 */
function snapshotStats(c: CharacterInstance): StatSnapshot {
  return {
    level: c.level,
    hp: c.hp,
    maxHP: c.maxHP,
    mp: c.mp,
    maxMP: c.maxMP,
    attack: c.attack,
    magicAttack: c.magicAttack,
    defense: c.defense,
    speed: c.speed,
    luck: c.luck,
  }
}

export interface RewardInput {
  exp: number
  cash: number
  /** 每个角色的战斗行为计数。无记录时跳过隐藏成长。 */
  hiddenCounts?: Record<string, HiddenCounts>
  /** 世界战斗需等战后脚本结束才半恢复。独立结算默认立即恢复。 */
  deferRecovery?: boolean
  /** 持久限用次数已经用尽的技能不再授予。 */
  isSkillExhausted?: (characterId: string, skillId: string) => boolean
}

/** 升级屏 8 属性快照(顺序 = 原版 battle.c:1141-1148:修行/体力/真气/武术/灵力/防御/身法/吉运)。
 *  体力/真气原版显 cur/max(192/326 → 339/339),故带当前 hp/mp。 */
export interface StatSnapshot {
  level: number
  hp: number
  maxHP: number
  mp: number
  maxMP: number
  attack: number
  magicAttack: number
  defense: number
  speed: number
  luck: number
}

export interface LevelUpReport {
  characterId: string
  from: number
  to: number
  /** 升级前的属性快照，供结算画面对照。 */
  before: StatSnapshot
  after: StatSnapshot
}

export interface RewardReport {
  exp: number
  cash: number
  levelUps: LevelUpReport[]
  /** 按结算顺序记录隐藏属性的实际增幅，每条单独显示。 */
  hiddenUps: HiddenUpReport[]
  /** 本次新增的习得，可独立于主等级提升。 */
  learned: { characterId: string; skillId: string }[]
}

/** 隐藏经验一条提升(结算屏「{name}{属性}提升 {delta}」)。 */
export interface HiddenUpReport {
  characterId: string
  stat: HiddenStatKey
  delta: number
}

/** 战斗内行为计数(per 角色;attack+1/血+R(2,3)、防+2、法+R(2,3)/灵+1 —— fight.c 考证)。 */
export type HiddenCounts = Partial<Record<HiddenStatKey, number>>

type HiddenPlan = Partial<Record<HiddenStatKey, { level: number; exp: number; rolls: number }>>

/**
 * 先核全队所需的成长次数。超限时不改先结算的角色，也不提前消费随机数。
 * 沿用 PAL_BattleWon 的 CHECK_HIDDEN_EXP 算序，先截断分摊值再翻倍。
 * 99 级仍逐次扣门槛，小数门槛不能用整除推算掷点次数。
 */
function planHiddenGrowth(
  c: CharacterInstance,
  counts: HiddenCounts,
  expGained: number,
  expTable: readonly number[],
  initialPoolLevel: number,
): HiddenPlan | undefined {
  let total = 0
  for (const key of HIDDEN_STAT_KEYS) total += counts[key] ?? 0
  if (total <= 0) return undefined
  const plan: HiddenPlan = {}
  for (const key of HIDDEN_STAT_KEYS) {
    const pool = c.hiddenExp?.[key]
    let level = Math.min(pool?.level ?? initialPoolLevel, MAX_LEVEL)
    let exp = Math.trunc((expGained * (counts[key] ?? 0)) / total) * 2 + (pool?.exp ?? 0)
    let rolls = 0
    while (true) {
      const threshold = expTable[level]
      if (threshold === undefined || threshold <= 0 || exp < threshold) break
      if (rolls === MAX_GROWTH_STEPS)
        throw new Error(`${c.id}.${key} 隐藏成长次数不能超过 ${MAX_GROWTH_STEPS}`)
      rolls++
      exp -= threshold
      if (level < MAX_LEVEL) level++
    }
    const remainder = exp & 0xffff // 仅池的经验余数按 WORD 回存。
    if (rolls || pool?.level !== level || pool.exp !== remainder)
      plan[key] = { level, exp: remainder, rolls }
  }
  return plan
}

/** 主升级之后按固定属性顺序逐次掷点。隐藏成长不受主升级的属性上限约束。 */
function applyHiddenExp(
  c: CharacterInstance,
  plan: HiddenPlan,
  rng: () => number,
): HiddenUpReport[] {
  const ups: HiddenUpReport[] = []
  c.hiddenExp ??= {}
  const pools = c.hiddenExp
  for (const k of HIDDEN_STAT_KEYS) {
    const step = plan[k]
    if (!step) continue
    pools[k] ??= { level: step.level, exp: 0 }
    const pool = pools[k]
    let delta = 0
    for (let i = 0; i < step.rolls; i++) {
      const inc = rollGrowth(rng, 1, 2)
      c[k] += inc
      delta += inc
    }
    pool.level = step.level
    pool.exp = step.exp
    if (delta > 0) ups.push({ characterId: c.id, stat: k, delta })
  }
  return ups
}

/**
 * 入账 + 升级 + 半恢复(原地修改 party/learnedSkills;money 由返回值加)。
 * @param rng [0,1) 随机源(成长掷骰)。
 */
export function grantBattleRewards(
  party: CharacterInstance[],
  learnedSkills: Record<string, string[]>,
  actorsById: Record<string, ActorDef>,
  levelUp: Record<string, LevelUpSkill[]>,
  input: RewardInput,
  rng: () => number = Math.random,
): RewardReport {
  const levelUps: LevelUpReport[] = []
  const hiddenUps: HiddenUpReport[] = []
  const learned: RewardReport['learned'] = []
  const awards = party
    .filter((c) => c.hp > 0)
    .map((c) => {
      const battler = actorsById[c.template]?.battler
      const expTable = battler?.leveling?.expTable
      const counts = input.hiddenCounts?.[c.id]
      const hidden =
        expTable && counts
          ? planHiddenGrowth(c, counts, input.exp, expTable, battler.baseStats.level)
          : undefined
      return { c, expTable, hidden }
    })
  for (const { c, expTable, hidden } of awards) {
    if (!expTable) {
      c.exp += input.exp
      continue
    }
    const from = c.level
    const before = snapshotStats(c)
    let exp = c.exp + input.exp
    while (true) {
      const threshold = expTable[c.level]
      if (threshold === undefined || threshold <= 0 || exp < threshold) break
      if (c.level >= MAX_LEVEL) {
        // 满级不再成长。直接取余，避免极小门槛的减法永远无法推进。
        exp %= threshold
        break
      }
      exp -= threshold
      applyLevelGrowth(c, 1, rng)
      c.hp = c.maxHP // 升级回满(battle.c:1115-1116)
      c.mp = c.maxMP
    }
    c.exp = exp
    const leveledUp = c.level > from
    if (leveledUp)
      levelUps.push({
        characterId: c.id,
        from,
        to: c.level,
        before,
        after: snapshotStats(c),
      })
    if (hidden) {
      hiddenUps.push(...applyHiddenExp(c, hidden, rng))
      // 原版 battle.c:1289–1292 在隐藏成长后同步本次主升级角色的当前 HP/MP。
      if (leveledUp) {
        c.hp = c.maxHP
        c.mp = c.maxMP
      }
    }

    // PAL_BattleWon 在主升级循环外按当前等级扫描习得表（battle.c:1298–1328）。
    const rules = Object.hasOwn(levelUp, c.template) ? levelUp[c.template] : undefined
    let skills = Object.hasOwn(learnedSkills, c.id) ? learnedSkills[c.id] : undefined
    for (const { level, skillId } of rules ?? []) {
      if (level > c.level || skills?.includes(skillId) || input.isSkillExhausted?.(c.id, skillId))
        continue
      if (!skills) {
        skills = []
        Object.defineProperty(learnedSkills, c.id, {
          value: skills,
          configurable: true,
          enumerable: true,
          writable: true,
        })
      }
      skills.push(skillId)
      learned.push({ characterId: c.id, skillId })
    }
  }
  if (!input.deferRecovery) recoverBattleParty(party)
  return { exp: input.exp, cash: input.cash, levelUps, hiddenUps, learned }
}

/** battle.c:1342–1353，按当前缺口恢复一半，含 0 HP 的参战队员。 */
export function recoverBattleParty(party: readonly CharacterInstance[]): void {
  for (const c of party) {
    c.hp += Math.floor((c.maxHP - c.hp) / 2)
    c.mp += Math.floor((c.maxMP - c.mp) / 2)
  }
}
