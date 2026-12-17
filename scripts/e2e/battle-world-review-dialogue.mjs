import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import {
  checkWorldSpritePixels,
  publishWorldDialogueSplit,
  readWorldSpritePose,
} from './world-dialogue-review.mjs'

const json = async (path) => JSON.parse(await readFile(path, 'utf8'))

export async function publishBattleDialogue(comparison, sides, target) {
  const recordings = sides.map((entry) => {
    const scenes = entry.coverage.filter(({ backdrop }) => backdrop)
    assert(
      scenes.length > 0 &&
        scenes.every(
          ({ backdrop, pixels }) =>
            backdrop.checkedFrames > 0 &&
            pixels?.length &&
            pixels.every(({ status }) => status === 'passed'),
        ),
      `${entry.engine} missing decoded world-dialogue coverage`,
    )
    const spans = scenes.flatMap(({ phase, scene, pixels }) =>
      pixels.map(({ start, end }, index) => ({
        id: `${scene}-${phase}-${index + 1}`,
        start,
        end,
        minLitFraction: 0.2,
      })),
    )
    if (comparison.scenario === 'dali-earth-beast') {
      assert.deepEqual(
        entry.rainPixels?.map(({ id, status }) => [id, status]),
        ['rain-film-7', 'rain-film-8', 'rain-street-after-film'].map((id) => [id, 'passed']),
        `${entry.engine} needs both rain films and the street reveal verified from the original recording`,
      )
      spans.push(...entry.rainPixels)
    }
    if (comparison.scenario === 'baiyue-finale') {
      assert.deepEqual(
        entry.endingPixels?.map(({ id, status }) => [id, status]),
        Array.from({ length: 6 }, (_, index) => [`baiyue-film-${index + 1}`, 'passed']),
        `${entry.engine} needs all six decoded ending segments`,
      )
      spans.push(...entry.endingPixels)
    }
    return { ...entry, lastSeconds: entry.videoEnd, anchor: entry.contactSeconds, spans }
  })
  const spriteChecks = {
    'dali-earth-beast': { cue: 'dlg.11136', actor: 'e4168' },
    'southern-palace-tree': { cue: 'dlg.12085', actor: 'e4741' },
    'baiyue-finale': { cue: 'dlg.12142', actor: 'e4798' },
    'thief-courtyard': { cue: 'dlg.4955', actor: 'e1695' },
    'stone-elder-auto': { cue: 'dlg.5865', actor: 'e2061' },
    'shangshu-lin-tiannan': { cue: 'dlg.6785', actor: 'e2154' },
  }
  const spriteCheck = spriteChecks[comparison.scenario]
  assert(spriteCheck, `${comparison.scenario} needs an independent world sprite check`)
  await publishWorldDialogueSplit(
    {
      status: 'passed',
      scenario: comparison.scenario,
      recheckedBy: comparison.recheckedBy,
      recordings,
    },
    resolve(target),
    resolve(`${target.replace(/\.mp4$/u, '')}-media.json`),
    async (source, clip, trim, panel) => {
      const cues = source.coverage.flatMap(({ cues }) => cues)
      const anchored = cues.find(({ cue }) => cue === spriteCheck.cue)
      assert(anchored?.views.length, `${source.engine} missing the declared foreground pose`)
      const actual = await json(source.rawPath)
      const drawing = actual.events.find(({ order }) => order === anchored.views[0].order)
      const actor = drawing.actors[spriteCheck.actor]
      const { asset, frame, rect } = actor
      const pixels = await readWorldSpritePose(asset, frame)
      const [left, top] = drawing.camera
      const [x, y, width, height] = rect
      assert.deepEqual([width, height], [pixels.width, pixels.height])
      const pixelPosition = [x - left, y - top]
      const visit = actual.events.findLast(
        ({ kind, order }) => kind === 'scene-first-drawn' && order <= drawing.order,
      )
      const precedingCue = cues[cues.indexOf(anchored) - 1]
      const start = Math.max(visit?.atMs ?? 0, precedingCue?.firstComplete.atMs ?? 0)
      // Another sprite can change the view ID without moving the actor being checked.
      const matchingViews = new Set(
        actual.events
          .filter(
            ({ kind, order, atMs, scene, visible, camera, actors }) =>
              kind === 'world-drawn' &&
              visible &&
              order >= (visit?.order ?? 1) - 1 &&
              atMs <= anchored.firstComplete.atMs &&
              scene === drawing.scene &&
              isDeepStrictEqual(camera, drawing.camera) &&
              isDeepStrictEqual(actors[spriteCheck.actor], actor),
          )
          .map(({ order }) => order),
      )
      // Completed text can cross the actor's face. Use independently
      // logged unobscured submissions of that same pose, before the cue finishes.
      const uncovered = actual.events.filter(
        ({ kind, view, atMs, dialogue, backdrop }) =>
          kind === 'world-render' &&
          matchingViews.has(view) &&
          atMs >= start &&
          atMs < anchored.firstComplete.atMs &&
          !dialogue &&
          backdrop?.textured &&
          !backdrop.dark,
      )
      let current = []
      let stable = []
      for (const frame of uncovered) {
        const previous = current.at(-1)
        if (previous && frame.renderId !== previous.renderId + 1) current = []
        current.push(frame)
        if (current.length > stable.length) stable = current
      }
      assert(stable.length >= 2, `${source.engine} missing an unobscured ${spriteCheck.actor}`)
      // Sample inside the interval so a native frame at the boundary can be resampled to 60 Hz.
      const nativeSeconds = ((stable[0].atMs + stable.at(-1).atMs) / 2 - source.startedAt) / 1000
      const expected = { ...pixels, pixelPosition }
      return Promise.all([
        checkWorldSpritePixels(source.recording, nativeSeconds, expected).then((result) => ({
          ...result,
          recording: 'native',
        })),
        checkWorldSpritePixels(clip, nativeSeconds - trim, expected, panel).then((result) => ({
          ...result,
          recording: 'split',
        })),
      ])
    },
  )
}
