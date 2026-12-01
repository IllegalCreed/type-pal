import {
  type AuthorItemData,
  type Locale,
  type PoisonDef,
  type SkillData,
  validateCurrentManifestStartup,
  validateLocale,
} from '@type-pal/content'
import { loadCurrentProjectFrom } from '@type-pal/reforge'
import { fixtureSource } from '../../core/__tests__/battle-trial-project.js'
import type { EditorState } from '../../core/edit-session.js'
import { assertProjectSaveValid } from '../../core/project-diagnostics.js'
import { serializeProjectWithMapCopies } from '../../core/project-io.js'
import { buildBlankProject } from '../../core/seed.js'
import { loadLegalUiProjectFiles } from './authoring-project-fixture.js'

export async function loadPoisonAuthoringProject(seed: {
  poisons: readonly PoisonDef[]
  items?: readonly AuthorItemData[]
  skills?: readonly SkillData[]
  locale?: Locale
}) {
  const files = await buildBlankProject('poison-authoring')
  const { manifest } = validateCurrentManifestStartup(files['manifest.json'])
  const poisonPath = 'content/poisons.json'
  files['manifest.json'] = { ...manifest, content: { ...manifest.content, poisons: poisonPath } }
  files[poisonPath] = seed.poisons
  if (seed.items) files['content/items.json'] = seed.items
  if (seed.skills) files['content/skills.json'] = { skills: seed.skills, levelUp: {} }
  if (seed.locale)
    files['content/locale.json'] = {
      ...validateLocale(files['content/locale.json']),
      ...seed.locale,
    }
  const project = await loadLegalUiProjectFiles(files)
  return {
    ...project,
    reopen: async (state: EditorState) => {
      assertProjectSaveValid(state)
      const saved = await serializeProjectWithMapCopies(state, project.source)
      return loadCurrentProjectFrom(fixtureSource({ ...files, ...saved }))
    },
  }
}
