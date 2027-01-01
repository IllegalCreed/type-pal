import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import objects from '../../data/extracted/data/event-objects.json' with { type: 'json' }
import original from '../../data/extracted/events/all.json' with { type: 'json' }
import shared from '../../projects/pal/content/shared-scripts.json' with { type: 'json' }
import {
  authoredAutomaticLanguage,
  compareAutomaticLanguages,
  sourceAutomaticLanguage,
} from './automatic-language-contract.mjs'
import { storyRuntime } from './story-runtime-test-fixture.mjs'

const commands = original.segments[0].commands
const cases = [
  ['s004', 'e85', 36675],
  ['s004', 'e86', 36675],
  ['s004', 'e87', 824],
  ['s004', 'e88', 840],
  ['s004', 'e89', 36235],
  ['s004', 'e90', 36248],
  ['s004', 'e91', 36252],
  ['s004', 'e92', 36275],
  ['s004', 'e93', 36311],
  ['s005', 'e121', 35725],
  ['s005', 'e122', 35799],
  ['s035', 'e583', 35725],
  ['s035', 'e584', 35799],
  ['s035', 'e585', 35799],
  ['s036', 'e604', 35652],
  ['s036', 'e605', 35650],
  ['s036', 'e606', 35651],
  ...[176, 186].flatMap((n) =>
    objects.eventObjects
      .slice(...objects.sceneRanges[n])
      .filter((actor) => ['L_35725', 'L_35799'].includes(actor.autoLabel))
      .map((actor) => [`s${n}`, `e${actor.id}`, Number(actor.autoLabel.slice(2))]),
  ),
  ...Object.entries({
    35725: [312, 314, 315, 317, 319, 321, 323, 324, 325],
    35799: [313, 316, 318, 320, 322, 326],
    35858: [327, 329, 331],
    35931: [328, 330, 332],
  }).flatMap(([entry, ids]) => ids.map((id) => ['s019', `e${id}`, Number(entry)])),
]

test('current automatic actions match the source and reject mistimed waits at every audited address', async () => {
  for (const scene of new Set(cases.map(([id]) => id))) {
    const current = JSON.parse(
      await readFile(
        new URL(`../../projects/pal/content/scenes/${scene}.json`, import.meta.url),
        'utf8',
      ),
    )
    for (const [, entity, entry] of cases.filter(([id]) => id === scene)) {
      const script = (content) => {
        const actor = content.entities.find((e) => e.id === entity)
        const { flow } = actor.behaviors.auto[entity === 'e88' ? 'legacy-001' : 'default']
        return flow.stages.find((stage) => stage.id === flow.initial).body
      }
      const bindings = {
        self: Number(entity.slice(1)) + 1,
        selections: [
          {
            actor: 88,
            label: 840,
            behavior: 'legacy-001',
            target: { scene: 's004', entity: 'e88' },
          },
        ],
      }
      const source = sourceAutomaticLanguage(commands, entry, bindings)
      const prove = (content) =>
        compareAutomaticLanguages(
          source,
          authoredAutomaticLanguage(script(content), { scene, entity }, bindings),
        )
      // A whole extra beat must fail language comparison. A fractional beat must
      // fail tick validation even before the two graphs are compared.
      const modified = structuredClone(current)
      const whole = entry === 35725 || entry === 35799
      script(modified).unshift({ kind: 'wait', ms: whole ? 100 : 50 })
      const mismatch = whole
        ? /^automatic language mismatch:/
        : /^automatic wait is not an integral eligible tick$/
      assert.throws(() => prove(modified), { name: 'AssertionError', message: mismatch }, entity)
      assert.equal(prove(current).status, 'proved-nominal-language', entity)
    }
  }
})

