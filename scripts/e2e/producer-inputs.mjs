import assert from 'node:assert/strict'

/** Explicit non-import inputs used by the scenario entry/renderer outside its
 * story contract. Both producer and verifier use this trusted declaration.
 */
function requiredScenarioInputs(fragment, engine) {
  assert(['001', '002', '003', '004', '005', '006'].includes(fragment))
  assert(['game', 'reforge'].includes(engine))
  return [
    ...(engine === 'reforge'
      ? ['projects/pal/manifest.json', 'projects/pal/assets/index.json']
      : []),
    ...(fragment === '001' && engine === 'game'
      ? [
          'data/extracted/data/scene/0.json',
          'data/extracted/data/scene/1.json',
          'data/extracted/videos/3.mp4',
        ]
      : []),
    ...(fragment === '002' ? ['projects/pal/content/sprites.json'] : []),
  ]
}

export function producerExtraInputs(fragment, engine) {
  const inputs = requiredScenarioInputs(fragment, engine)
  // Record the new parent launcher alongside the declared *-both commands.
  // It is not an input to replaying a previously captured single-engine story.
  if (['002', '003', '004', '005'].includes(fragment)) inputs.push('scripts/e2e/journey-pairs.mjs')
  return inputs
}

export function assertDeclaredInputs(manifest, contractPaths, fragment, engine) {
  for (const path of [...contractPaths, ...requiredScenarioInputs(fragment, engine)]) {
    assert(manifest.definition.declared.includes(path), `missing required producer input ${path}`)
    assert(Object.hasOwn(manifest.hashes, path), `missing required producer input hash ${path}`)
  }
}
