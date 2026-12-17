// Playwright serializes the Game reader into the page. The ip and title
// distinguish repeated lines; elapsed display time is not part of the key.
export function readGameTemplePage() {
  const gs = window.__tpgs
  const box = gs.dialogBox
  if (!box || !['waiting-page-key', 'waiting-end-key'].includes(box.phase)) return null
  const lines = [...box.shownLines, box.currentLineText].filter(Boolean)
  return {
    key: JSON.stringify([gs.eventCursor?.ip, box.style, box.titleText, lines]),
    text: lines.join('\n'),
    caller: gs.eventCursor?.ip,
  }
}

// Use the same runtime sample as the caller's control/position check.
export function reforgeTemplePage(state) {
  const active = state.runtime?.dialogue
  if (active?.phase !== 'waiting-input') return null
  return {
    key: JSON.stringify(active),
    text: state.runtime.dialogueSlots.find((slot) => slot.active)?.visibleText,
    textIds: active.pageTextIds,
  }
}
