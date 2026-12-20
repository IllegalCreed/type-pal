import {
  type CSSProperties,
  createContext,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { createPortal } from 'react-dom'
import { DsIconButton, dsClasses } from './controls.js'
import { resolveDsPortalHost } from './floating-layer.js'
import { DsIcon } from './icons.js'
import type { DsReorderIntent, DsReorderStrategy } from './reorder-keys.js'
import {
  type DsReorderOrientation,
  projectReorderPreview,
  type ReorderGeometry,
  type ReorderItemLayout,
  type ReorderPreviewOffset,
  type ReorderPreviewProjection,
  targetAtPoint,
} from './reorder-preview.js'
import {
  captureViewportOrigin,
  currentViewportShift,
  ownedItemAtPoint,
  type ReorderViewportOrigin,
  scrollAtEdge,
  scrollOwners,
} from './reorder-viewport.js'

export {
  type DsReorderIntent,
  type DsReorderKeysController,
  type DsReorderStrategy,
  reorderDsItems,
  sameDsSerializableValue,
  useDsReorderKeys,
} from './reorder-keys.js'

export interface DsReorderEntry {
  key: string
  label: string
  disabled?: boolean
  dropDisabled?: boolean
}

function moveTargetIndex(
  entries: readonly DsReorderEntry[],
  fromIndex: number,
  direction: DsReorderMoveDirection,
): number {
  let target =
    direction === 'first'
      ? 0
      : direction === 'last'
        ? entries.length - 1
        : fromIndex + (direction === 'backward' ? -1 : 1)
  target = Math.max(0, Math.min(entries.length - 1, target))
  const step = direction === 'forward' || direction === 'first' ? 1 : -1
  while (
    target !== fromIndex &&
    target >= 0 &&
    target < entries.length &&
    entries[target]?.dropDisabled
  )
    target += step
  return target >= 0 && target < entries.length ? target : fromIndex
}

interface ReorderSnapshot extends ReorderBaseline, ReorderGeometry {
  sourceLabel: string
  targetKey: string
  placement: 'before' | 'after'
  viewportOrigin: ReorderViewportOrigin
}

interface ReorderBaseline {
  scopeKey: string
  revision: unknown
  keys: readonly string[]
}

interface PointerSession {
  sourceKey: string
  pointerId: number
  startX: number
  startY: number
  handle: HTMLButtonElement
  baseline?: ReorderBaseline
  snapshot?: ReorderSnapshot
  validTarget: boolean
  lastClientX: number
  lastClientY: number
  scrollOwners: HTMLElement[]
  scrollAnchor?: HTMLElement
}

interface ReorderView {
  sourceKey: string
  projectedIndex: number
  input: 'pointer' | 'keyboard'
  offsets: ReadonlyMap<string, ReorderPreviewOffset>
}

interface IndicatorLayout {
  host: Element
  style: CSSProperties
}

interface RegisteredItem {
  item: HTMLElement
  handle: HTMLButtonElement
}

interface ReorderContextValue {
  entries: readonly DsReorderEntry[]
  view: ReorderView | null
  disabled: boolean
  orientation: DsReorderOrientation
  instructionsId: string
  register(key: string, item: HTMLElement | null, handle: HTMLButtonElement | null): void
  pointerDown(key: string, event: ReactPointerEvent<HTMLButtonElement>): void
  pointerMove(event: ReactPointerEvent<HTMLButtonElement>): void
  pointerUp(event: ReactPointerEvent<HTMLButtonElement>): void
  pointerCancel(event: ReactPointerEvent<HTMLButtonElement>): void
  lostPointerCapture(event: ReactPointerEvent<HTMLButtonElement>): void
  keyDown(key: string, event: ReactKeyboardEvent<HTMLButtonElement>): void
  blur(key: string): void
  move(key: string, direction: DsReorderMoveDirection): void
}

export type DsReorderMoveDirection = 'backward' | 'forward' | 'first' | 'last'

const ReorderContext = createContext<ReorderContextValue | null>(null)
const POINTER_THRESHOLD_PX = 6
export function DsReorderCollection(props: {
  adoptionId: string
  scopeKey: string
  entries: readonly DsReorderEntry[]
  revision: unknown
  children: ReactNode
  /** Return false when the domain adapter proves the projected order is a canonical no-op. */
  onReorder:
    | ((intent: DsReorderIntent) => boolean | undefined)
    | ((intent: DsReorderIntent) => void)
  orientation?: DsReorderOrientation
  strategy?: DsReorderStrategy
  disabled?: boolean
  autoScroll?: boolean
  canReorder?(intent: DsReorderIntent): boolean
}) {
  const orientation = props.orientation ?? 'vertical'
  const strategy = props.strategy ?? 'insert'
  const instructionsId = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const registryRef = useRef(new Map<string, RegisteredItem>())
  const entriesRef = useRef(props.entries)
  const revisionRef = useRef(props.revision)
  const scopeKeyRef = useRef(props.scopeKey)
  const disabledRef = useRef(Boolean(props.disabled))
  const onReorderRef = useRef(props.onReorder)
  const canReorderRef = useRef(props.canReorder)
  const pointerRef = useRef<PointerSession | null>(null)
  const keyboardRef = useRef<ReorderSnapshot | null>(null)
  const autoScrollFrameRef = useRef<number | null>(null)
  const settleFrameRef = useRef<number | null>(null)
  const composingRef = useRef(false)
  const mountedRef = useRef(true)
  const projectPointerRef = useRef<
    (session: PointerSession, clientX: number, clientY: number) => void
  >(() => {})
  const [view, setView] = useState<ReorderView | null>(null)
  const [announcement, setAnnouncement] = useState('')
  const [indicator, setIndicator] = useState<IndicatorLayout | null>(null)
  const [settling, setSettling] = useState(false)

  entriesRef.current = props.entries
  revisionRef.current = props.revision
  scopeKeyRef.current = props.scopeKey
  disabledRef.current = Boolean(props.disabled)
  onReorderRef.current = props.onReorder
  canReorderRef.current = props.canReorder

  const duplicateKeys = new Set<string>()
  for (const entry of props.entries) {
    if (duplicateKeys.has(entry.key))
      throw new Error(
        `DsReorderCollection(${props.adoptionId}) requires unique item keys: ${entry.key}`,
      )
    duplicateKeys.add(entry.key)
  }

  const stopAutoScroll = useCallback(() => {
    if (autoScrollFrameRef.current !== null && typeof cancelAnimationFrame !== 'undefined')
      cancelAnimationFrame(autoScrollFrameRef.current)
    autoScrollFrameRef.current = null
  }, [])

  const endSettling = useCallback((updateView = true) => {
    if (settleFrameRef.current !== null && typeof cancelAnimationFrame !== 'undefined')
      cancelAnimationFrame(settleFrameRef.current)
    settleFrameRef.current = null
    if (updateView && mountedRef.current) setSettling(false)
  }, [])

  const beginSettling = useCallback(() => {
    endSettling(false)
    setSettling(true)
    const finish = () => {
      settleFrameRef.current = null
      if (mountedRef.current) setSettling(false)
    }
    if (typeof requestAnimationFrame === 'undefined') {
      queueMicrotask(() => queueMicrotask(finish))
      return
    }
    settleFrameRef.current = requestAnimationFrame(() => {
      settleFrameRef.current = requestAnimationFrame(finish)
    })
  }, [endSettling])

  const releasePointer = useCallback((session: PointerSession | null) => {
    if (!session) return
    try {
      if (session.handle.hasPointerCapture?.(session.pointerId))
        session.handle.releasePointerCapture?.(session.pointerId)
    } catch {
      // The browser may have already released capture after node removal or native cancellation.
    }
  }, [])

  const cancel = useCallback(
    (message?: string, updateView = true) => {
      const pointer = pointerRef.current
      pointerRef.current = null
      keyboardRef.current = null
      releasePointer(pointer)
      stopAutoScroll()
      if (updateView && mountedRef.current) {
        setView(null)
        setIndicator(null)
        if (message) setAnnouncement(message)
      }
    },
    [releasePointer, stopAutoScroll],
  )

  const currentBaseline = useCallback(
    (): ReorderBaseline => ({
      scopeKey: scopeKeyRef.current,
      revision: revisionRef.current,
      keys: entriesRef.current.map((entry) => entry.key),
    }),
    [],
  )

  const sameBaseline = useCallback((baseline: ReorderBaseline) => {
    if (
      baseline.scopeKey !== scopeKeyRef.current ||
      !Object.is(baseline.revision, revisionRef.current)
    )
      return false
    const entries = entriesRef.current
    return (
      entries.length === baseline.keys.length &&
      entries.every((entry, index) => entry.key === baseline.keys[index])
    )
  }, [])

  const createSnapshot = useCallback(
    (sourceKey: string, baseline: ReorderBaseline = currentBaseline()): ReorderSnapshot | null => {
      if (!sameBaseline(baseline)) return null
      const entries = entriesRef.current
      const fromIndex = entries.findIndex((entry) => entry.key === sourceKey)
      const source = entries[fromIndex]
      if (!source || source.disabled || disabledRef.current || entries.length < 2) return null
      const sourceItem = registryRef.current.get(sourceKey)?.item
      if (!sourceItem) return null
      // Layer IDs come from the author. Every valid ID, including __proto__, must own a box.
      const layouts = new Map<string, ReorderItemLayout>()
      for (const key of baseline.keys) {
        const item = registryRef.current.get(key)?.item
        if (!item) continue
        const rect = item.getBoundingClientRect()
        layouts.set(key, {
          left: rect.left,
          top: rect.top,
          width: rect.width,
          height: rect.height,
        })
      }
      return {
        ...baseline,
        sourceKey,
        sourceLabel: source.label,
        fromIndex,
        projectedIndex: fromIndex,
        targetKey: sourceKey,
        placement: 'before',
        layouts,
        viewportOrigin: captureViewportOrigin(sourceItem),
      }
    },
    [currentBaseline, sameBaseline],
  )

  const pendingFocus = useRef<{ frame?: number } | null>(null)
  const cancelPendingFocus = useCallback(() => {
    const frame = pendingFocus.current?.frame
    pendingFocus.current = null
    if (frame !== undefined && typeof cancelAnimationFrame !== 'undefined')
      cancelAnimationFrame(frame)
  }, [])

  const focusLogicalItem = useCallback(
    (sourceKey: string, toIndex: number) => {
      cancelPendingFocus()
      const request: { frame?: number } = {}
      pendingFocus.current = request
      const restore = () => {
        // The task can outlive the list even when the replacement has identical keys.
        if (pendingFocus.current !== request) return
        pendingFocus.current = null
        const byKey = registryRef.current.get(sourceKey)?.handle
        const fallbackKey = entriesRef.current[toIndex]?.key
        const fallback = fallbackKey ? registryRef.current.get(fallbackKey)?.handle : undefined
        const target = byKey ?? fallback
        target?.focus({ preventScroll: true })
        target?.scrollIntoView?.({ block: 'nearest', inline: 'nearest', behavior: 'auto' })
      }
      if (typeof requestAnimationFrame === 'undefined') queueMicrotask(restore)
      else request.frame = requestAnimationFrame(restore)
    },
    [cancelPendingFocus],
  )

  const projectionIndicator = useCallback(
    (snapshot: ReorderSnapshot, preview: ReorderPreviewProjection): IndicatorLayout | null => {
      if (snapshot.projectedIndex === snapshot.fromIndex) return null
      const placeholder = preview.placeholder
      const anchor = registryRef.current.get(snapshot.sourceKey)?.item
      if (!placeholder || !anchor) return null
      const gapOffset = placeholder.gapBefore / 2
      return {
        host: resolveDsPortalHost(anchor),
        style:
          orientation === 'vertical'
            ? {
                position: 'fixed',
                top: placeholder.top - gapOffset - 1,
                left: placeholder.left,
                width: placeholder.width,
                height: 2,
              }
            : {
                position: 'fixed',
                top: placeholder.top,
                left: placeholder.left - gapOffset - 1,
                width: 2,
                height: placeholder.height,
              },
      }
    },
    [orientation],
  )

  const commit = useCallback(
    (snapshot: ReorderSnapshot, input: 'pointer' | 'keyboard' | 'button') => {
      if (!sameBaseline(snapshot)) {
        cancel('排序已取消：列表已更新。')
        return
      }
      const source = entriesRef.current.find((entry) => entry.key === snapshot.sourceKey)
      if (disabledRef.current || !source || source.disabled) {
        cancel('排序已取消：列表不可编辑。')
        return
      }
      const targetKey = snapshot.targetKey
      if (!targetKey || snapshot.projectedIndex === snapshot.fromIndex) {
        cancel()
        return
      }
      const target = entriesRef.current.find((entry) => entry.key === targetKey)
      if (!target || target.dropDisabled) {
        cancel('排序已取消：目标不可用。')
        return
      }
      const intent: DsReorderIntent = {
        adoptionId: props.adoptionId,
        scopeKey: snapshot.scopeKey,
        sourceKey: snapshot.sourceKey,
        targetKey,
        fromIndex: snapshot.fromIndex,
        toIndex: snapshot.projectedIndex,
        placement: snapshot.placement,
        input,
      }
      if (canReorderRef.current && !canReorderRef.current(intent)) {
        cancel('排序已取消：不能移动到该位置。')
        return
      }
      pointerRef.current = null
      keyboardRef.current = null
      stopAutoScroll()
      const accepted = onReorderRef.current(intent)
      if (accepted === false) {
        setView(null)
        setIndicator(null)
        setAnnouncement(`${snapshot.sourceLabel}顺序未改变。`)
        focusLogicalItem(snapshot.sourceKey, snapshot.fromIndex)
        return
      }
      beginSettling()
      setView(null)
      setIndicator(null)
      setAnnouncement(
        `已移动${snapshot.sourceLabel}到第 ${snapshot.projectedIndex + 1} 项，共 ${snapshot.keys.length} 项。`,
      )
      focusLogicalItem(snapshot.sourceKey, snapshot.projectedIndex)
    },
    [beginSettling, cancel, focusLogicalItem, props.adoptionId, sameBaseline, stopAutoScroll],
  )

  const runAutoScroll = useCallback(() => {
    autoScrollFrameRef.current = null
    const session = pointerRef.current
    if (
      !session?.snapshot ||
      !session.validTarget ||
      props.autoScroll === false ||
      typeof requestAnimationFrame === 'undefined'
    )
      return
    const coordinate = orientation === 'vertical' ? session.lastClientY : session.lastClientX
    if (!scrollAtEdge(session.scrollOwners, orientation, coordinate)) return
    projectPointerRef.current(session, session.lastClientX, session.lastClientY)
  }, [orientation, props.autoScroll])

  const scheduleAutoScroll = useCallback(() => {
    if (
      autoScrollFrameRef.current === null &&
      props.autoScroll !== false &&
      typeof requestAnimationFrame !== 'undefined'
    )
      autoScrollFrameRef.current = requestAnimationFrame(runAutoScroll)
  }, [props.autoScroll, runAutoScroll])

  const projectPointer = useCallback(
    (session: PointerSession, clientX: number, clientY: number) => {
      const snapshot = session.snapshot
      if (!snapshot || typeof document.elementFromPoint !== 'function') return
      session.lastClientX = clientX
      session.lastClientY = clientY
      const pointerDelta = {
        x: clientX - session.startX,
        y: clientY - session.startY,
      }
      const viewportShift = currentViewportShift(snapshot.viewportOrigin)
      const hit = document.elementFromPoint(clientX, clientY)
      const scopeRoot = rootRef.current
      const visualParent = scopeRoot?.parentElement
      const ownedItem = ownedItemAtPoint(hit, scopeRoot)
      const hitScope = hit?.closest<HTMLElement>('[data-ds-reorder-scope]')
      const ownedVisualPoint = Boolean(
        hit &&
          scopeRoot &&
          (ownedItem || hit === scopeRoot || hit === visualParent || hitScope === scopeRoot),
      )
      const projectedIndex = ownedVisualPoint
        ? targetAtPoint(snapshot, orientation, strategy, clientX, clientY, viewportShift)
        : undefined
      const invalidate = () => {
        snapshot.projectedIndex = snapshot.fromIndex
        snapshot.targetKey = snapshot.sourceKey
        snapshot.placement = 'before'
        session.validTarget = false
        session.scrollAnchor = undefined
        session.scrollOwners = []
        stopAutoScroll()
        const preview = projectReorderPreview(
          snapshot,
          strategy,
          orientation,
          snapshot.fromIndex,
          pointerDelta,
          viewportShift,
        )
        setView({
          sourceKey: snapshot.sourceKey,
          projectedIndex: -1,
          input: 'pointer',
          offsets: preview.offsets,
        })
        setIndicator(null)
      }
      if (projectedIndex === undefined) {
        invalidate()
        return
      }
      const targetKey = snapshot.keys[projectedIndex] ?? snapshot.sourceKey
      const targetEntry = entriesRef.current[projectedIndex]
      if (projectedIndex !== snapshot.fromIndex && targetEntry?.dropDisabled) {
        invalidate()
        return
      }
      const placement = projectedIndex > snapshot.fromIndex ? 'after' : 'before'
      snapshot.projectedIndex = projectedIndex
      snapshot.targetKey = targetKey
      snapshot.placement = placement
      session.validTarget = true
      const targetItem = registryRef.current.get(targetKey)?.item
      if (targetItem && session.scrollAnchor !== targetItem) {
        session.scrollAnchor = targetItem
        session.scrollOwners = scrollOwners(targetItem, orientation, scopeRoot)
      }
      const preview = projectReorderPreview(
        snapshot,
        strategy,
        orientation,
        projectedIndex,
        pointerDelta,
        viewportShift,
      )
      setView({
        sourceKey: snapshot.sourceKey,
        projectedIndex,
        input: 'pointer',
        offsets: preview.offsets,
      })
      setIndicator(projectionIndicator(snapshot, preview))
      scheduleAutoScroll()
    },
    [orientation, projectionIndicator, scheduleAutoScroll, stopAutoScroll, strategy],
  )

  projectPointerRef.current = projectPointer

  const pointerDown = useCallback(
    (key: string, event: ReactPointerEvent<HTMLButtonElement>) => {
      const entry = entriesRef.current.find((candidate) => candidate.key === key)
      if (
        event.button !== 0 ||
        event.isPrimary === false ||
        disabledRef.current ||
        entry?.disabled ||
        entriesRef.current.length < 2
      )
        return
      if (composingRef.current) {
        event.preventDefault()
        return
      }
      cancel()
      endSettling()
      const session: PointerSession = {
        sourceKey: key,
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        handle: event.currentTarget,
        validTarget: false,
        lastClientX: event.clientX,
        lastClientY: event.clientY,
        scrollOwners: [],
      }
      pointerRef.current = session
      event.currentTarget.focus({ preventScroll: true })
      try {
        event.currentTarget.setPointerCapture?.(event.pointerId)
      } catch {
        cancel('排序已取消：无法捕获指针。')
        return
      }
      queueMicrotask(() => {
        if (pointerRef.current !== session) return
        session.baseline = currentBaseline()
        if (!session.baseline.keys.includes(session.sourceKey)) cancel('排序已取消：列表已更新。')
      })
    },
    [cancel, currentBaseline, endSettling],
  )

  const pointerMove = useCallback(
    (event: ReactPointerEvent<HTMLButtonElement>) => {
      const session = pointerRef.current
      if (!session || session.pointerId !== event.pointerId) return
      if (!session.snapshot) {
        const distance = Math.hypot(event.clientX - session.startX, event.clientY - session.startY)
        if (distance < POINTER_THRESHOLD_PX) return
        if (!session.baseline) return
        const snapshot = createSnapshot(session.sourceKey, session.baseline)
        if (!snapshot) {
          cancel()
          return
        }
        session.snapshot = snapshot
        setView({
          sourceKey: snapshot.sourceKey,
          projectedIndex: snapshot.fromIndex,
          input: 'pointer',
          offsets: new Map(),
        })
      }
      event.preventDefault()
      projectPointer(session, event.clientX, event.clientY)
    },
    [cancel, createSnapshot, projectPointer],
  )

  const pointerUp = useCallback(
    (event: ReactPointerEvent<HTMLButtonElement>) => {
      const session = pointerRef.current
      if (!session || session.pointerId !== event.pointerId) return
      if (session.snapshot) projectPointer(session, event.clientX, event.clientY)
      const snapshot = session.snapshot
      pointerRef.current = null
      releasePointer(session)
      if (snapshot && session.validTarget) commit(snapshot, 'pointer')
      else cancel()
    },
    [cancel, commit, projectPointer, releasePointer],
  )

  const pointerCancel = useCallback(
    (event: ReactPointerEvent<HTMLButtonElement>) => {
      if (pointerRef.current?.pointerId === event.pointerId) cancel('排序已取消。')
    },
    [cancel],
  )

  const lostPointerCapture = useCallback(
    (event: ReactPointerEvent<HTMLButtonElement>) => {
      if (pointerRef.current?.pointerId === event.pointerId) cancel('排序已取消。')
    },
    [cancel],
  )

  const showKeyboardTarget = useCallback(
    (snapshot: ReorderSnapshot) => {
      const viewportShift = currentViewportShift(snapshot.viewportOrigin)
      const preview = projectReorderPreview(
        snapshot,
        strategy,
        orientation,
        snapshot.projectedIndex,
        undefined,
        viewportShift,
      )
      setView({
        sourceKey: snapshot.sourceKey,
        projectedIndex: snapshot.projectedIndex,
        input: 'keyboard',
        offsets: preview.offsets,
      })
      setIndicator(projectionIndicator(snapshot, preview))
      setAnnouncement(
        `${snapshot.sourceLabel}将移动到第 ${snapshot.projectedIndex + 1} 项，共 ${snapshot.keys.length} 项。`,
      )
    },
    [orientation, projectionIndicator, strategy],
  )

  const keyDown = useCallback(
    (key: string, event: ReactKeyboardEvent<HTMLButtonElement>) => {
      if ((event.key === 'Enter' || event.key === ' ') && event.repeat) {
        event.preventDefault()
        return
      }
      const active = keyboardRef.current
      if (!active) {
        if (event.key !== 'Enter' && event.key !== ' ') return
        const snapshot = createSnapshot(key)
        if (!snapshot) return
        event.preventDefault()
        cancel()
        keyboardRef.current = snapshot
        showKeyboardTarget(snapshot)
        return
      }
      if (active.sourceKey !== key) {
        cancel('排序已取消。')
        return
      }
      if (event.key === 'Escape') {
        event.preventDefault()
        cancel('排序已取消。')
        return
      }
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        commit(active, 'keyboard')
        return
      }
      const backward = orientation === 'vertical' ? 'ArrowUp' : 'ArrowLeft'
      const forward = orientation === 'vertical' ? 'ArrowDown' : 'ArrowRight'
      let next = active.projectedIndex
      if (event.key === backward)
        next = moveTargetIndex(entriesRef.current, active.projectedIndex, 'backward')
      else if (event.key === forward)
        next = moveTargetIndex(entriesRef.current, active.projectedIndex, 'forward')
      else if (event.key === 'Home')
        next = moveTargetIndex(entriesRef.current, active.projectedIndex, 'first')
      else if (event.key === 'End')
        next = moveTargetIndex(entriesRef.current, active.projectedIndex, 'last')
      else return
      event.preventDefault()
      active.projectedIndex = Math.max(0, Math.min(active.keys.length - 1, next))
      active.targetKey = active.keys[active.projectedIndex] ?? active.sourceKey
      active.placement = active.projectedIndex > active.fromIndex ? 'after' : 'before'
      showKeyboardTarget(active)
    },
    [cancel, commit, createSnapshot, orientation, showKeyboardTarget],
  )

  const blur = useCallback(
    (key: string) => {
      if (keyboardRef.current?.sourceKey === key) cancel('排序已取消。')
    },
    [cancel],
  )

  const move = useCallback(
    (key: string, direction: DsReorderMoveDirection) => {
      const snapshot = createSnapshot(key)
      if (!snapshot) return
      const next = moveTargetIndex(entriesRef.current, snapshot.fromIndex, direction)
      if (next === snapshot.fromIndex) return
      snapshot.projectedIndex = next
      snapshot.targetKey = snapshot.keys[next] ?? snapshot.sourceKey
      snapshot.placement = next > snapshot.fromIndex ? 'after' : 'before'
      commit(snapshot, 'button')
    },
    [commit, createSnapshot],
  )

  const register = useCallback(
    (key: string, item: HTMLElement | null, handle: HTMLButtonElement | null) => {
      if (item && handle) registryRef.current.set(key, { item, handle })
      else registryRef.current.delete(key)
    },
    [],
  )

  // Only an active gesture holds a baseline. Compare keys directly after each commit.
  useEffect(() => {
    const baseline = pointerRef.current?.baseline ?? keyboardRef.current
    if (baseline && !sameBaseline(baseline)) cancel('排序已取消：列表已更新。')
  })

  const previousScopeRef = useRef(props.scopeKey)
  useLayoutEffect(() => {
    if (previousScopeRef.current !== props.scopeKey) {
      previousScopeRef.current = props.scopeKey
      cancelPendingFocus()
      cancel('排序已取消：已切换对象。')
    }
  }, [cancel, cancelPendingFocus, props.scopeKey])

  useEffect(() => {
    if (props.disabled && (pointerRef.current || keyboardRef.current))
      cancel('排序已取消：列表不可编辑。')
  }, [cancel, props.disabled])

  useEffect(() => {
    mountedRef.current = true
    const onBlur = () => {
      if (pointerRef.current || keyboardRef.current) cancel('排序已取消。')
    }
    const onVisibility = () => {
      if (document.hidden && (pointerRef.current || keyboardRef.current)) cancel('排序已取消。')
    }
    const onEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && (pointerRef.current || keyboardRef.current)) {
        event.preventDefault()
        event.stopPropagation()
        cancel('排序已取消。')
      }
    }
    window.addEventListener('blur', onBlur)
    window.addEventListener('keydown', onEscape, true)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.removeEventListener('blur', onBlur)
      window.removeEventListener('keydown', onEscape, true)
      document.removeEventListener('visibilitychange', onVisibility)
      mountedRef.current = false
      cancelPendingFocus()
      endSettling(false)
      cancel(undefined, false)
    }
  }, [cancel, cancelPendingFocus, endSettling])

  const context: ReorderContextValue = {
    entries: props.entries,
    view,
    disabled: Boolean(props.disabled),
    orientation,
    instructionsId,
    register,
    pointerDown,
    pointerMove,
    pointerUp,
    pointerCancel,
    lostPointerCapture,
    keyDown,
    blur,
    move,
  }

  return (
    <ReorderContext.Provider value={context}>
      <div
        ref={rootRef}
        className="ds-reorder-collection"
        data-ds-reorder-adoption={props.adoptionId}
        data-ds-reorder-scope={props.scopeKey}
        data-orientation={orientation}
        data-reorder-settling={settling || undefined}
        onCompositionStartCapture={() => {
          composingRef.current = true
        }}
        onCompositionEndCapture={() => {
          composingRef.current = false
        }}
      >
        {props.children}
        <span id={instructionsId} className="ds-reorder-live">
          按空格或回车拿起；用方向键、Home 或 End 移动；再次按空格或回车放下；按 Escape 取消。
        </span>
        <span className="ds-reorder-live" aria-live="polite" aria-atomic="true">
          {announcement}
        </span>
      </div>
      {indicator && typeof document !== 'undefined'
        ? createPortal(
            <div
              className="ds-reorder-indicator"
              data-orientation={orientation}
              aria-hidden="true"
              style={indicator.style}
            />,
            indicator.host,
          )
        : null}
    </ReorderContext.Provider>
  )
}

