/** Read only pixels already submitted to the game's canvas, never drive the engine. */
export async function readOpeningFrame() {
  const canvases = document.querySelectorAll('canvas')
  if (canvases.length !== 1) throw new Error(`expected one game canvas, got ${canvases.length}`)
  const canvas = canvases[0],
    context = canvas.getContext('2d')
  if (!context) throw new Error('game canvas is not 2D')
  // Repeated restore checks must not force the game's display context into
  // readback mode. Copy at native size so the digest still covers every pixel.
  const copy = new OffscreenCanvas(canvas.width, canvas.height)
  const reader = copy.getContext('2d', { willReadFrequently: true })
  if (!reader) throw new Error('opening frame readback unavailable')
  reader.drawImage(canvas, 0, 0)
  const { data } = reader.getImageData(0, 0, canvas.width, canvas.height)
  let nonBlack = 0
  for (let i = 0; i < data.length; i += 4) if (data[i] || data[i + 1] || data[i + 2]) nonBlack++
  const digest = await crypto.subtle.digest('SHA-256', data)
  return {
    width: canvas.width,
    height: canvas.height,
    nonBlack,
    sha256: Array.from(new Uint8Array(digest), (v) => v.toString(16).padStart(2, '0')).join(''),
  }
}

export function openingFrameMatches(frame, expected) {
  if (
    !Number.isSafeInteger(frame?.width) ||
    frame.width <= 0 ||
    !Number.isSafeInteger(frame.height) ||
    frame.height <= 0 ||
    !Number.isSafeInteger(frame.nonBlack) ||
    typeof frame.sha256 !== 'string' ||
    !/^[a-f0-9]{64}$/u.test(frame.sha256)
  )
    return false
  const pixels = frame.width * frame.height
  if (!Number.isSafeInteger(pixels) || frame.nonBlack < pixels / 5 || frame.nonBlack > pixels)
    return false
  // The count and the digest come from the same readback, including after restore.
  return (
    expected === undefined ||
    (frame.width === expected?.width &&
      frame.height === expected.height &&
      frame.nonBlack === expected.nonBlack &&
      frame.sha256 === expected.sha256)
  )
}

export async function waitForOpeningFrame(page, until, expected) {
  // A successful load/menu state can precede its paint. Wait for browser frames, not a fixed sleep.
  await page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('opening frame was never painted')), 5000)
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            clearTimeout(timer)
            resolve()
          }),
        )
      }),
  )
  return until(
    () => page.evaluate(readOpeningFrame),
    (frame) => openingFrameMatches(frame, expected),
    expected
      ? 'restored room pixels match the actual end frame'
      : 'non-black room actually painted',
    10_000,
  )
}
