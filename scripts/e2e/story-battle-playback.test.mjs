import assert from 'node:assert/strict'
import { test } from 'node:test'

import { runInNewContext } from 'node:vm'
import { STORY_PAGE_WAITING, storyPageKey, waitForAftermath } from './story-battle-playback.mjs'

test('post-battle wait wakes only on a complete page or upstairs control', async () => {
  const page = { id: 19, page: 0, text: '又怎么啦！　发生什么事了？', phase: 'waiting-input' }
  const frames = [
    { scene: 's003', ready: true },
    { scene: 's003', box: { ...page, phase: 'typing' } },
    { scene: 's003', box: page },
    { scene: 's001', ready: false },
    { scene: 's001', ready: true },
  ]
  const watch = { waiting: [...STORY_PAGE_WAITING], destination: 's001' }
  let samples = 0
  const wait = runInNewContext(`(${waitForAftermath})`, {
    window: {
      __defeat: { read: () => ({ state: frames[samples++], overflow: samples > frames.length }) },
    },
    performance: { now: () => samples * 16 },
    requestAnimationFrame: (resume) => resume(),
  })
  const shown = await wait(watch)
  assert.equal(storyPageKey(shown.box), '[19,0,null,null,"又怎么啦！　发生什么事了？"]')
  assert.equal(samples, 3)
  assert.equal((await wait(watch)).scene, 's001')
  assert.equal(samples, 5)
  await assert.rejects(wait(watch), /observation overflow/)
})
