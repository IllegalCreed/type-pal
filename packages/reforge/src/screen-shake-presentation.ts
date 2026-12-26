/** 0x35 is a signed vertical offset on the presented frame. */
export class ScreenShakePresentation {
  private remainingFrames = 0
  private level = 0
  private offset = 0
  private prepared = false
  private cutPending = false

  start(frames: number, level: number, prepared = false): void {
    this.remainingFrames = frames
    this.prepared = prepared && frames > 0
    this.cutPending = false
    this.level = level || 4
    // A prepared entry can reveal before its first world tick. Preview that
    // offset without spending a tick, including when the first draw already ticks.
    this.offset = prepared ? this.offsetFor(frames) : 0
  }

  /** A direct cut has no reveal frames. Its first paint owns the first
   * shake beat even when scene preparation finished between world ticks. */
  beginCut(): boolean {
    this.cutPending = this.prepared
    this.prepared = false
    return this.cutPending
  }

  advanceWorld(ticked: boolean): void {
    if (this.cutPending || ticked) this.advance()
  }

  private offsetFor(displayed: number): number {
    return displayed > 0 ? (displayed % 2 === 1 ? -this.level : this.level) : 0
  }

  /** Advance by the number of world, cinematic or dither steps rendered. */
  advance(steps = 1): void {
    this.cutPending = false
    this.prepared = false
    const displayed = this.remainingFrames - steps + 1
    this.offset = this.offsetFor(displayed)
    this.remainingFrames = Math.max(0, displayed - 1)
  }

  clearOffset(): void {
    this.offset = 0
  }

  apply(context: CanvasRenderingContext2D, scale: number): void {
    const canvas = context.canvas
    const shift = this.offset * scale
    if (shift === 0 || Math.abs(shift) >= canvas.height) return
    context.save()
    context.drawImage(canvas, 0, shift)
    context.fillStyle = '#000'
    context.fillRect(0, shift > 0 ? 0 : canvas.height + shift, canvas.width, Math.abs(shift))
    context.restore()
  }
}
