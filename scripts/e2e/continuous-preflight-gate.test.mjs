import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { EventEmitter, once } from 'node:events'
import test from 'node:test'
import {
  continuousRunProgress,
  createContinuousFragmentGate,
  createContinuousPreflightGate,
  waitContinuousFragmentRelease,
  waitContinuousPreflightRelease,
} from './continuous-preflight-gate.mjs'

test('a failed preflight send discards only its own listeners and preserves the cause', async () => {
  const channel = new EventEmitter()
  const unrelated = () => {}
  for (const event of ['disconnect', 'message']) channel.on(event, unrelated)
  const cause = new Error('unavailable IPC')
  for (const mode of ['callback', 'disconnect', 'throw']) {
    channel.send = (_message, callback) => {
      if (mode === 'throw') throw cause
      if (mode === 'disconnect') channel.emit('disconnect')
      else callback(cause)
    }
    await assert.rejects(
      waitContinuousPreflightRelease(channel),
      mode === 'disconnect' ? /parent disconnected/ : (error) => error === cause,
    )
    for (const event of ['disconnect', 'message'])
      assert.deepEqual(channel.listeners(event), [unrelated], mode)
  }
})

test('a peer shutdown before preflight release prevents story input', async () => {
  const channel = new EventEmitter()
  channel.send = () => {
    channel.emit('SIGTERM')
    channel.emit('message', { release: 'preflight' })
  }
  await assert.rejects(waitContinuousPreflightRelease(channel), /preflight interrupted/)
  assert.deepEqual(channel.eventNames(), [])
})

test('a failed checkpoint send rejects before any later release and removes only its waiters', async () => {
  const channel = new EventEmitter()
  const events = ['message', 'disconnect', 'SIGTERM', 'SIGINT']
  const unrelated = () => {}
  for (const event of events) channel.on(event, unrelated)
  const cause = new Error('checkpoint channel closed')
  channel.send = (_message, callback) => {
    queueMicrotask(() => {
      callback?.(cause)
      channel.emit('message', { release: '001' })
    })
  }
  await assert.rejects(
    waitContinuousFragmentRelease(channel, {
      fragment: '001',
      receipt: { path: 'continuous-001-live.json' },
    }),
    (error) => error === cause,
  )
  for (const event of events) assert.deepEqual(channel.listeners(event), [unrelated], event)
})

const worker = `
import {waitContinuousPreflightRelease} from ${JSON.stringify(new URL('./continuous-preflight-gate.mjs', import.meta.url).href)};
const engine=process.argv[1], counter=process.argv[2]==='counter';
let started=false;
process.on('message',message=>{
  if(message.probe)process.send({probe:engine,started});
});
await new Promise(resolve=>process.once('message',resolve));
if(counter)process.send({preflightReady:true});
else await waitContinuousPreflightRelease();
started=true;
process.send({storyStarted:engine});
`

function observe(child) {
  const messages = []
  const waiters = new Set()
  let stderr = ''
  child.stderr.on('data', (bytes) => {
    stderr += bytes
  })
  child.on('close', () => {
    for (const waiter of waiters) {
      clearTimeout(waiter.timer)
      waiter.reject(new Error(`IPC fixture closed early: ${stderr}`))
    }
    waiters.clear()
  })
  child.on('message', (message) => {
    messages.push(message)
    for (const waiter of [...waiters]) {
      if (!waiter.predicate(message)) continue
      clearTimeout(waiter.timer)
      waiters.delete(waiter)
      waiter.resolve(message)
    }
  })
  return {
    wait(predicate) {
      const prior = messages.find(predicate)
      if (prior) return Promise.resolve(prior)
      return new Promise((resolve, reject) => {
        const waiter = {
          predicate,
          resolve,
          reject,
          timer: setTimeout(() => {
            waiters.delete(waiter)
            reject(new Error(`IPC fixture did not settle: ${stderr}`))
          }, 10000),
        }
        waiters.add(waiter)
      })
    },
    errors: () => stderr,
  }
}

