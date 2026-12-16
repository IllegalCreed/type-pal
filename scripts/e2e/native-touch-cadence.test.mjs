import assert from 'node:assert/strict'
import test from 'node:test'
import { verifyNativeTouchCadence, verifyTouchStride } from './native-touch-cadence.mjs'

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

// The downstairs touch started a new stride after stopping on the turn.
// The position tap still carries the standing pose from the previous beat.
function downstairs(walking) {
  const beat = { kind: 'actor', id: 'party', scene: 's003', sceneVisit: 7, tick: 1387 }
  const pose = { walking, stepFrame: 0, facing: 'right', position: [122, 49, 0] }
  const landing = {
    ...beat,
    source: 'commit:player.input',
    order: 11812,
    before: { ...pose, position: [121, 49, 0] },
    state: pose,
  }
  const stride = {
    ...beat,
    order: 11815,
    source: 'before:render',
    before: structuredClone(pose),
    state: { ...pose, walking: true, stepFrame: 1 },
  }
  const draw = { scene: 's003', sceneVisit: 7, tick: 1387, order: 11818 }
  return {
    stride,
    read: (...updates) => verifyTouchStride(landing, 'downstairs', [landing, ...updates], draw),
  }
}

test('a standing turn advances the foot after the position write and before its first paint', () => {
  const { stride, read } = downstairs(false)
  assert.deepEqual(read(stride), { commit: stride, phase: 1 })
})

test('a previous walking pose cannot stand in for the new contact stride', () => {
  const { stride, read } = downstairs(true)
  assert.throws(() => read(), /missing unique contact stride/)
  assert.throws(() => read({ ...stride, order: 11819 }), /missing unique contact stride/)
  assert.throws(() => read({ ...stride, sceneVisit: 8 }), /detached contact stride/)
  stride.state.stepFrame = 3
  assert.throws(() => read(stride), /wrong contact stride/)
})
