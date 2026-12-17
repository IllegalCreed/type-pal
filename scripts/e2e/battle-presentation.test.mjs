import assert from 'node:assert/strict'
import { test } from 'node:test'
import { battleFoundationScenario } from './battle-foundation-scenarios.mjs'
import { validateBattlePresentation } from './battle-presentation.mjs'
import { validateBattleTrace } from './battle-trace-contract.mjs'
import {
  battleState,
  decision,
  medicineOracle,
  recordMedicineBattle,
  soundBuffer,
  traceSandbox,
  useMedicine,
} from './battle-trace-fixture.mjs'

test('a complete logical trace still requires native render observations', () => {
  const fixture = medicineOracle()
  const trace = recordMedicineBattle('game').trace
  assert.equal(validateBattleTrace(trace, fixture).status, 'passed')
  const result = validateBattlePresentation(trace, fixture)
  assert.equal(result.status, 'rejected')
  assert.deepEqual(result.findings, [
    { domain: 'integrity', rule: 'rendered-frame-stream', count: 0 },
  ])
})

test('victory with experience shows the reward page before later settlement pages', () => {
  // Only the selection and result drawings matter here. Combat is checked from full recordings.
  const { start, terminal } = battleFoundationScenario('player-party-healing').expected
  const fixture = { id: 'victory-pages', expected: { start, terminal, actions: [] } }
  const observer = traceSandbox('game', fixture.id).__battleEvidence
  observer.start(start, 'battle:start')
  for (const [index, page] of [null, 'exp-cash', 'learn-magic'].entries()) {
    observer.beginFrame('game:BattlePresent.draw', {
      clockMs: index * 40,
      turn: page ? 2 : 1,
      phase: page ? 'won' : 'selectAction',
      selecting: !page,
      animation: null,
    })
    if (page) observer.settlementDrawn(page)
    else for (const player of start.players) observer.panelDrawn(player.slot)
    observer.endFrame()
  }
  const trace = observer.read()
  const verdict = () => validateBattlePresentation(trace, fixture).findings.map(({ rule }) => rule)
  assert.deepEqual(verdict(), [])
  const firstPage = trace.presentations[1].payload
  firstPage.settlement = 'learn-magic'
  assert.deepEqual(verdict(), ['settlement-reward-page'])
  firstPage.settlement = 'exp-cash'
  firstPage.phase = 'performAction'
  assert.deepEqual(verdict(), ['settlement-draw-phase'])
})

