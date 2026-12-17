import assert from 'node:assert/strict'
import { test } from 'node:test'
import { compareEnemyCast } from './battle-enemy-cast-presentation.mjs'
import { battleFoundationScenario } from './battle-foundation-scenarios.mjs'
import { validateBattlePresentation } from './battle-presentation.mjs'
import { firstNumberDraws } from './battle-rendered-frames.mjs'
import { traceSandbox } from './battle-trace-fixture.mjs'

// Taoist 512, spell 313. Retain the pose and number fields consumed by the cast judge.
// The full renderer also checks paint order and the coordinates of all three effects.
function taoistCast() {
  const { expected } = battleFoundationScenario('enemy-magic-all')
  const frames = []
  const feet = [
    [200, 176],
    [256, 152],
  ]
  const draw = (clockMs, frameIndex, x = 116, y = 118) => {
    const payload = {
      enemies: [{ slot: 0, frameIndex, x, y }],
      players: feet.map(([x, y], slot) => ({
        slot,
        x,
        y,
        frameIndex: slot === 0 ? 3 : 0,
        colorShift: 0,
      })),
      numbers: [],
    }
    frames.push({ clockMs, atMs: clockMs, seq: frames.length, order: frames.length, payload })
    return payload
  }
  draw(0, 0, 100, 110)
  draw(40, 0, 112, 116)
  draw(80, 0)
  for (let index = 1; index <= 8; index++) draw(80 + index * 40, index)
  draw(480, 9)
  const fire = (time, index) => {
    const payload = draw(time, 9)
    payload.players[1].frameIndex = 3
    payload.magicOverlays = [0, 1, 2].map(() => ({ spriteChunk: 36, frameIndex: index }))
    return payload
  }
  fire(520, 0)
  const redraw = fire(540, 0)
  for (let i = 1; i < 40; i++) fire(520 + i * 50, i % 20)

  const reaction = [
    [0, 0, 6],
    [4, 2, 6],
    [6, 3, 6],
    [7, 3, 0],
  ].map(([dx, dy, colorShift], i) => {
    const payload = draw(2520 + i * 40, 9)
    for (const player of payload.players) {
      if (i === 0)
        payload.numbers.push({
          side: 'player',
          slot: player.slot,
          tone: 'blue',
          value: 30,
          numberId: player.slot,
          right: player.x + 6,
          y: player.y - 75,
          age: 0,
        })
      player.frameIndex = 4
      player.colorShift = colorShift
      player.x += dx
      player.y += dy
    }
    return payload
  })
  draw(2720, 0, 100, 110)
  const check = () => {
    const findings = []
    compareEnemyCast(
      frames,
      [null, frames[1]],
      expected,
      undefined,
      firstNumberDraws(frames),
      expected.enemyCasts[0],
      (_, rule) => findings.push(rule),
    )
    return findings
  }
  return { redraw, reaction, check }
}

test('all three spell points stay in step on a refresh of the same FIRE frame', () => {
  const { redraw, check } = taoistCast()
  assert.deepEqual(check(), [])
  redraw.magicOverlays[1].frameIndex = 1
  assert.deepEqual(check(), ['enemy-cast-fire-frames'])
})

test('correct first and last damage poses cannot hide a missing ally during recoil', () => {
  const { reaction, check } = taoistCast()
  assert.deepEqual(check(), [])
  reaction[1].players.pop()
  assert.deepEqual(check(), ['enemy-cast-target-reaction'])
})

test('an empty cast plan cannot opt a scripted enemy spell out of verification', () => {
  const scenario = battleFoundationScenario('enemy-magic-all')
  const port = traceSandbox('game', scenario.id).__battleEvidence
  port.start(scenario.expected.start, 'battle:start')
  port.beginFrame('game:BattlePresent.draw', {
    clockMs: 0,
    turn: 1,
    phase: 'selectAction',
    selecting: true,
    animation: null,
  })
  for (const player of scenario.expected.start.players) port.panelDrawn(player.slot)
  port.endFrame()
  const trace = port.read()
  const verdict = () => validateBattlePresentation(trace, scenario).findings
  // No cast was drawn. With an intact oracle, this belongs to the recording.
  assert(verdict().some(({ rule }) => rule === 'enemy-cast-render-edges'))
  scenario.expected.enemyCasts = []
  assert.deepEqual(
    verdict().map(({ domain, rule }) => [domain, rule]),
    [['oracle', 'enemy-cast-expectation']],
  )
})
