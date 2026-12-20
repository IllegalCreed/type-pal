import type { AuthorCondition, FlowCursor, RuntimeScriptFlow } from '@type-pal/content'
import { expectDefined } from '../defined.js'
import { compileRuntimeScriptFlow, type RuntimeLeafCommand } from '../runtime-script-compiler.js'
import { RuntimeScriptRunner, type ScriptRuntimeHost } from '../runtime-script-runner.js'

type TraceEvent =
  | ['command', RuntimeLeafCommand]
  | ['condition', AuthorCondition]
  | ['confirm', boolean]
  | ['battle', Parameters<ScriptRuntimeHost['startBattle']>[0]]
  | ['wait', number]
  | 'worldTick'
  | 'macroTask'

function explicitWait(event: TraceEvent | undefined) {
  if (typeof event === 'string' || event?.[0] !== 'command') return undefined
  return event[1].kind === 'wait' ? event[1].ms : undefined
}

// 历史轨迹只比较相邻显式等待的总时长。宿主让拍和指令中途取消仍有独立边界。
export function normalizeInteractiveWaits(events: readonly TraceEvent[]): TraceEvent[] {
  const normalized: TraceEvent[] = []
  for (const event of events) {
    const previous = explicitWait(normalized.at(-1))
    const ms = explicitWait(event)
    if (ms !== undefined && previous !== undefined) {
      normalized[normalized.length - 1] = ['command', { kind: 'wait', ms: previous + ms }]
    } else normalized.push(event)
  }
  return normalized
}

// 每次访问从头取回答，仅步骤游标跨访问。条件和战斗胜负沿用当时的同一输入位。
// null 表示这条路径不会查询它，新出现的分支必须先补足明确的输入。
export async function traceVisits(
  flow: RuntimeScriptFlow,
  { answers, condition }: { answers: readonly boolean[]; condition: boolean | null },
) {
  const visits = []
  let cursor: FlowCursor | undefined
  const executable = compileRuntimeScriptFlow(flow, {
    timing: 'interactive',
    canonicalContentDigest: 'c'.repeat(64),
  })
  for (let visit = 0; visit < 4; visit++) {
    let answerIndex = 0
    const events: TraceEvent[] = []
    const host: ScriptRuntimeHost = {
      execute(command) {
        events.push(['command', command])
      },
      evalCondition(value) {
        events.push(['condition', value])
        return expectDefined(condition)
      },
      async confirm() {
        const answer = expectDefined(answers[answerIndex++])
        events.push(['confirm', answer])
        return answer
      },
      async startBattle(request) {
        events.push(['battle', request])
        return expectDefined(condition) ? 'victory' : 'defeat'
      },
      async teleportOut() {
        throw new Error('历史交互未包含传送')
      },
      async wait(ms) {
        events.push(['wait', ms])
      },
      async waitWorldTick() {
        events.push('worldTick')
      },
      async yieldMacroTask() {
        events.push('macroTask')
      },
    }
    const commits: FlowCursor[] = []
    await new RuntimeScriptRunner(host, new AbortController().signal).runFlow(executable, {
      cursor,
      cursorController: {
        reachSafePoint(next) {
          commits.push(next)
          return 'continue'
        },
      },
    })
    if (commits.length !== 1)
      throw new Error(`第 ${visit + 1} 次访问提交了 ${commits.length} 个游标`)
    cursor = expectDefined(commits[0])
    visits.push({ events: normalizeInteractiveWaits(events), cursor })
  }
  return visits
}
