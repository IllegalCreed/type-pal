import assert from 'node:assert/strict'
import { installRenderedDialogueObservation } from './rendered-dialogue-observation.mjs'
import { storyTraceSource } from './story-trace-source.mjs'

const probe = 'globalThis.__palacePresentation'

export const PALACE_RENDER_SOURCES = [
  'packages/game/src/present/dialog-draw.ts',
  'packages/game/src/present/draw-tilemap.ts',
]

function replace(code, anchor, replacement) {
  assert.equal(code.split(anchor).length, 2, `011 render producer changed at ${anchor}`)
  return code.replace(anchor, () => replacement)
}

function after(code, anchor, addition) {
  return replace(code, anchor, `${anchor}\n${addition}`)
}

export function withPalacePresentation(base, { auditAmbience = false, auditParty = false } = {}) {
  const plugin = {
    name: 'e2e-palace-overnight-presentation',
    enforce: 'pre',
    apply: 'serve',
    transform(source, id) {
      const file = storyTraceSource(id)
      let code = source
      if (file === 'packages/game/src/present/present.ts') {
        code = after(
          code,
          '__worldDrawOrder++; }',
          `
          ${probe}?.world("s" + String(gs.wNumScene - 1).padStart(3, "0"),
            ctx.tilemap, gs.camera, __npcDraws, gs.nightPalette ? "night" : "day");
        `,
        )
        code = replace(
          code,
          'draw: (f) => drawSprite(f, capturedFrame, capturedSX, capturedSY + 4),',
          `draw: (f) => {
            drawSprite(f, capturedFrame, capturedSX, capturedSY + 4)
            ${probe}?.gameFollower(__npcDraws, id, spriteNum, frames.indexOf(capturedFrame),
              [followerWorldX, followerWorldY],
              ${auditParty ? 'Object.keys(FACING_TO_DIRECTION).find((dir) => FACING_TO_DIRECTION[dir] === Math.floor(frames.indexOf(capturedFrame) / followerWalkFrames)) ?? fpos.dir' : 'fpos.dir'},
              capturedFrame, __worldDrawOrder)
          },`,
        )
        code = replace(
          code,
          'draw: (f) => drawSprite(f, capFrame, capSX, capSY + 4),',
          `draw: (f) => {
            drawSprite(f, capFrame, capSX, capSY + 4)
            ${probe}?.gameFollower(__npcDraws, id, it.spriteNum, roleFrames.indexOf(capFrame),
              [it.worldX, it.worldY], gs.trail[3 + it.followerIndex]?.dir, capFrame, __worldDrawOrder)
          },`,
        )
        code = after(
          code,
          'function drawDialogOverlay(fb: Framebuffer, gs: GameState, ctx: PresentContext): void {',
          `  ${probe}?.indexedBackdrop(fb, gs.palette?.colors)`,
        )
      } else if (file === 'packages/game/src/present/dialog-draw.ts') {
        code = after(
          code,
          '        blitSprite(fb, portrait, pos.x, pos.y)',
          `        ${probe}?.ink('portrait', state.portraitIcon, pos.x, pos.y, portrait.width, portrait.height)`,
        )
        code = after(
          code,
          '      blitSprite(fb, iconSprite, iconX, iconY)',
          `      ${probe}?.ink('cursor', state.iconKind ?? KEY_ICON_FRAME, iconX, iconY)`,
        )
        code = after(
          code,
          '    renderText(fb, text, x, y, fontColor, glyphs, true)\n  }',
          `  ${probe}?.ink(colorOverride === undefined ? 'text' : 'title', text, x, y)`,
        )
        code = after(
          code,
          '      cursorX += advance\n    }\n    ci++\n  }',
          `  ${probe}?.ink('text', text, textX, textY)`,
        )
      } else if (file === 'packages/game/src/present/draw-tilemap.ts') {
        code = replace(
          code,
          'draw: (fb) => blitTile(fb, capturedImg, capturedX, capturedY),',
          `draw: (fb) => {
            blitTile(fb, capturedImg, capturedX, capturedY)
            ${probe}?.cover(tileId, [capturedX, capturedY, capturedImg.width, capturedImg.height], baseY, null)
          },`,
        )
      } else if (file === 'packages/game/src/shell/bootstrap.ts') {
        code = after(
          code,
          'presentCtx.tilemap = sceneAssets.tilemap',
          `    ${probe}?.map(sceneAssets.tilemap, sceneAssets.mapNum)`,
        )
        code = after(
          code,
          'presentCtx.tilemap = replacement.tilemap',
          `    ${probe}?.map(replacement.tilemap, mapNum)`,
        )
        code = after(
          code,
          'flushToCanvas(fb, canvasCtx, applyDialogIconPaletteShift(gs, gs.palette ?? palette))',
          `      ${probe}?.commit(canvasCtx.canvas, {
            held: Boolean(gs.sceneLoading || gs.paletteFadeState?.freeze),
            blackHold: Boolean(gs.blackScreenHold), paletteFade: gs.paletteFadeState?.fade60 ?? null,
            dither: gs.fadeState?.appliedSteps ?? null, wave: gs.wScreenWave, shake: gs.shakeTime,
            ${auditAmbience ? 'paletteNumber: gs.numPalette, nightPalette: gs.nightPalette,' : ''}
            caller: gs.eventCursor?.ip ?? null,
            battle: gs.mode === "battle", music: gs.wNumMusic,
          })`,
        )
      } else if (file === 'packages/reforge/src/main.ts') {
        code = after(
          code,
          '  async function tick(t: number): Promise<void> {',
          `    ${probe}?.beforeRefresh()`,
        )
        if (auditAmbience)
          code = replace(
            code,
            '    compositeAmbienceTint(ctx, ambienceShown, canvas.width, canvas.height)',
            `    const beforeTint = ${probe}?.beforeTint(canvas)
    compositeAmbienceTint(ctx, ambienceShown, canvas.width, canvas.height)
    ${probe}?.afterTint(canvas, beforeTint)`,
          )
        code = replace(
          code,
          'loadMap: (id) => loadSceneMap(project.assetBase, id, project.tilesets, project.mapIndex),',
          `loadMap: async (id) => {
            const assets = await loadSceneMap(project.assetBase, id, project.tilesets, project.mapIndex)
            ${probe}?.map(assets.map, id)
            return assets
          },`,
        )
        code = after(
          code,
          'advanceWaveFrame: motion.worldTicksThisFrame > 0,\n      })',
          `      ${probe}?.world(activeScene.scene.id, activeScene.map, camera,
            globalThis.__e2eNpcDrawPasses?.get(sprites), world.ambience ?? 'day'${auditParty ? ', partyLayer' : ''});`,
        )
        code = after(
          code,
          '      // Presentation Pass 3:fade 遮罩；Presentation Pass 4 的对话/菜单仍在它之上。\n      drawFadeCurtain()',
          `      ${probe}?.canvasBackdrop(canvas, cinematicLayerDrawn)`,
        )
        code = after(
          code,
          '      runWithPresentationFinalizer(() => render(frameAt), abortScript)',
          `      ${probe}?.commit(canvas, {
            held: Boolean(sceneEntrySession.heldFrame || fadingSourceFrame || preserveClosedDialogFrame),
            blackHold: fadeDriver.value === 1, paletteFade: fadeDriver.value,
            dither: ditherTransition.active?.lastStep ?? null, tint: ambienceShown,
            battle: Boolean(battleHost.active), victoryReturn: Boolean(victoryFrame?.returning),
            music: world.audio?.currentMusic ?? null,
          })`,
        )
        code = after(
          code,
          '        worldBattleEntry.draw(ctx, now)',
          `        ${probe}?.commit(canvas, {
            battle: true, battleEntry: true, music: world.audio?.currentMusic ?? null
          })`,
        )
        code = after(
          code,
          '      presentedBattleFrame = true',
          `      ${probe}?.commit(canvas, {
            battle: true, music: world.audio?.currentMusic ?? null
          })`,
        )
      } else if (file === 'packages/reforge/src/dialog/dialog-box.ts') {
        code = after(
          code,
          '      this.ctx.drawImage(portraitImg, px, py)',
          `      ${probe}?.ink('portrait', cue.portrait.asset, px, py, portraitImg.width, portraitImg.height)`,
        )
        code = after(
          code,
          '        forceRgba: TITLE_RGB,\n      })',
          `      ${probe}?.ink('title', nameSpans[0].text, titleX, pos.title.y)`,
        )
        code = after(
          code,
          '      elapsedBefore += rowLen * speed',
          `      if (limit > 0) ${probe}?.ink('text', visibleLines.at(-1), textX, ty)`,
        )
        code = after(
          code,
          '    r.visibleText = text',
          `    ${probe}?.ink('text', text, layout.textX, layout.textY)`,
        )
        code = after(
          code,
          '    this.ctx.drawImage(icon, cursorX, cursorY)',
          `    ${probe}?.ink('cursor', frameIdx, cursorX, cursorY)`,
        )
      } else if (file === 'packages/reforge/src/world-scene-presentation.ts') {
        code = replace(
          code,
          `      sprites.push(
        partySprite(frame, follower.pos, gridToPixel(follower.pos), input.player.layer, true),
      )`,
          `      sprites.push(
        ${probe}?.reforgeFollower('party-member-' + partyIndex,
          partySprite(frame, follower.pos, gridToPixel(follower.pos), input.player.layer, true),
          follower, visual.def, frameIndex, pose?.facing ?? follower.facing)
        ?? partySprite(frame, follower.pos, gridToPixel(follower.pos), input.player.layer, true),
      )`,
        )
        code = replace(
          code,
          `      sprites.push(
        partySprite(frame, follower.pos, gridToPixel(follower.pos), input.player.layer, false),
      )`,
          `      sprites.push(
        ${probe}?.reforgeFollower('follower-' + runtimeSlot,
          partySprite(frame, follower.pos, gridToPixel(follower.pos), input.player.layer, false),
          follower, definition, frameIndex, follower.facing)
        ?? partySprite(frame, follower.pos, gridToPixel(follower.pos), input.player.layer, false),
      )`,
        )
      } else if (file === 'packages/reforge/src/render.ts') {
        code = after(
          code,
          '            if (!retainedOnly) drawTile(image, x, y, tileAlpha(tile))',
          `            ${probe}?.cover(tile.tileId, [x, y, image.width, image.height], baseY, eligible.size${
            auditParty
              ? `,
              eligible.size ? Array.from(eligible, (entry) => ({
                actor: globalThis.__e2eNpcDrawSources?.get(entry.sprite)?.id ?? null,
                rect: [entry.x, entry.y, entry.image.width, entry.image.height],
                depth: entry.baseY,
              })) : undefined`
              : ''
          })`,
        )
      } else {
        return null
      }
      return { code, map: null }
    },
  }
  return { ...base, plugins: [...base.plugins, plugin] }
}

