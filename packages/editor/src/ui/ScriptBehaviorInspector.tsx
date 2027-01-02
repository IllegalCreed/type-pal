import type { AuthorAcquisitionFlow, EntityAddress, FlowCursor } from '@type-pal/content'
import { useState } from 'react'
import type { EditorDerivedStatus } from '../core/editor-derived-contract.js'
import type { ProjectReferenceEdge, ProjectReferenceIndex } from '../core/project-reference.js'
import {
  AddEntityBehaviorCommand,
  DeleteEntityBehaviorCommand,
  ReorderEntityBehaviorSchemesCommand,
  type ScriptCommandLocator,
  type ScriptEditorCommand,
  type ScriptEditorState,
  UpdateEntityBehaviorCommand,
} from '../core/script-editor.js'
import { registeredValue } from '../core/script-editor-state.js'
import { DsButton, DsHelpTip } from './design-system/controls.js'
import { type DsReorderIntent, reorderDsItems } from './design-system/reorder.js'
import {
  type CanonicalScriptEditorContext,
  CanonicalScriptFlowEditor,
  nextGeneratedScriptSchemeId,
  type ScriptPreviewDetails,
  type ScriptPreviewDetailsRequest,
  ScriptSchemeCreateDialog,
  ScriptSchemeDetailsDialog,
  ScriptSchemeStrip,
} from './ScriptEditor.js'
import { emptyScriptScheme, selectScriptScheme, useSchemeInspector } from './script-scheme.js'

type BehaviorChannel = 'trigger' | 'auto'
function entityOf(state: ScriptEditorState, target: EntityAddress) {
  const scene = state.scenes.find((candidate) => candidate.id === target.scene)
  return scene?.entities.find((candidate) => candidate.id === target.entity)
}

