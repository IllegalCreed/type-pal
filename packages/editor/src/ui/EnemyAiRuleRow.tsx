import type {
  AiAction,
  AiCond,
  AiRule,
  AiTarget,
  EnemyDef,
  Locale,
  SkillData,
} from '@type-pal/content'
import { lookupText } from '@type-pal/content'
import { DsCheckbox, DsDraftNumberInput, DsIconButton, DsSelect } from './design-system/controls.js'
import { DsActionGroup, DsRepeatRow } from './design-system/index.js'
import { DsReorderMoveButton } from './design-system/reorder.js'

const CONDITION_OPTIONS = [
  { value: 'always', label: '恒真(兜底)' },
  { value: 'hpBelow', label: 'HP 低于 %' },
  { value: 'hpAbove', label: 'HP 高于 %' },
  { value: 'turnGte', label: '回合 ≥' },
  { value: 'chance', label: '概率 %' },
  { value: 'aloneAlive', label: '仅剩自己' },
  { value: 'firstOfKind', label: '同种首只' },
  { value: 'complex', label: '复杂(JSON)', disabled: true },
] as const

type ConditionChoice = (typeof CONDITION_OPTIONS)[number]['value']

function conditionChoice(condition: AiCond | undefined): ConditionChoice {
  if (!condition) return 'always'
  switch (condition.kind) {
    case 'hpBelow':
    case 'hpAbove':
    case 'chance':
    case 'aloneAlive':
    case 'firstOfKind':
      return condition.kind
    case 'turn':
      return condition.op === '>=' ? 'turnGte' : 'complex'
    default:
      return 'complex'
  }
}
function conditionValue(condition: AiCond | undefined): number | undefined {
  if (
    condition?.kind === 'hpBelow' ||
    condition?.kind === 'hpAbove' ||
    condition?.kind === 'chance'
  )
    return condition.percent
  if (condition?.kind === 'turn') return condition.value
  return undefined
}

function makeCondition(
  kind: Exclude<ConditionChoice, 'complex'>,
  value?: number,
): AiCond | undefined {
  switch (kind) {
    case 'always':
      return undefined
    case 'hpBelow':
      return { kind: 'hpBelow', percent: value ?? 30 }
    case 'hpAbove':
      return { kind: 'hpAbove', percent: value ?? 50 }
    case 'turnGte':
      return { kind: 'turn', op: '>=', value: value ?? 2 }
    case 'chance':
      return { kind: 'chance', percent: value ?? 50 }
    case 'aloneAlive':
      return { kind: 'aloneAlive' }
    case 'firstOfKind':
      return { kind: 'firstOfKind' }
  }
}

function canUseConditionValue(kind: ConditionChoice, value: number): boolean {
  return kind === 'turnGte'
    ? Number.isInteger(value) && value >= 0
    : Number.isFinite(value) && value >= 0 && value <= 100
}

const ACTION_OPTIONS = [
  { value: 'attack', label: '普攻' },
  { value: 'cast', label: '施法' },
  { value: 'summon', label: '召唤' },
  { value: 'transform', label: '变身' },
  { value: 'divide', label: '分裂' },
  { value: 'flee', label: '逃跑' },
  { value: 'pass', label: '不动' },
] as const satisfies readonly { value: AiAction['kind']; label: string }[]

const TARGET_OPTIONS: { value: AiTarget; label: string }[] = [
  { value: 'random', label: '随机(原版)' },
  { value: 'lowestHp', label: '集火残血' },
  { value: 'highestHp', label: '打高血' },
  { value: 'lowestMp', label: '打低蓝' },
  { value: 'strongest', label: '打高攻' },
]

function defaultAction(
  kind: AiAction['kind'],
  skillId?: string,
  enemyId?: string,
): AiAction | undefined {
  switch (kind) {
    case 'attack':
    case 'flee':
    case 'pass':
      return { kind }
    case 'cast':
      return skillId === undefined ? undefined : { kind, skillId }
    case 'transform':
      return enemyId === undefined ? undefined : { kind, enemyId }
    case 'summon':
      return { kind, count: 1 }
    case 'divide':
      return { kind, copies: 1 }
  }
}

