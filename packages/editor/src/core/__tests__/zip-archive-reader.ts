import { expect, vi } from 'vitest'

// This test-only native port keeps Node types out of the browser compiler environment.
const { crc32, inflateRawSync } = await vi.importActual<{
  crc32(data: Uint8Array): number
  inflateRawSync(data: Uint8Array): Uint8Array
}>('node:zlib')

/** 解 zip(测试用最小 reader):按中央目录逐条取出并解压,验 roundtrip。 */
export function readZip(zip: Uint8Array): Map<string, Uint8Array> {
  const v = new DataView(zip.buffer, zip.byteOffset, zip.byteLength)
  // EOCD 定位(无注释 → 尾部 22 字节)
  const eocd = zip.length - 22
  expect(v.getUint32(eocd, true)).toBe(0x06054b50)
  const count = v.getUint16(eocd + 8, true)
  let p = v.getUint32(eocd + 16, true) // central dir offset
  const endOfDirectory = p + v.getUint32(eocd + 12, true)
  expect(endOfDirectory).toBe(eocd)
  const out = new Map<string, Uint8Array>()
  for (let i = 0; i < count; i++) {
    expect(v.getUint32(p, true)).toBe(0x02014b50)
    expect(v.getUint16(p + 8, true) & 0x0800).toBe(0x0800)
    const method = v.getUint16(p + 10, true)
    expect([0, 8]).toContain(method)
    const crc = v.getUint32(p + 16, true)
    const compSize = v.getUint32(p + 20, true)
    const rawSize = v.getUint32(p + 24, true)
    const nameLen = v.getUint16(p + 28, true)
    const localOff = v.getUint32(p + 42, true)
    const name = new TextDecoder().decode(zip.subarray(p + 46, p + 46 + nameLen))
    // local header → payload
    expect(v.getUint32(localOff, true)).toBe(0x04034b50)
    const lNameLen = v.getUint16(localOff + 26, true)
    const lExtraLen = v.getUint16(localOff + 28, true)
    expect(v.getUint16(localOff + 8, true)).toBe(method)
    expect(v.getUint32(localOff + 14, true)).toBe(crc)
    expect(v.getUint32(localOff + 18, true)).toBe(compSize)
    expect(v.getUint32(localOff + 22, true)).toBe(rawSize)
    expect(new TextDecoder().decode(zip.subarray(localOff + 30, localOff + 30 + lNameLen))).toBe(
      name,
    )
    const dataStart = localOff + 30 + lNameLen + lExtraLen
    const payload = zip.subarray(dataStart, dataStart + compSize)
    const data = new Uint8Array(method === 0 ? payload : inflateRawSync(payload))
    expect(data.length).toBe(rawSize)
    expect(crc32(data)).toBe(crc)
    out.set(name, data)
    p += 46 + nameLen
  }
  expect(p).toBe(endOfDirectory)
  expect(out.size).toBe(count)
  return out
}
