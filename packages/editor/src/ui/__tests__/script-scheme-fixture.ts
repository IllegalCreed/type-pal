import { clickButtonByText, controlByAriaLabel, typeDraft } from '../../__tests__/form-gestures.js'
import {
  buildProjectReferenceSnapshot,
  createProjectReferenceIndex,
} from '../../core/project-reference.js'
import { canonicalSchemeReferenceEdges } from '../../core/project-reference-adapters.js'
import {
  buildCanonicalSchemeReferenceIndexesFromVisits,
  collectCanonicalScriptCommandVisits,
  type ScriptEditorState,
} from '../../core/script-editor.js'

export function schemeReferenceIndex(state: ScriptEditorState) {
  const visits = collectCanonicalScriptCommandVisits(state)
  const indexes = buildCanonicalSchemeReferenceIndexesFromVisits(state, visits)
  return createProjectReferenceIndex(
    buildProjectReferenceSnapshot(canonicalSchemeReferenceEdges(indexes)),
  )
}

export async function createFirstScheme(host: HTMLElement, name: string) {
  await clickButtonByText(host, '＋ 新建第一个方案')
  await typeDraft(controlByAriaLabel(host, '新方案名称'), name)
  await clickButtonByText(host, '创建空白方案')
}
