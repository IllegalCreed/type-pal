import { isDeepStrictEqual as same } from 'node:util'
import { battlePlaybackIssue } from './battle-audio-cues.mjs'
import { checkBuffs, checkGroupAttack, checkTrancePresentation } from './battle-buff-rules.mjs'
import {
  checkAttackStatusEffect,
  checkConfusion,
  checkOverlappingStatuses,
} from './battle-control-status-rules.mjs'
import { validBattleFrames } from './battle-rendered-frames.mjs'
import {
  checkBuffedPuppet,
  checkPuppet,
  checkRevivalPortraits,
  checkTranceRevival,
} from './battle-revival-rules.mjs'
import { checkSpecialMagic } from './battle-special-magic-rules.mjs'
import { confirmKey, countItem } from './battle-status-observations.mjs'
import { projectBattleBusinessTrace } from './battle-trace-contract.mjs'

export function checkStatusRules(trace, scenario, configured, inputs, menu) {
  const { id, family } = scenario
  const findings = [],
    facts = []
  const check = (rule, actual, expected) => {
    facts.push({ rule, actual })
    if (!same(actual, expected)) findings.push({ rule, actual, expected })
  }
  const business = projectBattleBusinessTrace(trace)
  check(
    '原生初始阵容、敌槽与库存',
    [
      business.start.players.map(({ id, hp, mp }) => [id, hp, mp]),
      business.start.enemies
        .filter(Boolean)
        .map(({ id, slot, templateId }) => ({ id, slot, templateId })),
      business.start.inventory,
    ],
    [
      scenario.party.map(({ id, hp }) => [id, hp, 100]),
      configured.enemies,
      configured.game.fixture.inventory
        .map(({ itemId, count }) => ({ itemId: String(itemId), count }))
        .sort((a, b) => a.itemId.localeCompare(b.itemId)),
    ],
  )
  check('所有真实选招及顺序', business.commands, scenario.commands)
  check(
    '选招与真实键盘回执配对',
    scenario.commands.every(({ kind }, index) =>
      inputs.some(
        ({ commandIndex, key }) =>
          commandIndex === index && key === (kind === 'defend' ? 'KeyD' : confirmKey(trace)),
      ),
    ),
    true,
  )
  const defeat = id === 'puppet-all-dead'
  check(
    '正常战果结算',
    [trace.terminal.result, trace.terminal.settlementCount],
    defeat ? ['defeat', 0] : ['victory', 1],
  )
  for (const { itemId, order, actorSide, before, after } of trace.actions)
    if (itemId && actorSide !== 'enemy')
      check(
        `道具 ${itemId} @${order} 实际消耗一次`,
        countItem(before, itemId) - countItem(after, itemId),
        1,
      )
  const frames = trace.presentations.filter(({ kind }) => kind === 'battle-frame')
  const issue = validBattleFrames(frames, trace.engine, configured.party.length)
    ? battlePlaybackIssue(trace)
    : 'native battle frames'
  if (issue) {
    findings.push({ rule: issue })
    return { facts, findings }
  }
  check(
    '实际画帧、动作和启播均有原件',
    [
      frames.length > 0,
      trace.actions.length > 0,
      (trace.audioEvents ?? []).some(({ kind }) => kind === 'sfx-start'),
    ],
    [true, true, true],
  )
  if (id.startsWith('equipped-dual-all')) checkGroupAttack(trace, scenario, frames, inputs, check)
  else if (family === 'buff') checkBuffs(trace, id, frames, check)
  else if (family === 'puppet') checkPuppet(trace, id, frames, check)
  else if (id === 'trance-after-revival') checkTranceRevival(trace, frames, check)
  else if (family === 'revival')
    checkBuffedPuppet(trace, id === 'puppet-buffs-expire', frames, check)
  else if (family === 'confusion') checkConfusion(trace, scenario, frames, check)
  else if (family === 'silence') checkAttackStatusEffect(trace, id, frames, check)
  else if (family === 'special-magic') checkSpecialMagic(trace, id, frames, check)
  else if (family === 'overlap') checkOverlappingStatuses(trace, id, frames, inputs, menu, check)
  else throw new Error(`unknown status trial family: ${family}`)
  if (id.startsWith('trance-'))
    checkTrancePresentation(trace, frames, id === 'trance-after-revival' ? 0 : 1, check)
  if (family === 'revival')
    checkRevivalPortraits(
      trace,
      frames,
      id === 'trance-after-revival',
      id === 'puppet-buffs-expire',
      check,
    )
  return { facts, findings }
}
