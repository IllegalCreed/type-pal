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
export function installJsdomStageSemantics(): () => void {
  const captures = new WeakMap<Element, Set<number>>()
  const restore: Array<() => void> = []
  const stubMethod = (target: object, name: string, value: unknown): void => {
    const previous = Object.getOwnPropertyDescriptor(target, name)
    Object.defineProperty(target, name, { configurable: true, value })
    restore.push(() => {
      if (previous) Object.defineProperty(target, name, previous)
      else Reflect.deleteProperty(target, name)
    })
  }

  stubMethod(
    HTMLCanvasElement.prototype,
    'setPointerCapture',
    function (this: HTMLCanvasElement, pointerId: number) {
      const set = captures.get(this) ?? new Set<number>()
      set.add(pointerId)
      captures.set(this, set)
    },
  )
  stubMethod(
    HTMLCanvasElement.prototype,
    'hasPointerCapture',
    function (this: HTMLCanvasElement, pointerId: number) {
      return captures.get(this)?.has(pointerId) ?? false
    },
  )
  stubMethod(
    HTMLCanvasElement.prototype,
    'releasePointerCapture',
    function (this: HTMLCanvasElement, pointerId: number) {
      const set = captures.get(this)
      if (!set?.delete(pointerId)) return
      this.dispatchEvent(new PointerEvent('lostpointercapture', { bubbles: true, pointerId }))
    },
  )
  stubMethod(
    HTMLCanvasElement.prototype,
    'getBoundingClientRect',
    function (this: HTMLCanvasElement) {
      return new DOMRect(0, 0, this.width, this.height)
    },
  )
  stubMethod(HTMLElement.prototype, 'scrollIntoView', () => undefined)
  vi.stubGlobal('Path2D', RecordingPath2D)
  return () => {
    for (const reset of restore.reverse()) reset()
  }
}

/** 统一指针事件入口：真实 PointerEvent + 显式 pointerId（jsdom PointerEvent 支持 init）。 */
export function pointerOn(
  target: HTMLCanvasElement,
  type:
    | 'pointerdown'
    | 'pointermove'
    | 'pointerup'
    | 'pointercancel'
    | 'pointerleave'
    | 'lostpointercapture',
  init: PointerEventInit & { clientX: number; clientY: number },
): void {
  target.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      pointerId: 7,
      ...init,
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