function installPalacePresentation(engine, scenes, auditAmbience) {
  const allowed = new Set(scenes)
  const width = 64
  const height = 40
  function sampleContext(w, h) {
    const ctx = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true })
    ctx.imageSmoothingEnabled = false
    // Each read covers the entire surface. Transparent pixels must replace the previous sample.
    ctx.globalCompositeOperation = 'copy'
    return ctx
  }
  const samples = sampleContext(width, height)
  const tintProbe = auditAmbience ? sampleContext(8, 5) : null
  const maps = new WeakMap()
  const frames = []
  const media = []
  const errors = []
  const tables = Object.fromEntries(
    ['world', 'dialogue', 'ink', 'pixels'].map((key) => [key, { byValue: new Map(), rows: [] }]),
  )
  const intern = (table, value) => {
    const { byValue, rows } = tables[table]
    const signature = table === 'pixels' ? value : JSON.stringify(value)
    if (byValue.has(signature)) return byValue.get(signature)
    const id = rows.length
    rows.push(value)
    byValue.set(signature, id)
    return id
  }
  // All three taps run synchronously. Keep only the immutable encoding in the archive.
  const luminance = new Uint8Array(width * height)
  const luma = (r, g, b) => Math.round(0.299 * r + 0.587 * g + 0.114 * b)
  const storePixels = () =>
    intern('pixels', luminance.toBase64?.() ?? btoa(String.fromCharCode(...luminance)))
  const indexed = (fb, colors) => {
    for (let y = 0; y < height; y++) {
      const row = Math.floor(((y + 0.5) * fb.height) / height) * fb.width
      for (let x = 0; x < width; x++) {
        const index = row + Math.floor(((x + 0.5) * fb.width) / width)
        const rgb = colors[fb.indices[index]]
        luminance[y * width + x] = rgb ? luma(rgb[0], rgb[1], rgb[2]) : 0
      }
    }
    return storePixels()
  }
  const canvasPixels = (canvas) => {
    samples.drawImage(canvas, 0, 0, width, height)
    const data = samples.getImageData(0, 0, width, height).data
    for (let i = 0; i < data.length; i += 4)
      luminance[i / 4] = luma(data[i], data[i + 1], data[i + 2])
    return storePixels()
  }
  const tintMeans = (canvas) => {
    tintProbe.drawImage(canvas, 0, 0, 8, 5)
    const data = tintProbe.getImageData(0, 0, 8, 5).data
    const channels = [0, 0, 0]
    for (let i = 0; i < data.length; i += 4)
      for (let channel = 0; channel < 3; channel++) channels[channel] += data[i + channel]
    return channels.map((sum) => sum / 40)
  }

  let armed = false
  let world = null
  let dialogue = null
  let dialogueWait = null
  let backdrop = null
  let ink = []
  let cover = []
  let cinematic = false
  let overflow = false
  let tintAudit
  globalThis.__bossForeground = {
    dialoguePainted(id, slots, wait) {
      if (!armed || !allowed.has(id)) return
      dialogue = intern('dialogue', slots)
      dialogueWait = wait
      return frames.length
    },
  }
  // Sample the last submitted image before the engine updates the next
  // one. An independent RAF callback is allowed to run after that update.
  let nextSample
  // Continuous map rebinding forwards world as a bare function. Keep the
  // pending read local to this observer, independent of its call receiver.
  function beforeRefresh() {
    const sample = nextSample
    nextSample = undefined
    sample?.()
  }
  globalThis.__palacePresentation = {
    onRefresh(callback) {
      if (nextSample && callback) throw new Error('overlapping presentation samples')
      nextSample = callback
    },
    beforeRefresh,
    arm() {
      armed = true
    },
    seal() {
      armed = false
    },
    hasPaintedWorld() {
      return frames.some(({ painted }) => painted)
    },
    map(map, id) {
      maps.set(map, typeof id === 'number' ? `map-${String(id).padStart(3, '0')}` : id)
    },
    gameFollower(actors, id, assetId, frame, position, facing, sprite, drawOrder) {
      if (!armed) return
      const [x, y] = position
      actors[id] = {
        assetId,
        frame,
        position,
        facing,
        drawOrder,
        frameResourceId: globalThis.__e2eRecordSpriteFrame?.(sprite),
        geometry: {
          worldRect: [x - sprite.anchorX, y + 4 - sprite.anchorY, sprite.width, sprite.height],
        },
      }
    },
    reforgeFollower(id, sprite, { pos }, definition, frame, facing) {
      if (armed)
        globalThis.__e2eNpcDrawSources.set(sprite, {
          id,
          frame,
          facing,
          position: [pos.col, pos.row, pos.height],
          assetId: definition.id,
          resourceAssetId: definition.asset,
          spriteSource: definition.id,
        })
      return sprite
    },
    ink(...draw) {
      if (armed) ink.push(draw)
    },
    cover(tile, rect, depth, revealedParty, owners) {
      if (armed) cover.push({ tile, rect, depth, revealedParty, ...(owners ? { owners } : {}) })
    },
    world(id, map, camera, actors, ambience, partyLayer) {
      // A full world pass may occupy most of the refresh. Give a pending
      // dialogue reader one last look at the prior submission before this
      // one replaces it. The reader still checks frame identity and age.
      if (nextSample) beforeRefresh()
      if (!armed || !allowed.has(id)) return
      if (!maps.has(map) || !actors) {
        if (errors.length < 20)
          errors.push({ kind: 'unbound-world-pass', frame: frames.length, scene: id })
        return
      }
      // The cover pass sees a queued companion even after its last pixel
      // has left the viewport. Keep these sources separate from the cast.
      const outside = []
      const cast = []
      for (const [actor, pose] of Object.entries(actors)) {
        const [x, y, w, h] = pose.geometry.worldRect
        const visible =
          x + w > camera.x && y + h > camera.y && x < camera.x + 320 && y < camera.y + 200
        if (!visible && !/^party-member-[1-9][0-9]*$/u.test(actor)) continue
        const [col, row, height = 0] = pose.position
        const target = visible ? cast : outside
        target.push({
          id: actor,
          position:
            engine === 'game' ? pose.position : [16 * (col - row), 8 * (col + row) - 16 * height],
          facing: pose.facing,
          asset: engine === 'game' ? pose.assetId : pose.resourceAssetId,
          frame: pose.frame,
          frameResourceId: pose.frameResourceId,
          rect: pose.geometry.worldRect,
          drawOrder: pose.drawOrder,
        })
      }
      cast.sort((a, b) => a.drawOrder - b.drawOrder)
      const coverOwners = cover.some(({ owners }) => owners)
        ? Object.fromEntries(
            Object.entries(actors)
              .filter(([actor]) => actor === 'party' || /^party-member-[1-9][0-9]*$/u.test(actor))
              .map(([actor, pose]) => {
                const [col, row, height] = pose.position
                return [
                  actor,
                  { rect: pose.geometry.worldRect, groundY: 8 * (col + row) - 16 * height },
                ]
              }),
          )
        : null
      world = intern('world', {
        scene: id,
        map: maps.get(map),
        camera: [camera.x, camera.y],
        ambience,
        cast,
        ...(outside.length ? { clippedCompanions: outside } : {}),
        cover,
        ...(coverOwners ? { coverOwners, partyLayer } : {}),
      })
    },
    indexedBackdrop(fb, colors) {
      if (armed && colors) backdrop = indexed(fb, colors)
    },
    canvasBackdrop(canvas, drawn) {
      if (!armed) return
      backdrop = canvasPixels(canvas)
      cinematic = drawn
    },
    beforeTint(canvas) {
      if (armed && tintProbe) return tintMeans(canvas)
    },
    afterTint(canvas, before) {
      if (before) tintAudit = { before, after: tintMeans(canvas) }
    },
    commit(canvas, effects) {
      if (!armed || overflow) return
      if (frames.length >= 40_000) {
        overflow = true
        return
      }
      const previous = frames.at(-1)
      frames.push({
        id: frames.length,
        atMs: performance.now(),
        world: world ?? (effects.held ? (previous?.world ?? null) : null),
        dialogue: dialogue ?? (effects.held ? (previous?.dialogue ?? null) : null),
        dialogueWait: effects.held ? (previous?.dialogueWait ?? null) : dialogueWait,
        ink: effects.held ? (previous?.ink ?? null) : intern('ink', ink),
        backdrop,
        cinematic,
        effects,
        ...(tintAudit ? { tintAudit } : {}),
        painted: world !== null,
        pixels: canvasPixels(canvas),
      })
      world = dialogue = dialogueWait = backdrop = null
      ink = []
      cover = []
      cinematic = false
      tintAudit = undefined
    },
    read() {
      return {
        engine,
        width,
        height,
        frames,
        media,
        errors,
        overflow,
        worlds: tables.world.rows,
        dialogues: tables.dialogue.rows,
        ink: tables.ink.rows,
        pixels: tables.pixels.rows,
      }
    },
  }
  globalThis.__e2eSceneHandoff = {
    sample(output, captureFrame, atMs) {
      if (!armed || !frames.length || overflow) return
      if (media.length >= 40_000) {
        overflow = true
        return
      }
      media.push({ captureFrame, atMs, native: frames.at(-1).id, pixels: canvasPixels(output) })
    },
  }
}

/** Call after installing the underlying script and dialogue producers in the same init script. */
export function palacePresentationObserver(engine, scenes = ['s020'], auditAmbience = false) {
  return `(${installPalacePresentation})(${JSON.stringify(engine)}, ${JSON.stringify(scenes)}, ${auditAmbience});(${installRenderedDialogueObservation})()`
}
