import { lumaDistance } from './scene-handoff.mjs'

// Match one submitted picture in the source or trimmed panel. A continuous
// transition still needs bindSceneHandoffVideo for every decoded frame.
export function bindDialoguePictures(decoded, witnesses, trim) {
  return witnesses.map(({ id, seconds, pixels }) => {
    const expected = Buffer.from(pixels, 'base64')
    const error = decoded
      .filter((row) => Math.abs(row.seconds - seconds + trim) <= 0.085)
      .reduce((best, row) => Math.min(best, lumaDistance(expected, row.luma)), Infinity)
    return { id, seconds, error, status: error <= 8 ? 'passed' : 'missing-native-witness' }
  })
}
