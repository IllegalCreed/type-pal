import type { RuntimeSceneDef } from '@type-pal/content'

export function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

// Only the direct owner and stage names are editor captions. Never ignore
// a label on a page, a nested command or a timeline track.
function markFlowCaptions(captions: WeakSet<object>, variants: unknown) {
  if (!record(variants)) return
  for (const variant of Object.values(variants)) {
    if (!record(variant)) continue
    captions.add(variant)
    if (record(variant.flow) && Array.isArray(variant.flow.stages)) {
      for (const stage of variant.flow.stages) if (record(stage)) captions.add(stage)
    }
  }
}

function withoutCaptions(value: unknown, captions: WeakSet<object>) {
  return JSON.stringify(value, function (key, field: unknown) {
    if (key === 'label' && typeof field === 'string' && captions.has(this)) return undefined
    return field
  })
}

// The facing guard and both script operations resolve a trigger by stable ID.
// Keep automatic behavior definitions strict on these external targets.
export function targetDefinition(value: unknown, withAuto = false) {
  if (!record(value) || !record(value.behaviors) || !record(value.behaviors.trigger))
    return JSON.stringify(value)
  const captions = new WeakSet<object>([value])
  markFlowCaptions(captions, value.behaviors.trigger)
  if (withAuto) markFlowCaptions(captions, value.behaviors.auto)
  return withoutCaptions(value, captions)
}

// Scene-local automatic and entry flows are also addressed by ID. Preserve
// order, selection, entry preparation, reveal and the entire instruction stream.
// Reconstruct the old digest from the full unmodified archive below.
function sceneDefinition(value: unknown) {
  if (!record(value) || !Array.isArray(value.entities)) return undefined
  const captions = new WeakSet<object>()
  for (const actor of value.entities) {
    if (!record(actor)) continue
    captions.add(actor)
    if (!record(actor.behaviors)) continue
    markFlowCaptions(captions, actor.behaviors.trigger)
    markFlowCaptions(captions, actor.behaviors.auto)
  }
  if (record(value.hooks) && record(value.hooks.onEnter))
    markFlowCaptions(captions, value.hooks.onEnter.variants)
  return withoutCaptions(value, captions)
}

export function sameSceneExceptCaptions(prior: unknown, scene: RuntimeSceneDef) {
  // A matching copy of a visited scene is redundant evidence, not a rename.
  if (JSON.stringify(prior) === JSON.stringify(scene)) return false
  const before = sceneDefinition(prior)
  return before !== undefined && before === sceneDefinition(scene)
}
