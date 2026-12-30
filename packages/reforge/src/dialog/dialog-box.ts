/** 同槽覆盖，异槽共存。输入与计时只推进当前槽，绘制还包括保留下来的槽。 */
import {
  type AssetId,
  type DialogueCue,
  type DialogueRow,
  type Locale,
  lookupText,
  parseRichText,
  resolveDialogueRowText,
  type TextSpan,
} from '@type-pal/content'
import { FRAME_MS_BATTLE, type RleFrame } from '@type-pal/shared'
import { advanceCue, type DialogueState, startDialogue } from '../dialogue.js'
import { type BoxTiles, drawScroll, SCROLL_LABEL_STYLE } from '../menu/menu-box.js'
import type { GlyphTable } from '../text/glyph.js'
import { CURSOR_COLOR_COUNT, CURSOR_RGB, dialogColorRgb, TITLE_RGB } from '../text/palette-color.js'
import { measureSpans, renderSpans } from '../text/text-render.js'
import { charsShown, countChars, DEFAULT_SPEED_MS } from '../text/typewriter.js'
import { bakeCursorTinted } from './dialog-assets.js'
import {
  DIALOG_POSITIONS,
  type DisplayLine,
  dialogTextStart,
  layoutLines,
  MAX_RIGHT,
} from './layout.js'
import { narrationScrollLayout } from './narration-scroll.js'

const LINE_HEIGHT = 18
const LINES_PER_PAGE = 4
const BATTLE_NARRATION_MS = 1400
const DRAW_ORDER = ['bottom', 'top', 'narration', 'center'] as const

type SlotId = NonNullable<DialogueCue['slot']>

/** center 是无框剧情字幕；narration 自带卷轴，只有上下普通对话显示等键箭头。 */
export function dialogSlotShowsCursor(slotId: SlotId): boolean {
  return slotId === 'top' || slotId === 'bottom'
}

/** One slot holds the cue and the page it currently presents. */
interface SlotRender {
  cue: DialogueCue
  dialogueId: string
  cueIndex: number
  presentationId: number
  pageStartedAtMs: number
  visibleText: string | null
  displayLines: DisplayLine[]
  /** narration 单行卷轴使用未折行的富文本。 */
  singleLineSpans: TextSpan[]
  pageStart: number
  /** 每个源 row 的真实打字速度(ms/字)。 */
  rowSpeeds: number[]
  /** 最后一页的自动推进尾停顿，单位为毫秒。 */
  autoAdvance?: number
}

function sourceTextIds(row: DialogueRow): string[] {
  if ('text' in row) return [row.text]
  return row.reward.kind === 'item' ? [row.reward.itemName] : []
}

function spanText(spans: readonly TextSpan[]): string {
  return spans.map(({ text }) => text).join('')
}

function hasFollowingPage(render: SlotRender): boolean {
  return render.pageStart + LINES_PER_PAGE < render.displayLines.length
}

/** Detached observation of the last rendered page; reading never ticks or advances dialogue. */
export interface DialogueObservation {
  readonly dialogueId: string
  readonly cueIndex: number
  readonly slot: SlotId
  readonly pageIndex: number
  readonly pageCount: number
  readonly pageStartedAtMs: number
  readonly phase: 'typing' | 'waiting-input' | 'auto-advance'
  readonly speaker: string | null
  readonly rowTextIds: readonly string[]
  readonly pageTextIds: readonly string[]
  readonly pageText: string
}

/** All configured slots. visibleText is populated only by a successful slot draw. */
export interface DialogueSlotObservation extends Omit<DialogueObservation, 'phase'> {
  readonly presentationId: number
  readonly active: boolean
  readonly phase: DialogueObservation['phase'] | 'retained'
  readonly visibleText: string | null
  readonly portraitAsset: string | null
  readonly portraitLayout: boolean
}

