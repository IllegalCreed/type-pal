import type { ProjectReferenceEdge } from '../core/project-reference.js'
import { DsReferenceList, DsReferenceRow } from './design-system/index.js'

/** 场景、实体和落点共用定位规则。只读来源仍计入删除影响，但没有可跳转的编辑位置。 */
export function SceneReferenceList({
  references,
  label,
  onOpen,
}: {
  references: readonly ProjectReferenceEdge[]
  label: string
  onOpen: (reference: ProjectReferenceEdge) => void
}) {
  if (!references.length) return null
  return (
    <DsReferenceList>
      {references.map((reference) => {
        const { locator } = reference
        return (
          <DsReferenceRow
            key={reference.id}
            title={reference.source.label}
            detail={reference.where || '/'}
            labels={[{ label }]}
            action={
              locator.kind === 'unavailable'
                ? undefined
                : { label: '打开', onActivate: () => onOpen(reference) }
            }
            status={
              locator.kind === 'unavailable' ? { label: '只读', reason: locator.reason } : undefined
            }
          />
        )
      })}
    </DsReferenceList>
  )
}
