import type { ActorDef } from '@type-pal/content'
import type { ScriptReferenceCatalog } from '../core/script-reference-catalog.js'
import { ActorConditionCommandFields } from './actor-condition-command-fields.js'
import type { AuthorFormCommand } from './command-form-contract.js'
import { Row } from './command-form-controls.js'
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

interface ActorCommandFormProps {
  command: AuthorFormCommand<'actor'>
  actors?: Record<string, ActorDef>
  references: ScriptReferenceCatalog
  reorderScopeKey: string
  onChange: (next: AuthorFormCommand<'actor'>) => void
}

/** Owns actor condition, party composition command forms. */
export function ActorCommandForm(props: ActorCommandFormProps) {
  const { command: cmd, actors, references, reorderScopeKey, onChange } = props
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
      if (!battlers.length) return <p className="hint">此指令请使用新版结构化属性表单编辑。</p>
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
  }
}
