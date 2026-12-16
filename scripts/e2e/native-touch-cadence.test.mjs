import assert from 'node:assert/strict'
import test from 'node:test'
import { verifyNativeTouchCadence } from './native-touch-cadence.mjs'

const from = { scene: 's001', sceneVisit: 1 }
const source = (order, tick) => ({ ...from, order, tick })

// Game may enter the kitchen before the palette effect. The command is
// reported second in effects, even though it executes before the palette.
function transfer(sourceDraws) {
  verifyNativeTouchCadence({
    landing: source(10, 20),
    delay: 2,
    dispatch: source(19, 22),
    effects: [{ scene: 's003', sceneVisit: 3, order: 23, tick: 22 }, source(19, 22)],
    sourceDraws,
    label: 'kitchen',
  })
}

test('contact can be painted repeatedly while waiting for the first native effect', () => {
  transfer([source(11, 20), source(12, 20), source(14, 21), source(18, 21)])
})

for (const [name, draws] of [
  ['world beat runs backwards', [source(11, 20), source(12, 21), source(14, 20)]],
  ['draw order runs backwards', [source(12, 20), source(11, 21)]],
  ['missing the intervening beat', [source(11, 20), source(14, 22)]],
  [
    'only a different visit supplies the landing',
    [{ ...source(11, 20), sceneVisit: 2 }, source(14, 21)],
  ],
]) {
  test(`reject a broken touch lead: ${name}`, () => {
    assert.throws(() => transfer(draws), /kitchen: missing a source touch pose world beat/)
  })
}
