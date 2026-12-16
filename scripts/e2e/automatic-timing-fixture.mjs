import assert from 'node:assert/strict'

// Both timing probes drive the native automatic runner, queue and gameplay
// clock. Each owns its slots: a step commits immediately, a route resumes
// through the separate settlement phase after reaching its destination.
export async function automaticTiming(server) {
  const load = (name) => server.ssrLoadModule(`/packages/reforge/src/${name}.ts`)
  const { ScriptRunnerCore } = await load('script-runner-core')
  const { compileBaseScriptFlow } = await load('script-compiler-core')
  const { RuntimeFrameSession } = await load('runtime-frame-session')
  const { ScriptWorkQueue } = await load('script-work-queue')
  const { WorldMotionRuntime } = await load('world-motion-runtime')

  return async function play(body, self, observe, { frameMs = 100, offset = 0, limitMs }) {
    const frames = new RuntimeFrameSession(100)
    const queue = new ScriptWorkQueue()
    const motion = new WorldMotionRuntime(100)
    // Establish a nonzero clock epoch before scheduling the first command.
    const epoch = 1
    const sample = observe(motion, () => frames.now - epoch)
    const ports = {
      afterScriptWork: (action) => queue.whenIdle(action),
      activateConfirm() {},
      resumeScriptGates() {},
      gameplayFrozen: () => false,
      advanceFade() {},
      settleClosedDialogue() {},
      consumePressed: () => new Set(),
      tickHostiles() {},
      deriveMounts() {},
      advanceLifecycle() {},
      advanceEntityActions() {},
      clearWorldTicks() {},
      presentBattle: () => false,
      routeInput() {},
      advanceMoves(dt) {
        if (motion.advanceCadence(dt, false))
          for (const slot of [...motion.coordinator.autoSlots.values()]) sample.advance(slot)
      },
      settleMotionContinuations: sample.settle,
      presentWorld: sample.draw ?? (() => {}),
    }
    const compiled = compileBaseScriptFlow(
      { kind: 'stages', initial: 'a', stages: [{ id: 'a', body, next: { kind: 'complete' } }] },
      { timing: 'auto', canonicalContentDigest: 'a'.repeat(64) },
    )
    await frames.tick(epoch, ports)
    if (offset) await frames.tick(epoch + offset, ports)
    const controller = new AbortController()
    const runner = new ScriptRunnerCore(
      {
        gameplayNow: () => frames.now,
        execute(command, context, owner) {
          assert.equal(context.timing, 'auto')
          if (command.kind === 'wait') return frames.wait(command.ms, owner)
          return sample.execute(command, owner)
        },
      },
      controller.signal,
    )
    const finish = queue.begin(controller.signal)
    let finished = false
    const done = runner
      .runFlow(compiled, { self, cursorController: { reachSafePoint: () => 'continue' } })
      .finally(() => {
        finished = true
        finish()
      })
    try {
      for (let time = offset + frameMs; time <= limitMs && !finished; time += frameMs)
        await frames.tick(epoch + time, ports)
      assert(finished, 'automatic script exceeded the playback window')
      await done
    } finally {
      if (!finished) {
        controller.abort()
        await assert.rejects(done, { name: 'AbortError' })
      }
    }
  }
}
