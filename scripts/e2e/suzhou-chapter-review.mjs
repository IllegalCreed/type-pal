import assert from 'node:assert/strict'
import { once } from 'node:events'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { parentPort, Worker, workerData } from 'node:worker_threads'
import { repoRoot } from './browser-journey.mjs'
import {
  encodeEvidenceArtifact,
  readEvidenceArtifact,
  writeEvidenceArtifact,
} from './evidence-artifact.mjs'
import { hashRepositoryFiles, localDependencyGraph } from './evidence-dependencies.mjs'
import { createSuzhouChapterComparison } from './suzhou-chapter-parity.mjs'

// A fresh module graph must reproduce every already published decision. A
// retry is for offline comparison fixes only. Inputs and execution stay pinned.
if (workerData?.suzhouReview && parentPort) {
  const compare = createSuzhouChapterComparison()
  parentPort.on('message', async ({ fragment, inputs }) => {
    const detail = await compare(fragment, inputs)
    parentPort.postMessage(JSON.parse(JSON.stringify(detail)))
  })
}

async function readRequest(path) {
  try {
    return (await readFile(path, 'utf8')).trim()
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
}

export async function reviewSuzhouChapter({ output, paths, initial, aborted }) {
  let current = initial,
    worker
  const attempts = [],
    prefix = []
  const graph = await localDependencyGraph(repoRoot, ['scripts/e2e/suzhou-chapter-parity.mjs'])
  const hashes = () => hashRepositoryFiles(repoRoot, paths)
  const close = async () => {
    await worker?.terminate()
    worker = undefined
  }
  const submit = async (row) => {
    if (!worker)
      worker = new Worker(new URL(import.meta.url), { workerData: { suzhouReview: true } })
    const result = once(worker, 'message')
    worker.postMessage(row)
    return (await result)[0]
  }
  const replay = async (inputs) => {
    await close()
    const next = await hashes()
    const edited = Object.keys(current).filter((p) => next[p] !== current[p])
    const closure = await localDependencyGraph(repoRoot, ['scripts/e2e/suzhou-chapter-parity.mjs'])
    assert.deepEqual(
      closure.files.toSorted(),
      graph.files.toSorted(),
      'comparison dependency set changed',
    )
    assert(
      edited.length &&
        edited.every(
          (p) =>
            graph.files.includes(p) &&
            !inputs.some((i) => p in i.hashes) &&
            p.startsWith('scripts/e2e/suzhou-'),
        ),
      'only isolated comparison changes can be replayed',
    )
    for (const row of prefix) {
      const old = await readEvidenceArtifact(output, row.verdict)
      assert.equal(old.binding.status, 'verified')
      assert.deepEqual(await submit(row), old.value, 'previously released proof changed')
    }
    current = next
  }
  return {
    close,
    attempts,
    hashes: () => current,
    async compare(fragment, inputs) {
      const row = { fragment, inputs }
      for (;;) {
        assert.deepEqual(await hashes(), current, 'comparison source changed outside a held review')
        const detail = await submit(row)
        assert.deepEqual(await hashes(), current, 'comparison source changed during review')
        if (
          detail.status === 'passed' &&
          !detail.findings.length &&
          detail.boundary?.fragment === fragment
        ) {
          const { sha256, byteLength } = encodeEvidenceArtifact(detail)
          prefix.push({
            ...row,
            verdict: { path: `${fragment}-comparison.json`, sha256, byteLength },
          })
          return detail
        }
        const name = `${fragment}-review-${attempts.length + 1}`
        const failed = await writeEvidenceArtifact(output, `${name}.json`, {
          detail,
          inputs: inputs.map((i) => i.receipt),
          verifier: current,
        })
        attempts.push(failed)
        console.error(`[held] ${output}/${failed.path}`)
        const until = Date.now() + 20 * 60 * 1000
        const path = resolve(output, `${name}.retry`)
        let request
        while (!aborted() && Date.now() < until) {
          request = await readRequest(path)
          if (request !== undefined) break
          await delay(1500)
        }
        if (request !== failed.sha256) return detail
        await replay(inputs)
      }
    },
  }
}
