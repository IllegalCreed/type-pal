import assert from 'node:assert/strict'
import { assertErrandCollector } from './errand-contract.mjs'
import { readEvidenceArtifact } from './evidence-artifact.mjs'
import {
  assertFairyMazeGameFreshTrace,
  assertFairyMazeGameTrace,
} from './fairy-island-maze-game-observer.mjs'
import { assertIslandGameTrace } from './island-game-observer.mjs'
import { readLongEvidenceArtifact } from './long-evidence.mjs'
import {
  assertGameStorySave,
  assertReforgeStorySave,
  readStoryCheckpoint,
  readStoryTraces,
} from './story-checkpoint-input.mjs'

export async function readIslandGameCheckpoint(from, fragment) {
  const checkpoint = await readStoryCheckpoint(from, 'game', fragment)
  const { predecessor, inputBytes, payload } = checkpoint
  // The 007 island entrance records both engines with the long recorder.
  // The following Game stages use plain JSON and their own draw records.
  const entrance = fragment === '007'
  const [story, fresh] = await readStoryTraces(
    checkpoint,
    entrance ? readLongEvidenceArtifact : readEvidenceArtifact,
  )
  if (entrance) {
    assertErrandCollector(story, fragment)
    assertErrandCollector(fresh, fragment)
  } else if (fragment === '008') {
    assertFairyMazeGameTrace(story)
    assertFairyMazeGameFreshTrace(fresh)
  } else {
    assert(['009', '010', '011'].includes(fragment))
    assertIslandGameTrace(story, fragment)
    assertIslandGameTrace(fresh, fragment)
    assert(
      !fresh.inputs.some(({ key }) => key === 'F5'),
      `${fragment} fresh context issued a save key`,
    )
    // The 011 wake-up check deliberately walks south after the fresh restore.
    if (fragment !== '011')
      assert(
        !fresh.events.some(({ kind, before }) => kind === 'actor' && before),
        `${fragment} fresh context changed an actor`,
      )
    if (fragment === '010') {
      assert(
        !fresh.events.some(
          ({ kind, cursor }) => kind === 'cursor' && [342, 348].includes(cursor?.owner),
        ),
        '010 restored directly into medicine or palace-door dialogue',
      )
    }
  }
  assertGameStorySave(checkpoint, story, fresh)
  return { predecessor, inputBytes, payload }
}

export async function readIslandReforgeCheckpoint(from, fragment, sceneSource, map) {
  const checkpoint = await readStoryCheckpoint(from, 'reforge', fragment)
  const { previous, predecessor, inputBytes, payload } = checkpoint
  if (fragment !== '011') assert.equal(previous.sourceHashesStable, true)
  const [story, fresh] = await readStoryTraces(checkpoint, readLongEvidenceArtifact)
  assertErrandCollector(story, fragment)
  assertErrandCollector(fresh, fragment)
  await assertReforgeStorySave(checkpoint, fresh, sceneSource, map)
  return { predecessor, inputBytes, payload }
}
