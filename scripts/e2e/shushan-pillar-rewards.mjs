import assert from 'node:assert/strict'

const names = ['李逍遥', '赵灵儿', '林月如', '巫后', '阿奴', '盖罗娇']
const ids = ['li-xiaoyao', 'zhao-linger', 'lin-yueru', 'wu-hou', 'anu', 'gai-luojiao']
const labels = ['体力', '真气', '武术', '灵力', '防御', '身法', '吉运']
const stats = [
  ['hp', 'maxHP'],
  ['mp', 'maxMP'],
  ['attack', 'attack'],
  ['magic', 'magicAttack'],
  ['defense', 'defense'],
  ['dexterity', 'speed'],
  ['flee', 'luck'],
]

// Levels start from the native party of each save. Compare gains, not
// absolute numbers from different equipment and earlier reward rolls.
function level(screen, game) {
  const item = game ? screen.data : screen.report
  const role = game ? item.roleId : ids.indexOf(item.characterId)
  const name = names[role]
  assert(name && name === (game ? item.name : screen.name))
  const [from, to] = game ? [item.level.old, item.level.cur] : [item.from, item.to]
  assert(Number.isInteger(from) && to > from)
  const gains = stats.map(([a, b], i) => {
    const [previous, next] = game
      ? i < 2
        ? [item[a].oldMax, item[a].curMax]
        : [item[a].old, item[a].cur]
      : [item.before[b], item.after[b]]
    assert(Number.isInteger(previous) && Number.isInteger(next))
    return next - previous
  })
  return [screen.kind, name, from, to, ...gains]
}

export function settlementPages(screens, game) {
  return screens.map((screen, i) => {
    if (i === 0) {
      assert.equal(screen.kind, 'exp-cash')
      return [
        screen.kind,
        game ? screen.expGained : screen.exp,
        game ? screen.cashGained : screen.cash,
      ]
    }
    if (screen.kind === 'level-up') return level(screen, game)
    const info = game ? screen.data : screen
    assert(names.includes(info.name))
    if (game) assert.equal(info.name, names[info.roleId])
    if (screen.kind === 'learn-magic') {
      assert(info.magicName)
      return [screen.kind, info.name, info.magicName]
    }
    assert.equal(screen.kind, game ? 'hidden-exp-up' : 'hidden-up')
    const label = game ? labels[info.statLabelWord - 49] : info.statLabel
    assert(labels.includes(label) && Number.isInteger(info.delta) && info.delta > 0)
    return ['hidden-up', info.name, label, info.delta]
  })
}

// The script stops world music before the fight. Game replaces victory
// directly. Reforge restores that stopped world during the frozen reward,
// then starts 36. Preserve both raw transitions in the per-side receipt.
export function mingScore(ctx, events) {
  const game = ctx.r.engine === 'game'
  const expected = [
    ['music-stop', 81],
    ['music-start', 22],
    ['music-stop', 22],
    ['music-start', 45],
    ['music-start', 18],
    ['music-start', 2],
  ]
  const tower = ['music-start', 36]
  assert.deepEqual(
    events.map((e) => [e.kind, e.track]),
    [...expected, ...(game ? [] : [['music-stop', 2]]), tower],
  )
  const finish = ctx.recording.events.filter(
    (t) => t.kind === (game ? 'battle-finished' : 'defeated-script-end'),
  )
  assert.equal(finish.length, 1)
  const at = finish[0]
  const start = events.at(-1)
  if (!game) assert.equal(events.at(-2).order, at.order + 1)
  assert(
    start.order > at.order && start.atMs >= at.atMs && start.atMs - at.atMs < 100,
    'late score after Ming',
  )
  const held = ctx.rows.filter((q) => q.atMs >= at.atMs && q.atMs < start.atMs)
  assert(
    held.every((t) => t.effects.held && !t.world),
    'music restored over a live scene',
  )
  const next = ctx.rows.find((t) => t.atMs >= at.atMs && t.world)
  assert(next?.world.scene === 's153' && next.atMs >= start.atMs)
  return [...expected, tower]
}