function continuesPage(field: DialogueCue, opening: DialogueCue): boolean {
  return (
    field.autoAdvance === 0 &&
    opening.autoAdvance === undefined &&
    (field.slot ?? 'bottom') === (opening.slot ?? 'top') &&
    field.speaker === opening.speaker &&
    field.portraitLayout === opening.portraitLayout &&
    field.portrait?.asset === opening.portrait?.asset &&
    field.portrait?.side === opening.portrait?.side &&
    field.rows.length === opening.rows.length &&
    field.rows.every((row, i) => {
      const next = opening.rows[i]
      return next?.speed === 0 && 'text' in row && 'text' in next && row.text === next.text
    })
  )
}

export class DialogBox {
  private state: DialogueState | null = null
  private activeSlot: SlotId = 'bottom'
  private renders: Partial<Record<SlotId, SlotRender>> = {}
  private lineStartMs = 0
  /** 活跃槽当前页是否已全显(fUserSkip 两段式)。 */
  private pageDone = false
  private retainSlots = false
  private battleVictory?: AbortSignal
  private lastVictoryScroll?: {
    owner: AbortSignal
    presentationId: number
    text: string
    clearedAtMs?: number
  }
  private battleChoreography = false
  private nextPresentationId = 0

  private cursorBaked: HTMLCanvasElement[] = []

  constructor(
    private readonly ctx: CanvasRenderingContext2D,
    private readonly glyphs: GlyphTable,
    private readonly cursorFrames: RleFrame[],
    private readonly portraits: ReadonlyMap<AssetId, ImageBitmap> = new Map(),
    private readonly locale: Locale = {},
    private readonly scroll?: BoxTiles,
  ) {}

  get active(): boolean {
    return this.state !== null
  }

  get visible(): boolean {
    return Object.keys(this.renders).length > 0
  }

  // A world script can finish typing a page without a prompt and let the
  // encounter own its only confirmation. Keep that page in the destination
  // of the wipe. All other retained slots belong to the source image only.
  retainBattleEntry(opening?: DialogueCue): (() => void) | undefined {
    if (this.active || !this.visible) return
    const slot = this.activeSlot
    const page = this.renders[slot]
    if (
      !page ||
      !opening ||
      !this.retainSlots ||
      this.battleChoreography ||
      this.battleVictory ||
      page.visibleText === null ||
      (slot !== 'top' && slot !== 'bottom') ||
      page.pageStart !== 0 ||
      hasFollowingPage(page) ||
      !continuesPage(page.cue, opening)
    )
      return
    this.renders = { [slot]: page }
    return () => {
      if (this.renders[slot] === page && !this.active) this.close()
    }
  }

  get battleChoreographyVisible(): boolean {
    return this.battleChoreography && this.visible
  }

  get needsRender(): boolean {
    return this.visible || this.lastVictoryScroll !== undefined
  }

  observeSlots(): readonly DialogueSlotObservation[] {
    return Object.freeze(
      DRAW_ORDER.flatMap((slot) => {
        const render = this.renders[slot]
        if (!render) return []
        const active = this.active && slot === this.activeSlot
        const observation = this.observeSlot(slot, render)
        const portraitAsset =
          render.cue.portrait && this.portraits.has(render.cue.portrait.asset)
            ? render.cue.portrait.asset
            : null
        return [
          Object.freeze({
            ...observation,
            presentationId: render.presentationId,
            active,
            phase: active ? observation.phase : ('retained' as const),
            visibleText: render.visibleText,
            portraitAsset,
            portraitLayout: render.cue.portraitLayout ?? portraitAsset !== null,
          }),
        ]
      }),
    )
  }

  observe(): DialogueObservation | null {
    const state = this.state
    if (!state) return null
    const slot = this.activeSlot
    const render = this.renders[slot]
    if (!render) throw new Error('reforge: active dialogue observation is incomplete')
    return this.observeSlot(slot, render)
  }