test('random loops preserve the probability, both backedges and repeated poses', () => {
  const self = { scene: 's004', entity: 'e90' }
  const body = [
    {
      kind: 'loop',
      mode: 'forever',
      body: [
        { kind: 'animEntity', target: self },
        { kind: 'wait', ms: 100 },
        {
          kind: 'branch',
          cond: { kind: 'chance', percent: 51 },
          then: [],
          else: [{ kind: 'wait', ms: 200 }],
        },
      ],
    },
  ]
  const source = sourceAutomaticLanguage(commands, 36248)
  const prove = (candidate) =>
    compareAutomaticLanguages(source, authoredAutomaticLanguage(candidate, self))
  assert.equal(prove(body).status, 'proved-nominal-language')
  for (const mutate of [
    (b) => {
      b[0].body[2].cond.percent = 50
    },
    (b) => {
      b[0].body[2].then = [{ kind: 'wait', ms: 100 }]
    },
    (b) => {
      b[0].body[2].else = []
    },
    (b) => {
      b[0].body.unshift({ kind: 'animEntity', target: self })
    },
    (b) => {
      b[0].body[2].else.push({ kind: 'breakLoop' })
    },
  ]) {
    const bad = structuredClone(body)
    mutate(bad)
    assert.throws(() => prove(bad), /automatic language mismatch/)
  }
})

test('a frame written together with a turn cannot be deferred to the next tick', () => {
  const self = { scene: 's004', entity: 'e90' }
  const pose = [
    { kind: 'setEntityFacing', target: self, facing: 'down' },
    { kind: 'setEntityFrame', target: self, frame: 3 },
    { kind: 'wait', ms: 100 },
  ]
  const sourcePose = sourceAutomaticLanguage(
    [{ op: 'raw', opcode: 20, operands: [3, 0, 0] }, { op: 'end' }],
    0,
  )
  assert.equal(
    compareAutomaticLanguages(sourcePose, authoredAutomaticLanguage(pose, self)).status,
    'proved-nominal-language',
  )
  pose.splice(1, 0, { kind: 'wait', ms: 100 })
  assert.throws(
    () => compareAutomaticLanguages(sourcePose, authoredAutomaticLanguage(pose, self)),
    /automatic language mismatch/,
  )
})

test('source selection restarts the target only with a matching reset in the same scene', () => {
  const self = { scene: 's004', entity: 'e90' }
  const selection = {
    kind: 'selectEntityBehavior',
    target: { scene: 's004', entity: 'e88' },
    channel: 'auto',
    selection: { kind: 'use', value: 'legacy-001' },
  }
  const bindings = {
    selections: [{ actor: 88, label: 840, behavior: 'legacy-001', target: selection.target }],
  }
  const selecting = sourceAutomaticLanguage(
    [{ op: 'raw', opcode: 36, operands: [89, 840, 0] }, { op: 'end' }],
    0,
    bindings,
  )
  const single = [selection, { kind: 'wait', ms: 100 }]
  assert.throws(
    () => compareAutomaticLanguages(selecting, authoredAutomaticLanguage(single, self, bindings)),
    /automatic language mismatch/,
  )
  const selected = [{ ...selection, selection: { kind: 'disabled' } }, ...single]
  assert.equal(
    compareAutomaticLanguages(selecting, authoredAutomaticLanguage(selected, self, bindings))
      .status,
    'proved-nominal-language',
  )
  const wrongScene = structuredClone(selected)
  wrongScene[1].target.scene = 's999'
  assert.throws(
    () => authoredAutomaticLanguage(wrongScene, self, bindings),
    /selection target differs/,
  )
})

test('break and named continue affect the owning repeat', () => {
  const self = { scene: 's004', entity: 'e90' }
  const finite = sourceAutomaticLanguage(
    [{ op: 'raw', opcode: 135, operands: [0, 0, 0] }, { op: 'end' }],
    0,
  )
  const repeatBreak = [
    {
      kind: 'loop',
      mode: 'forever',
      body: [
        {
          kind: 'repeat',
          count: 2,
          body: [
            { kind: 'animEntity', target: self },
            { kind: 'wait', ms: 100 },
            { kind: 'breakLoop' },
          ],
        },
      ],
    },
  ]
  assert.throws(
    () => compareAutomaticLanguages(finite, authoredAutomaticLanguage(repeatBreak, self)),
    /automatic language mismatch/,
    'repeat break must not escape its outer forever loop',
  )
  const finiteRepeat = [
    {
      kind: 'repeat',
      id: 'pair',
      count: 2,
      body: [
        { kind: 'animEntity', target: self },
        { kind: 'wait', ms: 100 },
        { kind: 'continueLoop', loop: 'pair' },
        { kind: 'setEntityFrame', target: self, frame: 7 },
      ],
    },
  ]
  assert.equal(
    compareAutomaticLanguages(
      sourceAutomaticLanguage(
        [
          { op: 'raw', opcode: 135, operands: [0, 0, 0] },
          { op: 'raw', opcode: 135, operands: [0, 0, 0] },
          { op: 'end' },
        ],
        0,
      ),
      authoredAutomaticLanguage(finiteRepeat, self),
    ).status,
    'proved-nominal-language',
  )
})

