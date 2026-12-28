/**
 * M5.6 T18 Step 4:RNG.MKF 动画播放(DOS build 路径 — Trademark fallback 用)。
 *
 * 用途:sdlpal `PAL_RNGPlay(iNumRNG, iStartFrame, iEndFrame, iSpeed)`(rngplay.c:371-448)
 *      —— main.c:200 `PAL_TrademarkScreen` fallback 调 `PAL_RNGPlay(6, 0, -1, 25)`,
 *      即播 RNG.MKF chunk 6 从 frame 0 到 last,iSpeed=25 → 帧间隔 1/25s。
 *
 * 数据源(2026-06-22 资源管线优化:去逐帧 PNG):
 *   - `/extracted/data/rng-frames.json` manifest(每 chunk frameCount + frame index 列表)
 *   - `/extracted/data/animation/rng-{NN}.rle`(gzip 的原始 RNG chunk;fetch 一次 →
 *     decompressGzip → shared decodeRngFrames 解出全帧,按 chunk 缓存)
 *
 * 设计:
 *  - Prefetch 全 chunk(gzip RLE → decodeRngFrames → IndexedImage[];chunk 6 = 54 帧,~MB,可接受)
 *  - 逐帧 fb.indices 直写 + flushToCanvas + sleep(frameDelayMs)
 *  - skipKeys 显式传入才可跳(默认不可跳,DM27 C 真值:PAL_RNGPlay 无 dwKeyPress 检查)
 *  - 不知 gs — caller(bootstrap)try/finally 包 suspendRaf
 */
import { decodeRngFrames, type Palette, RNG_HEIGHT, RNG_WIDTH } from '@type-pal/shared'
import type { IndexedImage } from '../assets/png.js'
import { decompressGzip } from '../assets/tileset-blob.js'
import type { Framebuffer } from '../present/framebuffer.js'
import { flushToCanvas } from '../present/present.js'
import { applyScreenShake } from '../present/screen-shake.js'

interface RngFramesManifest {
  chunks: Array<{
    chunkIndex: number
    frameCount: number
    frames: Array<{ index: number }>
  }>
}

export interface PlayRngOptions {
  /** RNG.MKF chunk index(0-11)。sdlpal `PAL_RNGPlay` 第 1 参 iNumRNG。 */
  chunkIdx: number

  /** sdlpal iSpeed=25 → 1000/25 = 40ms;trademark fallback 真值用 25。 */
  frameDelayMs: number

  fb: Framebuffer
  canvasCtx: CanvasRenderingContext2D
  /** 当前 palette(sdlpal `PAL_SetPalette(3)` 在 Trademark fallback 前调 → palette 3)。 */
  palette: Palette

  /** 起始帧,默认 0(sdlpal iStartFrame)。 */
  startFrame?: number
  /** 结束帧,默认 -1 = 全播(sdlpal iEndFrame;-1 → manifest 内 frameCount-1)。 */
  endFrame?: number
  /**
   * 第一帧写入后从黑淡入目标 palette 的时长。用于复刻 PAL_RNGPlay 内 fNeedToFadeIn 分支;
   * undefined/0 表示直接显示。
   */
  initialFadeInMs?: number

  /**
   * DM27:跳过键,**默认空 = 不可跳**(C 真值:PAL_RNGPlay/ShowFBP/ScrollFBP/EndingAnimation
   * 主循环均无 dwKeyPress 检查,rngplay.c:409-443,连 trademark 开机动画都不可跳;且末帧常驻
   * 供后续脚本叠字——可跳会停在中间帧)。正式PAL路径不传，开发面板预览显式允许跳过。
   */
  skipKeys?: string[]

  /**
   * sdlpal rngplay.c:436:每帧 blit 后 VIDEO_UpdateScreen(NULL)(video.c:571-616)——
   * shake 进行中(g_wShakeTime!=0)对**视频帧本身**施加垂直跳动并 g_wShakeTime--。
   * bootstrap 传 gs(结构匹配);不传 = 无 shake(trademark fallback / 测试)。
   * 漏接的后果:0x35 震屏计数在 RNG 播放期间冻结,整段泄漏进下一场景
   * (僵尸王→血池演出:0x35[90] 本该在 25 帧等待 + 64 帧坠落视频里耗完,却带 65 帧进血池狂抖)。
   */
  shakeState?: { shakeTime: number; shakeLevel: number }

  /**
   * 测试 only override fetchers — 生产从 `/extracted/` fetch,测试注入 mock。
   * 不传则加载manifest与gzip RNG chunk，解压后交shared decoder，不读取逐帧PNG。
   */
  fetchManifest?: () => Promise<RngFramesManifest>
  fetchFrame?: (chunkIdx: number, frameIdx: number) => Promise<IndexedImage>
}

