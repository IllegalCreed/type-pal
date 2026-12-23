// Field cues may precede the first battle observer contact. Allocate request
// ids from the start of this route and keep the native audio-start taps,
// including their decoded buffer length and actual AudioContext state.
function installRouteAudioRequests() {
  let next = 0
  const request = (asset) => {
    const cue = ++next
    globalThis.__defeat.event('sfx-request', {
      asset: Number(String(asset).split('.').at(-1)),
      cue,
    })
    return cue
  }
  globalThis.__battleGameAudioRequested = request
  globalThis.__battleEvidence.audioRequested = request
}

export const observeRouteAudio = (observation) => `${observation};(${installRouteAudioRequests})()`
