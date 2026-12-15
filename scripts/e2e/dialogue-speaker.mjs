import assert from 'node:assert/strict'

export function authoredSpeaker(identity, actors, locale) {
  if (identity.kind === 'narration') return null
  let speakerId = identity.speaker
  if (identity.kind === 'actor') {
    const actor = actors.find((a) => a.id === identity.actor)
    assert(actor, `unknown dialogue actor identity ${identity.actor}`)
    speakerId = identity.speakerOverride ?? actor.name
  }
  if (speakerId === undefined) return null
  return localizedSpeaker(locale, speakerId)
}

export function localizedSpeaker(locale, id) {
  assert(
    Object.hasOwn(locale, id) && typeof locale[id] === 'string',
    `missing dialogue speaker locale ${id}`,
  )
  return locale[id]
}
