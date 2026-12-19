import { validateAuthorScenes } from '@type-pal/content'
import rooms from '../../../../projects/pal/content/scenes/s001.json' with { type: 'json' }
import inn from '../../../../projects/pal/content/scenes/s003.json' with { type: 'json' }
import type { ScriptRuntimeHost } from '../runtime-script-runner.js'

const scenes = validateAuthorScenes([rooms, inn])

export function innEntity(scene: string, id: string) {
  const entity = scenes.find((s) => s.id === scene)?.entities.find((e) => e.id === id)
  if (!entity) throw new Error(`missing canonical ${scene}/${id}`)
  return entity
}

// These routes only expand authored leaves. A host wait would be a scheduler
// delay, not another scripted pause, and a guessed branch would invent a route.
export function innCommandHost(execute: ScriptRuntimeHost['execute']): ScriptRuntimeHost {
  function unexpected(): never {
    throw new Error('unexpected scheduler or branch in linear inn sequence')
  }
  return {
    execute,
    wait: unexpected,
    waitWorldTick: unexpected,
    yieldMacroTask: unexpected,
    evalCondition: unexpected,
    confirm: unexpected,
    startBattle: unexpected,
    teleportOut: unexpected,
  }
}