test('real IPC delays all story input until both verified peers are ready; bypassing the gate is rejected', async () => {
  const run = async (counter) => {
    const children = new Map(),
      observers = new Map()
    const gate = createContinuousPreflightGate((engine, message) =>
      children.get(engine).send(message),
    )
    try {
      for (const engine of ['game', 'reforge']) {
        const child = spawn(
          process.execPath,
          [
            '--input-type=module',
            '--eval',
            worker,
            engine,
            counter && engine === 'game' ? 'counter' : 'normal',
          ],
          {
            stdio: ['ignore', 'ignore', 'pipe', 'ipc'],
          },
        )
        children.set(engine, child)
        observers.set(engine, observe(child))
        child.on('message', (message) => {
          if (message.preflightReady) gate.ready(engine)
        })
      }
      const first = children.get('game'),
        firstObserved = observers.get('game')
      first.send({ finishPreflight: true })
      await firstObserved.wait((message) => message.preflightReady)
      assert.deepEqual(gate.receipt(), { ready: ['game'], released: false })
      // A real IPC round trip fences the child's microtasks; no sleep-based oracle.
      first.send({ probe: true })
      const probe = await firstObserved.wait((message) => message.probe === 'game')
      assert.equal(probe.started, false, 'story started before peer preflight completed')
      children.get('reforge').send({ finishPreflight: true })
      await Promise.all(
        [...observers].map(([engine, observed]) =>
          observed.wait((message) => message.storyStarted === engine),
        ),
      )
      assert.deepEqual(gate.receipt(), { ready: ['game', 'reforge'], released: true })
      for (const observed of observers.values()) assert.equal(observed.errors(), '')
    } finally {
      await Promise.all(
        [...children.values()].map(async (child) => {
          if (child.exitCode !== null || child.signalCode !== null) return
          const exit = once(child, 'exit')
          child.kill('SIGTERM')
          await exit
        }),
      )
    }
  }
  await run(false)
  await assert.rejects(run(true), /story started before peer preflight completed/)
})

test('the next fragment is released only after both native receipts and a persisted comparison', async () => {
  const tested = []
  const released = []
  const { promise: persisted, resolve: finishWrite } = Promise.withResolvers()
  const gate = createContinuousFragmentGate({
    plan: ['001', '002', '003'],
    async compare(fragment, inputs) {
      tested.push([fragment, ...inputs.map(({ receipt }) => receipt.path)])
      const findings = fragment === '002' ? [{ field: 'first-world-draw' }] : []
      return {
        fragment,
        status: findings.length ? 'needs-review' : 'passed',
        findings,
        boundary: { fragment },
      }
    },
    async persist({ fragment }) {
      if (fragment === '001') await persisted
      return { path: `${fragment}-comparison.json` }
    },
    release: (...input) => released.push(input),
  })
  const arrival = (engine, fragment) =>
    gate.arrive(engine, fragment, {
      receipt: { path: `${engine}-${fragment}.json` },
    })
  await arrival('game', '001')
  const plan = ['001', '002', '003']
  assert.equal(continuousRunProgress(plan, gate.receipt()).passed, 0)
  assert.deepEqual(tested, [])
  await assert.rejects(arrival('game', '002'), /out-of-order/)

  const first = arrival('reforge', '001')
  assert.deepEqual(tested, [['001', 'game-001.json', 'reforge-001.json']])
  assert.deepEqual(released, [])
  finishWrite()
  assert.equal((await first).passed, true)
  assert.deepEqual(released, [
    ['game', '001'],
    ['reforge', '001'],
  ])

  await arrival('reforge', '002')
  const stopped = await arrival('game', '002')
  assert.equal(stopped.passed, false)
  assert.deepEqual(stopped.detail.findings, [{ field: 'first-world-draw' }])
  assert.deepEqual(gate.receipt().boundaries, [{ fragment: '001' }])
  assert.deepEqual(
    gate.receipt().comparisons.map(({ status }) => status),
    ['passed', 'needs-review'],
  )
  assert.equal(released.length, 2)
  assert.deepEqual(continuousRunProgress(plan, gate.receipt()), {
    passed: 1,
    planned: 3,
    lastPassed: '001',
    next: '002',
    stoppedAt: '002',
  })
  const foreign = structuredClone(gate.receipt())
  delete foreign.comparisons[0].inputs.reforge
  assert.throws(() => continuousRunProgress(plan, foreign), /paired receipts/)
  await assert.rejects(arrival('game', '003'), /chapter comparison already stopped/)
})
