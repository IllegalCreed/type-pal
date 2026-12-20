/** 战场作者工作台：目录、结构化属性、预览与全域引用分区。 */
import {
  type AssetCatalogV1,
  type AssetId,
  type BattleFieldDef,
  DEFAULT_BATTLE_FIELD_ID,
  type ElementVec,
  findAssetRecord,
} from '@type-pal/content'
import { type AssetBase, AssetResolver, loadBattleBg, loadStandardPalette } from '@type-pal/reforge'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AddBattleFieldCommand,
  BattleFieldInUseError,
  type BattleFieldPatch,
  CopyBattleFieldCommand,
  DeleteBattleFieldCommand,
  nextBattleFieldId,
  UpdateBattleFieldCommand,
} from '../core/commands.js'
import type { EditSession } from '../core/edit-session.js'
import type { EditorAssetReader } from '../core/editor-asset-reader.js'
import type { EditorDerivedStatus } from '../core/editor-derived-contract.js'
import type { ProjectReferenceEdge, ProjectReferenceIndex } from '../core/project-reference.js'
import type { CurrentProjectReferenceIndexProvider } from '../core/project-reference-adapters.js'
import {
  DsButton,
  DsDraftNumberField,
  DsDraftTextInput,
  DsField,
  DsTag,
  DsTextInput,
} from './design-system/controls.js'
import {
  DsCatalogControls,
  DsCatalogRow,
  DsNumberFieldGrid,
  DsObjectHero,
  DsObjectWorkspace,
  DsReferenceList,
  DsReferencePanel,
  DsReferenceRow,
  DsWorkbenchSection,
} from './design-system/index.js'
import { ImageAssetPicker } from './ImageAssetPicker.js'

const ELEM_LABEL: Record<keyof ElementVec, string> = {
  wind: '风',
  thunder: '雷',
  water: '水',
  fire: '火',
  earth: '土',
}

const EMPTY_MAGIC_EFFECT: ElementVec = { wind: 0, thunder: 0, water: 0, fire: 0, earth: 0 }

function fieldTitle(field: BattleFieldDef): string {
  return field.name?.trim() || `战场 #${String(field.id).padStart(3, '0')}`
}

function FieldPreview(props: {
  assetBase: AssetBase
  assetCatalog: AssetCatalogV1
  background: AssetId | undefined
  pendingPath: string | undefined
  pendingBytes: ArrayBuffer | undefined
}) {
  const { assetBase, assetCatalog, background, pendingPath, pendingBytes } = props
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    const context = canvasRef.current?.getContext('2d')
    context?.clearRect(0, 0, 320, 200)
    setError('')
    if (!background) return

    // The chooser and full preview use the same editor catalog and pending file revision.
    const source = pendingBytes
      ? {
          ...assetBase.source,
          readBytes(path: string, signal?: AbortSignal): Promise<ArrayBuffer> {
            signal?.throwIfAborted()
            if (path === pendingPath) return Promise.resolve(pendingBytes.slice(0))
            return assetBase.source.readBytes(path, signal)
          },
        }
      : assetBase.source
    const previewBase: AssetBase = {
      source,
      assetResolver: new AssetResolver(
        assetBase.assetResolver.projectId,
        assetCatalog,
        assetBase.assetResolver.roles,
        source,
      ),
    }
    let alive = true
    void (async () => {
      try {
        const palette = await loadStandardPalette(assetBase)
        if (!alive) return
        const image = await loadBattleBg(previewBase, background, palette)
        if (!alive || !context) return
        context.imageSmoothingEnabled = false
        context.drawImage(image, 0, 0, 320, 200)
      } catch (cause) {
        if (!alive) return
        context?.clearRect(0, 0, 320, 200)
        setError(cause instanceof Error ? cause.message : String(cause))
      }
    })()
    return () => {
      alive = false
    }
  }, [assetBase, assetCatalog, background, pendingPath, pendingBytes])
  return (
    <div className="bf-preview-frame">
      <canvas ref={canvasRef} width={320} height={200} className="bf-tab-preview" />
      {!background ? (
        <div className="bf-preview-empty">黑底战场</div>
      ) : error ? (
        <div className="bf-preview-error">背景加载失败：{error}</div>
      ) : null}
    </div>
  )
}