  private observeSlot(slot: SlotId, render: SlotRender): DialogueObservation {
    const cue = render.cue
    const rowTextIds = cue.rows.flatMap(sourceTextIds)
    const page = render.displayLines.slice(render.pageStart, render.pageStart + LINES_PER_PAGE)
    const pageTextIds =
      slot === 'narration'
        ? rowTextIds
        : page.flatMap(({ srcRowIdx }) => {
            const row = cue.rows[srcRowIdx]
            if (!row) throw new Error('reforge: dialogue page observation has no source row')
            return sourceTextIds(row)
          })
    return Object.freeze({
      dialogueId: render.dialogueId,
      cueIndex: render.cueIndex,
      slot,
      pageIndex: Math.floor(render.pageStart / LINES_PER_PAGE),
      pageCount: Math.max(1, Math.ceil(render.displayLines.length / LINES_PER_PAGE)),
      pageStartedAtMs: render.pageStartedAtMs,
      phase: !this.pageDone
        ? 'typing'
        : hasFollowingPage(render) || render.autoAdvance === undefined
          ? 'waiting-input'
          : 'auto-advance',
      speaker: cue.speaker ?? null,
      rowTextIds: Object.freeze(rowTextIds),
      pageTextIds: Object.freeze([...new Set(pageTextIds)]),
      pageText:
        slot === 'narration'
          ? spanText(render.singleLineSpans)
          : page.map(({ spans }) => spanText(spans)).join('\n'),
    })
  }

  /** 头像可仅占位。折行与实绘必须按同一布局选择正文起点。 */
  private showCue(cueIdx: number, nowMs: number): void {
    const state = this.state
    if (!state) throw new Error('reforge: showCue has no dialogue')
    const cue = state.dialogue.cues[cueIdx]
    if (!cue) throw new Error('reforge: showCue cueIdx 越界')
    const slot: SlotId = cue.slot ?? 'bottom'
    const portraitImg = cue.portrait ? this.portraits.get(cue.portrait.asset) : undefined
    const portraitLayout = cue.portraitLayout ?? Boolean(portraitImg)
    // 卷轴一次画完全部源行。只有逐行打字的槽参与四行分页。
    const displayLines =
      slot === 'narration'
        ? []
        : layoutLines(
            cue.rows,
            this.glyphs,
            (textId) => lookupText(textId, this.locale),
            MAX_RIGHT,
            dialogTextStart(slot, portraitLayout),
          )
    const singleLineSpans =
      slot === 'narration'
        ? parseRichText(cue.rows.map((row) => resolveDialogueRowText(row, this.locale)).join(''))
        : []
    this.renders[slot] = {
      cue,
      dialogueId: state.dialogue.id,
      cueIndex: cueIdx,
      presentationId: ++this.nextPresentationId,
      pageStartedAtMs: nowMs,
      visibleText: null,
      displayLines,
      singleLineSpans,
      pageStart: 0,
      rowSpeeds: slot === 'narration' ? [] : cue.rows.map((row) => row.speed ?? DEFAULT_SPEED_MS),
      autoAdvance:
        cue.autoAdvance ??
        ((this.battleChoreography || this.battleVictory) && slot === 'narration'
          ? BATTLE_NARRATION_MS
          : undefined),
    }
    this.activeSlot = slot
    this.lineStartMs = nowMs
    this.pageDone = false
  }

  open(
    state: DialogueState,
    nowMs: number,
    lifetime:
      | 'dialogue'
      | 'script'
      | 'battle'
      | 'casualty'
      | { battleVictory: AbortSignal } = 'dialogue',
  ): void {
    const firstCue = state.dialogue.cues[0]
    if (!firstCue) throw new Error('reforge: 对话无显示单元')
    // Ordinary script commands share visible slots until explicit clearing. Narration
    // scrolls and standalone dialogues keep their own existing close-on-completion lifetime.
    const battleVictory = typeof lifetime === 'object' ? lifetime.battleVictory : undefined
    const battleChoreography = lifetime === 'battle'
    const sameBattle =
      this.battleVictory === battleVictory && this.battleChoreography === battleChoreography
    this.retainSlots =
      lifetime !== 'dialogue' &&
      lifetime !== 'casualty' &&
      (firstCue.slot === 'top' || (firstCue.slot ?? 'bottom') === 'bottom')
    this.battleVictory = battleVictory
    this.battleChoreography = battleChoreography
    this.state = state
    if (!this.retainSlots || !sameBattle) this.renders = {}
    this.showCue(0, nowMs)
  }