export function DsReorderItem(props: {
  itemKey: string
  children: ReactNode
  className?: string
  contentClassName?: string
  handleClassName?: string
  layout?: 'inline' | 'overlay'
  as?: 'div' | 'li'
  role?: string
}) {
  const context = useContext(ReorderContext)
  if (!context) throw new Error('DsReorderItem must be rendered inside DsReorderCollection')
  const itemRef = useRef<HTMLElement>(null)
  const handleRef = useRef<HTMLButtonElement>(null)
  const entryIndex = context.entries.findIndex((entry) => entry.key === props.itemKey)
  const entry = context.entries[entryIndex]
  if (!entry)
    throw new Error(`DsReorderItem key is not registered in its collection: ${props.itemKey}`)
  const active = context.view?.sourceKey === props.itemKey
  const target = context.view?.projectedIndex === entryIndex
  const disabled = Boolean(context.disabled || entry.disabled || context.entries.length < 2)
  const previewOffset = context.view?.offsets.get(props.itemKey)
  const previewMoving = Boolean(
    previewOffset && (Math.abs(previewOffset.x) > 0.01 || Math.abs(previewOffset.y) > 0.01),
  )
  const pointerSource = Boolean(active && context.view?.input === 'pointer')

  const register = context.register
  useLayoutEffect(() => {
    register(props.itemKey, itemRef.current, handleRef.current)
    return () => register(props.itemKey, null, null)
  }, [props.itemKey, register])

  const Item = props.as ?? 'div'

  return (
    <Item
      ref={(node: (HTMLDivElement & HTMLLIElement) | null) => {
        itemRef.current = node
      }}
      role={props.role}
      className={dsClasses('ds-reorder-item', props.className)}
      data-ds-reorder-item="true"
      data-item-key={props.itemKey}
      data-layout={props.layout ?? 'inline'}
      data-picked={active || undefined}
      data-drop-target={target || undefined}
      data-reorder-preview={previewMoving || undefined}
      data-drag-preview={pointerSource || undefined}
      style={
        previewOffset
          ? { transform: `translate3d(${previewOffset.x}px, ${previewOffset.y}px, 0)` }
          : undefined
      }
    >
      <span className="ds-reorder-item__rail" data-ds-reorder-rail="true">
        <button
          ref={handleRef}
          type="button"
          className={dsClasses('ds-reorder-handle', props.handleClassName)}
          data-ds-reorder-handle="true"
          data-reorder-key={props.itemKey}
          data-dragging={active && context.view?.input === 'pointer' ? 'true' : undefined}
          aria-label={`调整${entry.label}顺序，第 ${entryIndex + 1} 项，共 ${context.entries.length} 项`}
          aria-describedby={context.instructionsId}
          aria-roledescription="排序手柄"
          aria-pressed={active}
          disabled={disabled}
          onPointerDown={(event) => context.pointerDown(props.itemKey, event)}
          onPointerMove={context.pointerMove}
          onPointerUp={context.pointerUp}
          onPointerCancel={context.pointerCancel}
          onLostPointerCapture={context.lostPointerCapture}
          onKeyDown={(event) => context.keyDown(props.itemKey, event)}
          onBlur={() => context.blur(props.itemKey)}
        >
          <DsIcon name="grip" />
        </button>
      </span>
      <div className={dsClasses('ds-reorder-item__content', props.contentClassName)}>
        {props.children}
      </div>
    </Item>
  )
}

