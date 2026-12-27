import assert from 'node:assert/strict'
import { decodeGrayFrames } from './decode-gray-frames.mjs'
import { requiredContacts } from './mountain-meetings.mjs'
import { publishStoryBattleSplit } from './story-battle-split.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { checkWorldDialoguePixels } from './world-dialogue-pixels.mjs'
import { mountainComparators, mountainSegments } from './yangzhou-mountain.mjs'

const trail = new Set(['084', '084-alone', '084-scouts', '085', '086', '086-plank', '087', '092'])
function extras(spec, witnesses) {
  const { fragment } = spec
  const rewards = witnesses.filter((q) => /^cave-reward-e\d+-0$/u.test(q.id))
  const contacts = trail.has(fragment) ? requiredContacts(spec).flat() : []
  assert.deepEqual(
    rewards.map((q) => q.id),
    contacts.map(([id]) => `cave-reward-e${id}-0`),
  )
  const prompt = witnesses.filter((q) => q.id.startsWith('prompt-')).map((q) => q.id)
  assert.deepEqual(
    prompt,
    fragment === '083'
      ? ['prompt-no', 'prompt-yes']
      : fragment === '083-bargain'
        ? ['prompt-no']
        : [],
  )
  const boss = witnesses.filter((q) => q.id.startsWith('toad-reward-')).map((q) => q.id)
  assert.equal(Boolean(boss.length), fragment === '090')
  assert.deepEqual(
    boss,
    boss.map((_, i) => `toad-reward-${i}`),
  )
  assert.equal(witnesses.filter((q) => q.id === 'toad-drop').length, Number(fragment === '090'))
  return witnesses.filter((q) =>
    /^(cave-reward-|cave-drop-|toad-reward-|toad-drop$|prompt-)/u.test(q.id),
  )
}

// L16980–84: two voices over the black stage. The normal lit backdrop
// resumes at L16986. Verify ink AND empty wings on each encoded frame.
const offstage = ['dlg.5928', 'dlg.5930']
function voiceSample(id, ready) {
  if (offstage.includes(id))
    return {
      // The key clears these centered pages immediately. Check the fully
      // typed hold leading up to it, before the next caption starts.
      start: ready - 0.28,
      end: ready,
      sample: 'picture',
      minLitFraction: id === offstage[0] ? 0.05 : 0.025,
    }
}

// 320x200 at quarter scale. The bottom of the second line overlaps
// row 18 of the usual background probe. Count it as text here.
export function voicePixels(frame) {
  let outside = 0,
    secondLine = 0,
    lit = 0
  for (let i = 0; i < frame.length; i++) {
    if (frame[i] < 16) continue
    const x = i % 80,
      y = Math.floor(i / 80)
    lit++
    if (x < 19 || x > 68 || y < 9 || y > 19) outside++
    if (y >= 14) secondLine++
  }
  return { pictureLitFraction: lit / frame.length, secondLine, outside }
}

export function checkVoiceFrames(frames, spans, trim) {
  const voices = spans.filter(({ id }) => offstage.includes(id))
  assert.deepEqual(
    voices.map(({ id }) => id),
    offstage,
  )
  return voices.map(({ id, start, end }) => {
    const window = { ...voiceSample(id, end), start: start - trim, end: end - trim }
    const checked = checkWorldDialoguePixels(frames, window)
    assert.equal(checked.status, 'passed', JSON.stringify(checked))
    const first = frames.findLastIndex(({ seconds }) => seconds <= window.start)
    const after = frames.findIndex(({ seconds }) => seconds >= window.end)
    assert(
      frames
        .slice(first, after)
        .every(
          (row) =>
            row.outside === 0 && (id === offstage[0] ? row.secondLine >= 90 : row.secondLine === 0),
        ),
      id,
    )
    return { id, ...checked, backdrop: 'black' }
  })
}

async function checkVoices(video, spans, { trim = 0, panel } = {}) {
  const frames = await decodeGrayFrames(video, panel, {
    width: 80,
    height: 50,
    scale: 'area',
    inspect: voicePixels,
  })
  return checkVoiceFrames(frames, spans, trim)
}

export function mountainSplitOptions(spec) {
  const { fragment } = spec
  const compare = mountainComparators.get(fragment)
  assert.equal(mountainSegments.find((q) => q.spec.fragment === fragment)?.spec, spec)
  assert.equal(typeof compare, 'function')
  const worldPages = spec.visits.reduce((sum, v) => sum + v.pages, 0)
  return {
    compare,
    fragment,
    start: spec.start,
    end: spec.end,
    scenes: Object.keys(spec.maps),
    firstEvent: spec.startEvent,
    lastEvent: spec.endEvent,
    battlePages: fragment === '094' ? 3 : 0,
    worldPages,
    ...(fragment === '094' ? { messageSample: voiceSample, checkMessagePixels: checkVoices } : {}),
    messageWitnesses(witnesses, { openingAtMs }) {
      assert.equal(witnesses[0].id, spec.startEvent)
      assert.equal(witnesses.at(-1).id, spec.endEvent)
      const notes = extras(spec, witnesses)
      if (worldPages || notes.length) return notes
      return witnesses.slice(0, -1).map(({ id, atMs }, i) => {
        if (!i) return { id, atMs: Math.max(openingAtMs, atMs) }
        assert.match(id, /^reveal-\d+$/u)
        return { id, atMs: atMs + 250 }
      })
    },
  }
}
if (directStoryCommand(import.meta.url)) {
  const [fragment, ...paths] = process.argv.slice(2)
  const route = mountainSegments.find((q) => q.spec.fragment === fragment)
  assert(route, 'expected mountain or forest fragment and six paths')
  await publishStoryBattleSplit(mountainSplitOptions(route.spec), paths)
}
