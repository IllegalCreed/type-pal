import type {
  AssetCatalogV1,
  AuthorDialogueCue,
  DialogueIdentity,
  DialogueRow,
  Locale,
} from '@type-pal/content'
import { type ActorDef, lookupText, resolveDialogueRowText } from '@type-pal/content'
import type { EditorAssetReader } from '../core/editor-asset-reader.js'
import type { AuthorFormCommand } from './command-form-contract.js'
import { Num, Row, Sel, Txt } from './command-form-controls.js'
import {
  DsActionGroup,
  DsButton,
  DsCheckbox,
  DsDraftNumberField,
  DsIconButton,
  DsReorderCollection,
  type DsReorderIntent,
  DsReorderItem,
  DsReorderMoveButton,
  DsRepeatRow,
  DsSelect,
  DsTextArea,
  DsTextField,
  reorderDsItems,
  sameDsSerializableValue,
  useDsReorderKeys,
} from './design-system/index.js'
import { ImageAssetPicker } from './ImageAssetPicker.js'

type DialogueCommand = AuthorFormCommand<'dialogue'>

interface DialogueCommandFormProps {
  command: DialogueCommand
  locale: Locale
  assetCatalog: AssetCatalogV1
  assetReader: EditorAssetReader
  actors?: Record<string, ActorDef>
  onOpenImage?: (id: string) => void
  reorderScopeKey: string
  onChange: (next: DialogueCommand) => void
}

