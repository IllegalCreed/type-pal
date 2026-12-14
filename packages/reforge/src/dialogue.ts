/** 对话按 cue 前进。对话框持有槽位、分页和确认的生命周期。 */
import type { Dialogue } from '@type-pal/content'

export interface DialogueState {
  readonly dialogue: Dialogue
  readonly cueIdx: number
}

export function startDialogue(dialogue: Dialogue): DialogueState {
  return { dialogue, cueIdx: 0 }
}

/** 推进到下一个 cue；越过末项 → null(对话结束)。 */
export function advanceCue(state: DialogueState): DialogueState | null {
  const next = state.cueIdx + 1
  return next < state.dialogue.cues.length ? { ...state, cueIdx: next } : null
}
