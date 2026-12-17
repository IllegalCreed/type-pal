import type { RuntimeCommand, RuntimeScriptFlow } from '@type-pal/content'
import { resolveAuthorDialogueTree, validateActors, validateAuthorScenes } from '@type-pal/content'
import { expect, test } from 'vitest'
import actorsJson from '../../../projects/pal/content/actors.json' with { type: 'json' }
import locale from '../../../projects/pal/content/locale.json' with { type: 'json' }
import roomsJson from '../../../projects/pal/content/scenes/s001.json' with { type: 'json' }
import innJson from '../../../projects/pal/content/scenes/s003.json' with { type: 'json' }
import { compileRuntimeScriptFlow } from './runtime-script-compiler.js'
import type { ScriptRuntimeHost } from './runtime-script-runner.js'
import { RuntimeScriptRunner } from './runtime-script-runner.js'

const scenes = validateAuthorScenes([roomsJson, innJson])
const actors = Object.fromEntries(validateActors(actorsJson).map((actor) => [actor.id, actor]))
function entity(sceneId: string, id: string) {
  const found = scenes.find((scene) => scene.id === sceneId)?.entities.find((e) => e.id === id)
  if (!found) throw new Error(`missing canonical ${sceneId}/${id}`)
  return found
}
function flow(sceneId: string, id: string, channel: 'trigger' | 'auto', behavior: string) {
  const found = entity(sceneId, id).behaviors?.[channel]?.[behavior]?.flow
  if (!found) throw new Error(`missing canonical ${sceneId}/${id}/${channel}/${behavior}`)
  return resolveAuthorDialogueTree(found, actors)
}
async function run(source: RuntimeScriptFlow, stage?: string) {
  const commands: RuntimeCommand[] = []
  const cursors: unknown[] = []
  const unexpected = (): never => {
    throw new Error('unexpected kitchen control command')
  }
  const host: ScriptRuntimeHost = {
    execute: (command) => {
      commands.push(command)
    },
    wait: async (ms) => {
      commands.push({ kind: 'wait', ms })
    },
    waitWorldTick: async () => unexpected(),
    yieldMacroTask: async () => unexpected(),
    evalCondition: unexpected,
    confirm: async () => unexpected(),
    startBattle: async () => unexpected(),
    teleportOut: async () => unexpected(),
  }
  await new RuntimeScriptRunner(host, new AbortController().signal).runFlow(
    compileRuntimeScriptFlow(source, {
      canonicalContentDigest: 'a'.repeat(64),
      timing: 'interactive',
    }),
    {
      ...(stage ? { cursor: { kind: 'stage', stage } as const } : {}),
      cursorController: {
        reachSafePoint(cursor) {
          cursors.push(structuredClone(cursor))
          return 'continue'
        },
      },
    },
  )
  return {
    commands,
    cursors,
    rows: commands.flatMap((command) =>
      command.kind === 'dialog'
        ? command.cue.rows.map((r) => ('text' in r ? r.text : undefined))
        : [],
    ),
  }
}

test('hall arrival selects the first-day greeting for the next interaction', () => {
  const arrival = flow('s003', 'e56', 'auto', 'legacy-006')
  if (arrival.kind !== 'stages') throw new Error('arrival route missing')
  expect(
    arrival.stages
      .at(-1)
      ?.body.filter((command) => command.kind !== 'wait')
      .at(-2),
  ).toEqual({
    kind: 'selectEntityBehavior',
    target: { scene: 's003', entity: 'e56' },
    channel: 'trigger',
    selection: { kind: 'use', value: 'greet-after-guests' },
  })
  expect(arrival.stages.at(-1)?.body.at(-1)).toEqual({
    kind: 'finishStep',
    next: { kind: 'complete' },
  })
  expect(arrival.stages.at(-1)?.next).toEqual({ kind: 'complete' })
})

