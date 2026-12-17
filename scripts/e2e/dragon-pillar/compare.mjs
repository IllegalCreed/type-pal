import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { recompareBoundStory } from '../bound-story-comparison.mjs'
import { firstWrongSceneView } from '../scene-handoff.mjs'
import { compareCollapse } from './compare-collapse.mjs'
import { admitPillarCapture, card, fragment, party, scope, spriteNumber } from './contract.mjs'
import { compareGallery, galleryEvidence } from './gallery.mjs'
import { comparePartyTurns, partyTurnEvidence } from './party-turns.mjs'
import { readPillarRecording } from './read-recording.mjs'
import { proofSources, readSpecialProofs } from './special-proof.mjs'

// SSS 24998 places the leader before the cliff opens. The Sword Saint moves
// during this reveal, so his stride is independently checked by the sage proof.
const cliffView = { scene: 's150', camera: [960, 416], feet: [1120, 528] }

export function compareCliffArrival(side) {
  const rows = side.frames.filter(
    ({ held, needsFade, opacity }) =>
      !held && !needsFade && (opacity === undefined || opacity < 0.999),
  )
  const frames = rows.map(({ at, scene, camera, leader }) => ({
    atMs: at,
    world: {
      scene,
      camera: [camera.x, camera.y],
      feet:
        side.engine === 'game'
          ? [leader.x, leader.y]
          : [
              16 * (leader.position.col - leader.position.row),
              8 * (leader.position.col + leader.position.row),
            ],
    },
  }))
  const finding = firstWrongSceneView(frames, cliffView)
  return { engine: side.engine, first: frames[0], count: frames.length, finding }
}

export async function recomparePillar(root, gamePath, reforgePath) {
  const expected = await admitPillarCapture()
  const readSide = async (path, engine) => {
    const recording = await readPillarRecording(resolve(path), engine, expected)
    return {
      ...recording,
      party: partyTurnEvidence(recording.trace, engine, recording.continuous),
      gallery: galleryEvidence(recording.interlude, engine),
    }
  }
  const [game, reforge] = await Promise.all([
    readSide(gamePath, 'game'),
    readSide(reforgePath, 'reforge'),
  ])
  assert.equal(game.report.fragment, reforge.report.fragment, 'recording fragments differ')
  return recompareBoundStory({
    root,
    verifierModule: import.meta.url,
    fragment,
    scope,
    recordings: [game, reforge],
    semanticPaths: [
      ...proofSources,
      card,
      'AGENTS.md',
      'docs/testing/e2e/contract.md',
      'data/extracted/events/all.json',
      'projects/pal/content/scenes/s144.json',
      'projects/pal/content/scenes/s149.json',
      'projects/pal/content/scenes/s150.json',
    ],
    async compare() {
      const collapse = compareCollapse(game, reforge)
      const special = await readSpecialProofs(root, gamePath, reforgePath)
      const arrivals = [special.sage.game, special.sage.reforge].map(compareCliffArrival)
      const turns = comparePartyTurns(game.party, reforge.party)
      const gallery = compareGallery(game.gallery, reforge.gallery)
      const redPaletteFindings = []
      for (const [side, engine] of [
        [game, 'game'],
        [reforge, 'reforge'],
      ]) {
        const rows = side.palette.rows
        for (const [slot, id] of party.entries()) {
          const swatch = rows[slot]
          const expected = [534, 532, 533][slot]
          if (
            spriteNumber(swatch.spriteId, engine) !== expected ||
            swatch.reds < swatch.opaque * 0.45 ||
            swatch.visibleReds < swatch.reds * 0.8
          )
            redPaletteFindings.push({
              type: 'wrong-party-appearance-in-red-hallway',
              engine,
              id,
              expected,
              swatch,
            })
        }
      }
      return {
        findings: [
          ...(game.report.fragment === fragment ? [] : [{ type: 'historical-pillar-recording' }]),
          ...turns.findings,
          ...redPaletteFindings,
          ...gallery.findings,
          ...special.findings,
          ...arrivals.flatMap(({ engine, finding }) => (finding ? [{ engine, ...finding }] : [])),
          ...collapse.differences.map((finding) => ({ ...finding, type: 'collapse-presentation' })),
        ],
        party: { game: game.party, reforge: reforge.party, explainedAssets: turns.explainedAssets },
        gallery: {
          game: game.gallery,
          reforge: reforge.gallery,
          edgeDifferences: gallery.edgeDifferences,
        },
        collapse,
        interlude: special.interlude,
        sage: special.sage,
        arrivals,
      }
    },
  })
}