async function defaultFetchManifest(): Promise<RngFramesManifest> {
  const res = await fetch('/extracted/data/rng-frames.json')
  if (!res.ok) throw new Error(`rng-player: manifest fetch failed (${res.status})`)
  return (await res.json()) as RngFramesManifest
}

// 资源管线优化(2026-06-22):RNG 从「逐帧 320×200 PNG(92MB)」改为「每 chunk 一个 gzip
// 的原始 RNG chunk」。runtime fetch 一次 → decompressGzip → shared decodeRngFrames 解出全帧,
// 按 chunk 缓存(一个 chunk 只解一次,供逐帧播放取用)。RNG 帧全屏不透明,opaque 恒全 1
// (且播放只 fb.indices.set(frame.indices) 不读 opaque),故 opaque 复用同一只读数组。
const RNG_OPAQUE = new Uint8Array(RNG_WIDTH * RNG_HEIGHT).fill(1)
// 缓存 **in-flight Promise**(非已解结果):playRng `Promise.all(frames.map(fetchFrame))` 对同一 chunk
//   并发取帧 N 次,复用同一个加载 Promise → 只 fetch+decompress+decode 一次。旧版缓存结果 Map 且 set 在
//   await 之后 → N 个并发全 cache-miss,重复解码整个 chunk N 次(O(N²);山神庙酒剑仙 chunk 帧多,5 秒黑屏根因)。
const rngChunkCache = new Map<number, Promise<Map<number, IndexedImage>>>()

/** 实际 fetch + decompress + decode 一个 RNG chunk(无缓存)。提取成命名函数,测试可替换。 */
async function fetchAndDecodeRngChunk(chunkIdx: number): Promise<Map<number, IndexedImage>> {
  const url = `/extracted/data/animation/rng-${chunkIdx.toString().padStart(2, '0')}.rle`
  const res = await fetch(url)
  if (!res.ok) throw new Error(`rng-player: fetch ${url} failed (${res.status})`)
  const bytes = await decompressGzip(await res.blob())
  const map = new Map<number, IndexedImage>()
  for (const f of decodeRngFrames(bytes)) {
    map.set(f.index, {
      width: RNG_WIDTH,
      height: RNG_HEIGHT,
      indices: f.pixels,
      opaque: RNG_OPAQUE,
    })
  }
  return map
}

let _rngChunkLoader: (chunkIdx: number) => Promise<Map<number, IndexedImage>> =
  fetchAndDecodeRngChunk

/** 测试 only:替换底层 chunk 加载器(验证并发去重)并清缓存;传 null 复原默认。 */
export function __setRngChunkLoaderForTest(
  fn: ((chunkIdx: number) => Promise<Map<number, IndexedImage>>) | null,
): void {
  _rngChunkLoader = fn ?? fetchAndDecodeRngChunk
  rngChunkCache.clear()
}

function loadRngChunk(chunkIdx: number): Promise<Map<number, IndexedImage>> {
  const pending = rngChunkCache.get(chunkIdx)
  if (pending) return pending
  const p = _rngChunkLoader(chunkIdx)
  rngChunkCache.set(chunkIdx, p) // 同步缓存 Promise → 并发取帧复用,只加载一次
  // 加载失败不长期缓存失败 Promise(允许后续重试),否则一次网络抖动永久卡住该 chunk
  p.catch(() => {
    if (rngChunkCache.get(chunkIdx) === p) rngChunkCache.delete(chunkIdx)
  })
  return p
}

async function defaultFetchFrame(chunkIdx: number, frameIdx: number): Promise<IndexedImage> {
  const frame = (await loadRngChunk(chunkIdx)).get(frameIdx)
  if (!frame) throw new Error(`rng-player: frame ${frameIdx} not found in chunk ${chunkIdx}`)
  return frame
}

/** sleep 帮手(promise + setTimeout)。 */
function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms))
}

function nextRefresh(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => resolve()))
}

function scalePalette(base: Palette, factor: number): Palette {
  return {
    colors: base.colors.map(([r, g, b]) => [
      Math.round(r * factor),
      Math.round(g * factor),
      Math.round(b * factor),
    ]),
    cycles: base.cycles,
  }
}

