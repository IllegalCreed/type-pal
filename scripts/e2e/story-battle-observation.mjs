import assert from 'node:assert/strict'
import { bossObserver } from './boss-entrances/observe.mjs'
import { islandEntranceObserverScript } from './island-entrance-trace.mjs'
import { palacePresentationObserver } from './palace-overnight-presentation.mjs'

/** Extend the Q2 draw taps to include both sides and the real magic blits. */
function installStoryBattleDraws(engine) {
  const evidence = globalThis.__battleEvidence
  const identities = new WeakMap()
  const previous = new Map()
  // The first paint of a new battle must be recorded even for a player
  // whose sprite, coordinates and opening pose match the previous fight.
  evidence.beginEncounter = () => previous.clear()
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

export function observeStoryBattle(scenes, options) {
  const { engine } = options
  const game = engine === 'game'
  const battleObservation = bossObserver(options)
  const fixtureRouteTap = 'globalThis.__routeObserve(source, {'
  assert.equal(battleObservation.split(fixtureRouteTap).length, 2)
  return [
    // The continuous world recorder supplies the sole visit identity to the movement waiter.
    battleObservation.replace(fixtureRouteTap, 'globalThis.__innAmbushFixtureRoute?.(source, {'),
    `(${installStoryBattleDraws})(${JSON.stringify(engine)})`,
    islandEntranceObserverScript(scenes, {
      compactReforgeScenes: game ? [] : scenes,
      recordSpace: game,
      recordDispatchClock: true,
      longDialogue: (!game || options.longGameVisit === true) && options.longDialogue,
    }),
    palacePresentationObserver(engine, scenes, !game),
  ].join(';')
}
