import assert from 'node:assert/strict'
import { decodeGrayFrames } from './decode-gray-frames.mjs'
import { remedies } from './shushan-halls.mjs'
import { medicine } from './shushan-pillar-visits.mjs'
import { shushanStories } from './shushan-routes.mjs'
import { publishStoryBattleSplit } from './story-battle-split.mjs'
import { chapterSplitOptions } from './story-chapter-split.mjs'
import { directStoryCommand } from './story-journey.mjs'

import { checkWorldDialoguePixels } from './world-dialogue-pixels.mjs'

// s173 is a black stage. The ordinary backdrop strip misses the bed and
// intersects only Yueru's face. Bind both actors and the correct text band
// separately on every frame, in addition to the whole-picture light floor.
const dream = ['dlg.9827', 'dlg.9829', 'dlg.9831', 'dlg.9832.v-a4e078f7']

export function dreamPixels(frame) {
  function lit(x, y, width, height, threshold) {
    let count = 0
    for (let row = y; row < y + height; row++) {
      for (let col = x; col < x + width; col++) {
        if (frame[row * 80 + col] >= threshold) count++
      }
    }
    return count
  }
  return {
    pictureLitFraction: lit(0, 0, 80, 50, 16) / 4000,
    face: lit(27, 20, 5, 5, 64),
    robe: lit(27, 25, 5, 6, 92),
    sleeper: lit(42, 30, 5, 3, 90),
    tunic: lit(45, 33, 7, 4, 137),
    bed: lit(50, 38, 6, 4, 24),
    upper: lit(9, 5, 56, 11, 40),
    lower: lit(14, 31, 21, 9, 40),
    outside:
      lit(0, 0, 8, 50, 16) +
      lit(66, 0, 14, 50, 16) +
      lit(32, 16, 48, 12, 16) +
      lit(0, 45, 80, 5, 16),
  }
}

function messageSample(id) {
  if (dream.includes(id)) return { sample: 'picture', minLitFraction: 0.06 }
}

export function checkDreamFrames(frames, spans, trim) {
  const stage = spans.filter(({ id }) => dream.includes(id))
  assert.deepEqual(
    stage.map(({ id }) => id),
    dream,
  )
  return stage.map(({ id, start, end }, index) => {
    const window = { ...messageSample(id), start: start - trim, end: end - trim }
    const checked = checkWorldDialoguePixels(frames, window)
    assert.equal(checked.status, 'passed', JSON.stringify(checked))
    const first = frames.findLastIndex(({ seconds }) => seconds <= window.start)
    const after = frames.findIndex(({ seconds }) => seconds >= window.end)
    for (const row of frames.slice(first, after)) {
      const where = `${id} at ${row.seconds}`
      assert(row.outside === 0, `unexpected scenery ${where}`)
      assert(row.face >= 5 && row.robe >= 7, `missing Yueru ${where}`)
      assert(
        row.sleeper >= 7 && row.tunic >= 10 && row.bed >= 21,
        `missing Xiaoyao or bed ${where}`,
      )
      const [minInk, maxInk] = [
        [180, 230],
        [0, 0],
        [22, 38],
        [70, 100],
      ][index]
      assert(row.upper >= minInk && row.upper <= maxInk, `upper caption ${where}`)
      assert(
        index === 1 ? row.lower >= 60 && row.lower <= 86 : row.lower <= 3,
        `lower caption ${where}`,
      )
    }
    return { id, ...checked, backdrop: 'dream' }
  })
}

async function checkMessagePixels(video, spans, { trim = 0, panel } = {}) {
  const frames = await decodeGrayFrames(video, panel, {
    width: 80,
    height: 50,
    scale: 'area',
    inspect: dreamPixels,
  })
  return checkDreamFrames(frames, spans, trim)
}

export function shushanSplitOptions(spec) {
  assert(shushanStories.includes(spec))
  const auto = {
    [remedies.fragment]: remedies.visits.length,
    [medicine.fragment]: medicine.visits.length,
    149: 99,
    150: 1,
    157: 77,
  }
  const options = chapterSplitOptions(spec, {
    // Notices and timed story pages time out without an input, but still need pixel witnesses.
    worldPages: auto[spec.fragment] ?? spec.pages,
    battlePages: spec.fragment === '149' ? 27 : spec.battlePages,
    message: (id) => /^(?:timed-|reward-|prompt-|robe-|release-king$|battle-entry-line$)/u.test(id),
  })
  return spec.fragment === '157' ? { ...options, messageSample, checkMessagePixels } : options
}
if (directStoryCommand(import.meta.url)) {
  const [fragment, ...paths] = process.argv.slice(2)
  const spec = shushanStories.find((q) => q.fragment === fragment)
  assert(spec)
  await publishStoryBattleSplit(shushanSplitOptions(spec), paths)
}
