import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import test from 'node:test'
import { setImmediate } from 'node:timers/promises'
import { createContinuousEnginePair } from './continuous-engine-pair.mjs'

const engines = ['game', 'reforge']
const listeners = () => ['SIGINT', 'SIGTERM'].map((signal) => process.listeners(signal))

test('a failed first launch never starts a peer with no preflight partner', async () => {
  const before = listeners()
  const attempts = []
  const { results } = await createContinuousEnginePair().run(engines, (engine) => {
    attempts.push(engine)
    throw new Error('no process slots')
  })
  assert.deepEqual(attempts, ['game'])
  assert.deepEqual(results, [
    { engine: 'game', code: null, signal: null, error: 'Error: no process slots' },
  ])
  assert.deepEqual(listeners(), before)
})

test('a failed second launch terminates the first worker and waits for its close', async (t) => {
  const before = listeners()
  const { results } = await createContinuousEnginePair().run(engines, (engine) => {
    if (engine === 'reforge') throw new Error('second fork failed')
    const child = spawn(process.execPath, ['--eval', 'setTimeout(() => process.exit(2), 10000)'])
    t.after(() => child.kill())
    return child
  })
  assert.deepEqual(results, [
    { engine: 'game', code: null, signal: 'SIGTERM' },
    { engine: 'reforge', code: null, signal: null, error: 'Error: second fork failed' },
  ])
  assert.deepEqual(listeners(), before)
})

test('controller publication waits for a pending comparison even after both workers close', async () => {
  const closed = []
  const launch = () => {
    const child = spawn(process.execPath, ['--eval', "process.send({checkpoint:'001'})"], {
      stdio: ['ignore', 'ignore', 'inherit', 'ipc'],
    })
    closed.push(once(child, 'close'))
    return child
  }
  const { promise: write, reject: failWrite } = Promise.withResolvers()
  const seen = []
  const receive = async (engine, message) => {
    seen.push([engine, message.checkpoint])
    if (seen.length === 2) await write
  }
  const publication = createContinuousEnginePair().run(engines, launch, receive)
  await Promise.all(closed)
  await setImmediate()
  failWrite(new Error('comparison write failed'))
  const { controllerFailure, results } = await publication
  assert.deepEqual(seen.sort(), [
    ['game', '001'],
    ['reforge', '001'],
  ])
  assert.deepEqual(
    results.map(({ code }) => code),
    [0, 0],
  )
  assert.equal(controllerFailure, 'comparison write failed')
})
