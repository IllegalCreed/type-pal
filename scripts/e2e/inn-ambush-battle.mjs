import assert from 'node:assert/strict'
import { playStoryBattle } from './story-battle-playback.mjs'

function battlePlan({ turn, selectingPlayerId: actorId, snapshot }) {
  const li = actorId === 'li-xiaoyao'
  const enemies = snapshot.enemies.filter(({ alive }) => alive)
  const leader = enemies.find(({ species }) => species === 'enemy-485')
  const attack = { turn, actorId, kind: 'throw', targetSide: 'enemy' }
  if (turn === 1) return { ...attack, itemId: li ? '70' : '71', targetId: null }
  if (turn === 2) {
    if (li) return { ...attack, itemId: '69', targetId: null }
    if (leader) return { ...attack, itemId: '179', targetId: leader.id }
  }
  if (turn === 3) return { ...attack, itemId: li ? '68' : '67', targetId: null }
  const wounded = snapshot.players
    .filter(({ hp }) => hp > 0 && hp < 70)
    .sort((a, b) => a.hp - b.hp)[0]
  if (wounded)
    return {
      turn,
      actorId,
      kind: 'cast',
      skillId: li ? '296' : '297',
      targetSide: 'player',
      targetId: wounded.id,
    }
  const target = enemies.find(({ species }) => species === 'enemy-495') ?? leader
  assert(target, 'the native battle has no active opponent')
  return {
    turn,
    actorId,
    kind: 'cast',
    skillId: li ? '345' : '327',
    targetSide: 'enemy',
    targetId: target.id,
  }
}

export function playInnAmbush(context) {
  return playStoryBattle(context, battlePlan)
}