/** 首帧已写入 fb 后,保持该帧并把 palette 从黑升到目标色。 */
async function fadeInFirstFrame(options: PlayRngOptions): Promise<void> {
  const durationMs = options.initialFadeInMs ?? 0
  if (durationMs <= 0) {
    flushToCanvas(options.fb, options.canvasCtx, options.palette)
    return
  }

  const started = performance.now()
  flushToCanvas(options.fb, options.canvasCtx, scalePalette(options.palette, 0))
  while (true) {
    await nextRefresh()
    const elapsed = performance.now() - started
    const progress = Math.min(elapsed / durationMs, 1)
    flushToCanvas(options.fb, options.canvasCtx, scalePalette(options.palette, progress))
    if (progress >= 1) break
  }
  // A canvas write is visible only after the browser paints. Keep the
  // full palette through this refresh before the next blit can replace it.
  await nextRefresh()
}

/**
 * 播RNG动画；帧窗口/逐帧呈现参考PAL_RNGPlay，缓存与异步IO由本模块拥有。
 *
 * manifest请求失败或缺chunk时warn后结束；单帧请求失败则warn并跳过该帧。
 * 正常播放/显式跳过后resolve；呈现或解码数据合同错误仍可reject，由caller收尾RAF所有权。
 */
export async function playRng(options: PlayRngOptions): Promise<void> {
  const skipKeys = new Set(options.skipKeys ?? [])
  let skipped = false
  const onKey = (e: KeyboardEvent): void => {
    if (skipKeys.has(e.code)) {
      e.preventDefault()
      skipped = true
    }
  }
  window.addEventListener('keydown', onKey, true)

  const fetchManifest = options.fetchManifest ?? defaultFetchManifest
  const fetchFrame = options.fetchFrame ?? defaultFetchFrame

  try {
    // 1. fetch manifest
    let manifest: RngFramesManifest
    try {
      manifest = await fetchManifest()
    } catch (err) {
      console.warn('[rng-player] manifest fetch failed:', err)
      return
    }
    const chunk = manifest.chunks.find((c) => c.chunkIndex === options.chunkIdx)
    if (!chunk) {
      console.warn(`[rng-player] chunk ${options.chunkIdx} 不在 manifest`)
      return
    }

    const startFrame = options.startFrame ?? 0
    const endFrameRaw = options.endFrame ?? -1
    const endFrame = endFrameRaw < 0 ? chunk.frameCount - 1 : endFrameRaw
    if (startFrame > endFrame) return

    // 2. prefetch 全部帧(经 in-flight chunk 缓存,同一 chunk 只加载一次)
    const frameIndices = chunk.frames
      .filter((f) => f.index >= startFrame && f.index <= endFrame)
      .map((f) => f.index)

    const frames = await Promise.all(
      frameIndices.map(async (fi) => {
        try {
          return await fetchFrame(options.chunkIdx, fi)
        } catch (err) {
          console.warn(`[rng-player] frame ${fi} fetch fail, skip:`, err)
          return null
        }
      }),
    )

    // 3. play loop — 逐帧 blit + sleep。PAL_RNGPlay 在首帧后消费 fNeedToFadeIn。
    let firstFrame = true
    let framesShown = 0
    for (const frame of frames) {
      if (skipped) break
      if (!frame) continue
      framesShown++
      // 跨 frame 直接覆盖 fb.indices(RNG 已是完整 320×200,不是 delta — 解码时已累加)
      options.fb.indices.set(frame.indices)
      // sdlpal VIDEO_UpdateScreen(NULL) shake 分支:每显示帧对视频本身施震一次 + shakeTime--。
      //   下一帧 indices.set 整幅覆盖,偏移不累积。
      if (options.shakeState && options.shakeState.shakeTime !== 0) {
        applyScreenShake(options.fb.indices, options.shakeState)
      }
      if (firstFrame) {
        await fadeInFirstFrame(options)
        firstFrame = false
        // PAL_FadeIn 已越过首帧期限。完成显示后不再追加整帧延时。
        if ((options.initialFadeInMs ?? 0) > 0) continue
      } else {
        flushToCanvas(options.fb, options.canvasCtx, options.palette)
      }
      await sleep(options.frameDelayMs)
    }

    // 跳过键提前结束(sdlpal 无跳过,全片每帧都 UpdateScreen 递减):把未显示帧的 shake 递减一次性
    //   结清,保证 shakeTime 与"完整播完"一致 —— 否则跳过坠落视频又把残余震屏带进下一场景。
    if (skipped && options.shakeState) {
      const remaining = frames.length - framesShown
      options.shakeState.shakeTime = Math.max(0, options.shakeState.shakeTime - remaining)
    }
  } finally {
    window.removeEventListener('keydown', onKey, true)
  }
}