test('after the sword lesson the hostess faces the party for 200 ms before speaking', async () => {
  const { commands, rows } = await run(flow('s003', 'e56', 'trigger', 'legacy-001'))
  const greeting = commands.findIndex((command) => command.kind === 'dialog')
  expect(rows.slice(0, 3)).toEqual(['dlg.824', 'dlg.825', 'dlg.826'])
  const target = { scene: 's003', entity: 'e56' }
  expect(commands.slice(greeting - 3, greeting)).toEqual([
    { kind: 'faceEntityToParty', target },
    { kind: 'setEntityFrame', target, frame: 0 },
    { kind: 'wait', ms: 200 },
  ])
})

test('first-day greeting dispatches independent kitchen movement and first beggar talk, then advances', async () => {
  const first = await run(flow('s003', 'e56', 'trigger', 'greet-after-guests'))
  expect(first.rows).toEqual(['dlg.56', 'dlg.57', 'dlg.58'])
  expect(first.commands.filter((c) => c.kind === 'selectEntityBehavior')).toEqual([
    {
      kind: 'selectEntityBehavior',
      target: { scene: 's003', entity: 'e56' },
      channel: 'auto',
      selection: { kind: 'use', value: 'go-to-kitchen' },
    },
    {
      kind: 'selectEntityBehavior',
      target: { scene: 's003', entity: 'e62' },
      channel: 'trigger',
      selection: { kind: 'use', value: 'beggar-first-talk' },
    },
  ])
  expect(first.commands.filter((c) => c.kind === 'wait').map((c) => c.ms)).toEqual([
    100, 600, 400, 200,
  ])
  expect(first.commands.slice(1, 5)).toEqual([
    { kind: 'faceEntityToParty', target: { scene: 's003', entity: 'e56' } },
    { kind: 'setEntityFrame', target: { scene: 's003', entity: 'e56' }, frame: 0 },
    { kind: 'clearDialog' },
    { kind: 'wait', ms: 100 },
  ])
  expect(first.commands.some((c) => c.kind === 'takeEntity' || c.kind === 'releaseEntity')).toBe(
    false,
  )
  expect(first.cursors.at(-1)).toEqual({ kind: 'stage', stage: 'remind-kitchen' })
  expect(
    (await run(flow('s003', 'e56', 'trigger', 'greet-after-guests'), 'remind-kitchen')).rows,
  ).toEqual(['dlg.59', 'dlg.60'])
})

test.each([
  { id: 'e46', sign: -1, facing: 'left' },
  { id: 'e47', sign: 1, facing: 'right' },
])('inn stair $id completes twelve native steps before returning control', async ({
  id,
  sign,
  facing,
}) => {
  const result = await run(flow('s003', id, 'trigger', 'default'))
  // A rightward run carries its facing on the first nudge of the two opening four-step groups.
  // A separate setPartyFacing would settle the walking phase before those nudges.
  const moves = Array.from({ length: 12 }, (_, index) => {
    const delta = sign * (index % 2 ? 6 : 10)
    const nudge = { kind: 'nudgeParty', dx: delta, dy: delta }
    const wait = { kind: 'wait', ms: 100 }
    if (index !== 0 && index !== 4) return [nudge, wait]
    return facing === 'right'
      ? [{ ...nudge, facing }, wait]
      : [{ kind: 'setPartyFacing', facing }, nudge, wait]
  }).flat()
  expect(result.commands).toEqual(moves)
})

test('the downstairs landing and the return stairs each have a reachable field trigger', async () => {
  for (const [id, range] of [
    ['e48', 1],
    ['e46', 0],
  ] as const) {
    const landing = entity('s003', id)
    expect(landing.pages?.find((p) => p.id === landing.initialPage)).toMatchObject({
      trigger: 'default',
      triggerActivation: { on: 'touch', range },
    })
  }
  expect(entity('s003', 'e48').hidden).toBe(true)
  const rebound = await run(flow('s003', 'e48', 'trigger', 'default'))
  expect(rebound.commands.at(-1)).toEqual({
    kind: 'moveParty',
    speed: 'slow',
    to: entity('s003', 'e46').pos,
  })
})