export function DsReorderMoveButton(props: {
  itemKey: string
  direction: DsReorderMoveDirection
  label?: string
  className?: string
}) {
  const context = useContext(ReorderContext)
  if (!context) throw new Error('DsReorderMoveButton must be rendered inside DsReorderCollection')
  const index = context.entries.findIndex((entry) => entry.key === props.itemKey)
  const entry = context.entries[index]
  if (!entry)
    throw new Error(`DsReorderMoveButton key is not registered in its collection: ${props.itemKey}`)
  const targetIndex = moveTargetIndex(context.entries, index, props.direction)
  const disabled = Boolean(context.disabled || entry.disabled || targetIndex === index)
  const isBackward = props.direction === 'backward' || props.direction === 'first'
  const label =
    props.label ??
    (props.direction === 'first'
      ? `将${entry.label}移到最前`
      : props.direction === 'last'
        ? `将${entry.label}移到最后`
        : `${isBackward ? '上移' : '下移'}${entry.label}`)
  return (
    <DsIconButton
      className={props.className}
      size="compact"
      variant="secondary"
      label={label}
      icon={
        context.orientation === 'horizontal'
          ? isBackward
            ? 'chevron-left'
            : 'chevron-right'
          : isBackward
            ? 'chevron-up'
            : 'chevron-down'
      }
      disabled={disabled}
      onClick={() => context.move(props.itemKey, props.direction)}
    />
  )
}
