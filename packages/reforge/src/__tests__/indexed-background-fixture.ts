import { PNG } from 'pngjs'

/** PAL 背景图以不透明的等值 RGB 存索引。override 用于只破坏一个像素的通道。 */
export function indexedBackgroundPng(
  width: number,
  height: number,
  indices: ArrayLike<number>,
  override?: { index: number; rgba: readonly [number, number, number, number] },
): Uint8Array {
  const png = new PNG({ width, height })
  for (let pixel = 0; pixel < width * height; pixel++) {
    const index = indices[pixel] ?? 0
    png.data.set([index, index, index, 255], pixel * 4)
  }
  if (override) png.data.set(override.rgba, override.index * 4)
  return Uint8Array.from(PNG.sync.write(png))
}

/** 两个宿主都从传入的位图字节解码，不回读制图时的索引数组。 */
export function readIndexedBackgroundFixture(bytes: Uint8Array) {
  const { width, height, data } = PNG.sync.read(Buffer.from(bytes))
  return { width, height, rgba: new Uint8ClampedArray(data) }
}
