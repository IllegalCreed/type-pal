import type { FlowCursor } from '@type-pal/content'
import { useState } from 'react'
import type { EditorDerivedStatus } from '../core/editor-derived-contract.js'
import type { ProjectReferenceEdge, ProjectReferenceIndex } from '../core/project-reference.js'
import {
  AddSceneHookCommand,
  DeleteSceneHookCommand,
  ReorderSceneHookVariantsCommand,
  SaveSceneHookDetailsCommand,
  type SceneHookSlot,
  type ScriptCommandLocator,
  type ScriptEditorCommand,
  type ScriptEditorState,
  UpdateSceneHookCommand,
} from '../core/script-editor.js'
import { registeredValue } from '../core/script-editor-state.js'
import { DsButton, DsHelpTip } from './design-system/index.js'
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

function sourceCopy(slot: SceneHookSlot): {
  title: string
  description: string
  defaultActiveCopy: string
  defaultInactiveCopy: string
} {
  return slot === 'onEnter'
    ? {
        title: '进场脚本',
        description: '玩家进入这个场景时执行。上方地图会从场景入口开始预览。',
        defaultActiveCopy: '没有剧情指令切换方案时，进入场景会运行这套方案。',
        defaultInactiveCopy: '进入场景时默认运行另一套方案，或不自动运行任何方案。',
      }
    : {
        title: '传送出口脚本',
        description: '使用引路蜂、土灵珠等传送道具时执行。',
        defaultActiveCopy: '没有剧情指令切换方案时，使用传送道具会运行这套方案。',
        defaultInactiveCopy: '使用传送道具时默认运行另一套方案，或不运行任何方案。',
      }
}

export function ScriptSceneHookInspector(props: {
  state: ScriptEditorState
  sceneId: string
  slot: SceneHookSlot
  selectedHookId?: string
  previewCursor?: FlowCursor
  previewDetails?: ScriptPreviewDetails
  detailsRequest?: ScriptPreviewDetailsRequest
  onSelectPreviewCursor?: (cursor: FlowCursor) => void
  onSelectHook?: (hookId: string | undefined) => void
  onDispatch: (command: ScriptEditorCommand) => void
  onOpenReference?: (reference: ProjectReferenceEdge) => void
  focusCommand?: { locator: ScriptCommandLocator; revision: number }
  onError?: (message: string) => void
  editorContext?: CanonicalScriptEditorContext
  referenceIndex?: ProjectReferenceIndex
  referenceStatus: EditorDerivedStatus
}) {
  const scene = props.state.scenes.find((candidate) => candidate.id === props.sceneId)
  const channel = scene?.hooks?.[props.slot]
  const variants = channel?.variants ?? {}
  const { entries, selectedId, selected } = selectScriptScheme(variants, props.selectedHookId)
  const { details, openDetails, closeDetails, dispatch } = useSchemeInspector(props)
  const detailsId = details?.id
  const preview = detailsId ? props.previewDetails?.scheme(detailsId) : undefined
  const detailsScheme = detailsId ? registeredValue(variants, detailsId) : undefined
  const referencesReady = props.referenceStatus === 'current' && props.referenceIndex !== undefined
  const detailsReferences =
    detailsId && detailsScheme && props.referenceIndex
      ? props.referenceIndex.referencesTo({
          kind: 'scene-hook',
          sceneId: props.sceneId,
          slot: props.slot,
          hookId: detailsId,
        })
      : []
  const focus =
    props.focusCommand?.locator.owner.kind === 'scene-hook' &&
    props.focusCommand.locator.owner.sceneId === props.sceneId &&
    props.focusCommand.locator.owner.slot === props.slot &&
    props.focusCommand.locator.owner.hookId === selectedId
      ? props.focusCommand
      : undefined
  const [createOpen, setCreateOpen] = useState(false)
  const copy = sourceCopy(props.slot)

  const createScheme = (label: string): void => {
    const id = nextGeneratedScriptSchemeId(
      Object.keys(variants),
      props.slot === 'onEnter' ? 'entry' : 'teleport',
    )
    if (
      dispatch(new AddSceneHookCommand(props.sceneId, props.slot, id, emptyScriptScheme(label)))
    ) {
      props.onSelectHook?.(id)
      setCreateOpen(false)
    }
  }
  const reorderSchemes = (intent: DsReorderIntent): boolean => {
    const next = reorderDsItems(entries, intent)
    if (next === entries) return false
    return dispatch(
      new ReorderSceneHookVariantsCommand(
        props.sceneId,
        props.slot,
        next.map(([id]) => id),
      ),
    )
  }

  if (!scene)
    return (
      <section className="script-behavior-inspector empty" aria-label={copy.title}>
        <p>场景不存在：{props.sceneId}</p>
      </section>
    )

  return (
    <section className="script-behavior-inspector script-hook-inspector" aria-label={copy.title}>
      <header className="script-behavior-heading">
        <div className="script-heading-title">
          <h4>{copy.title}</h4>
          <DsHelpTip label={copy.title}>{copy.description}</DsHelpTip>
        </div>
        {!entries.length ? <span>尚未创建</span> : null}
      </header>

      {selected ? (
        <div className="script-behavior-detail script-primary-detail">
          <ScriptSchemeStrip
            title={copy.title}
            options={entries.map(([id, hook]) => ({
              id,
              label: hook.label,
              flow: hook.flow,
              isDefault: channel?.initial === id,
            }))}
            selectedId={selectedId}
            onSelect={(id) => {
              setCreateOpen(false)
              props.onSelectHook?.(id)
            }}
            onDetails={openDetails}
            onCreate={() => setCreateOpen(true)}
            reorder={{
              kind: 'hook',
              scopeKey: `scene-hook:${props.sceneId}:${props.slot}`,
              revision: props.state,
              onReorder: reorderSchemes,
            }}
          />

          <CanonicalScriptFlowEditor
            key={`${props.sceneId}/${props.slot}/${selectedId}`}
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
              flow.kind === 'stages' &&
              dispatch(new UpdateSceneHookCommand(props.sceneId, props.slot, selectedId, { flow }))
            }
          />
        </div>
      ) : (
        <div className="script-create-first">
          <strong>创建{copy.title}</strong>
          <p>{copy.description}</p>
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
          defaultControl={{
            isDefault: channel?.initial === detailsId,
            activeCopy: copy.defaultActiveCopy,
            inactiveCopy: copy.defaultInactiveCopy,
          }}
          onOpenReference={(reference) => {
            closeDetails()
            props.onOpenReference?.(reference)
          }}
          onClose={closeDetails}
          onSave={(label, isDefault, previewState) =>
            preview && previewState !== undefined
              ? preview.onSave(label, isDefault, previewState)
              : dispatch(
                  new SaveSceneHookDetailsCommand(
                    props.sceneId,
                    props.slot,
                    detailsId,
                    label,
                    isDefault === true,
                  ),
                )
          }
          onDelete={() => {
            if (dispatch(new DeleteSceneHookCommand(props.sceneId, props.slot, detailsId))) {
              if (selectedId === detailsId)
                props.onSelectHook?.(entries.find(([id]) => id !== detailsId)?.[0])
              closeDetails()
            }
          }}
        />
      ) : null}
      {createOpen ? (
        <ScriptSchemeCreateDialog
          title={copy.title}
          first={!entries.length}
          onClose={() => setCreateOpen(false)}
          onCreate={createScheme}
        />
      ) : null}
    </section>
  )
}