test('kitchen command sequence moves the hallway mother three times before showing its replacement and hiding the source', async () => {
  const result = await run(flow('s003', 'e56', 'auto', 'go-to-kitchen'))
  expect(result.commands).toEqual([
    ...[
      [129, 66],
      [129, 61],
      [124, 61],
    ].map(([col, row]) => ({
      kind: 'moveEntity',
      target: { scene: 's003', entity: 'e56' },
      to: { col, row, height: 0 },
      speed: 'normal',
    })),
    { kind: 'wait', ms: 100 },
    { kind: 'setEntityState', state: 2, target: { scene: 's001', entity: 'e19' } },
    { kind: 'wait', ms: 100 },
    { kind: 'setEntityState', state: 0, target: { scene: 's003', entity: 'e56' } },
  ])
  expect(result.cursors).toEqual([{ kind: 'completed' }])
})

test('first beggar conversation arms serving and dishes between refusal and final begging, exactly once', async () => {
  const source = flow('s003', 'e62', 'trigger', 'beggar-first-talk')
  const first = await run(source)
  expect(first.rows).toEqual([145, 146, 148, 149, 150, 152, 153, 155, 156].map((n) => `dlg.${n}`))
  const commands = first.commands
  const refusal = commands.findIndex(
    (c) => c.kind === 'dialog' && c.cue.rows.some((r) => 'text' in r && r.text === 'dlg.153'),
  )
  const arm = commands.findIndex((c) => c.kind === 'selectEntityBehavior')
  const pleading = commands.findIndex(
    (c) => c.kind === 'dialog' && c.cue.rows.some((r) => 'text' in r && r.text === 'dlg.155'),
  )
  expect(arm).toBeGreaterThan(refusal)
  expect(arm).toBeLessThan(pleading)
  expect(commands[arm]).toMatchObject({
    target: { scene: 's001', entity: 'e19' },
    selection: { value: 'serve-guests' },
  })
  expect(commands[arm + 1]).toEqual({
    kind: 'setEntityState',
    state: 1,
    target: { scene: 's001', entity: 'e20' },
  })
  const repeated = await run(source, 'ask-again')
  expect(repeated.rows).toEqual(['dlg.158', 'dlg.159'])
  expect(
    repeated.commands.some((c) => c.kind === 'setEntityState' || c.kind === 'selectEntityBehavior'),
  ).toBe(false)
})

test('003 serving instruction arms an executable 004 handoff, but never activates it or grants wine', async () => {
  const result = await run(flow('s001', 'e19', 'trigger', 'serve-guests'))
  expect(result.rows).toEqual(['dlg.126', 'dlg.127'])
  expect(result.commands.filter((command) => command.kind === 'selectEntityBehavior')).toEqual([
    {
      kind: 'selectEntityBehavior',
      target: { scene: 's001', entity: 'e20' },
      channel: 'trigger',
      selection: { kind: 'use', value: 'take-dishes' },
    },
  ])
  expect(
    result.commands.some((c) =>
      ['giveItem', 'setActorAppearance', 'setEntityState'].includes(c.kind),
    ),
  ).toBe(false)
  const take = await run(flow('s001', 'e20', 'trigger', 'take-dishes'))
  expect(take.rows).toEqual(['dlg.141', 'dlg.142'])
  expect(take.commands).toContainEqual({
    kind: 'setActorAppearance',
    actor: 'li-xiaoyao',
    spriteId: 'sprite-208',
  })
  for (const command of take.commands) {
    if (command.kind === 'selectEntityBehavior' && command.selection.kind === 'use')
      expect(
        entity(command.target.scene, command.target.entity).behaviors?.[command.channel]?.[
          command.selection.value
        ],
      ).toBeDefined()
  }
  for (const id of [56, 57, 58, 126, 127, 145, 146, 148, 149, 150, 152, 153, 155, 156])
    expect(Reflect.get(locale, `dlg.${id}`)).toEqual(expect.any(String))
})
