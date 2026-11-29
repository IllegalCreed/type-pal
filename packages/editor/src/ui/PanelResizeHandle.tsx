import {
  type Dispatch,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type SetStateAction,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react'
import { DsPressable } from './design-system/index.js'

type Orientation = 'vertical' | 'horizontal'
type ToggleDirection = 'up' | 'down' | 'left' | 'right'

// Only a captured handle can release its share of the document-wide resize cursor.
const activeHandles = new WeakMap<Document, Map<HTMLHRElement, Orientation>>()

function setResizeMarker(handle: HTMLHRElement, orientation?: Orientation): void {
  const document = handle.ownerDocument
  const handles = activeHandles.get(document) ?? new Map<HTMLHRElement, Orientation>()
  if (orientation) handles.set(handle, orientation)
  else handles.delete(handle)
  const cursor = [...handles.values()].at(-1)
  if (cursor) {
    activeHandles.set(document, handles)
    document.documentElement.setAttribute('data-panel-resize', cursor)
  } else {
    activeHandles.delete(document)
    document.documentElement.removeAttribute('data-panel-resize')
  }
}

function readStoredValue<T>(key: string, fallback: T, parse: (raw: string) => T | undefined): T {
  if (typeof window === 'undefined') return fallback
  try {
    const raw = window.localStorage.getItem(key)
    return raw === null ? fallback : (parse(raw) ?? fallback)
  } catch {
    return fallback
  }
}

function useStoredPanelState<T>(
  key: string,
  fallback: T,
  parse: (raw: string) => T | undefined,
): [T, Dispatch<SetStateAction<T>>] {
  const [value, setValue] = useState<T>(() => readStoredValue(key, fallback, parse))
  useEffect(() => {
    try {
      window.localStorage.setItem(key, String(value))
    } catch {
      // 隐私模式或存储禁用时只保留当前会话状态。
    }
  }, [key, value])
  return [value, setValue]
}

export function useStoredPanelNumber(
  key: string,
  fallback: number,
  limits?: { min: number; max: number },
): [number, Dispatch<SetStateAction<number>>] {
  return useStoredPanelState(key, fallback, (raw) => parseStoredPanelNumber(raw, limits))
}

export function parseStoredPanelNumber(
  raw: string,
  limits?: { min: number; max: number },
): number | undefined {
  const value = Number(raw)
  if (!Number.isFinite(value)) return undefined
  if (!limits) return value
  const min = Math.max(0, Math.round(limits.min))
  const max = Math.max(min, Math.round(limits.max))
  return Math.min(max, Math.max(min, Math.round(value)))
}

export function useStoredPanelBoolean(
  key: string,
  fallback: boolean,
): [boolean, Dispatch<SetStateAction<boolean>>] {
  return useStoredPanelState(key, fallback, (raw) => {
    if (raw === 'true') return true
    if (raw === 'false') return false
    return undefined
  })
}

export function PanelResizeHandle(props: {
  orientation: Orientation
  value: number
  min: number
  max: number
  resizeLabel: string
  onResize: (delta: number) => void
  onReset: () => void
  className?:
    | 'app-inspector-resizer'
    | 'app-outliner-resizer'
    | 'script-height-resizer'
    | 'script-side-resizer'
  disabled?: boolean
  toggleDirection?: ToggleDirection
  toggleLabel?: string
  onToggle?: () => void
}) {
  const pointer = useRef<{ id: number; coordinate: number; handle: HTMLHRElement } | null>(null)
  const rootClassName =
    props.orientation === 'vertical'
      ? props.className === 'app-inspector-resizer'
        ? 'panel-resizer panel-resizer-vertical app-inspector-resizer'
        : props.className === 'app-outliner-resizer'
          ? 'panel-resizer panel-resizer-vertical app-outliner-resizer'
          : props.className === 'script-side-resizer'
            ? 'panel-resizer panel-resizer-vertical script-side-resizer'
            : 'panel-resizer panel-resizer-vertical'
      : props.className === 'script-height-resizer'
        ? 'panel-resizer panel-resizer-horizontal script-height-resizer'
        : 'panel-resizer panel-resizer-horizontal'
  const coordinateOf = (event: ReactPointerEvent): number =>
    props.orientation === 'vertical' ? event.clientX : event.clientY

  const clearResizeState = useCallback((): void => {
    const active = pointer.current
    if (!active) return
    pointer.current = null
    setResizeMarker(active.handle)
    if (active.handle.hasPointerCapture(active.id)) active.handle.releasePointerCapture(active.id)
  }, [])

  useEffect(() => clearResizeState, [clearResizeState])

  const endPointer = (event: ReactPointerEvent<HTMLElement>): void => {
    if (pointer.current?.id === event.pointerId) clearResizeState()
  }

  const onKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>): void => {
    if (event.key === 'Home') {
      event.preventDefault()
      props.onReset()
      return
    }
    if ((event.key === 'Enter' || event.key === ' ') && props.onToggle) {
      event.preventDefault()
      props.onToggle()
      return
    }
    const delta =
      props.orientation === 'vertical'
        ? event.key === 'ArrowLeft'
          ? -16
          : event.key === 'ArrowRight'
            ? 16
            : 0
        : event.key === 'ArrowUp'
          ? -16
          : event.key === 'ArrowDown'
            ? 16
            : 0
    if (delta === 0 || props.disabled) return
    event.preventDefault()
    props.onResize(delta)
  }

  return (
    <div className={rootClassName}>
      <hr
        className="panel-resizer-hit"
        aria-label={props.resizeLabel}
        aria-orientation={props.orientation}
        aria-valuemin={Math.round(props.min)}
        aria-valuemax={Math.round(props.max)}
        aria-valuenow={Math.round(props.value)}
        tabIndex={0}
        onKeyDown={onKeyDown}
        onDoubleClick={() => props.onReset()}
        onPointerDown={(event) => {
          if (props.disabled || event.button !== 0 || pointer.current) return
          const handle = event.currentTarget
          handle.setPointerCapture(event.pointerId)
          pointer.current = { id: event.pointerId, coordinate: coordinateOf(event), handle }
          setResizeMarker(handle, props.orientation)
          event.preventDefault()
        }}
        onPointerMove={(event) => {
          if (pointer.current?.id !== event.pointerId) return
          const coordinate = coordinateOf(event)
          const delta = coordinate - pointer.current.coordinate
          if (delta === 0) return
          pointer.current.coordinate = coordinate
          props.onResize(delta)
        }}
        onPointerUp={endPointer}
        onPointerCancel={endPointer}
        onLostPointerCapture={endPointer}
      />
      {props.onToggle && props.toggleDirection && props.toggleLabel ? (
        <DsPressable
          type="button"
          className="panel-resizer-toggle"
          title={props.toggleLabel}
          aria-label={props.toggleLabel}
          onPointerDown={(event) => event.stopPropagation()}
          onDoubleClick={(event) => event.stopPropagation()}
          onClick={props.onToggle}
        >
          <span
            className={
              props.toggleDirection === 'up'
                ? 'panel-resizer-toggle-icon panel-resizer-toggle-icon-up'
                : props.toggleDirection === 'down'
                  ? 'panel-resizer-toggle-icon panel-resizer-toggle-icon-down'
                  : props.toggleDirection === 'left'
                    ? 'panel-resizer-toggle-icon panel-resizer-toggle-icon-left'
                    : 'panel-resizer-toggle-icon panel-resizer-toggle-icon-right'
            }
            aria-hidden="true"
          />
        </DsPressable>
      ) : null}
    </div>
  )
}
