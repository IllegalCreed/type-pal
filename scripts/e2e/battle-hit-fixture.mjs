// Deterministic renderer facts exercise the judge. The native captures provide product evidence.
export function battlePainter(observer, attack) {
  let clockMs = 0
  return function paint({
    player = [240, 170, 0, 0],
    foe = [100, 110, 0],
    fading = false,
    animation = attack,
    turn = 1,
    phase = 'performAction',
    selecting = false,
    number,
    elapsedMs = 40,
  } = {}) {
    clockMs += elapsedMs
    observer.beginFrame('reforge:BattleSession.render', {
      clockMs,
      phase,
      turn,
      selecting,
      animation,
    })
    const [x, y, frameIndex, colorShift] = player
    const drawn = { x, y, colorShift }
    observer.labelFighter(drawn, 'player', 0, false, 7)
    observer.fighterDrawn(drawn, frameIndex)
    if (foe) {
      const enemy = { x: foe[0], y: foe[1] }
      observer.labelFighter(enemy, 'enemy', 0, fading, foe[2])
      observer.fighterDrawn(enemy)
    }
    if (number !== undefined) {
      const damage = {}
      observer.labelNumber(damage, 'player', 0)
      observer.numberDrawn(damage, number, 'blue', 246, 95, 0)
    }
    if (selecting) {
      observer.panelDrawn(0)
      observer.panelDrawn(1)
    }
    if (phase === 'won') observer.settlementDrawn('exp-cash')
    observer.endFrame()
    return clockMs
  }
}
