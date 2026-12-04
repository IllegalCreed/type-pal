/** Extend the Q2 draw taps to include both sides and the real magic blits. */
export function installInnAmbushBattleDraws(engine) {
  const evidence = globalThis.__battleEvidence
  const identities = new WeakMap()
  const previous = new Map()
  const label = evidence.labelFighter
  const draw = evidence.fighterDrawn
  const change = (key, kind, value) => {
    const encoded = JSON.stringify(value)
    if (previous.get(key) === encoded) return
    previous.set(key, encoded)
    globalThis.__defeat.event(kind, value)
  }
  const currentAction = () =>
    engine === 'game'
      ? (globalThis.__tpgs.battleState?.battleAnim?.kind ?? null)
      : (globalThis.__rfBattle?.state.lastAction?.kind ?? null)
  evidence.labelFighter = (fighter, side, slot, fading, frame, asset) => {
    label(fighter, side, slot, fading, frame)
    if (fighter) identities.set(fighter, { side, slot, fading, frame, asset })
  }
  evidence.fighterDrawn = (fighter, frame) => {
    draw(fighter, frame)
    const actor = identities.get(fighter)
    if (!actor) return
    const displayed = frame ?? actor.frame
    const bitmap = engine === 'game' ? fighter.frame : fighter.sprite?.frames[displayed]
    const value = {
      ...actor,
      frame: displayed,
      x: fighter.x,
      y: fighter.y,
      size: bitmap ? [bitmap.width, bitmap.height] : null,
      alpha: fighter.alpha ?? null,
    }
    change(`${actor.side}:${actor.slot}`, 'fighter-drawn', value)
  }
  evidence.magicOverlayDrawn = (x, y, frame, source) => {
    const bitmap = source?.sprite?.frames[frame]
    change(`effect:${x}:${y}`, 'effect-drawn', {
      x,
      y,
      frame,
      action: currentAction(),
      source: typeof source === 'number' ? source : null,
      size: bitmap ? [bitmap.width, bitmap.height] : null,
    })
  }
  evidence.physicalOverlayDrawn = (x, y, frame) => {
    change(`physical:${x}:${y}`, 'effect-drawn', { x, y, frame, action: 'physical' })
  }
}
