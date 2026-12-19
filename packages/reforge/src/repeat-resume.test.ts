import { type RuntimeCommand, validateRuntimeScenes, type WorldState } from '@type-pal/content'
import { expect, test } from 'vitest'
import { deferred } from './__tests__/deferred.js'
import { fixture, flag, stage } from './__tests__/save-lineage-fixture.js'
import { stepEntityPos } from './entity-walk.js'
import type { RuntimeLeafCommand } from './runtime-script-compiler.js'
import { ScriptProjectRuntime } from './runtime-script-project.js'
import type { ScriptRuntimeContext } from './script-runner-core.js'

const target = { scene: 's', entity: 'e' }
const step = { kind: 'stepEntity', dir: 'up', target } satisfies RuntimeCommand

function commitStep(
  world: WorldState,
  command: RuntimeLeafCommand,
  context: Readonly<ScriptRuntimeContext>,
) {
  if (command.kind !== 'stepEntity') return false
  const script = world.script
  if (!script) throw new Error('running project has no script world')
  expect(command.target).toEqual(target)
  const from = script.entityPos?.s?.e ?? { col: 0, row: 0, height: 0 }
  script.entityPos ??= {}
  script.entityPos.s = { e: stepEntityPos(from, command.dir) }
  const checkpoint = context.autoMotionCheckpoint
  if (!checkpoint) throw new Error('automatic step has no native commit receipt')
  checkpoint.settle('done')
  return true
}

interface RestorePoint {
  label: string
  count: number
  before: number
  after: number
  gate: number
  exit?: 'continueLoop' | 'breakLoop'
  legacy?: boolean
}

const restorePoints: RestorePoint[] = [
  { label: 'the final iteration', count: 2, before: 2, after: 2, gate: 1 },
  { label: 'an earlier iteration', count: 2, before: 1, after: 2, gate: 1 },
  { label: 'an authored continue', count: 2, before: 2, after: 2, gate: 2, exit: 'continueLoop' },
  { label: 'an authored break', count: 7, before: 1, after: 1, gate: 1, exit: 'breakLoop' },
  {
    label: 'a legacy cursor before the next body',
    count: 2,
    before: 1,
    after: 2,
    gate: 1,
    legacy: true,
  },
]

test.each(
  restorePoints,
)('restoring $label never repeats a committed move', async (cut: RestorePoint) => {
  const arrived = deferred()
  const resumeSettlement = deferred()
  let moves = 0
  let settlementGates = 0
  const f = fixture({
    executeEffect: (command, context) => {
      if (commitStep(f.world, command, context)) moves++
    },
    gate: (_signal, boundary) => {
      if (boundary?.kind !== 'settlement' || moves !== cut.before) return
      if (++settlementGates !== cut.gate) return
      arrived.resolve()
      return resumeSettlement.promise
    },
  })
  const owner = f.scene.entities[0]
  const page = owner?.pages?.[0]
  if (!page || !owner?.behaviors) throw new Error('repeat fixture has no owning page')
  const body: RuntimeCommand[] = [step]
  if (cut.exit) body.push({ kind: cut.exit }, flag('skipped'))
  page.auto = 'a'
  owner.behaviors.auto = {
    a: {
      label: 'Repeat owner',
      order: 0,
      flow: stage([{ kind: 'repeat', count: cut.count, body }, flag('afterRepeat')]),
    },
  }
  validateRuntimeScenes([f.scene])
  const work = f.runtime.runEntityBehavior(f.scene, target.entity, 'auto', { signal: f.signal })
  const stopped = work.then(
    () => {
      throw new Error('runner finished before saving')
    },
    (error: unknown) => {
      if (!(error instanceof DOMException && error.name === 'AbortError')) throw error
    },
  )
  let saved: WorldState
  try {
    await Promise.race([arrived.promise, stopped])
    saved = await f.runtime.withSaveBarrier(() => structuredClone(f.world))
  } finally {
    f.controller.abort()
    resumeSettlement.resolve()
    await stopped
  }
  // Main moves one quarter of a tile per up step. Observe the saved position,
  // not just how many times the host's callback ran.
  expect(saved.script?.entityPos?.s?.e).toEqual({ col: 0, row: -cut.before / 4, height: 0 })
  expect(saved.script?.flags.afterRepeat).toBeUndefined()
  if (cut.legacy) {
    // A parent-only cursor has always meant that its selected body is about to begin.
    // This saved world already contains iteration one's footprint.
    const resume = saved.script?.behaviors.entities?.s?.e?.auto?.cursor?.resume
    if (!resume) throw new Error('save has no automatic continuation')
    resume.frames = [{ index: 0, control: { kind: 'repeat', iteration: 2 } }]
  }
  const resumed = new ScriptProjectRuntime({ sharedScripts: {} }, saved, 'c'.repeat(64), {
    ...f.options,
    gate: undefined,
    executeEffect: (command, context) => {
      commitStep(saved, command, context)
    },
  })
  await resumed.runEntityBehavior(f.scene, target.entity, 'auto', {
    signal: new AbortController().signal,
  })
  expect({
    position: saved.script?.entityPos?.s?.e,
    after: saved.script?.flags.afterRepeat,
    skipped: saved.script?.flags.skipped,
  }).toEqual({
    position: { col: 0, row: -cut.after / 4, height: 0 },
    after: true,
    skipped: undefined,
  })
})