test('battle audio ties each repeated cue to its own native start and the rendered action', () => {
  const fixture = { id: 'same-cue-twice', expected: { start: battleState(50, 30, 2) } }
  const assetId = 'sound.pal.050'
  const attack = { ...decision('lantern-a', 'attack', 'hero'), actorSide: 'enemy' }
  fixture.expected.actions = [
    { ...attack, before: battleState(50, 30, 2), after: battleState(49, 30, 2) },
  ]
  fixture.expected.audioCues = [
    { actionIndex: 0, kind: 'enemy-windup', assetId },
    { actionIndex: 0, kind: 'enemy-impact', assetId },
  ]
  fixture.expected.audioSourceFrames = { [assetId]: 3 }
  const observer = traceSandbox('game', fixture.id).__battleEvidence
  const buffer = soundBuffer()
  observer.audioDecoded(
    assetId,
    buffer,
    '/extracted/sounds/50.wav',
    'game:AudioManager.loadSfx:decodeAudioData',
  )
  observer.start(battleState(50, 30, 2), 'battle:start')
  const play = () => {
    const cue = observer.audioRequested(assetId, 'game:AudioManager.playSfx')
    observer.audioStarted(
      cue,
      assetId,
      buffer,
      { state: 'running', currentTime: 1 },
      'game:AudioManager.play:AudioBufferSourceNode.start',
    )
  }
  play()
  const render = (clockMs, phase, animation = null) => {
    const selecting = phase === 'selectAction'
    observer.beginFrame('game:BattlePresent.draw', {
      clockMs,
      phase,
      selecting,
      turn: 1,
      animation,
    })
    if (selecting) {
      observer.panelDrawn(0)
      observer.panelDrawn(1)
    }
    if (phase === 'won') observer.settlementDrawn('exp-cash')
    observer.endFrame()
  }
  render(0, 'selectAction')
  observer.command({ ...useMedicine, source: 'selection:commit' })
  render(40, 'performAction', attack)
  play()
  play()
  render(120, 'won')
  const trace = observer.read()
  // The judge fixture has fixed recorder times so a paused Node worker cannot shift a cue.
  for (const event of [...trace.presentations, ...trace.audioEvents]) event.atMs = event.order
  const result = validateBattlePresentation(trace, fixture)
  assert.equal(result.status, 'passed')
  assert.deepEqual(
    result.audio.beforeFirstCommand.map(({ request }) => request.cueId),
    [0],
  )
  assert.deepEqual(
    result.audio.cues.map(({ start, buffer }) => [start.cueId, start.bufferId, buffer.peak]),
    [
      [1, 0, 0.5],
      [2, 0, 0.5],
    ],
  )
  const requestedOnly = structuredClone(trace)
  requestedOnly.audioEvents = requestedOnly.audioEvents.filter(
    (event) => !(event.kind === 'sfx-start' && event.cueId === 2),
  )
  assert.deepEqual(
    validateBattlePresentation(requestedOnly, fixture).findings.map(({ rule, kind }) => [
      rule,
      kind,
    ]),
    [['audio-cue-start-missing', 'enemy-impact']],
  )
  const late = structuredClone(trace)
  for (const event of late.audioEvents) if (event.cueId === 1) event.atMs += 100
  assert.deepEqual(
    validateBattlePresentation(late, fixture).findings.map(({ rule, kind }) => [rule, kind]),
    [['audio-cue-render-window', 'enemy-windup']],
  )
})

test('portrait color, transparency and cure are judged from separate native selection draws', () => {
  const fixture = { id: 'poison-portrait', expected: { start: battleState(150, 30, 2) } }
  fixture.portraitProbe = {
    slot: 0,
    points: [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
    ],
  }
  fixture.expected.actions = []
  fixture.expected.portraitSize = [2, 1]
  fixture.expected.portraitSamples = [
    { turn: 1, hp: 150, rgbs: [[0, 0, 0], null] },
    { turn: 2, hp: 135, rgbs: [[178, 56, 44], null] },
    { turn: 3, hp: 134, rgbs: [[0, 0, 0], null] },
  ]
  const observer = traceSandbox('game', fixture.id, {
    portraitProbe: fixture.portraitProbe,
  }).__battleEvidence
  observer.start(battleState(150, 30, 2), 'battle:start')
  const begin = (turn, phase, selecting) =>
    observer.beginFrame('game:BattlePresent.draw', {
      clockMs: turn * 40,
      turn,
      phase,
      selecting,
      animation: null,
    })
  const colors = [
    [0, 0, 0],
    [10, 30, 50],
    [178, 56, 44],
  ]
  const face = {
    width: 2,
    height: 1,
    indices: new Uint8Array([0, 0]),
    opaque: new Uint8Array([1, 0]),
  }
  const fb = { width: 3, height: 1, indices: new Uint8Array([2, 1, 1]) }
  for (const [turn, hp, faceIndex] of [
    [1, 150, 0],
    [2, 135, 2],
    [3, 134, 0],
  ]) {
    fb.indices[1] = 1
    begin(turn, 'selectAction', true)
    const afterDraw = observer.captureIndexedPortrait(0, hp, fb, face, 1, 0, colors)
    fb.indices[1] = faceIndex
    afterDraw()
    observer.panelDrawn(0)
    observer.panelDrawn(1)
    observer.endFrame()
  }
  begin(3, 'won', false)
  observer.settlementDrawn('exp-cash')
  observer.endFrame()
  const actual = observer.read()
  assert.equal(validateBattlePresentation(actual, fixture).status, 'passed')

  const dark = structuredClone(actual)
  dark.presentations[1].payload.portrait.samples[0].after.rgba = [33, 0, 0, 255]
  assert.deepEqual(
    validateBattlePresentation(dark, fixture).findings.map(({ rule, turn }) => [rule, turn]),
    [['portrait-palette', 2]],
  )

  const covered = structuredClone(actual)
  covered.presentations[1].payload.portrait.samples[1].after.index = 0
  assert.deepEqual(
    validateBattlePresentation(covered, fixture).findings.map(({ rule, turn }) => [rule, turn]),
    [['portrait-transparent-pixel', 2]],
  )

  delete actual.presentations[2].payload.portrait
  assert.deepEqual(
    validateBattlePresentation(actual, fixture).findings.map(({ rule }) => rule),
    ['portrait-sample-count'],
  )
})

