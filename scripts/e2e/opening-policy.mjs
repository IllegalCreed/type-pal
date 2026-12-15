import assert from 'node:assert/strict'

// Both 001 drivers capture these waits. Game reports the active line, while
// Reforge reports the laid-out page and records its text IDs.
export const openingMilestones = Object.freeze({
  awake: '敢说老娘是什么鬼婆',
  'aunt-at-door': '一大早就有客人上门啦',
  'secret-passage': '这次就从这里溜出去吧',
})

export const LIMITS = Object.freeze({ actions: 240, events: 600, timeoutMs: 240_000 })

// Phase 1 uses 1-based scene numbers. This is deliberately not a Reforge adapter.
export function isControllableRoom(s) {
  return (
    s.ready &&
    s.scene === 2 &&
    s.mode === 'explore' &&
    !s.dialog &&
    !s.event &&
    !s.menu &&
    !s.loading &&
    !s.suspended &&
    !s.fading &&
    !s.video
  )
}

export function assertOpeningEvidence({ videos, lines, final }) {
  assert(
    videos.some((v) => v.kind === 'ended' && v.path === '/extracted/videos/3.mp4'),
    '001 must finish native video 3, not skip it',
  )
  // dialogHistory.map is the actual map asset ID, NOT wNumScene (event-system.ts).
  // Extracted scene 0/1 declare mapNum 20/12 respectively.
  for (const [map, text] of [
    [20, '作恶多端的罗煞鬼婆'],
    [12, '真没意思'],
    [12, '现在被发现就惨了'],
  ]) {
    assert(
      lines.some((line) => line.map === map && line.text.includes(text)),
      `missing story anchor on map ${map}: ${text}`,
    )
  }
  assert(isControllableRoom(final), '001 must end controllable in the actual room')
}

export function storyAction(s) {
  if (!s.ready) return 'wait'
  assert([1, 2].includes(s.scene), `unexpected scene ${s.scene}`)
  assert(['event', 'explore'].includes(s.mode), `unexpected story mode ${s.mode}`)
  assert(!s.menu, 'unexpected menu during 001')
  if (s.video) {
    assert.equal(s.video.path, '/extracted/videos/3.mp4', 'unexpected story video')
    return 'wait'
  }
  if (s.dialog) {
    assert(
      ['typing', 'line-done', 'waiting-page-key', 'waiting-end-key'].includes(s.dialog.phase),
      `unknown dialogue phase ${s.dialog.phase}`,
    )
    return s.dialog.phase.startsWith('waiting-') ? 'confirm' : 'wait'
  }
  return isControllableRoom(s) ? 'finish' : 'wait'
}

export function stateKey(s) {
  // readGame returns the full source line even while typing. Only a change
  // of observation (including phase or accumulated lines) advances the driver.
  return JSON.stringify([
    s.ready,
    s.scene,
    s.mode,
    s.menu,
    s.dialog,
    s.event,
    s.loading,
    s.suspended,
    s.fading,
    s.video,
    s.lastLine,
  ])
}
