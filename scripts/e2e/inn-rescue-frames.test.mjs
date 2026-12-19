import assert from 'node:assert/strict'
import test from 'node:test'
import { readRescueFrames } from './inn-rescue-frames.mjs'

// The observer can carry a previous world through a fade, then submit a
// battle picture with no world. Both still have their own final canvas.
function recording() {
  const entrance = {
    id: 0,
    atMs: 100,
    world: 0,
    dialogue: 0,
    dialogueWait: null,
    ink: 0,
    backdrop: 0,
    pixels: 0,
    painted: true,
    effects: { held: false, paletteFade: null },
  }
  return {
    engine: 'game',
    overflow: false,
    errors: [],
    width: 64,
    height: 40,
    worlds: [{ scene: 's004', camera: [1104, 776], cast: [] }],
    dialogues: [[]],
    ink: [[]],
    pixels: [32, 8, 0].map((value) => Buffer.alloc(64 * 40, value).toString('base64')),
    frames: [
      entrance,
      {
        ...entrance,
        id: 1,
        atMs: 200,
        backdrop: null,
        pixels: 1,
        painted: false,
        effects: { held: true, paletteFade: 'out' },
      },
      {
        ...entrance,
        id: 2,
        atMs: 300,
        backdrop: null,
        world: null,
        dialogue: null,
        pixels: 2,
        painted: false,
        effects: { held: false, paletteFade: null, battle: true },
      },
    ],
  }
}

const bounds = { startAtMs: 110, endAtMs: 300 }

test('a retained world is a real table reference even when this submission did not repaint it', () => {
  const clip = recording()
  const [entrance, held, battle] = readRescueFrames(clip, bounds)
  assert.equal(entrance.backdropLight.lit, 1)
  assert.equal(held.world.scene, 's004')
  assert.equal(held.fade, true)
  assert.equal(battle.world, undefined)
  assert.equal(battle.light.black, true)
  clip.frames[1].world = '0'
  assert.throws(() => readRescueFrames(clip, bounds), /unbound rescue world at frame 1/)
})

test('a missing dialogue row cannot turn into a valid empty dialogue track', () => {
  const clip = recording()
  clip.frames[0].dialogue = clip.dialogues.length
  assert.throws(() => readRescueFrames(clip, bounds), /unbound rescue dialogue at frame 0/)
})