test('round-end feedback holds only for a newly drawn number before the next selection HUD', () => {
  const fixture = { id: 'equivalent-poison', expected: { start: battleState(150, 30, 2) } }
  fixture.expected.actions = []
  fixture.expected.rounds = [
    { turn: 1, before: battleState(142, 30, 2), after: battleState(135, 30, 2) },
    { turn: 2, before: battleState(134, 30, 2), after: battleState(134, 30, 2) },
  ]
  const blue = (numberId, value, age = 0) => ({
    numberId,
    value,
    age,
    tone: 'blue',
    side: 'player',
    slot: 0,
    right: 246,
    y: 90 - age,
  })
  const frame = (
    order,
    clockMs,
    turn,
    phase,
    numbers = [],
    selecting = phase === 'selectAction',
  ) => ({
    kind: 'battle-frame',
    source: 'reforge:BattleSession.render',
    seq: order,
    order,
    clockMs,
    atMs: order * 10,
    payload: {
      turn,
      phase,
      selecting,
      panels: selecting ? [0, 1] : [],
      enemies: [],
      players: [],
      animation: null,
      numbers,
      settlement: phase === 'won' ? 'exp-cash' : null,
    },
  })
  const trace = {
    engine: 'reforge',
    rounds: [
      { turn: 1, order: 2, atMs: 20, clockMs: 1200 },
      { turn: 2, order: 6, atMs: 60, clockMs: 2000 },
    ],
    presentations: [
      frame(1, 1000, 1, 'selectAction'),
      frame(3, 1200, 2, 'selectAction', [blue(1, 7)], false),
      frame(4, 1520, 2, 'selectAction', [blue(1, 7, 8)]),
      frame(5, 1960, 2, 'performAction', [blue(2, 1)]),
      frame(7, 2040, 3, 'selectAction', [blue(2, 1, 2)]),
      frame(8, 2500, 3, 'won'),
    ],
  }
  const result = validateBattlePresentation(trace, fixture)
  assert.equal(result.status, 'passed')
  assert.deepEqual(
    result.roundEnds.map(({ turn, draws, delayMs }) => [
      turn,
      draws.map(({ value }) => value),
      delayMs,
    ]),
    [
      [1, [7], 320],
      [2, [], 40],
    ],
  )
  const rejected = (mutate, finding) => {
    const changed = structuredClone(trace)
    mutate(changed)
    assert.deepEqual(
      validateBattlePresentation(changed, fixture).findings.map(({ rule, turn }) => [rule, turn]),
      [finding],
    )
  }
  rejected(
    (changed) => {
      changed.presentations[2].clockMs = 1216
    },
    ['round-end-selection-early', 1],
  )
  rejected(
    (changed) => {
      changed.presentations[4].clockMs = 2320
    },
    ['round-end-selection-delay', 2],
  )
  rejected(
    (changed) => {
      changed.presentations[4].payload.numbers.push(blue(3, 7))
    },
    ['round-end-number', 2],
  )
  rejected(
    (changed) => {
      delete changed.rounds[0].clockMs
    },
    ['round-end-clock-missing', 1],
  )
})
