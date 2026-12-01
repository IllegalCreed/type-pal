import {
  ACTOR_STATUS_DEFINITIONS,
  type ActorConditionCommand,
  type ActorDef,
  CARRIED_STATUS_TURN_RANGE,
  CARRYABLE_STATUS_IDS,
  isCarryableStatusId,
} from '@type-pal/content'
import type { ScriptReferenceCatalog } from '../core/script-reference-catalog.js'
import { Row } from './command-form-controls.js'
import { DsNumberInput, DsSelect } from './design-system/index.js'

const statusOptions = CARRYABLE_STATUS_IDS.map((status) => ({
  value: status,
  label: ACTOR_STATUS_DEFINITIONS[status].label,
  description: ACTOR_STATUS_DEFINITIONS[status].description,
}))

export function ActorConditionCommandFields({
  command,
  actors,
  references,
  onChange,
}: {
  command: ActorConditionCommand
  actors?: Record<string, ActorDef>
  references: ScriptReferenceCatalog
  onChange: (next: ActorConditionCommand) => void
}) {
  const condition = command.condition
  const applying = command.kind === 'applyActorCondition'
  const appliedStatus =
    command.kind === 'applyActorCondition' && command.condition.kind === 'status'
      ? command.condition
      : undefined
  const actorChoices = references.choices('actor')
  const actorOptions = actorChoices
    .filter(({ id }) => actors?.[id]?.battler)
    .map(({ id, name }) => ({ value: id, label: `${name}（${id}）`, disabled: false }))
  if (!actorOptions.some(({ value }) => value === command.actor)) {
    // Keep the stored ID visible so the author can repair an invalid target.
    const current = actorChoices.find(({ id }) => id === command.actor)
    actorOptions.unshift({
      value: command.actor,
      label: current
        ? `${current.name}（${command.actor}，不可参战）`
        : `${command.actor}（角色不存在）`,
      disabled: true,
    })
  }
  const poisonChoices = references.choices('poison')

  function changeKind(kind: string) {
    switch (kind) {
      case 'poison': {
        const poisonId = Number(poisonChoices[0]?.id)
        if (Number.isSafeInteger(poisonId) && poisonId > 0)
          onChange({ ...command, condition: { kind, poisonId } })
        break
      }
      case 'status':
        onChange(
          command.kind === 'applyActorCondition'
            ? { ...command, condition: { kind, status: 'protect', turns: 7 } }
            : { ...command, condition: { kind, status: 'protect' } },
        )
        break
      case 'poisonResistance':
        onChange(
          command.kind === 'applyActorCondition'
            ? { ...command, condition: { kind, amount: 1 } }
            : { ...command, condition: { kind } },
        )
        break
    }
  }

  return (
    <>
      <Row label="目标角色">
        <DsSelect
          size="compact"
          searchable
          value={command.actor}
          options={actorOptions}
          onValueChange={(actor) => onChange({ ...command, actor })}
        />
      </Row>
      <Row label={applying ? '当前状态' : '清除状态'}>
        <DsSelect
          size="compact"
          value={condition.kind}
          options={[
            {
              value: 'poison',
              label: applying ? '中毒' : '指定毒',
              disabled: !poisonChoices.length,
            },
            { value: 'status', label: applying ? '定时增益或减益' : '指定定时增益或减益' },
            { value: 'poisonResistance', label: applying ? '临时毒抗' : '全部临时毒抗' },
          ]}
          onValueChange={changeKind}
        />
      </Row>
      {condition.kind === 'poison' && (
        <Row label="毒种">
          <DsSelect
            size="compact"
            searchable
            value={String(condition.poisonId)}
            options={[
              ...(!references.has('poison', String(condition.poisonId))
                ? [
                    {
                      value: String(condition.poisonId),
                      label: references.label('poison', String(condition.poisonId)),
                    },
                  ]
                : []),
              ...poisonChoices.map(({ id, name }) => ({ value: id, label: name, description: id })),
            ]}
            onValueChange={(poisonId) =>
              onChange({ ...command, condition: { kind: 'poison', poisonId: Number(poisonId) } })
            }
          />
        </Row>
      )}
      {condition.kind === 'status' && (
        <Row label="状态">
          <DsSelect
            size="compact"
            value={condition.status}
            options={statusOptions}
            onValueChange={(status) => {
              if (!isCarryableStatusId(status)) return
              if (command.kind === 'clearActorCondition')
                onChange({ ...command, condition: { kind: 'status', status } })
              else if (appliedStatus)
                onChange({ ...command, condition: { ...appliedStatus, status } })
            }}
          />
        </Row>
      )}
      {command.kind === 'applyActorCondition' && appliedStatus && (
        <Row label="持续回合">
          <DsNumberInput
            size="compact"
            min={CARRIED_STATUS_TURN_RANGE.min}
            max={CARRIED_STATUS_TURN_RANGE.max}
            step={1}
            value={appliedStatus.turns}
            onChange={(event) => {
              const turns = Math.max(
                CARRIED_STATUS_TURN_RANGE.min,
                Math.min(CARRIED_STATUS_TURN_RANGE.max, Math.floor(Number(event.target.value))),
              )
              onChange({ ...command, condition: { ...appliedStatus, turns } })
            }}
          />
        </Row>
      )}
      {command.kind === 'applyActorCondition' && command.condition.kind === 'poisonResistance' && (
        <Row label="毒抗加值">
          <DsNumberInput
            size="compact"
            min={1}
            max={Number.MAX_SAFE_INTEGER}
            step={1}
            value={command.condition.amount}
            onChange={(event) => {
              const amount = Math.floor(Number(event.target.value))
              if (!Number.isSafeInteger(amount)) return
              onChange({
                ...command,
                condition: { kind: 'poisonResistance', amount: Math.max(1, amount) },
              })
            }}
          />
        </Row>
      )}
      <p className="ds-supporting-copy">
        {applying
          ? '目标必须已由入口或前面的“调整队伍成员”实例化。选择“中毒”时保证命中，不再进行毒抗随机判定；状态在大世界中不自行衰减。'
          : '只清除选择的当前状态；清除临时毒抗会移除该角色的全部临时毒抗加值。'}
      </p>
    </>
  )
}
