import assert from 'node:assert/strict'
import { BEAD_END } from './baihe-bead-route.mjs'
import {
  CRYPT,
  CRYPT_BATTLES,
  CRYPT_END,
  CRYPT_STEP,
  readCryptStart,
} from './baihe-crypt-route.mjs'
import { readTombStart, TOMB, TOMB_BATTLES, TOMB_END, TOMB_STEP } from './baihe-tomb-route.mjs'
import { continuousGrid } from './continuous-route.mjs'
import { verifyCaveTraversal } from './suzhou-cave-walk.mjs'
import { fieldBoundary } from './suzhou-fixed-walk.mjs'

export const tomb = {
  fragment: '046',
  entry: 'baihe-tomb',
  route: TOMB,
  start: BEAD_END,
  terminal: TOMB_END,
  startEvent: 'tomb-entrance-control',
  endEvent: 'tomb-descent-control',
  readStart: readTombStart,
  freshStep: TOMB_STEP,
  freshFacing: 'down',
  battle: TOMB_BATTLES,
  lengths: [5, 176, 3, 126, 18, 96, 15, 28, 28, 31, 5, 19, 97, 81],
  gates: [
    [1141, 11999],
    [1118, 11876],
    [1288, 12059],
    [1300, 12131],
    [1299, 12125],
    [1284, 12035],
    [1285, 12041],
    [1286, 12047],
    [1287, 12053],
    [1245, 11971],
    [1142, 12005],
    [1143, 12011],
    [1144, 12017],
    [1125, 11911],
  ],
}
export const crypt = {
  fragment: '047',
  entry: 'baihe-crypt',
  route: CRYPT,
  start: TOMB_END,
  terminal: CRYPT_END,
  startEvent: 'tomb-descent-control',
  endEvent: 'general-approach-control',
  readStart: readCryptStart,
  freshStep: CRYPT_STEP,
  freshFacing: 'up',
  battle: CRYPT_BATTLES,
  readback: [1302, 12143],
  lengths: [97, 44, 34, 31, 38, 45, 113, 116, 108, 31, 14],
  gates: [
    [1292, 12083],
    [1289, 12065],
    [1295, 12101],
    [1296, 12107],
    [1290, 12071],
    [1243, 11961],
    [1119, 11881],
    [1297, 12113],
    [1293, 12089],
    [1294, 12095],
  ],
}
// The activation belongs to the last native step before battle control.
// Pursuit, occupancy and the actual contact draw are checked separately.
function contacts(r, spec, story) {
  const ids = spec.battle.encounters.map((x) => x[1])
  assert.deepEqual(r.encounters.map((q) => Number(q.id.slice(1))).sort(), ids.sort())
  return spec.route.map((leg, i) =>
    r.encounters
      .filter((q) => q.leg === leg.id)
      .map((f) => {
        const steps = r.route.legs[i].replay.steps
        // The lure may cross a tile twice. Pin the contact to its actual
        // settlement edge, then bind the menu and full trigger in the battle proof.
        const receipt = story.inputs.find(
          (e) => e.type === 'keydown' && e.key === 'Enter' && e.atMs >= f.screens[0].atMs,
        )
        const index = steps.findLastIndex((step) => step.order < receipt.order)
        assert(index >= 0 && index + 1 < steps.length && f.menu < f.screens[0].atMs)
        assert.deepEqual(continuousGrid(steps[index].to, r.engine), f.position)
        return [Number(f.id.slice(1)), index + 1]
      }),
  )
}
export function tombWalk(r, story, fresh, source, spec) {
  const base = fieldBoundary(spec.freshStep, spec.freshFacing)
  return verifyCaveTraversal(r, story, fresh, source, {
    ...spec,
    ...spec.battle,
    contacts: contacts(r, spec, story),
    entries: spec.gates.map(([id]) => ([1243, 1245].includes(id) ? [12500, true] : null)),
    triggerOwners: [],
    boundary(trace, leg, walk) {
      const index = spec.route.indexOf(walk)
      if (index >= 0 && spec.gates[index]?.[1] >= 11999) {
        // A single-shot pressure plate may take control after this step
        // while the next key is already down. It must finish before movement.
        const last = leg.replay.steps.at(-1)
        const next = r.route.legs[index + 1].replay.steps[0]
        const actor = trace.events.findLast(
          (e) => e.kind === 'actor' && e.id === 'party' && e.order < next.order,
        )
        const state = trace.events.findLast((e) => e.kind === 'control' && e.order < next.order)
        assert.deepEqual(
          [actor.scene, actor.state.position, state.sceneVisit, state.state],
          [walk.scene, last.to, actor.sceneVisit, true],
        )
        return { scene: walk.scene, position: last.to, ready: true, dialogue: false }
      }
      if (!spec.readback || walk !== spec.freshStep) return base(trace, leg, walk)
      const { actors, scene, control, routeReady, routeDialogue } = trace.final
      assert.deepEqual(
        [control, routeReady, routeDialogue, actors.party.facing],
        [false, false, true, 'up'],
      )
      return { scene, position: actors.party.position, dialogue: true, ready: false }
    },
  })
}
