import assert from 'node:assert/strict'

// Game redraws the question with the choices. Reforge reuses a complete
// native canvas, so the modal has pixels but no new dialogue or world paint.
function question(rendered, frame, pages, message) {
  const slots = rendered.dialogues[frame.dialogue]
  const ink = rendered.ink[frame.ink]
  assert(frame.painted && slots?.length === pages.length, message)
  const marks = []
  for (const { scene, slot, speaker, portrait, portraitLayout, rows } of pages) {
    const box = slots.find((s) => s.slot === slot)
    assert.equal(rendered.worlds[frame.world]?.scene, scene, message)
    assert.deepEqual(
      box?.lines,
      rows.map((r) => r.text),
      message,
    )
    const title = box.speaker === null ? null : box.speaker.replace(/^spk\.|[∶：]$/gu, '')
    assert.equal(title, speaker, message)
    assert.deepEqual([box.portrait, box.portraitLayout], [portrait, portraitLayout], message)
    if (rendered.engine === 'reforge')
      assert.deepEqual(
        box.ids,
        rows.map((r) => r.id),
        message,
      )
    if (portrait != null) marks.push(['portrait', portrait])
    if (speaker !== null) marks.push(['title', speaker])
    marks.push(...rows.map(({ text }) => ['text', text]))
  }
  const drawn = ink.map(([kind, value]) => {
    if (kind === 'portrait') return [kind, Number(String(value).replace(/^portrait\.pal\./u, ''))]
    return [kind, kind === 'title' ? value.replace(/[∶：]$/u, '') : value]
  })
  assert.deepEqual(drawn.sort(), marks.sort(), message)
}

function pixels(rendered, frame, message) {
  const image = Buffer.from(rendered.pixels[frame.pixels], 'base64')
  assert.equal(image.length, 64 * 40, message)
  return image
}

// drawConfirmBox paints two scrolls at (130, 100) and (205, 100). At the
// recorder's 5px sampling step their shadows end at columns 36/51, row 27.
function overlay(image, base, game, message) {
  let left = false
  let right = false
  for (let n = 0; n < image.length; n++) {
    if (image[n] === base[n]) continue
    const x = n % 64
    const y = Math.floor(n / 64)
    if (y >= 20 && y <= 27 && x >= 26 && x <= 36) left = true
    else if (y >= 20 && y <= 27 && x >= 41 && x <= 51) right = true
    else assert.fail(`${message} changed outside choices at ${x},${y}`)
  }
  if (!game) assert(left && right, `${message} missing choice box`)
}

export function assertPromptFrames({ engine, rendered }, phase, answer, pages) {
  const { frames } = rendered
  const id = `${phase.id} prompt`
  assert.deepEqual([rendered.engine, rendered.width, rendered.height], [engine, 64, 40], id)
  const [first, selected] = [answer.default, answer.selected].map(({ atMs }) =>
    frames.findIndex((f) => f.atMs >= atMs && f.atMs <= atMs + 35 && f.atMs < answer.atMs),
  )
  assert(first >= 0 && selected >= first && (!answer.selected.selectedYes || selected > first), id)
  assert(answer.id === phase.id && answer.atMs < phase.endedAt, id)
  const game = engine === 'game'
  let start = first
  // Only the immediately preceding paint can be the source of putImageData.
  if (!game) while (start > 0 && !frames[start - 1].painted) start--
  const source = frames[game ? first : start - 1]
  assert(source?.atMs >= phase.startedAt && source.atMs < phase.endedAt, id)
  if (!game) question(rendered, source, pages, id)
  const base = pixels(rendered, source, id)
  for (let n = start; n < frames.length && frames[n].atMs < answer.atMs; n++) {
    const frame = frames[n]
    const message = `${id} frame ${frame.id}`
    const image = pixels(rendered, frame, message)
    if (game) {
      assert.equal(frame.effects.caller, answer.default.owner, message)
      question(rendered, frame, pages, message)
    } else {
      assert.deepEqual(
        [frame.painted, frame.world, frame.dialogue, rendered.ink[frame.ink]],
        [false, null, null, []],
        message,
      )
    }
    overlay(image, base, game, message)
    // The identical top rails and distinct left/right glyph shadows survive
    // selection blinking and distinguish the two scrolls from a bare canvas.
    const strip = (x, y, length) => image.subarray(y * 64 + x, y * 64 + x + length)
    assert(strip(26, 20, 10).equals(strip(41, 20, 10)), message)
    assert(!strip(29, 22, 3).equals(strip(44, 22, 3)), message)
  }
}