  /** Show runtime-authored spans without parsing player-facing names as markup. */
  openNarration(id: string, spans: readonly TextSpan[], nowMs: number): void {
    const rows = [{ text: spanText(spans) }]
    this.open(startDialogue({ id, cues: [{ slot: 'narration', rows }] }), nowMs)
    const render = this.renders.narration
    if (!render) throw new Error('reforge: narration slot did not open')
    render.singleLineSpans = spans.map((span) => ({ ...span }))
  }

  /**
   * 按 space(sdlpal fUserSkip 两段式 + slot 推进):
   * 1. 活跃槽未全显 → 瞬显该页。
   * 2. 活跃槽该段话还有下一页 → 翻该槽页。
   * 3. 该段话翻完 → 推进下一段话；脚本上下对白只结束等待，独立对话清所有。
   */
  advance(nowMs: number): void {
    if (!this.state) return
    const active = this.activeSlot
    const r = this.renders[active]
    if (this.battleVictory && active === 'narration' && r?.visibleText === null) return
    if (!this.pageDone) {
      this.pageDone = true
      return
    }
    if (r && hasFollowingPage(r)) {
      // 该段话还有下一页
      r.pageStart += LINES_PER_PAGE
      this.lineStartMs = nowMs
      r.pageStartedAtMs = nowMs
      r.visibleText = null
      this.pageDone = false
      return
    }
    // 普通对白保留完整尾停顿。场景定时叙述由其按键退场入口处理。
    if (r?.cue.autoAdvance !== undefined) return
    this.advanceToNextCue(nowMs)
  }

  dismissTimedNarration(nowMs: number): boolean {
    const narration = this.renders.narration
    if (
      !this.state ||
      this.battleChoreography ||
      this.battleVictory ||
      this.activeSlot !== 'narration' ||
      narration?.cue.autoAdvance === undefined ||
      narration.visibleText === null
    ) {
      return false
    }
    this.advanceToNextCue(nowMs)
    return true
  }

  /** 推进到下一个 cue；确认结束和可见槽清除有独立生命周期。 */
  private advanceToNextCue(nowMs: number): void {
    const cur = this.state
    if (!cur) return
    const next = advanceCue(cur)
    if (!next) {
      if (this.retainSlots) this.state = null
      else this.close()
      return
    }
    // A standalone scroll replaces the previous face and text on the battle surface.
    if (!this.retainSlots && next.dialogue.cues[next.cueIdx]?.slot === 'narration')
      this.renders = {}
    this.state = next
    this.showCue(next.cueIdx, nowMs)
  }

  releaseBattleVictory(owner: AbortSignal): void {
    if (this.battleVictory === owner) this.close()
    if (this.lastVictoryScroll?.owner === owner) this.lastVictoryScroll = undefined
  }

  releaseBattleChoreography(): void {
    if (this.battleChoreography) this.close()
  }

  /** 关闭并清空 slot(正常收尾 + 脚本 abort/切场景清理共用)。 */
  close(): void {
    this.state = null
    this.activeSlot = 'bottom'
    this.renders = {}
    this.retainSlots = false
    this.battleVictory = undefined
    this.battleChoreography = false
  }