test('a counted auto jump and its following wait share the Game idle counter', async (t) => {
  const server = await storyRuntime(t, 'game')
  const { createInitialGameState, npcFromEventObject } =
    await server.ssrLoadModule('/src/core/game-state.ts')
  const { setGlobalEvents, tickAutoScripts } = await server.ssrLoadModule(
    '/src/core/event-system.ts',
  )
  const program = [
    { op: 'goto', to: 'L_2', frameDelay: 2 },
    { op: 'end' },
    { op: 'raw', label: 'L_2', opcode: 9, operands: [3, 0, 0] },
    { op: 'raw', opcode: 0x87, operands: [0, 0, 0] },
    { op: 'end' },
  ]
  const state = createInitialGameState({ x: 160, y: 112, facing: 'down' })
  state.wNumScene = 2
  state.allEventObjects = objects.eventObjects.map((o) => npcFromEventObject(o))
  const npc = Object.assign(state.allEventObjects[10], {
    id: 10,
    sState: 1,
    sVanishTime: 0,
    spriteNum: 1,
    nSpriteFrames: 3,
    autoCursor: { ip: 0 },
    scriptedFrame: 0,
  })
  state.npcs = [npc]
  setGlobalEvents(program)
  t.after(() => setGlobalEvents([]))
  // The jump consumes no tick. Both it and the first wait increment on tick one.
  const samples = []
  for (let tick = 0; tick < 3; tick++) {
    state.frameNum = tick
    tickAutoScripts(state)
    samples.push([npc.autoCursor.ip, npc.autoCursor.idleFrameCount, npc.scriptedFrame])
  }
  assert.deepEqual(samples, [
    [2, 2, 0],
    [3, 0, 0],
    [4, 0, 1],
  ])
  const source = sourceAutomaticLanguage(program, 0)
  const self = { scene: 's001', entity: 'e10' }
  const prove = (ms) =>
    compareAutomaticLanguages(
      source,
      authoredAutomaticLanguage(
        [
          { kind: 'wait', ms },
          { kind: 'animEntity', target: self },
          { kind: 'wait', ms: 100 },
        ],
        self,
      ),
    )
  assert.throws(() => prove(300), /automatic language mismatch/)
  assert.equal(prove(200).status, 'proved-nominal-language')
})

test('a failed random gate waits in place without replaying the sound or changing the retry rate', () => {
  const source = sourceAutomaticLanguage(commands, 38674)
  const body = shared['environment-sound-varied'].body
  const verify = (tree) => compareAutomaticLanguages(source, authoredAutomaticLanguage(tree))
  assert.equal(verify(body).status, 'proved-nominal-language')
  // A replacement that simply adds another retry delay would still allow
  // two plays of the same asset. Check the back edge as well as the delay.
  const changed = structuredClone(body)
  const branch = changed[0].body.find((c) => c.kind === 'repeat').body[0]
  const sound = branch.then[0]
  assert.equal(sound.kind, 'playSound')
  const retry = branch.then.find((c) => c.kind === 'loop')
  const gate = retry.body[0]
  gate.cond.percent++
  assert.throws(() => verify(changed), /automatic language mismatch/)
  gate.cond.percent--
  retry.body.push(sound)
  assert.throws(() => verify(changed), /automatic language mismatch/)
})
