import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { repoRoot } from '../browser-journey.mjs'
import { sourceDialogueGroups } from '../rendered-dialogue-comparison.mjs'

export const engineScene = (scene, engine) =>
  engine === 'game' ? Number(scene.slice(1)) + 1 : scene

const dialogueWindows = [
  ['open-bag', 's002', 39613, 39631, 'center'],
  ['learn-scroll', 's002', 39835, 39853, 'bottom'],
  ['linger-joins', 's002', 3198, 3206, 'bottom'],
  ['leave-with-linger', 's004', 3539, 3543, 'bottom'],
  ['sail-to-suzhou', 's005', 3485, 3508, 'top'],
  ['sail-to-suzhou', 's021', 7005, 7009, 'top'],
]

export const sourceLeaf = (event) => event.occurrence?.command?.command

export async function originalContract() {
  const read = async (file) => JSON.parse(await readFile(resolve(repoRoot, file)))
  const [events, locale, harbor, sprites] = await Promise.all([
    read('data/extracted/events/all.json'),
    read('projects/pal/content/locale.json'),
    read('projects/pal/content/scenes/s005.json'),
    read('projects/pal/content/sprites.json'),
  ])
  const source = events.segments[0].commands
  const groups = dialogueWindows.flatMap(([phase, scene, first, last, initialSlot]) =>
    sourceDialogueGroups(source, [{ scene, first, last, initialSlot }]).map((group) => ({
      ...group,
      phase,
    })),
  )
  assert.equal(groups.length, 14, 'review the original 024 dialogue windows')
  return { source, groups, locale, harbor, sprites }
}