export function BattleFieldTab(props: {
  battleFields: BattleFieldDef[]
  assetBase: AssetBase
  session: EditSession
  assetCatalog: AssetCatalogV1
  assetReader: EditorAssetReader
  onOpenImage?: (asset: AssetId) => void
  referenceIndex?: ProjectReferenceIndex
  referenceStatus: EditorDerivedStatus
  getCurrentReferenceIndex: CurrentProjectReferenceIndexProvider
  onOpenBattleFieldReference?: (reference: ProjectReferenceEdge) => void
  focusObjectId?: string
  onObjectFocus?: (id: string | undefined) => void
}) {
  const {
    battleFields,
    assetBase,
    session,
    assetCatalog,
    assetReader,
    onOpenImage,
    referenceIndex,
    referenceStatus,
    getCurrentReferenceIndex,
    onOpenBattleFieldReference,
    focusObjectId,
    onObjectFocus,
  } = props
  const sorted = useMemo(
    () => [...battleFields].sort((left, right) => left.id - right.id),
    [battleFields],
  )
  const [filter, setFilter] = useState('')
  const [selId, setSelId] = useState<number | undefined>(sorted[0]?.id)
  const [creating, setCreating] = useState(false)
  const [draftId, setDraftId] = useState('')
  const [draftName, setDraftName] = useState('')
  const [notice, setNotice] = useState<string>()
  const shown = useMemo(
    () =>
      sorted.filter(
        (field) =>
          !filter ||
          String(field.id).includes(filter) ||
          String(field.id).padStart(3, '0').includes(filter) ||
          (field.name ?? '').toLocaleLowerCase().includes(filter.toLocaleLowerCase()),
      ),
    [filter, sorted],
  )
  const field = sorted.find((candidate) => candidate.id === selId) ?? shown[0]
  const backgroundPath = field?.background
    ? findAssetRecord(assetCatalog, field.background)?.path
    : undefined
  const references = useMemo(
    () =>
      field
        ? (referenceIndex?.deletionImpact({
            kind: 'battle-field',
            id: String(field.id),
          }).blockers ?? [])
        : [],
    [field, referenceIndex],
  )
  const referenceReady = referenceStatus === 'current' && referenceIndex !== undefined
  const effectiveReferenceStatus =
    referenceStatus === 'current' && !referenceIndex ? 'failed' : referenceStatus
  const referencePanelState =
    effectiveReferenceStatus === 'current'
      ? references.length
        ? 'ready'
        : 'empty'
      : effectiveReferenceStatus === 'checking'
        ? 'loading'
        : effectiveReferenceStatus === 'stale'
          ? 'partial'
          : 'error'
  const hasDefault = battleFields.some((candidate) => candidate.id === DEFAULT_BATTLE_FIELD_ID)

  useEffect(() => {
    const parsed = focusObjectId === undefined ? undefined : Number(focusObjectId)
    if (parsed !== undefined && sorted.some((candidate) => candidate.id === parsed)) {
      setSelId(parsed)
      setCreating(false)
      setNotice(undefined)
    }
  }, [focusObjectId, sorted])

  useEffect(() => {
    if (creating || (selId !== undefined && sorted.some((candidate) => candidate.id === selId)))
      return
    const next = sorted[0]?.id
    setSelId(next)
    onObjectFocus?.(next === undefined ? undefined : String(next))
  }, [creating, onObjectFocus, selId, sorted])

  const selectField = (id: number): void => {
    setCreating(false)
    setNotice(undefined)
    setSelId(id)
    onObjectFocus?.(String(id))
  }
  const beginCreate = (): void => {
    setCreating(true)
    setDraftName('')
    try {
      setDraftId(String(nextBattleFieldId(sorted)))
      setNotice(undefined)
    } catch (error) {
      setDraftId('')
      setNotice(
        `${error instanceof Error ? error.message : String(error)}。请手动填写未使用的编号。`,
      )
    }
    onObjectFocus?.(undefined)
  }
  const create = (): void => {
    const id = Number(draftId)
    if (!draftId.trim() || !Number.isSafeInteger(id) || id < 0) {
      setNotice('编号必须是非负安全整数。')
      return
    }
    try {
      session.dispatch(
        new AddBattleFieldCommand({
          id,
          ...(draftName.trim() ? { name: draftName.trim() } : {}),
          screenWave: 0,
          magicEffect: { ...EMPTY_MAGIC_EFFECT },
        }),
      )
      selectField(id)
    } catch (error) {
      setNotice(error instanceof Error ? error.message : String(error))
    }
  }
  const patch = (value: BattleFieldPatch): void => {
    if (field) session.dispatch(new UpdateBattleFieldCommand(field.id, value))
  }
  const copy = (): void => {
    if (!field) return
    try {
      const id = nextBattleFieldId(sorted)
      session.dispatch(new CopyBattleFieldCommand(field.id, id))
      selectField(id)
    } catch (error) {
      setNotice(error instanceof Error ? error.message : String(error))
    }
  }
  const remove = (): void => {
    if (!field) return
    if (!referenceReady) {
      setNotice('正在刷新战场引用，暂不允许删除。')
      return
    }
    if (references.length) {
      setNotice(`仍有 ${references.length} 处引用，请先从右侧引用列表处理。`)
      return
    }
    if (!window.confirm(`删除“${fieldTitle(field)}”？此操作可以撤销。`)) return
    try {
      const changed = session.dispatch(
        new DeleteBattleFieldCommand(field.id, getCurrentReferenceIndex),
      )
      if (!changed) {
        setNotice('战场已变化，未执行删除。')
        return
      }
      setNotice(undefined)
    } catch (error) {
      if (error instanceof BattleFieldInUseError)
        setNotice(`仍有 ${error.references.length} 处引用，请先从右侧引用列表处理。`)
      else setNotice(error instanceof Error ? error.message : String(error))
    }
  }

  return (
    <>
      <div className="outliner outliner--split data-outliner bf-outliner">
        <DsCatalogControls
          title="战场"
          count={battleFields.length}
          unit="个"
          actions={[
            { id: 'create-battlefield', label: '新建战场', icon: 'add', onClick: beginCreate },
            {
              id: 'copy-battlefield',
              label: '复制当前战场',
              icon: 'copy',
              disabled: !field,
              onClick: copy,
            },
          ]}
          search={{
            'aria-label': '搜索战场',
            placeholder: '搜索编号或名称',
            value: filter,
            onChange: (event) => setFilter(event.target.value),
          }}
        />
        {!hasDefault ? (
          <DsButton variant="secondary" className="bf-default-warning" onClick={beginCreate}>
            缺少项目默认战场 #024
          </DsButton>
        ) : null}
        <div className="tree bf-catalog">
          {shown.map((candidate) => (
            <DsCatalogRow
              key={candidate.id}
              selected={!creating && field?.id === candidate.id}
              title={candidate.name || '未命名战场'}
              meta={`#${String(candidate.id).padStart(3, '0')}`}
              trailing={
                candidate.id === DEFAULT_BATTLE_FIELD_ID ? <DsTag tone="neutral">默认</DsTag> : null
              }
              onClick={() => selectField(candidate.id)}
            />
          ))}
          {!shown.length && !creating ? <div className="insp-empty">没有匹配的战场。</div> : null}
        </div>
      </div>

      <div className="canvas-wrap data-body bf-workbench">
        <DsObjectWorkspace
          as="main"
          label="战场工作区"
          className="bf-main"
          contentClassName="bf-editor-scroll"
          hero={
            <>
              {notice ? (
                <div className="bf-notice" role="alert">
                  {notice}
                </div>
              ) : null}
              {!creating && field ? (
                <DsObjectHero
                  eyebrow="战场"
                  title={fieldTitle(field)}
                  objectId={`#${String(field.id).padStart(3, '0')}`}
                  summary="负责战斗画面与环境参数；角色、敌人的站位仍由各自战斗数据管理。"
                  actions={
                    <DsButton
                      variant="danger"
                      icon="delete"
                      disabled={!referenceReady || references.length > 0}
                      title={
                        !referenceReady
                          ? '正在刷新战场引用，暂不允许删除'
                          : references.length
                            ? `仍有 ${references.length} 处引用`
                            : '删除战场'
                      }
                      onClick={remove}
                    >
                      删除战场
                    </DsButton>
                  }
                />
              ) : null}
            </>
          }
        >
          {creating ? (
            <section className="bf-create-card">
              <p className="eyebrow">新建战场</p>
              <h2>先确定稳定编号与名称</h2>
              <p>空项目建议保留 #024 作为项目默认战场。编号提交后不可修改，但可以撤销本次创建。</p>
              <div className="bf-create-grid">
                <DsField label="编号">
                  {({ id }) => (
                    <DsTextInput
                      id={id}
                      autoFocus
                      monospace
                      value={draftId}
                      onChange={(event) => setDraftId(event.target.value)}
                    />
                  )}
                </DsField>
                <DsField label="名称">
                  {({ id }) => (
                    <DsTextInput
                      id={id}
                      value={draftName}
                      placeholder="例如：林间空地"
                      onChange={(event) => setDraftName(event.target.value)}
                    />
                  )}
                </DsField>
              </div>
              <div className="bf-create-actions">
                <DsButton variant="primary" onClick={create}>
                  创建战场
                </DsButton>
                <DsButton
                  variant="secondary"
                  onClick={() => {
                    setCreating(false)
                    setNotice(undefined)
                  }}
                >
                  取消
                </DsButton>
              </div>
            </section>
          ) : field ? (
            <>
              <DsWorkbenchSection
                title="身份与背景"
                description="配置战场名称及战斗画面使用的背景图像。"
                contentClassName="bf-identity-card"
              >
                <div className="bf-preview-column">
                  <FieldPreview
                    assetBase={assetBase}
                    assetCatalog={assetCatalog}
                    background={field.background}
                    pendingPath={backgroundPath}
                    pendingBytes={
                      backgroundPath ? session.getState().assetBlobs[backgroundPath] : undefined
                    }
                  />
                </div>
                <div className="bf-card-fields">
                  <DsField label="名称">
                    {({ id }) => (
                      <DsDraftTextInput
                        id={id}
                        draftKey={`battlefield:${field.id}:name`}
                        syncToken={session.getHistoryVersion()}
                        value={field.name ?? ''}
                        placeholder="未命名战场"
                        onCommit={(value) => patch({ name: value || undefined })}
                      />
                    )}
                  </DsField>
                  <DsField label="背景图像" help="不配置背景时，运行时明确显示黑底。">
                    <ImageAssetPicker
                      value={field.background}
                      kind="battle-background"
                      catalog={assetCatalog}
                      reader={assetReader}
                      allowUnset
                      showThumbnail
                      ariaLabel={`战场 ${field.id} 背景`}
                      onOpenAsset={onOpenImage}
                      onChange={(background) => patch({ background })}
                    />
                  </DsField>
                </div>
              </DsWorkbenchSection>

              <div className="bf-card-grid">
                <DsWorkbenchSection
                  eyebrow="环境演出"
                  title="常驻波动"
                  description="控制战场画面的持续波动；0 表示关闭。"
                >
                  <DsDraftNumberField
                    label="强度"
                    monospace
                    draftKey={`battlefield:${field.id}:screenWave`}
                    syncToken={session.getHistoryVersion()}
                    value={field.screenWave}
                    onCommit={(value) => patch({ screenWave: value ?? 0 })}
                  />
                </DsWorkbenchSection>
                <DsWorkbenchSection
                  eyebrow="法术环境"
                  title="五灵修正"
                  description="负数削弱、正数增强；直接参与法术伤害修正。"
                >
                  <DsNumberFieldGrid className="bf-elements">
                    {(Object.keys(ELEM_LABEL) as (keyof ElementVec)[]).map((key) => (
                      <DsDraftNumberField
                        key={key}
                        label={ELEM_LABEL[key]}
                        monospace
                        min={-10}
                        max={10}
                        enforceRange={false}
                        draftKey={`battlefield:${field.id}:magicEffect.${key}`}
                        syncToken={session.getHistoryVersion()}
                        value={field.magicEffect[key]}
                        onCommit={(value) =>
                          patch({
                            magicEffect: {
                              ...field.magicEffect,
                              [key]: value ?? 0,
                            },
                          })
                        }
                      />
                    ))}
                  </DsNumberFieldGrid>
                </DsWorkbenchSection>
              </div>
            </>
          ) : (
            <section className="bf-empty-state">
              <span aria-hidden="true">🏞️</span>
              <h2>还没有战场</h2>
              <p>创建第一项会同时登记 content/battle-fields.json，并预填项目默认编号 #024。</p>
              <DsButton variant="primary" onClick={beginCreate}>
                创建第一个战场
              </DsButton>
            </section>
          )}
        </DsObjectWorkspace>
      </div>

      <aside className="inspector bf-reference-panel">
        <header>
          <p className="eyebrow">引用</p>
          <h3>{field ? fieldTitle(field) : '选择一个战场'}</h3>
        </header>
        {field ? (
          <DsReferencePanel
            state={referencePanelState}
            count={
              referenceReady ? { kind: 'exact', value: references.length } : { kind: 'unknown' }
            }
            impact={{
              kind: 'blocking',
              description: referenceReady
                ? references.length
                  ? '删除会被任意引用阻断；先跳转处理，再回到这里删除。'
                  : '当前战场可以安全删除。'
                : '引用结果尚非当前版本；刷新完成前删除已禁用。',
            }}
          >
            {references.length ? (
              <DsReferenceList>
                {references.map((reference) => (
                  <DsReferenceRow
                    key={reference.id}
                    title={reference.source.label}
                    path={reference.where}
                    labels={[
                      {
                        label:
                          reference.relation.kind === 'battle-field-use' &&
                          reference.relation.use === 'project-default'
                            ? '系统默认'
                            : reference.relation.kind === 'battle-field-use' &&
                                reference.relation.use === 'scene-default'
                              ? '场景默认'
                              : reference.relation.kind === 'battle-field-use' &&
                                  reference.relation.use === 'hostile'
                                ? '敌对实体'
                                : '剧情开战',
                      },
                    ]}
                    action={
                      reference.locator.kind !== 'unavailable' && onOpenBattleFieldReference
                        ? {
                            label: '打开',
                            onActivate: () => onOpenBattleFieldReference(reference),
                          }
                        : undefined
                    }
                    status={
                      reference.locator.kind !== 'unavailable' && onOpenBattleFieldReference
                        ? undefined
                        : {
                            label: '暂不可定位',
                            reason:
                              reference.locator.kind === 'unavailable'
                                ? reference.locator.reason
                                : '当前没有可编辑的精确位置。',
                            tone: 'warning',
                          }
                    }
                  />
                ))}
              </DsReferenceList>
            ) : null}
          </DsReferencePanel>
        ) : (
          <div className="insp-empty">选择一个战场查看引用。</div>
        )}
      </aside>
    </>
  )
}
