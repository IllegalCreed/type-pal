import { type RuntimeCommand, validateRuntimeScenes, type WorldState } from '@type-pal/content'
import { expect, test } from 'vitest'
import { deferred } from './__tests__/deferred.js'
import { fixture, flag, stage } from './__tests__/save-lineage-fixture.js'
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
  const col = (script.entityPos?.s?.e?.col ?? 0) + 1
  script.entityPos ??= {}
  script.entityPos.s = { e: { col, row: 0, height: 0 } }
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
  await arrived.promise
  const saved = await f.runtime.withSaveBarrier(() => structuredClone(f.world))
  f.controller.abort()
  resumeSettlement.resolve()
  await work.catch((error: unknown) => {
    if (!(error instanceof DOMException && error.name === 'AbortError')) throw error
  })
  expect(saved.script?.entityPos?.s?.e?.col).toBe(cut.before)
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
    col: saved.script?.entityPos?.s?.e?.col,
    after: saved.script?.flags.afterRepeat,
    skipped: saved.script?.flags.skipped,
  }).toEqual({
    col: cut.after,
    after: true,
    skipped: undefined,
  })
})