export function EnemyAiRuleRow(props: {
  rule: AiRule
  draftScope: string
  syncToken: number
  enemies: readonly Pick<EnemyDef, 'id' | 'name'>[]
  skills: readonly Pick<SkillData, 'id' | 'name'>[]
  locale: Locale
  reorderKey: string
  onChange: (rule: AiRule) => void
  onDelete: () => void
}) {
  const { rule, draftScope, syncToken, enemies, skills, locale, reorderKey, onChange, onDelete } =
    props
  const condition = conditionChoice(rule.when)
  const number = conditionValue(rule.when)
  const action = rule.do
  const setAction = (next: AiAction): void => onChange({ ...rule, do: next })
  return (
    <DsRepeatRow density="compact" className="rule-row">
      <span className="rr-at">
        <DsSelect
          aria-label="触发时机"
          value={rule.at}
          options={[
            { value: 'act', label: '行动' },
            { value: 'turnStart', label: '轮起手' },
          ]}
          onValueChange={(at) => {
            if (at === 'act' || at === 'turnStart') onChange({ ...rule, at })
          }}
        />
      </span>
      <span className="rr-cond">
        <DsSelect
          aria-label="触发条件"
          value={condition}
          disabled={condition === 'complex'}
          options={CONDITION_OPTIONS}
          onValueChange={(choice) => {
            const next = CONDITION_OPTIONS.find((option) => option.value === choice)?.value
            if (!next || next === 'complex') return
            const inherited =
              number !== undefined && canUseConditionValue(next, number) ? number : undefined
            onChange({ ...rule, when: makeCondition(next, inherited) })
          }}
        />
      </span>
      {condition === 'hpBelow' ||
      condition === 'hpAbove' ||
      condition === 'turnGte' ||
      condition === 'chance' ? (
        <span className="rr-num">
          <DsDraftNumberInput
            aria-label="条件数值"
            draftKey={`${draftScope}:condition`}
            syncToken={syncToken}
            value={number}
            min={0}
            max={condition === 'turnGte' ? undefined : 100}
            integer={condition === 'turnGte'}
            onCommit={(value) =>
              value !== undefined && onChange({ ...rule, when: makeCondition(condition, value) })
            }
          />
        </span>
      ) : (
        <span className="rr-num" />
      )}
      <span className="rr-act">
        <DsSelect
          aria-label="执行动作"
          value={action.kind}
          options={ACTION_OPTIONS.map((option) => ({
            ...option,
            disabled: option.value === 'cast' && skills.length === 0,
          }))}
          onValueChange={(choice) => {
            const kind = ACTION_OPTIONS.find((option) => option.value === choice)?.value
            if (!kind) return
            const next = defaultAction(kind, skills[0]?.id, enemies[0]?.id)
            if (next) setAction(next)
          }}
        />
      </span>
      {action.kind === 'cast' ? (
        <span className="rr-p1">
          <DsSelect
            aria-label="施放技能"
            value={action.skillId}
            options={skills.map((skill) => ({
              value: skill.id,
              label: `${skill.name}(${skill.id})`,
            }))}
            onValueChange={(skillId) => setAction({ ...action, skillId })}
          />
        </span>
      ) : action.kind === 'transform' ? (
        <span className="rr-p1">
          <DsSelect
            aria-label="变身敌人"
            value={action.enemyId}
            options={enemies.map((enemy) => ({
              value: enemy.id,
              label: `${lookupText(enemy.name, locale)}(${enemy.id})`,
            }))}
            onValueChange={(enemyId) => setAction({ ...action, enemyId })}
          />
        </span>
      ) : action.kind === 'summon' ? (
        <>
          <span className="rr-p1">
            <DsSelect
              aria-label="召唤敌人"
              value={action.enemyId ?? ''}
              options={[
                { value: '', label: '同种' },
                ...enemies.map((enemy) => ({
                  value: enemy.id,
                  label: lookupText(enemy.name, locale),
                })),
              ]}
              onValueChange={(enemyId) => setAction({ ...action, enemyId: enemyId || undefined })}
            />
          </span>
          <span className="rr-num">
            <DsDraftNumberInput
              aria-label="召唤数量"
              min={1}
              integer
              draftKey={`${draftScope}:summon.count`}
              syncToken={syncToken}
              value={action.count}
              onCommit={(count) => count !== undefined && setAction({ ...action, count })}
            />
          </span>
        </>
      ) : action.kind === 'divide' ? (
        <span className="rr-num">
          <DsDraftNumberInput
            aria-label="分裂数量"
            min={1}
            integer
            draftKey={`${draftScope}:divide.copies`}
            syncToken={syncToken}
            value={action.copies}
            onCommit={(copies) => copies !== undefined && setAction({ ...action, copies })}
          />
        </span>
      ) : (
        <span className="rr-p1" />
      )}
      {action.kind === 'attack' || action.kind === 'cast' ? (
        <span className="rr-tgt">
          <DsSelect
            aria-label="动作目标"
            value={action.target ?? 'random'}
            options={TARGET_OPTIONS}
            onValueChange={(choice) => {
              const target = TARGET_OPTIONS.find((option) => option.value === choice)?.value
              if (target) setAction({ ...action, target: target === 'random' ? undefined : target })
            }}
          />
        </span>
      ) : (
        <span className="rr-tgt" />
      )}
      <span className="rr-once">
        <DsCheckbox
          label="1次"
          title="整场只触发一次"
          checked={!!rule.once}
          onChange={(e) => onChange({ ...rule, once: e.target.checked || undefined })}
        />
      </span>
      <DsActionGroup density="compact" className="rule-row-actions">
        <DsReorderMoveButton itemKey={reorderKey} direction="backward" label="上移 AI 规则" />
        <DsReorderMoveButton itemKey={reorderKey} direction="forward" label="下移 AI 规则" />
        <DsIconButton variant="danger" icon="delete" label="删除 AI 规则" onClick={onDelete} />
      </DsActionGroup>
    </DsRepeatRow>
  )
}

export function enemyAiRuleLabel(rule: AiRule): string {
  const condition = CONDITION_OPTIONS.find((option) => option.value === conditionChoice(rule.when))
  const action = ACTION_OPTIONS.find((option) => option.value === rule.do.kind)
  return `${condition?.label ?? ''} · ${action?.label ?? rule.do.kind}`
}
