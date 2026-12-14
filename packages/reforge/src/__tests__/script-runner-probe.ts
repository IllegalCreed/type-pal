import type { BaseScriptFlow, FlowCursor } from '@type-pal/content'
import { compileBaseScriptFlow, type ScriptTiming } from '../script-compiler-core.js'
import type { BaseScriptRuntimeHost, FlowCursorController } from '../script-runner-core.js'

export const scriptProbeDigest = 'b'.repeat(64)

export function compileProbeFlow(flow: BaseScriptFlow, timing: ScriptTiming = 'interactive') {
  return compileBaseScriptFlow(flow, {
    canonicalContentDigest: scriptProbeDigest,
    timing,
    allowSceneEntry: true,
  })
}

export function scriptRunnerHost(): BaseScriptRuntimeHost & { calls: string[] } {
  const calls: string[] = []
  return {
    calls,
    execute: (command, context) => {
      calls.push(
        `execute:${command.kind}:${context.self?.scene ?? '-'}:${context.self?.entity ?? '-'}`,
      )
    },
    evalCondition: () => false,
    confirm: async () => {
      calls.push('confirm')
      return true
    },
    startBattle: async () => 'victory',
    teleportOut: async () => true,
    revealSceneEntry: async (reveal) => {
      calls.push(`reveal:${reveal.kind}`)
    },
    wait: async (ms) => {
      calls.push(`wait:${ms}`)
    },
    waitWorldTick: async () => {
      calls.push('yield:worldTick')
    },
    yieldMacroTask: async () => {
      calls.push('yield:macroTask')
    },
  }
}

export function cursorProbe(): FlowCursorController & { cursors: FlowCursor[] } {
  const cursors: FlowCursor[] = []
  return {
    cursors,
    reachSafePoint: (cursor) => {
      cursors.push(structuredClone(cursor))
      return 'continue'
    },
  }
}
