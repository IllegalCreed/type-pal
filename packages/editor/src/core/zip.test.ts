import { describe, expect, test } from 'vitest'
import { readZip } from './__tests__/zip-archive-reader.js'
import { buildZip, crc32 } from './zip.js'

describe('ZIP archive writer', () => {
  test('crc32 已知值("123456789" → 0xCBF43926)', () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926)
  })

  test('roundtrip:中文路径 + 文本 + 二进制,解回逐字节相等', async () => {
    const enc = new TextEncoder()
    const bin = new Uint8Array(4096)
    for (let i = 0; i < bin.length; i++) bin[i] = (i * 7) & 0xff
    const entries = [
      { path: 'manifest.json', data: enc.encode('{"id":"我的游戏","name":"测试"}') },
      { path: 'content/scenes/s000.json', data: enc.encode('{"id":"s000"}'.repeat(100)) },
      { path: 'assets/sprites/主角.rle', data: bin },
    ]
    const zip = await buildZip(entries)
    const back = readZip(zip)
    expect(back.size).toBe(3)
    for (const e of entries) expect(back.get(e.path)).toEqual(e.data)
  })

  test('不可压小文件择优 STORE(不反涨)', async () => {
    const tiny = new Uint8Array([1, 2, 3])
    const zip = await buildZip([{ path: 'a.bin', data: tiny }])
    expect(new DataView(zip.buffer).getUint16(8, true)).toBe(0)
    const back = readZip(zip)
    expect(back.get('a.bin')).toEqual(tiny)
  })

  test('导出可复现:同内容两次打包字节全等(DOS 时间恒 1980)', async () => {
    const entries = [{ path: 'x.json', data: new TextEncoder().encode('{"v":1}') }]
    const zip = await buildZip(entries)
    const headers = new DataView(zip.buffer)
    expect(headers.getUint16(10, true)).toBe(0)
    expect(headers.getUint16(12, true)).toBe(0x21)
    expect(await buildZip(entries)).toEqual(zip)
  })
})