  /** autoAdvance:活跃槽该段话翻完 + 有 autoAdvance + 过尾停顿 → 自动推进下一段。 */
  private update(nowMs: number): void {
    if (!this.state || !this.pageDone) return
    const active = this.activeSlot
    const r = this.renders[active]
    if (!r || hasFollowingPage(r)) return
    const auto = r.autoAdvance
    if (auto === undefined) return
    // 活跃段话整页打字耗时 + autoAdvanceMs(此 slot 该段话,逐显示行串行)
    const page = r.displayLines.slice(r.pageStart, r.pageStart + LINES_PER_PAGE)
    const typeMs = page.reduce(
      (sum, dl) => sum + countChars(dl.spans) * (r.rowSpeeds[dl.srcRowIdx] ?? DEFAULT_SPEED_MS),
      0,
    )
    if (nowMs - this.lineStartMs >= typeMs + auto) this.advanceToNextCue(nowMs)
  }

  render(nowMs: number): void {
    const previous = this.lastVictoryScroll
    this.lastVictoryScroll = undefined
    const victory = this.battleVictory
    const narration = this.renders.narration
    // SDLPal presents the battle again when deleting each centered window. Fast
    // script continuation can otherwise replace an identical scroll in the same draw.
    if (
      previous &&
      previous.owner === victory &&
      narration &&
      previous.presentationId !== narration.presentationId &&
      previous.text === spanText(narration.singleLineSpans)
    ) {
      previous.clearedAtMs ??= nowMs
      if (nowMs - previous.clearedAtMs < FRAME_MS_BATTLE) {
        this.lastVictoryScroll = previous
        return
      }
    }
    if (!this.visible) return
    for (const slotId of DRAW_ORDER) {
      const r = this.renders[slotId]
      if (!r) continue
      const isActive = this.active && slotId === this.activeSlot
      this.renderSlot(slotId, r, isActive, nowMs)
    }
    if (victory && narration?.visibleText) {
      this.lastVictoryScroll =
        previous?.presentationId === narration.presentationId
          ? previous
          : {
              owner: victory,
              presentationId: narration.presentationId,
              text: narration.visibleText,
            }
    }
    // 原索引帧是持久屏幕:~NN 到时只清对话状态，最后文字像素保留到下次重画。
    // 因此必须先画完本帧再自动推进；loadScene 紧随时才能捕获含文字的旧帧。
    this.update(nowMs)
  }

  /** 画单个 slot:姓名牌 + 正文(留显全字 / 活跃打字)+ 活跃槽的光标。 */
  private renderSlot(slotId: SlotId, r: SlotRender, isActive: boolean, nowMs: number): void {
    if (slotId === 'narration') {
      // Both the countdown and key dismissal are tied to the first drawn scroll.
      if (isActive && r.autoAdvance !== undefined && r.visibleText === null) {
        this.lineStartMs = nowMs
        r.pageStartedAtMs = nowMs
      }
      this.renderNarrationScroll(r, isActive)
      return
    }

    const pos = DIALOG_POSITIONS[slotId]
    const page = r.displayLines.slice(r.pageStart, r.pageStart + LINES_PER_PAGE)
    if (page.length === 0) return
    const cue = r.cue
    const portraitImg = cue.portrait ? this.portraits.get(cue.portrait.asset) : undefined
    if (portraitImg) {
      const px = pos.portrait.x - portraitImg.width / 2
      const py = pos.portrait.y - portraitImg.height / 2
      this.ctx.drawImage(portraitImg, px, py)
    }
    const portraitLayout = cue.portraitLayout ?? Boolean(portraitImg)
    const titleX = portraitLayout ? pos.titleWithPortrait.x : pos.title.x
    const textX = dialogTextStart(slotId, portraitLayout)

    // 姓名牌:该 slot 当前段话首行的 speaker(同段跨页常驻)
    if (cue.speaker) {
      const nameSpans: TextSpan[] = [{ text: `${lookupText(cue.speaker, this.locale)}：` }]
      renderSpans(this.ctx, nameSpans, titleX, pos.title.y, {
        glyphs: this.glyphs,
        shadow: true,
        forceRgba: TITLE_RGB,
      })
    }

    let ty = pos.text.y
    const elapsed = isActive ? nowMs - this.lineStartMs : Number.POSITIVE_INFINITY // 留显槽全字
    let elapsedBefore = 0
    let allDone = true
    const visibleLines: string[] = []
    for (const dl of page) {
      const rowLen = countChars(dl.spans)
      const speed = r.rowSpeeds[dl.srcRowIdx] ?? DEFAULT_SPEED_MS
      const limit = !isActive
        ? rowLen // 留显全字
        : this.pageDone
          ? rowLen // 瞬显全字
          : Math.min(charsShown(Math.max(0, elapsed - elapsedBefore), speed), rowLen)
      if (limit < rowLen) allDone = false
      renderSpans(this.ctx, dl.spans, textX, ty, {
        glyphs: this.glyphs,
        shadow: true,
        maxChars: limit,
      })
      visibleLines.push([...spanText(dl.spans)].slice(0, limit).join(''))
      elapsedBefore += rowLen * speed
      ty += LINE_HEIGHT
    }
    r.visibleText = visibleLines.join('\n')
    if (isActive && allDone && !this.pageDone) this.pageDone = true

    const lastDl = page[page.length - 1]
    if (
      dialogSlotShowsCursor(slotId) &&
      isActive &&
      this.pageDone &&
      (hasFollowingPage(r) || r.autoAdvance === undefined) &&
      lastDl
    ) {
      this.drawCursor(
        nowMs,
        lastDl.spans,
        page.length - 1,
        { text: { x: textX, y: pos.text.y } },
        cue.cursorFrame ?? 0,
      )
    }
  }

