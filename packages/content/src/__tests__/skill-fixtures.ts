import type { SkillData } from '../skill.js'

export function minimalSkill() {
  return {
    id: '370',
    name: '技能370',
    desc: '',
    cost: {},
    usableOutsideBattle: false,
    target: 'oneEnemy',
    effects: [],
    animation: { effectSprite: 1 },
  } satisfies SkillData
}

export function skillDocument(fields: Record<string, unknown> = {}) {
  return { skills: [{ ...minimalSkill(), ...fields }], levelUp: {} }
}
