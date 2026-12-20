import type { DsReorderOrientation, ReorderPreviewOffset } from './reorder-preview.js'

interface ReorderScrollOrigin {
  owner: HTMLElement
  left: number
  top: number
}

export interface ReorderViewportOrigin {
  windowX: number
  windowY: number
  scrollOwners: readonly ReorderScrollOrigin[]
}

const AUTO_SCROLL_EDGE_PX = 36
const AUTO_SCROLL_STEP_PX = 14

export function captureViewportOrigin(item: HTMLElement): ReorderViewportOrigin {
  const scrollOwners: ReorderScrollOrigin[] = []
  let current = item.parentElement
  while (current && current !== document.body && current !== document.documentElement) {
    scrollOwners.push({ owner: current, left: current.scrollLeft, top: current.scrollTop })
    current = current.parentElement
  }
  return {
    windowX: typeof window === 'undefined' ? 0 : window.scrollX,
    windowY: typeof window === 'undefined' ? 0 : window.scrollY,
    scrollOwners,
  }
}

export function currentViewportShift(origin: ReorderViewportOrigin): ReorderPreviewOffset {
  let x = -(typeof window === 'undefined' ? 0 : window.scrollX - origin.windowX)
  let y = -(typeof window === 'undefined' ? 0 : window.scrollY - origin.windowY)
  for (const scroll of origin.scrollOwners) {
    x -= scroll.owner.scrollLeft - scroll.left
    y -= scroll.owner.scrollTop - scroll.top
  }
  return { x, y }
}

export function scrollOwners(
  start: Element | null,
  orientation: DsReorderOrientation,
  scopeRoot: HTMLElement | null,
): HTMLElement[] {
  const owners: HTMLElement[] = []
  const dialogBoundary =
    scopeRoot?.closest(
      'dialog[open], [role="dialog"][aria-modal="true"], [role="alertdialog"][aria-modal="true"]',
    ) ?? null
  let current = start?.parentElement ?? null
  while (current && current !== document.body && current !== document.documentElement) {
    const style = getComputedStyle(current)
    const overflow = orientation === 'vertical' ? style.overflowY : style.overflowX
    const scrollable =
      orientation === 'vertical'
        ? current.scrollHeight > current.clientHeight
        : current.scrollWidth > current.clientWidth
    if (scrollable && /auto|scroll/.test(overflow)) owners.push(current)
    if (current === dialogBoundary) break
    current = current.parentElement
  }
  return owners
}

export function ownedItemAtPoint(
  hit: Element | null,
  scopeRoot: HTMLElement | null,
): HTMLElement | null {
  let item = hit?.closest<HTMLElement>('[data-ds-reorder-item]') ?? null
  while (item) {
    if (item.closest('[data-ds-reorder-scope]') === scopeRoot) return item
    item = item.parentElement?.closest<HTMLElement>('[data-ds-reorder-item]') ?? null
  }
  return null
}

function scrollDirection(
  owner: HTMLElement,
  orientation: DsReorderOrientation,
  coordinate: number,
): -1 | 0 | 1 {
  const rect = owner.getBoundingClientRect()
  const vertical = orientation === 'vertical'
  const start = vertical ? rect.top : rect.left
  const end = vertical ? rect.bottom : rect.right
  const position = vertical ? owner.scrollTop : owner.scrollLeft
  if (coordinate - start < AUTO_SCROLL_EDGE_PX) return position > 0 ? -1 : 0
  const limit = vertical
    ? owner.scrollHeight - owner.clientHeight
    : owner.scrollWidth - owner.clientWidth
  return end - coordinate < AUTO_SCROLL_EDGE_PX && position < limit ? 1 : 0
}

/** The nearest scrollable owner wins. A saturated owner may hand off up to the modal boundary. */
export function scrollAtEdge(
  owners: readonly HTMLElement[],
  orientation: DsReorderOrientation,
  coordinate: number,
): boolean {
  for (const owner of owners) {
    const step = scrollDirection(owner, orientation, coordinate)
    if (!step) continue
    if (orientation === 'vertical') owner.scrollTop += step * AUTO_SCROLL_STEP_PX
    else owner.scrollLeft += step * AUTO_SCROLL_STEP_PX
    return true
  }
  return false
}
