const pngSignature = Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10)
const tag = new TextEncoder()
const tagText = new TextDecoder()

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff
  for (const byte of bytes) {
    crc ^= byte
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0)
  }
  return (crc ^ 0xffffffff) >>> 0
}

function chunk(type: string, bytes: Uint8Array): Uint8Array {
  const result = new Uint8Array(bytes.length + 12)
  const view = new DataView(result.buffer)
  view.setUint32(0, bytes.length)
  result.set(tag.encode(type), 4)
  result.set(bytes, 8)
  view.setUint32(result.length - 4, crc32(result.subarray(4, result.length - 4)))
  return result
}

/** Encodes the fixture's indexed colors as an RGBA PNG with unfiltered rows and one IDAT. */
export async function indexedBackgroundPng(
  width: number,
  height: number,
  indices: ArrayLike<number>,
  override?: { index: number; rgba: readonly [number, number, number, number] },
): Promise<Uint8Array> {
  const rowBytes = width * 4 + 1
  const raw = new Uint8Array(height * rowBytes)
  for (let row = 0; row < height; row++) {
    for (let col = 0; col < width; col++) {
      const pixel = row * width + col
      const value = indices[pixel] ?? 0
      raw.set(
        override?.index === pixel ? override.rgba : [value, value, value, 255],
        row * rowBytes + 1 + col * 4,
      )
    }
  }

  const header = new Uint8Array(13)
  const headerView = new DataView(header.buffer)
  headerView.setUint32(0, width)
  headerView.setUint32(4, height)
  header.set([8, 6], 8)
  const compressed = new Uint8Array(
    await new Response(
      new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate')),
    ).arrayBuffer(),
  )
  const parts = [
    pngSignature,
    chunk('IHDR', header),
    chunk('IDAT', compressed),
    chunk('IEND', new Uint8Array(0)),
  ]
  const output = new Uint8Array(parts.reduce((size, part) => size + part.length, 0))
  let offset = 0
  for (const part of parts) {
    output.set(part, offset)
    offset += part.length
  }
  return output
}

/** A test decoder for the exact fixture encoding. Pixel values come from the source blob. */
export async function readIndexedBackgroundFixture(bytes: Uint8Array) {
  if (!pngSignature.every((value, index) => bytes[index] === value) || bytes.length < 57)
    throw new Error('Expected background fixture PNG')
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  if (
    view.getUint32(8) !== 13 ||
    tagText.decode(bytes.subarray(12, 16)) !== 'IHDR' ||
    bytes[24] !== 8 ||
    bytes[25] !== 6 ||
    tagText.decode(bytes.subarray(37, 41)) !== 'IDAT'
  )
    throw new Error('Unexpected background fixture PNG layout')

  const width = view.getUint32(16)
  const height = view.getUint32(20)
  const compressedBytes = view.getUint32(33)
  const rowBytes = width * 4 + 1
  const idat = bytes.slice(41, 41 + compressedBytes)
  const scanlines = new Uint8Array(
    await new Response(
      new Blob([idat]).stream().pipeThrough(new DecompressionStream('deflate')),
    ).arrayBuffer(),
  )
  if (scanlines.length !== height * rowBytes)
    throw new Error('Unexpected background fixture scanline count')

  const rgba = new Uint8ClampedArray(width * height * 4)
  for (let row = 0; row < height; row++) {
    const start = row * rowBytes
    if (scanlines[start] !== 0) throw new Error('Expected unfiltered background fixture scanline')
    rgba.set(scanlines.subarray(start + 1, start + rowBytes), row * width * 4)
  }
  return { width, height, rgba }
}