/** Edits authored cue fields. Each caller controls when its draft becomes a project edit. */
export function DialogueCommandForm(props: DialogueCommandFormProps) {
  const {
    command,
    locale,
    assetCatalog,
    assetReader,
    actors,
    onOpenImage,
    reorderScopeKey,
    onChange,
  } = props
  const { cue } = command
  const { identity } = cue
  const dialogueRowReorderKeys = useDsReorderKeys(cue.rows)
  const actor =
    identity.kind === 'actor' && actors && Object.hasOwn(actors, identity.actor)
      ? actors[identity.actor]
      : undefined
  const actorPortrait = identity.kind === 'actor' ? identity.portrait : undefined
  const unboundPortrait = identity.kind === 'unbound' ? identity.portrait : undefined
  const firstPortrait =
    identity.kind === 'unbound'
      ? Object.entries(assetCatalog.assets).find(([, asset]) => asset.kind === 'portrait')?.[0]
      : undefined
  const setCue = (patch: Partial<AuthorDialogueCue>): void =>
    onChange({ ...command, cue: { ...cue, ...patch } })
  const setUnboundIdentity = (next: Extract<DialogueIdentity, { kind: 'unbound' }>): void =>
    setCue({ identity: next.speaker || next.portrait ? next : { kind: 'narration' } })
  const replaceRow = (index: number, replacement: DialogueRow): void =>
    setCue({
      rows: cue.rows.map((row, rowIndex) => (rowIndex === index ? replacement : row)),
    })
  const reorderRows = (intent: DsReorderIntent): boolean => {
    const rows = reorderDsItems(cue.rows, intent, 'insert', sameDsSerializableValue)
    if (rows === cue.rows) return false
    dialogueRowReorderKeys.move(intent)
    setCue({ rows: [...rows] })
    return true
  }

  return (
    <>
      <Row label="身份">
        <Sel
          value={identity.kind}
          options={['narration', 'actor', 'unbound'] as const}
          labels={['旁白 / 无人物', '预制人物', '未绑定称谓 / 旧内容']}
          onChange={(kind) => {
            const next: DialogueIdentity =
              kind === 'narration'
                ? { kind: 'narration' }
                : kind === 'actor'
                  ? {
                      kind: 'actor',
                      actor: Object.keys(actors ?? {})[0] ?? '',
                    }
                  : { kind: 'unbound', speaker: '(说话人)' }
            if (next.kind === 'actor' && !next.actor) return
            setCue({ identity: next })
          }}
        />
      </Row>
      {identity.kind === 'actor' ? (
        <>
          <Row label="人物">
            <DsSelect
              size="compact"
              value={identity.actor}
              options={Object.values(actors ?? {}).map((actor) => ({
                value: actor.id,
                label: `${lookupText(actor.name, locale)} (${actor.id})`,
              }))}
              onValueChange={(actor) =>
                setCue({
                  identity: {
                    kind: 'actor',
                    actor,
                    ...(identity.speakerOverride
                      ? { speakerOverride: identity.speakerOverride }
                      : {}),
                  },
                })
              }
            />
          </Row>
          <Row label="显示称谓">
            <Txt
              value={identity.speakerOverride ? lookupText(identity.speakerOverride, locale) : ''}
              onChange={(speakerOverride) =>
                setCue({ identity: { ...identity, speakerOverride: speakerOverride || undefined } })
              }
              placeholder={actor ? lookupText(actor.name, locale) : '(使用人物姓名)'}
            />
          </Row>
        </>
      ) : identity.kind === 'unbound' ? (
        <Row label="说话人">
          <Txt
            value={identity.speaker ? lookupText(identity.speaker, locale) : ''}
            onChange={(speaker) =>
              setUnboundIdentity({ ...identity, speaker: speaker || undefined })
            }
            placeholder="(可只用立绘)"
          />
        </Row>
      ) : null}
      <DsReorderCollection
        adoptionId="story/dialogue-cue-rows"
        scopeKey={`${reorderScopeKey}:dialogue-rows`}
        entries={cue.rows.map((_row, index) => ({
          key: dialogueRowReorderKeys.keys[index]!,
          label: `对话第 ${index + 1} 行`,
        }))}
        revision={command}
        onReorder={reorderRows}
      >
        <div className="cf-dialog-row-list">
          {cue.rows.map((row, index) => {
            const rowKey = dialogueRowReorderKeys.keys[index]!
            const deleteDisabled = cue.rows.length === 1
            const deleteReasonId = `dialogue-row-${index + 1}-delete-reason`
            return (
              <DsReorderItem itemKey={rowKey} key={rowKey}>
                <DsRepeatRow density="compact" className="cf-dialog-row">
                  {'text' in row ? (
                    <Row label={`第 ${index + 1} 行`}>
                      <DsTextArea
                        value={lookupText(row.text, locale)}
                        onChange={(event) =>
                          replaceRow(index, { ...row, text: event.target.value })
                        }
                        spellCheck={false}
                      />
                    </Row>
                  ) : (
                    <div className="acquisition-dialogue-reward">
                      <p>{resolveDialogueRowText(row, locale)}</p>
                      {row.reward.kind === 'item' ? (
                        <DsTextField
                          label="奖励物品名称"
                          value={lookupText(row.reward.itemName, locale)}
                          onChange={(event) => {
                            if (row.reward.kind === 'item')
                              replaceRow(index, {
                                ...row,
                                reward: { ...row.reward, itemName: event.target.value },
                              })
                          }}
                        />
                      ) : null}
                      <DsDraftNumberField
                        label={row.reward.kind === 'item' ? '提示数量' : '提示金额'}
                        aria-label={`对话第 ${index + 1} 行${row.reward.kind === 'item' ? '提示数量' : '提示金额'}`}
                        name={`dialogue-reward-${index + 1}-amount`}
                        autoComplete="off"
                        draftKey={`${reorderScopeKey}:${rowKey}:reward-amount`}
                        syncToken={JSON.stringify(command)}
                        min={1}
                        max={Number.MAX_SAFE_INTEGER}
                        step={1}
                        integer
                        enforceRange
                        value={row.reward.kind === 'item' ? row.reward.count : row.reward.amount}
                        onCommit={(amount) =>
                          amount === undefined
                            ? false
                            : replaceRow(index, {
                                ...row,
                                reward:
                                  row.reward.kind === 'item'
                                    ? { ...row.reward, count: amount }
                                    : { ...row.reward, amount },
                              })
                        }
                      />
                    </div>
                  )}
                  <div className="cf-dialog-row-footer">
                    <fieldset className="cf-dialog-row-speed">
                      <legend className="ds-visually-hidden">对话第 {index + 1} 行打字速度</legend>
                      <DsCheckbox
                        label="自定速度"
                        checked={row.speed !== undefined}
                        onChange={(event) =>
                          replaceRow(index, {
                            ...row,
                            speed: event.target.checked ? 24 : undefined,
                          })
                        }
                      />
                      {row.speed !== undefined ? (
                        <Num
                          value={row.speed}
                          onChange={(speed) => replaceRow(index, { ...row, speed })}
                          step={8}
                          aria-label={`对话第 ${index + 1} 行每字间隔（毫秒）`}
                          name={`dialogue-row-${index + 1}-character-delay-ms`}
                          autoComplete="off"
                          className="cf-dialog-row-speed-input"
                        />
                      ) : null}
                      {row.speed !== undefined ? (
                        <span className="cf-dialog-row-speed-unit">毫秒/字</span>
                      ) : null}
                    </fieldset>
                    <div className="cf-dialog-row-action-slot">
                      {deleteDisabled ? (
                        <span id={deleteReasonId} className="cf-dialog-row-action-reason">
                          至少保留 1 行对话
                        </span>
                      ) : null}
                      <DsActionGroup density="compact" className="cf-dialog-row-actions">
                        <DsReorderMoveButton itemKey={rowKey} direction="backward" />
                        <DsReorderMoveButton itemKey={rowKey} direction="forward" />
                        <DsIconButton
                          variant="danger"
                          icon="delete"
                          label={`删除对话第 ${index + 1} 行`}
                          aria-describedby={deleteDisabled ? deleteReasonId : undefined}
                          disabled={deleteDisabled}
                          onClick={() =>
                            setCue({
                              rows: cue.rows.filter((_row, rowIndex) => rowIndex !== index),
                            })
                          }
                        />
                      </DsActionGroup>
                    </div>
                  </div>
                </DsRepeatRow>
              </DsReorderItem>
            )
          })}
        </div>
      </DsReorderCollection>
      <DsButton
        size="compact"
        variant="secondary"
        icon="add"
        title="添加一行"
        onClick={() => setCue({ rows: [...cue.rows, { text: '(新一行)' }] })}
      >
        添加一行
      </DsButton>
      <Row label="位置">
        <Sel
          value={cue.slot ?? 'bottom'}
          options={['bottom', 'top', 'narration', 'center'] as const}
          labels={['下方', '上方', '横向卷轴', '中央']}
          onChange={(slot) => setCue({ slot: slot === 'bottom' ? undefined : slot })}
        />
      </Row>
      <Row label="自动推进">
        <DsCheckbox
          size="compact"
          label="启用"
          checked={cue.autoAdvance !== undefined}
          onChange={(event) => setCue({ autoAdvance: event.target.checked ? 0 : undefined })}
        />
        {cue.autoAdvance !== undefined ? (
          <Num
            value={cue.autoAdvance}
            onChange={(autoAdvance) => setCue({ autoAdvance })}
            step={40}
          />
        ) : null}
      </Row>
      <Row label="光标">
        <Sel
          value={`${cue.cursorFrame ?? 0}`}
          options={['0', '1', '2'] as const}
          labels={['默认', '样式 1', '样式 2']}
          onChange={(value) =>
            setCue({ cursorFrame: value === '0' ? undefined : value === '1' ? 1 : 2 })
          }
        />
      </Row>
      {identity.kind === 'actor' ? (
        <Row label="人物立绘">
          <DsCheckbox
            size="compact"
            label="启用"
            checked={identity.portrait !== undefined}
            disabled={!actor?.portraits?.default}
            onChange={(event) =>
              setCue({
                identity: {
                  ...identity,
                  portrait: event.target.checked
                    ? { kind: 'default', side: 'right' as const }
                    : undefined,
                },
              })
            }
          />
          {actorPortrait ? (
            <>
              <DsSelect
                size="compact"
                value={
                  actorPortrait.kind === 'default'
                    ? 'default'
                    : `expression:${actorPortrait.expression}`
                }
                options={[
                  { value: 'default', label: '主立绘' },
                  ...Object.keys(actor?.portraits?.expressions ?? {}).map((expression) => ({
                    value: `expression:${expression}`,
                    label: expression,
                  })),
                ]}
                onValueChange={(value) => {
                  setCue({
                    identity: {
                      ...identity,
                      portrait:
                        value === 'default'
                          ? { kind: 'default', side: actorPortrait.side }
                          : {
                              kind: 'expression',
                              expression: value.slice('expression:'.length),
                              side: actorPortrait.side,
                            },
                    },
                  })
                }}
              />
              <Sel
                value={actorPortrait.side}
                options={['left', 'right'] as const}
                labels={['左', '右']}
                onChange={(side) =>
                  setCue({ identity: { ...identity, portrait: { ...actorPortrait, side } } })
                }
              />
            </>
          ) : null}
        </Row>
      ) : identity.kind === 'unbound' ? (
        <Row label="立绘">
          <DsCheckbox
            size="compact"
            label="启用"
            checked={unboundPortrait !== undefined}
            disabled={!unboundPortrait && !firstPortrait}
            onChange={(event) =>
              setUnboundIdentity({
                ...identity,
                portrait:
                  event.target.checked && firstPortrait
                    ? { asset: firstPortrait, side: 'right' }
                    : undefined,
              })
            }
          />
          {unboundPortrait ? (
            <>
              <ImageAssetPicker
                value={unboundPortrait.asset}
                kind="portrait"
                catalog={assetCatalog}
                reader={assetReader}
                showThumbnail={false}
                ariaLabel="对话立绘"
                onOpenAsset={onOpenImage}
                onChange={(asset) => {
                  if (asset)
                    setCue({ identity: { ...identity, portrait: { ...unboundPortrait, asset } } })
                }}
              />
              <Sel
                value={unboundPortrait.side}
                options={['left', 'right'] as const}
                labels={['左', '右']}
                onChange={(side) =>
                  setCue({ identity: { ...identity, portrait: { ...unboundPortrait, side } } })
                }
              />
            </>
          ) : null}
        </Row>
      ) : null}
    </>
  )
}
