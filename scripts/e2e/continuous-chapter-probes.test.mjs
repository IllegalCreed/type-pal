import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { createContext, runInContext } from 'node:vm'
import ts from 'typescript'
import { withContinuousChapterProbes } from './continuous-chapter-probes.mjs'
import { errandTracePlugin } from './errand-trace-plugin.mjs'
import { liveStoryObservation } from './story-journey.mjs'

async function partyDrawCall(probe, path) {
  const url = new URL(path, import.meta.url)
  const { code } = probe.transform(await readFile(url, 'utf8'), url.pathname)
  const tree = ts.createSourceFile(url.pathname, code, ts.ScriptTarget.Latest)
  const calls = []
  function visit(node) {
    if (
      ts.isCallExpression(node) &&
      ts.isCallExpression(node.expression) &&
      node.expression.expression.getText(tree) === 'globalThis.__chapterObservationHook' &&
      node.expression.arguments[0]?.text === 'PartyFrame'
    )
      calls.push(node.getText(tree))
    ts.forEachChild(node, visit)
  }
  visit(tree)
  assert.equal(calls.length, 1, path)
  return calls[0]
}

test('native party draw taps forward each engine’s frame to the active observer and stop on segment change', async () => {
  const events = new EventTarget()
  const frames = []
  const browser = createContext({
    AbortController,
    addEventListener: events.addEventListener.bind(events),
    recordFrame: (...args) => frames.push(args),
    gs: {
      wNumScene: 4,
      party: { x: 1280, y: 1376, facing: 'up' },
      walkingFrame: { walking: true, stepFrame: 1 },
      wLayer: 0,
    },
    leaderSpriteNum: 1,
    activePartyFrames: Array.from({ length: 12 }, () => ({})),
    frameIdx: 7,
    partyFrame: { width: 23, height: 42 },
    walkFrames: 3,
    input: {
      player: {
        pos: { col: 89, row: 46, height: 0 },
        facing: 'down',
        walking: false,
        stepFrame: 0,
        layer: 0,
      },
    },
    leaderDefinition: { id: 'hero' },
    leaderFrameIndex: 0,
    leaderFrame: { width: 21, height: 40 },
  })
  const probe = withContinuousChapterProbes(errandTracePlugin())
  const calls = await Promise.all([
    partyDrawCall(probe, '../../packages/game/src/present/present.ts'),
    partyDrawCall(probe, '../../packages/reforge/src/world-scene-presentation.ts'),
  ])
  runInContext(
    liveStoryObservation('003', ['globalThis.__kitchenPartyFrame = recordFrame'], {
      diagnosticStart: true,
    }),
    browser,
  )
  for (const call of calls) runInContext(call, browser)
  runInContext(liveStoryObservation('008', []), browser)
  for (const call of calls) runInContext(call, browser)
  assert.deepEqual(structuredClone(frames), [
    [
      'game',
      {
        scene: 's003',
        position: [1280, 1376],
        facing: 'up',
        walking: true,
        stepFrame: 1,
        layer: 0,
        sprite: 1,
        frameIndex: 7,
        frame: { width: 23, height: 42 },
        walkFrames: 3,
      },
    ],
    [
      'reforge',
      {
        position: [89, 46, 0],
        facing: 'down',
        walking: false,
        stepFrame: 0,
        layer: 0,
        sprite: 'hero',
        frameIndex: 0,
        frame: { width: 21, height: 40 },
      },
    ],
  ])
})
