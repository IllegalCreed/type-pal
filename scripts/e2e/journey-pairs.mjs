import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'

/** One pair per case. Both engines finish before a later case may start,
 * so specialist runs never compete with the story's render loop. */
export async function runCheckpointPairs({
  entryFor,
  options,
  cases = [undefined],
  extraArgs = [],
  detached = true,
}) {
  const active = new Set()
  let interrupted = false
  const stop = () => {
    interrupted = true
    for (const child of active)
      if (child.exitCode === null && child.signalCode === null) child.kill('SIGINT')
  }

  function start(engine, caseName) {
    const identity = caseName ? { engine, case: caseName } : { engine }
    const child = spawn(
      process.execPath,
      [
        fileURLToPath(new URL(entryFor(engine), import.meta.url)),
        '--from',
        options[`--${engine}-report`],
        ...(caseName ? ['--case', caseName] : []),
        options.mode ?? '--headed',
        ...extraArgs,
      ],
      { detached, stdio: ['ignore', 'inherit', 'inherit', 'ipc'] },
    )
    active.add(child)
    return new Promise((done) => {
      let report
      child.on('message', (message) => {
        report = message.report
      })
      child.once('error', (error) => done({ ...identity, code: 1, error: String(error) }))
      child.once('exit', (code, signal) => done({ ...identity, code, signal, report }))
    }).finally(() => active.delete(child))
  }

  const results = []
  process.once('SIGINT', stop)
  process.once('SIGTERM', stop)
  try {
    for (const caseName of cases) {
      if (interrupted) break
      const pair = await Promise.all([start('game', caseName), start('reforge', caseName)])
      results.push(...pair)
      if (pair.some((result) => result.code !== 0)) break
    }
    return { interrupted, results }
  } finally {
    process.removeListener('SIGINT', stop)
    process.removeListener('SIGTERM', stop)
  }
}
