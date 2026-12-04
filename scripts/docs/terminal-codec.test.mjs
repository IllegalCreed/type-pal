import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import test from 'node:test'
import { deflateRawSync, gunzipSync } from 'node:zlib'
import { decodeTerminalArchive, encodeTerminalArchive, terminalCrc32 } from './terminal-codec.mjs'
import { canonicalTerminalJson, parseTerminalJson, terminalLimits } from './terminal-json.mjs'

const failure = (code) => (error) => error.code === `TERMINAL_${code}`

function rawFrame(decoded) {
  const bytes = Buffer.isBuffer(decoded) ? decoded : Buffer.from(decoded)
  const footer = Buffer.alloc(8)
  footer.writeUInt32LE(terminalCrc32(bytes))
  footer.writeUInt32LE(bytes.length, 4)
  return Buffer.concat([
    Buffer.from('1f8b08000000000002ff', 'hex'),
    deflateRawSync(bytes, { level: 9 }),
    footer,
  ])
}

test('J emits literal UTF8-sorted key tokens, -0 and well-formed scalar quoting', () => {
  const value = {
    2: 2,
    10: 10,
    '01': -0,
    '\ud800': '\udc00',
    é: 1,
    'e\u0301': 2,
    '\n': '"\\\u0000',
  }
  const expected =
    '{"01":-0,"10":10,"2":2,"\\n":"\\"\\\\\\u0000","\\ud800":"\\udc00","é":2,"é":1}\n'
  assert.equal(canonicalTerminalJson(value).toString(), expected)
  const parsed = parseTerminalJson(Buffer.from(expected))
  assert.ok(Object.is(parsed['01'], -0))
  assert.equal(parsed['\ud800'], '\udc00')
  assert.equal(Object.keys(parsed).length, 7)
})
test('J rejects unsupported members without evaluating getters', () => {
  let called = false
  const getter = Object.defineProperty({}, 'x', {
    enumerable: true,
    get: () => {
      called = true
      return 1
    },
  })
  const cycle = []
  cycle.push(cycle)
  const hole = Array(2)
  hole[1] = 1
  for (const value of [
    undefined,
    Infinity,
    NaN,
    1n,
    hole,
    [undefined],
    getter,
    cycle,
    new Date(),
    { [Symbol('x')]: 1 },
  ])
    assert.throws(() => canonicalTerminalJson(value), failure('JSON'))
  assert.equal(called, false)
})
test('parser detects decoded duplicate own keys at every depth without changing prototypes', () => {
  for (const json of ['{"x":1,"\\u0078":2}', '{"a":[{"__proto__":0,"\\u005f_proto__":1}]}'])
    assert.throws(() => parseTerminalJson(Buffer.from(json)), failure('JSON_DUPLICATE'))
  const parsed = parseTerminalJson(Buffer.from('{"__proto__":{"safe":true},"constructor":0}'))
  assert.equal(Object.getPrototypeOf(parsed), Object.prototype)
  assert.ok(Object.hasOwn(parsed, '__proto__'))
  assert.equal(parsed.__proto__.safe, true)
  assert.equal({}.safe, undefined)
})
test('parser rejects malformed JSON grammar and invalid UTF8/BOM', () => {
  for (const json of [
    '',
    '[1,]',
    '{"x" 1}',
    '01',
    '1e',
    '1.',
    'truefalse',
    '1e999',
    '"\\q"',
    '"\n"',
  ])
    assert.throws(() => parseTerminalJson(Buffer.from(json)), failure('JSON'))
  for (const bytes of [
    Buffer.from([0xef, 0xbb, 0xbf, 0x31]),
    Buffer.from([0x22, 0xc0, 0x80, 0x22]),
    Buffer.from([0x22, 0xed, 0xa0, 0x80, 0x22]),
  ])
    assert.throws(() => parseTerminalJson(bytes), failure('UTF8'))
})
test('depth counts containers from one and does not add depth for primitive leaves', () => {
  const exact = `${'['.repeat(128)}0${']'.repeat(128)}`
  const parsed = parseTerminalJson(Buffer.from(exact))
  assert.equal(canonicalTerminalJson(parsed).toString(), `${exact}\n`)
  const excess = `${'['.repeat(129)}0${']'.repeat(129)}`
  assert.throws(() => parseTerminalJson(Buffer.from(excess)), failure('JSON_BUDGET'))
  assert.throws(() => canonicalTerminalJson([parsed]), failure('JSON_BUDGET'))
})
test('value budget counts the root and each element value once, not keys or containers twice', () => {
  const exact = `[${'0,'.repeat(terminalLimits.values - 2)}0]`
  assert.equal(parseTerminalJson(Buffer.from(exact)).length, terminalLimits.values - 1)
  assert.throws(
    () => parseTerminalJson(Buffer.from(`${exact.slice(0, -1)},0]`)),
    failure('JSON_BUDGET'),
  )
  assert.deepEqual(parseTerminalJson(Buffer.from('{"key":[0]}')), { key: [0] })
  assert.throws(
    () => canonicalTerminalJson(Array(terminalLimits.values).fill(0)),
    failure('JSON_BUDGET'),
  )
})
test('single-string limit counts original token UTF8 content including escapes for keys and values', () => {
  const exact = 'a'.repeat(terminalLimits.stringBytes)
  assert.equal(parseTerminalJson(Buffer.from(`"${exact}"`)).length, terminalLimits.stringBytes)
  for (const token of [
    `${exact}a`,
    '\\u0061'.repeat(Math.floor(terminalLimits.stringBytes / 6) + 1),
    `${'é'.repeat(terminalLimits.stringBytes / 2)}a`,
  ]) {
    assert.throws(() => parseTerminalJson(Buffer.from(`"${token}"`)), failure('JSON_BUDGET'))
    assert.throws(() => parseTerminalJson(Buffer.from(`{"${token}":0}`)), failure('JSON_BUDGET'))
  }
  assert.throws(() => canonicalTerminalJson(`${exact}a`), failure('JSON_BUDGET'))
})
test('manual fixed-header single-stream codec roundtrips canonical bytes and known CRC', () => {
  assert.equal(terminalCrc32(Buffer.from('123456789')), 0xcbf43926)
  const value = { 'UNAPPROVED-vector': [-0, '\ud800', 'é', 'é', null] }
  const frame = encodeTerminalArchive(value)
  assert.equal(frame.subarray(0, 10).toString('hex'), '1f8b08000000000002ff')
  assert.deepEqual(gunzipSync(frame), canonicalTerminalJson(value))
  assert.deepEqual(decodeTerminalArchive(frame), value)
  assert.deepEqual(encodeTerminalArchive(value), frame)
})
test('codec refuses extra members, padding, optional headers and truncated framing', () => {
  const good = encodeTerminalArchive({ valid: 'component only' })
  const optional = Buffer.from(good)
  optional[3] = 8
  for (const frame of [
    Buffer.concat([good, rawFrame('')]),
    Buffer.concat([good, good]),
    Buffer.concat([good, Buffer.from([0])]),
    optional,
    good.subarray(0, good.length - 1),
  ])
    assert.throws(() => decodeTerminalArchive(frame), failure('FRAMING'))
  assert.throws(
    () =>
      decodeTerminalArchive(
        Buffer.concat([good.subarray(0, 10), Buffer.from([7]), Buffer.alloc(8)]),
      ),
    failure('INFLATE'),
  )
})
test('codec validates CRC and ISIZE before parsing decoded bytes', () => {
  const good = rawFrame('not JSON')
  const crc = Buffer.from(good)
  crc[crc.length - 8] ^= 1
  const size = Buffer.from(good)
  size[size.length - 4] ^= 1
  assert.throws(() => decodeTerminalArchive(crc), failure('CRC'))
  assert.throws(() => decodeTerminalArchive(size), failure('ISIZE'))
  assert.throws(() => decodeTerminalArchive(good), failure('JSON'))
})
test('codec applies fatal UTF8, duplicate and exact J checks after valid framing', () => {
  assert.throws(
    () => decodeTerminalArchive(rawFrame(Buffer.from([0xef, 0xbb, 0xbf, 0x31]))),
    failure('UTF8'),
  )
  assert.throws(
    () => decodeTerminalArchive(rawFrame('{"x":0,"\\u0078":1}\n')),
    failure('JSON_DUPLICATE'),
  )
  for (const json of ['{}', '{}\n\n', '{ "x": 0 }\n', '{"2":2,"10":10}\n', '1.0\n', '"\\u0061"\n'])
    assert.throws(() => decodeTerminalArchive(rawFrame(json)), failure('CANONICAL'))
})
test('compressed input cap rejects before header while the exact cap reaches framing', () => {
  assert.throws(
    () => decodeTerminalArchive(Buffer.alloc(terminalLimits.frameBytes + 1)),
    failure('FRAME_BUDGET'),
  )
  assert.throws(
    () => decodeTerminalArchive(Buffer.alloc(terminalLimits.frameBytes)),
    failure('FRAMING'),
  )
  assert.throws(
    () => encodeTerminalArchive(randomBytes(8_500_000).toString('base64')),
    failure('FRAME_BUDGET'),
  )
})
test('decoded cap includes the unique LF and bounds native inflation before JSON parsing', () => {
  const value = Array(4).fill('a'.repeat(terminalLimits.stringBytes))
  value[3] = value[3].slice(14)
  const bytes = canonicalTerminalJson(value)
  assert.equal(bytes.length, terminalLimits.decodedBytes)
  assert.deepEqual(decodeTerminalArchive(rawFrame(bytes)), value)
  assert.throws(() => canonicalTerminalJson([...value, 0]), failure('JSON_BUDGET'))
  const inflatedExcess = Buffer.alloc(terminalLimits.decodedBytes + 1, 0x20)
  assert.throws(() => decodeTerminalArchive(rawFrame(inflatedExcess)), failure('INFLATE'))
  assert.throws(() => parseTerminalJson(inflatedExcess), failure('JSON_BUDGET'))
})
