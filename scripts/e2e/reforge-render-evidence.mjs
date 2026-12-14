import assert from 'node:assert/strict'
import ts from 'typescript'

export const REFORGE_RENDER_TARGETS = [
  'packages/reforge/src/world-scene-presentation.ts',
  'packages/reforge/src/render.ts',
]

/** Read-only test instrumentation. SpriteDraw identity, never frame identity or an array index,
 * links NPC selection to the native viewport rejection or completed draw in that batch. */
export function instrumentReforgeRenderEvidence(code, file) {
  assert(REFORGE_RENDER_TARGETS.includes(file), `unexpected render evidence source ${file}`)
  const ast = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true)
  assert.equal(ast.parseDiagnostics.length, 0)
  const edits = [],
    anchors = {}
  const insert = (at, text) => edits.push({ at, text })
  const count = (key) => {
    anchors[key] = (anchors[key] ?? 0) + 1
  }
  const walk = (node) => {
    if (file.endsWith('/world-scene-presentation.ts')) {
      if (ts.isMethodDeclaration(node) && node.name.getText(ast) === 'sprites') {
        count('npcDrawIdentity')
        insert(node.body.getStart(ast) + 1, '\nglobalThis.__e2eNpcDrawSources ??= new WeakMap();\n')
      }
      if (
        ts.isCallExpression(node) &&
        node.expression.getText(ast) === 'sprites.push' &&
        ts.isObjectLiteralExpression(node.arguments[0]) &&
        node.arguments[0].properties.some((property) => property.name?.getText(ast) === 'frame')
      ) {
        count('npcDrawSelection')
        const sprite = node.arguments[0]
        insert(
          sprite.getStart(ast),
          '((__sprite) => { globalThis.__e2eNpcDrawSources.set(__sprite, { id:entity.id, frame:frameIndex, position:[entity.pos.col,entity.pos.row,entity.pos.height], facing:entity.facing??"down", assetId:definition.id, resourceAssetId:definition.asset, spriteSource:definition.id }); return __sprite; })(',
        )
        insert(sprite.end, ')')
      }
      if (
        ts.isCallExpression(node) &&
        node.expression.getText(ast) === 'partySprite' &&
        node.arguments[0]?.getText(ast) === 'leaderFrame'
      ) {
        count('partyDrawSelection')
        insert(
          node.getStart(ast),
          '((__sprite) => { globalThis.__e2eNpcDrawSources.set(__sprite, { id:"party", frame:leaderFrameIndex, position:[input.player.pos.col,input.player.pos.row,input.player.pos.height], facing:input.player.facing, assetId:leaderDefinition.id, resourceAssetId:leaderDefinition.asset, spriteSource:leaderDefinition.id }); return __sprite; })(',
        )
        insert(node.end, ')')
      }
    } else {
      if (
        ts.isExpressionStatement(node) &&
        node.expression.getText(ast) === 'b = bakeFrame(frame, this.palette)'
      ) {
        count('bakedFramePayload')
        insert(
          node.end,
          '; globalThis.__e2eBakedSpriteFrames ??= new WeakMap(); globalThis.__e2eBakedSpriteFrames.set(b,{width:frame.width,height:frame.height,pixels:new Uint8Array(frame.pixels),opaque:new Uint8Array(frame.opaque)});',
        )
      }
      if (ts.isMethodDeclaration(node) && node.name.getText(ast) === 'renderScene') {
        count('npcDrawPass')
        insert(
          node.body.getStart(ast) + 1,
          '\nconst __npcDraws = new Map(), __npcViewportCulls = new Map(); let __npcDrawOrder = 0; globalThis.__e2eNpcDrawPasses ??= new WeakMap(); globalThis.__e2eNpcViewportCulls ??= new WeakMap(); globalThis.__e2eNpcViewportCulls.delete(globalThis.__e2eNpcDrawPasses.get(sprites)); globalThis.__e2eNpcDrawPasses.delete(sprites); globalThis.__e2eNpcDrawViews ??= new WeakMap(); globalThis.__e2eNpcDrawViews.delete(sprites);\n',
        )
      }
      if (
        ts.isVariableDeclaration(node) &&
        node.name.getText(ast) === 'rect' &&
        node.initializer?.getText(ast) === 'spriteBlitRect(sprite)'
      ) {
        count('npcBlitGeometry')
        insert(
          node.parent.parent.end,
          ';\nconst __selection = globalThis.__e2eNpcDrawSources?.get(sprite); const __source = __selection && {...__selection,geometry:{worldRect:[rect.x,rect.y,rect.w,rect.h]}}; if (__source) globalThis.__e2eNpcDrawSources.set(sprite,__source);\n',
        )
      }
      if (
        ts.isContinueStatement(node) &&
        ts.isIfStatement(node.parent) &&
        node.parent.expression.getText(ast) ===
          'sprite.eventObject && viewport && !eventObjectInViewport(x, y, rect.w, rect.h, viewport)'
      ) {
        count('npcViewportCull')
        insert(
          node.getStart(ast),
          `{
            if (__source) {
              const { id, ...pose } = __source
              __npcViewportCulls.set(id, {
                ...pose,
                reason: "event-viewport",
                eventViewport: [viewport.width, viewport.height],
                decodedFrame: sprite.frame,
              })
            }
          `,
        )
        insert(node.end, ' }')
      }
      if (
        ts.isForOfStatement(node) &&
        node.expression.getText(ast) === 'entries' &&
        node.statement.getText(ast) === 'entry.draw()'
      ) {
        count('npcDrawCompleted')
        insert(node.statement.getStart(ast), '{ ')
        insert(
          node.end,
          `;
          const selected = globalThis.__e2eNpcDrawSources?.get(entry.sprite)
          if (selected) {
            const { id, ...pose } = selected
            const wantsPixels = globalThis.__e2eWantsNpcPixels?.(id, pose.geometry.worldRect, camera) ?? true
            const resource = wantsPixels
              ? globalThis.__e2eRecordSpriteFrame?.(globalThis.__e2eBakedSpriteFrames?.get(entry.image))
              : null
            __npcDraws.set(id, {
              ...pose, frameResourceId: resource ?? null,
              frameSource: "drawn", drawStatus: "drawn", drawOrder: __npcDrawOrder,
            })
          }
          __npcDrawOrder++
        }
        const __viewTransform = this.ctx.getTransform()
        const __completedDraws = Object.fromEntries(__npcDraws)
        globalThis.__e2eNpcViewportCulls.set(__completedDraws, Object.fromEntries(__npcViewportCulls))
        globalThis.__e2eNpcDrawPasses.set(sprites, __completedDraws)
        globalThis.__e2eNpcDrawViews.set(sprites, {
          camera: { ...camera }, canvasSize: [this.ctx.canvas.width, this.ctx.canvas.height],
          transform: [__viewTransform.a, __viewTransform.b, __viewTransform.c, __viewTransform.d, __viewTransform.e, __viewTransform.f],
          pixelRounding: "round-after-camera",
        })
        `,
        )
      }
    }
    ts.forEachChild(node, walk)
  }
  walk(ast)
  assert.deepEqual(
    anchors,
    file.endsWith('/world-scene-presentation.ts')
      ? { npcDrawIdentity: 1, npcDrawSelection: 1, partyDrawSelection: 1 }
      : {
          bakedFramePayload: 1,
          npcDrawPass: 1,
          npcBlitGeometry: 1,
          npcViewportCull: 1,
          npcDrawCompleted: 1,
        },
    `render evidence anchors changed: ${file}`,
  )
  for (const edit of edits.sort((a, b) => b.at - a.at))
    code = code.slice(0, edit.at) + edit.text + code.slice(edit.at)
  assert.equal(
    ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true).parseDiagnostics.length,
    0,
  )
  return { code, anchors }
}
