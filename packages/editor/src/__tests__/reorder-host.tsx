import { createRoot } from 'react-dom/client'
import { onTestFinished, vi } from 'vitest'
import {
  DsReorderCollection,
  type DsReorderIntent,
  DsReorderItem,
  DsReorderMoveButton,
} from '../ui/design-system/reorder.js'
import { installManualAnimationFrames } from './animation-frames.js'
import { unmountHost } from './react-host-cleanup.js'
import { installReactActEnvironment } from './react-io-wait.js'

export function mountReorderHost() {
  const restoreAct = installReactActEnvironment()
  const frames = installManualAnimationFrames()
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  onTestFinished(async () => {
    try {
      await unmountHost({ root, host })
    } finally {
      vi.restoreAllMocks()
      vi.unstubAllGlobals()
      restoreAct()
    }
  })
  return { root, host, frames }
}

export const entries = [
  { key: 'a', label: '甲' },
  { key: 'b', label: '乙' },
  { key: 'c', label: '丙' },
]

export function ReorderList(props: {
  onReorder(intent: DsReorderIntent): void
  revision?: number
  disabledKey?: string
  dropDisabledKey?: string
  disabled?: boolean
  scopeKey?: string
  fallback?: boolean
  canReorder?(intent: DsReorderIntent): boolean
  orientation?: 'vertical' | 'horizontal'
  strategy?: 'insert' | 'swap'
}) {
  return (
    <DsReorderCollection
      adoptionId="test/list"
      scopeKey={props.scopeKey ?? 'test-list'}
      entries={entries.map((entry) => ({
        ...entry,
        disabled: entry.key === props.disabledKey,
        dropDisabled: entry.key === props.dropDisabledKey,
      }))}
      revision={props.revision ?? 1}
      disabled={props.disabled}
      onReorder={props.onReorder}
      canReorder={props.canReorder}
      orientation={props.orientation}
      strategy={props.strategy}
    >
      <div data-test-reorder-wrapper="true">
        {entries.map((entry) => (
          <DsReorderItem itemKey={entry.key} key={entry.key}>
            <div data-content={entry.key}>{entry.label}内容</div>
            {props.fallback ? (
              <DsReorderMoveButton itemKey={entry.key} direction="forward" />
            ) : null}
          </DsReorderItem>
        ))}
      </div>
    </DsReorderCollection>
  )
}

export function pointerEvent(
  type: string,
  options: { x: number; y: number; pointerType?: string },
): Event {
  const event = new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    button: 0,
    clientX: options.x,
    clientY: options.y,
  })
  Object.defineProperties(event, {
    pointerId: { value: 7 },
    pointerType: { value: options.pointerType ?? 'mouse' },
    isPrimary: { value: true },
  })
  return event
}

export function installPointerCapture() {
  const originalHit = Object.getOwnPropertyDescriptor(document, 'elementFromPoint')
  const proto = HTMLElement.prototype
  const saved = ['setPointerCapture', 'hasPointerCapture', 'releasePointerCapture'].map((name) => ({
    name,
    descriptor: Object.getOwnPropertyDescriptor(proto, name),
  }))
  const captured = new Map<number, HTMLElement>()
  proto.setPointerCapture = vi.fn(function (this: HTMLElement, id: number) {
    captured.set(id, this)
  })
  proto.hasPointerCapture = vi.fn(function (this: HTMLElement, id: number) {
    return captured.get(id) === this
  })
  proto.releasePointerCapture = vi.fn(function (this: HTMLElement, id: number) {
    if (captured.get(id) !== this) throw new Error('Cannot release another handle')
    captured.delete(id)
  })
  onTestFinished(() => {
    if (originalHit) Object.defineProperty(document, 'elementFromPoint', originalHit)
    else Reflect.deleteProperty(document, 'elementFromPoint')
    for (const { name, descriptor } of saved) {
      if (descriptor) Object.defineProperty(proto, name, descriptor)
      else Reflect.deleteProperty(proto, name)
    }
  })
}
