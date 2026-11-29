import { vi } from 'vitest'

/** 记录型 Path2D：按 HTML 语义维护子路径段序列；不提供像素求值（本组不断言叠加像素）。 */
class RecordingPath2D {
  readonly segments: Array<readonly (string | number)[]> = []

  moveTo(x: number, y: number): void {
    this.segments.push(['M', x, y])
  }

  lineTo(x: number, y: number): void {
    this.segments.push(['L', x, y])
  }

  closePath(): void {
    this.segments.push(['Z'])
  }

  rect(x: number, y: number, w: number, h: number): void {
    this.segments.push(['R', x, y, w, h])
  }
}

/**
 * Install the layout and pointer APIs unavailable in jsdom. Each mount gets a fresh capture table.
 */
export function installJsdomStageSemantics(): void {
  const captures = new WeakMap<Element, Set<number>>()
  Object.defineProperty(HTMLCanvasElement.prototype, 'setPointerCapture', {
    configurable: true,
    value(this: HTMLCanvasElement, pointerId: number) {
      const set = captures.get(this) ?? new Set<number>()
      set.add(pointerId)
      captures.set(this, set)
    },
  })
  Object.defineProperty(HTMLCanvasElement.prototype, 'hasPointerCapture', {
    configurable: true,
    value(this: HTMLCanvasElement, pointerId: number) {
      return captures.get(this)?.has(pointerId) ?? false
    },
  })
  Object.defineProperty(HTMLCanvasElement.prototype, 'releasePointerCapture', {
    configurable: true,
    value(this: HTMLCanvasElement, pointerId: number) {
      const set = captures.get(this)
      if (!set?.delete(pointerId)) return
      this.dispatchEvent(new PointerEvent('lostpointercapture', { bubbles: true, pointerId }))
    },
  })
  Object.defineProperty(HTMLCanvasElement.prototype, 'getBoundingClientRect', {
    configurable: true,
    value(this: HTMLCanvasElement) {
      return {
        x: 0,
        y: 0,
        top: 0,
        left: 0,
        right: this.width,
        bottom: this.height,
        width: this.width,
        height: this.height,
        toJSON: () => ({}),
      }
    },
  })
  Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
    configurable: true,
    value: () => undefined,
  })
  vi.stubGlobal('Path2D', RecordingPath2D)
}

/** 统一指针事件入口：真实 PointerEvent + 显式 pointerId（jsdom PointerEvent 支持 init）。 */
export function pointerOn(
  target: HTMLCanvasElement,
  type: 'pointerdown' | 'pointermove' | 'pointerup' | 'pointercancel' | 'pointerleave',
  init: {
    clientX: number
    clientY: number
    pointerId?: number
    button?: number
    altKey?: boolean
    ctrlKey?: boolean
    metaKey?: boolean
    shiftKey?: boolean
  },
): void {
  target.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      pointerId: init.pointerId ?? 7,
      button: init.button ?? 0,
      clientX: init.clientX,
      clientY: init.clientY,
      altKey: init.altKey ?? false,
      ctrlKey: init.ctrlKey ?? false,
      metaKey: init.metaKey ?? false,
      shiftKey: init.shiftKey ?? false,
    }),
  )
}

export function wheelOn(
  target: HTMLCanvasElement,
  init: { deltaY: number; clientX: number; clientY: number },
): void {
  target.dispatchEvent(
    new WheelEvent('wheel', {
      bubbles: true,
      cancelable: true,
      deltaY: init.deltaY,
      clientX: init.clientX,
      clientY: init.clientY,
    }),
  )
}

export function keyOnCanvas(
  target: HTMLCanvasElement,
  key: string,
  mods: { ctrlKey?: boolean; metaKey?: boolean; shiftKey?: boolean; altKey?: boolean } = {},
): void {
  target.dispatchEvent(
    new KeyboardEvent('keydown', {
      key,
      bubbles: true,
      cancelable: true,
      ctrlKey: mods.ctrlKey ?? false,
      metaKey: mods.metaKey ?? false,
      shiftKey: mods.shiftKey ?? false,
      altKey: mods.altKey ?? false,
    }),
  )
}
