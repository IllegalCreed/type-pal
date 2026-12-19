import assert from 'node:assert/strict'

// The inn and early Suzhou recordings use the same two allies in slot order.
// A slot here identifies a combatant in these encounters, not a global role.
export const storyPartyIds = ['li-xiaoyao', 'zhao-linger']
export function unitCommand(turn, slot, action, game) {
  const kind = game
    ? ({ magic: 'cast', 'throw-item': 'throw' }[action.type] ?? action.type)
    : action.kind
  return {
    turn,
    actorId: storyPartyIds[slot],
    kind,
    itemId: kind === 'throw' ? String(game ? action.actionId : action.itemId) : null,
    skillId: kind === 'cast' ? String(game ? action.actionId : action.skillId) : null,
    target: game
      ? action.target === -1
        ? null
        : action.target
      : (action.targetEnemyIdx ?? action.targetAllyIdx ?? action.targetPlayerIdx ?? null),
  }
}

export function bindBattleMenu(menu, composites) {
  const draw = (atMs) => composites.find((row) => row.atMs >= atMs)
  const frame = draw(menu.atMs)
  assert(frame, 'native battle menu was never composited')
  // A fighter and the menu can be drawn separately into the same submitted canvas.
  const beforeMenu = ({ atMs }) => draw(atMs)?.id < frame.id
  return { frame, draw, beforeMenu }
}
