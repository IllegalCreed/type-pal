import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  type AuthorSceneDef,
  validateActors,
  validateAuthorEnemies,
  validateAuthorItems,
  validateAuthorScenes,
  validateAuthorSharedScripts,
  validateSceneIndex,
} from '@type-pal/content'
import { describe, expect, test } from 'vitest'
import { assertPalInPartyActorIdInvariant } from './pal-inparty-actor-id-invariant.js'

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const currentRoot = resolve(repo, 'projects/pal')
const baselineRoot = resolve(repo, 'packages/migrate/baselines/pal')

function readJson(root: string, path: string): unknown {
  return JSON.parse(readFileSync(resolve(root, path), 'utf8'))
}

function loadSurface(root: string) {
  const sceneIndex = validateSceneIndex(readJson(root, 'content/scenes/index.json'))
  const scenes = validateAuthorScenes(sceneIndex.scenes.map(({ path }) => readJson(root, path)))
  const actors = validateActors(readJson(root, 'content/actors.json'))
  return {
    actors,
    scenes,
    commandRoots: [
      scenes,
      validateAuthorItems(readJson(root, 'content/items.json')),
      validateAuthorEnemies(readJson(root, 'content/enemies.json')),
      validateAuthorSharedScripts(readJson(root, 'content/shared-scripts.json')),
    ],
  }
}

function targetBranches(scenes: readonly AuthorSceneDef[], vendorIndex: 0 | 3) {
  const byId = new Map(scenes.map((scene) => [scene.id, scene]))
  const flowOf = (sceneId: string, entityId: string) => {
    const flow = byId.get(sceneId)?.entities.find(({ id }) => id === entityId)?.behaviors?.trigger
      ?.default?.flow
    if (!flow || flow.kind !== 'stages')
      throw new Error(`expected ordinary target flow ${sceneId}/${entityId}`)
    return flow
  }
  const stageBranch = (sceneId: string, entityId: string, stageId: string, index: number) => {
    const flow = flowOf(sceneId, entityId)
    const command = flow.stages.find(({ id }) => id === stageId)?.body[index]
    if (!command || command.kind !== 'branch')
      throw new Error(`${sceneId}/${entityId}/${stageId}[${index}] expected branch`)
    return command
  }
  return [
    stageBranch('s023', 'e433', 'initial', vendorIndex),
    stageBranch('s202', 'e3392', 'initial', 0),
    stageBranch('s202', 'e3392', 'legacy-002', 0),
    stageBranch('s213', 'e3638', 'initial', 3),
  ]
}

describe('PAL current/baseline inParty ActorId publication', () => {
  test('四个在队判定只引用现有角色，银钗商贩按原盘修复展示后逐条核对两套分支', () => {
    const current = loadSurface(currentRoot)
    const baseline = loadSurface(baselineRoot)
    for (const surface of [current, baseline]) {
      const report = assertPalInPartyActorIdInvariant({
        actors: surface.actors,
        commandRoots: surface.commandRoots,
      })
      expect(
        targetBranches(surface.scenes, surface === current ? 3 : 0).map((branch) => branch.cond),
      ).toEqual([
        { kind: 'inParty', actorId: 'zhao-linger' },
        { kind: 'inParty', actorId: 'anu' },
        { kind: 'inParty', actorId: 'anu' },
        { kind: 'inParty', actorId: 'zhao-linger' },
      ])
      expect(report.references).toHaveLength(4)
    }
    // Preserve both branches. L6350–6351 sets the top slot and L6373–6375
    // clears the previous nameplate before the unlabelled discount.
    const expected = structuredClone(targetBranches(baseline.scenes, 0))
    const payment = expected[0]?.then[0]
    if (payment?.kind !== 'branch') throw new Error('missing silver hairpin payment condition')
    const sale = payment.else
    if (!sale) throw new Error('missing silver hairpin sale')
    const opening = sale[1]
    const discount = sale[12]
    if (opening?.kind !== 'dialog' || discount?.kind !== 'dialog')
      throw new Error('missing silver hairpin dialogue')
    expect(opening.cue).toEqual({
      rows: [{ text: 'dlg.2273' }],
      identity: { kind: 'unbound', speaker: 'spk.杂货小贩' },
    })
    expect(discount.cue).toEqual({
      rows: [{ text: 'dlg.2286' }, { text: 'dlg.2287' }],
      identity: { kind: 'unbound', speaker: 'spk.杂货小贩' },
      slot: 'top',
    })
    opening.cue.slot = 'top'
    discount.cue.identity = { kind: 'narration' }
    // L6352, L6359, L6364, L6368 and L6373 each show one bare world beat.
    // Insert from the end to keep the original command indices stable.
    for (const index of [11, 9, 7, 5, 2]) {
      expect(sale[index]).toEqual({ kind: 'clearDialog' })
      sale.splice(index + 1, 0, { kind: 'wait', ms: 100 })
    }
    expect(targetBranches(current.scenes, 3)).toEqual(expected)
  })
})