export function ScriptBehaviorInspector(props: {
  state: ScriptEditorState
  target: EntityAddress
  channel: BehaviorChannel
  selectedBehaviorId?: string
  previewCursor?: FlowCursor
  previewDetails?: ScriptPreviewDetails
  detailsRequest?: ScriptPreviewDetailsRequest
  onSelectPreviewCursor?: (cursor: FlowCursor) => void
  onSelectBehavior?: (behaviorId: string) => void
  onDispatch: (command: ScriptEditorCommand) => void
  onOpenReference?: (reference: ProjectReferenceEdge) => void
  focusCommand?: { locator: ScriptCommandLocator; revision: number }
  onError?: (message: string) => void
  editorContext?: CanonicalScriptEditorContext
  referenceIndex?: ProjectReferenceIndex
  referenceStatus: EditorDerivedStatus
}) {
  const entity = entityOf(props.state, props.target)
  const registry = entity?.behaviors?.[props.channel] ?? {}
  const { entries, selectedId, selected } = selectScriptScheme(registry, props.selectedBehaviorId)
  const { details, openDetails, closeDetails, dispatch } = useSchemeInspector(props)
  const detailsId = details?.id
  const preview = detailsId ? props.previewDetails?.scheme(detailsId) : undefined
  const detailsScheme = detailsId ? registeredValue(registry, detailsId) : undefined
  const referencesReady = props.referenceStatus === 'current' && props.referenceIndex !== undefined
  const detailsReferences =
    detailsId && detailsScheme && props.referenceIndex
      ? props.referenceIndex.referencesTo({
          kind: 'entity-behavior',
          sceneId: props.target.scene,
          entityId: props.target.entity,
          channel: props.channel,
          behaviorId: detailsId,
        })
      : []
  const focus =
    props.focusCommand?.locator.owner.kind === 'entity-behavior' &&
    props.focusCommand.locator.owner.sceneId === props.target.scene &&
    props.focusCommand.locator.owner.entityId === props.target.entity &&
    props.focusCommand.locator.owner.channel === props.channel &&
    props.focusCommand.locator.owner.behaviorId === selectedId
      ? props.focusCommand
      : undefined
  const [createOpen, setCreateOpen] = useState(false)
  const title = props.channel === 'trigger' ? '交互脚本' : '自动行为'
  const description =
    props.channel === 'trigger'
      ? '玩家与当前实体交互或接触时执行。'
      : '当前实体在场景中自行巡逻、转向或播放动作。是否重复执行由方案的结束方式决定。'

  const createScheme = (label: string, flow?: AuthorAcquisitionFlow): void => {
    const id = nextGeneratedScriptSchemeId(Object.keys(registry), props.channel)
    if (
      dispatch(
        new AddEntityBehaviorCommand(props.target, props.channel, id, {
          ...emptyScriptScheme(label),
          ...(flow ? { flow } : {}),
        }),
      )
    ) {
      props.onSelectBehavior?.(id)
      setCreateOpen(false)
    }
  }
  const reorderSchemes = (intent: DsReorderIntent): boolean => {
    const next = reorderDsItems(entries, intent)
    if (next === entries) return false
    return dispatch(
      new ReorderEntityBehaviorSchemesCommand(
        props.target,
        props.channel,
        next.map(([id]) => id),
      ),
    )
  }

  if (!entity)
    return (
      <section className="script-behavior-inspector empty" aria-label={title}>
        <p>
          实体不存在：{props.target.scene}/{props.target.entity}
        </p>
      </section>
    )

  return (
    <section className="script-behavior-inspector" aria-label={title}>
      <header className="script-behavior-heading">
        <div className="script-heading-title">
          <h4>{title}</h4>
          <DsHelpTip label={title}>{description}</DsHelpTip>
        </div>
        {!entries.length ? <span>尚未创建</span> : null}
      </header>

      {selected ? (
        <div className="script-behavior-detail script-primary-detail">
          <ScriptSchemeStrip
            title={title}
            options={entries.map(([id, behavior]) => ({
              id,
              label: behavior.label,
              flow: behavior.flow,
            }))}
            selectedId={selectedId}
            onSelect={(id) => {
              setCreateOpen(false)
              props.onSelectBehavior?.(id)
            }}
            onDetails={openDetails}
            onCreate={() => setCreateOpen(true)}
            reorder={{
              kind: 'behavior',
              scopeKey: `behavior:${props.target.scene}:${props.target.entity}:${props.channel}`,
              revision: props.state,
              onReorder: reorderSchemes,
            }}
          />

          <CanonicalScriptFlowEditor
            automatic={props.channel === 'auto'}
            key={`${props.target.scene}/${props.target.entity}/${props.channel}/${selectedId}`}
            previewCursor={props.previewCursor}
            renderStepPreview={(stageId, close) =>
              props.previewDetails?.step(selectedId, stageId, close)
            }
            detailsRequest={
              props.detailsRequest?.kind === 'step' && props.detailsRequest.schemeId === selectedId
                ? props.detailsRequest
                : undefined
            }
            onSelectPreviewCursor={props.onSelectPreviewCursor}
            ownerLabel={selected.label}
            flow={selected.flow}
            context={props.editorContext}
            onError={props.onError}
            focusLocator={focus?.locator}
            focusRevision={focus?.revision}
            onChange={(flow) =>
              dispatch(
                new UpdateEntityBehaviorCommand(props.target, props.channel, selectedId, {
                  flow,
                }),
              )
            }
          />
        </div>
      ) : (
        <div className="script-create-first">
          <strong>创建{title}</strong>
          <p>{description}</p>
          <DsButton onClick={() => setCreateOpen(true)} size="compact" variant="secondary">
            ＋ 新建第一个方案
          </DsButton>
        </div>
      )}

      {detailsId && detailsScheme ? (
        <ScriptSchemeDetailsDialog
          selectedName={detailsScheme.label}
          initialDraft={details?.draft}
          preview={
            preview
              ? {
                  ...preview,
                  onOpenLibrary: (draft) => {
                    closeDetails()
                    preview.onOpenLibrary(draft)
                  },
                }
              : undefined
          }
          references={detailsReferences.map((reference) => ({
            key: String(reference.id),
            reference,
            label: reference.source.label,
          }))}
          referencesKnown={referencesReady}
          onOpenReference={(reference) => {
            closeDetails()
            props.onOpenReference?.(reference)
          }}
          onClose={closeDetails}
          onSave={(label, isDefault, previewState) =>
            preview && previewState !== undefined
              ? preview.onSave(label, isDefault, previewState)
              : dispatch(
                  new UpdateEntityBehaviorCommand(props.target, props.channel, detailsId, {
                    label,
                  }),
                )
          }
          onDelete={() => {
            if (dispatch(new DeleteEntityBehaviorCommand(props.target, props.channel, detailsId))) {
              if (selectedId === detailsId) {
                const next = entries.find(([id]) => id !== detailsId)?.[0]
                if (next) props.onSelectBehavior?.(next)
              }
              closeDetails()
            }
          }}
        />
      ) : null}
      {createOpen ? (
        <ScriptSchemeCreateDialog
          title={title}
          acquisitionContext={props.channel === 'trigger' ? props.editorContext : undefined}
          first={!entries.length}
          onClose={() => setCreateOpen(false)}
          onCreate={createScheme}
        />
      ) : null}
    </section>
  )
}
