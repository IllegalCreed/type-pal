import assert from 'node:assert/strict'
import test from 'node:test'
import { authoredSpeaker } from './dialogue-speaker.mjs'

test('actor identity resolves actual actor name/locale or explicit speaker override, keeps narration anonymous', () => {
  const actors = [
      { id: 'a', name: 'name.a' },
      { id: 'b', name: 'name.b' },
    ],
    locale = { 'name.a': '甲', 'name.b': '乙', speaker: '丙' }
  assert.equal(authoredSpeaker({ kind: 'actor', actor: 'b' }, actors, locale), '乙')
  assert.equal(
    authoredSpeaker({ kind: 'actor', actor: 'b', speakerOverride: 'speaker' }, actors, locale),
    '丙',
  )
  assert.equal(authoredSpeaker({ kind: 'narration' }, actors, locale), null)
  assert.throws(
    () => authoredSpeaker({ kind: 'actor', actor: 'unknown' }, actors, locale),
    /unknown dialogue actor/,
  )
  assert.throws(
    () => authoredSpeaker({ kind: 'actor', actor: 'b' }, actors, {}),
    /missing dialogue speaker/,
  )
})

test('unbound speaker requires real locale membership, even for prototype names', () => {
  const identity = { kind: 'unbound', speaker: 'constructor' }
  assert.throws(() => authoredSpeaker(identity, [], {}), /missing dialogue speaker/)
  assert.equal(authoredSpeaker(identity, [], { constructor: '客人' }), '客人')
})