  /** 原版 kDialogCenterWindow：横向单行卷轴 + 全文瞬显，不画普通对话光标。 */
  private renderNarrationScroll(r: SlotRender, isActive: boolean): void {
    const text = spanText(r.singleLineSpans)
    if (!text) return
    const layout = narrationScrollLayout(text)
    if (this.scroll) {
      drawScroll(this.ctx, this.scroll, layout.boxX, layout.boxY, layout.boxLen, { shadow: false })
    }
    let x = layout.textX
    for (const span of r.singleLineSpans) {
      x += renderSpans(this.ctx, [span], x, layout.textY, {
        ...SCROLL_LABEL_STYLE,
        glyphs: this.glyphs,
        forceRgba: span.color ? dialogColorRgb(span.color) : SCROLL_LABEL_STYLE.forceRgba,
      })
    }
    if (isActive) this.pageDone = true
    r.visibleText = text
  }

  private drawCursor(
    nowMs: number,
    lastSpans: TextSpan[],
    lastRowIdx: number,
    pos: { text: { x: number; y: number } },
    frameIdx: 0 | 1 | 2,
  ): void {
    const frame = this.cursorFrames[frameIdx] ?? this.cursorFrames[0]
    if (!frame) return
    const step = Math.floor(nowMs / 100) % CURSOR_COLOR_COUNT
    const cacheKey = frameIdx * CURSOR_COLOR_COUNT + step // frame×6+step 唯一标识(3 frame × 6 色)
    const icon = this.cursorBaked[cacheKey] ?? this.bakeCursorStep(frame, cacheKey, step)
    const cursorX = pos.text.x + measureSpans(lastSpans, this.glyphs)
    const cursorY = pos.text.y + lastRowIdx * LINE_HEIGHT
    this.ctx.drawImage(icon, cursorX, cursorY)
  }

  private bakeCursorStep(frame: RleFrame, cacheKey: number, step: number): HTMLCanvasElement {
    // step 由 drawCursor 用 % CURSOR_COLOR_COUNT 计算得,恒落在 CURSOR_RGB 范围内;
    // 此处显式判空(引擎 noNonNullAssertion,no `!`),越界兜底第 0 色。
    const rgb = CURSOR_RGB[step] ?? CURSOR_RGB[0]
    const baked = bakeCursorTinted(frame, rgb ?? [0, 0, 0])
    this.cursorBaked[cacheKey] = baked
    return baked
  }
}
