import type { ActorDef, EntityDef, SceneDef, WalkSpeed } from '@type-pal/content'
import type { ScriptReferenceCatalog } from '../core/script-reference-catalog.js'
import { ActorConditionCommandFields } from './actor-condition-command-fields.js'
import type { CommandFormCommand } from './command-form-contract.js'
import { EntitySel, JsonForm, Num, Row, Sel } from './command-form-controls.js'
import {
  DsActionGroup,
  DsButton,
  DsIconButton,
  DsReorderCollection,
  type DsReorderIntent,
  DsReorderItem,
  DsReorderMoveButton,
  DsRepeatRow,
  DsSelect,
  reorderDsItems,
  useDsReorderKeys,
} from './design-system/index.js'

const SPEEDS: WalkSpeed[] = ['slow', 'normal', 'fast', 'run']

type ActorCommandKind =
  | 'applyActorCondition'
  | 'clearActorCondition'
  | 'setParty'
  | 'mountParty'
  | 'ride'

type ActorCommand = Extract<CommandFormCommand, { kind: ActorCommandKind }>

export interface ActorCommandFormProps {
  command: ActorCommand
  scene: SceneDef
  actors?: Record<string, ActorDef>
  entityLabel?: (entity: EntityDef) => string
  references: ScriptReferenceCatalog
  showRawJson: boolean
  reorderScopeKey: string
  onChange: (next: CommandFormCommand) => void
}

/** Owns actor condition, party composition and party mount command forms. */
export function ActorCommandForm(props: ActorCommandFormProps) {
  const { command: cmd, scene, actors, references, showRawJson, reorderScopeKey, onChange } = props
  const partyMemberReorderKeys = useDsReorderKeys(cmd.kind === 'setParty' ? cmd.members : [])

  switch (cmd.kind) {
    case 'applyActorCondition':
    case 'clearActorCondition':
      return (
        <ActorConditionCommandFields
          command={cmd}
          actors={actors}
          references={references}
          onChange={onChange}
        />
      )
    case 'setParty': {
      const battlers = actors ? Object.values(actors).filter((a) => a.battler) : []
      if (!battlers.length) break // 无角色表 → 走底部 JSON 兜底
      const members = cmd.members
      const selectedMembers = new Set(members)
      const battlersNotInParty = battlers.filter((actor) => !selectedMembers.has(actor.id))
      const canRemoveMember = members.length > 1
      const setMembers = (next: string[]): void => onChange({ ...cmd, members: next })
      const reorderMembers = (intent: DsReorderIntent): boolean => {
        const next = reorderDsItems(members, intent)
        if (next === members) return false
        partyMemberReorderKeys.move(intent)
        setMembers([...next])
        return true
      }
      return (
        <>
          <DsReorderCollection
            adoptionId="story/set-party-members"
            scopeKey={`${reorderScopeKey}:party-members`}
            entries={members.map((id, index) => ({
              key: partyMemberReorderKeys.keys[index]!,
              label: references.label('actor', id),
            }))}
            revision={cmd}
            onReorder={reorderMembers}
          >
            <div className="cf-party-row-list">
              {members.map((id, i) => {
                const memberKey = partyMemberReorderKeys.keys[i]!
                const memberName = references.label('actor', id)
                return (
                  <DsReorderItem itemKey={memberKey} key={memberKey}>
                    <DsRepeatRow density="compact" className="cf-party-row">
                      <span className="cf-label">{i === 0 ? '队长' : `队员 ${i}`}</span>
                      <DsSelect
                        aria-label={i === 0 ? '队长' : `队员 ${i}`}
                        value={id}
                        options={battlers.map((actor) => ({
                          value: actor.id,
                          label: references.label('actor', actor.id),
                          disabled: actor.id !== id && selectedMembers.has(actor.id),
                        }))}
                        onValueChange={(actorId) =>
                          setMembers(members.map((member, j) => (j === i ? actorId : member)))
                        }
                      />
                      <DsActionGroup density="compact" className="cf-party-row-actions">
                        <DsReorderMoveButton itemKey={memberKey} direction="backward" />
                        <DsReorderMoveButton itemKey={memberKey} direction="forward" />
                        <DsIconButton
                          variant="danger"
                          icon="delete"
                          label={`从队伍移出：${memberName}`}
                          disabled={!canRemoveMember}
                          title={canRemoveMember ? undefined : '队伍至少需要一名队员'}
                          onClick={() => setMembers(members.filter((_, j) => j !== i))}
                        />
                      </DsActionGroup>
                    </DsRepeatRow>
                  </DsReorderItem>
                )
              })}
            </div>
          </DsReorderCollection>
          <Row label="">
            <DsButton
              data-ds-add-picker-deferred="story/set-party-members-append-default"
              size="compact"
              variant="secondary"
              icon="add"
              disabled={battlersNotInParty.length === 0}
              title={battlersNotInParty.length ? undefined : '所有可用角色都已入队'}
              onClick={() => {
                const nextMember = battlersNotInParty[0]
                if (nextMember) setMembers([...members, nextMember.id])
              }}
            >
              添加队员
            </DsButton>
            <span className="ds-supporting-copy">顺序=站位;落选进 reserve 不丢状态</span>
          </Row>
        </>
      )
    }
    case 'mountParty':
      return (
        <>
          <Row label="载具实体">
            <EntitySel
              value={cmd.entity}
              scene={scene}
              entityLabel={props.entityLabel}
              onChange={(entity) => onChange({ ...cmd, entity })}
            />
          </Row>
          <Row label="偏移 dx/dy">
            <Num value={cmd.dx ?? 0} onChange={(dx) => onChange({ ...cmd, dx: dx || undefined })} />
            <Num value={cmd.dy ?? 0} onChange={(dy) => onChange({ ...cmd, dy: dy || undefined })} />
          </Row>
        </>
      )
    case 'ride':
      return (
        <>
          <Row label="载具实体">
            <EntitySel
              value={cmd.entity}
              scene={scene}
              entityLabel={props.entityLabel}
              onChange={(entity) => onChange({ ...cmd, entity })}
            />
          </Row>
          <Row label="col / row">
            <Num
              value={cmd.to.col}
              onChange={(col) => onChange({ ...cmd, to: { ...cmd.to, col } })}
            />
            <Num
              value={cmd.to.row}
              onChange={(row) => onChange({ ...cmd, to: { ...cmd.to, row } })}
            />
          </Row>
          <Row label="速度">
            <Sel
              value={cmd.speed}
              options={SPEEDS}
              onChange={(value) => {
                const speed = SPEEDS.find((choice) => choice === value)
                if (speed) onChange({ ...cmd, speed })
              }}
            />
          </Row>
        </>
      )
  }

  return showRawJson ? (
    <JsonForm cmd={cmd} onChange={onChange} />
  ) : (
    <p className="hint">此指令请使用新版结构化属性表单编辑。</p>
  )
}
