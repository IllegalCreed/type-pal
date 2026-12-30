import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import ts from 'typescript'
import { instrumentKitchenTrace, KITCHEN_TRACE_TARGETS } from './kitchen-trace-plugin.mjs'

test('003 actual AST retains reviewed commit/save hooks and observes selected rendered frames', () => {
  for (const file of KITCHEN_TRACE_TARGETS) {
    const source = readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8'),
      result = instrumentKitchenTrace(source, file)
    assert.equal(
      ts.createSourceFile(file, result.code, ts.ScriptTarget.Latest, true).parseDiagnostics.length,
      0,
    )
    if (file.endsWith('/reforge/src/main.ts')) {
      assert.equal(result.anchors.commitNudgeParty, 1)
      assert.equal(result.anchors.restorePayloadCommitted, 1)
      assert(
        result.code.includes(
          '__kitchenRestoreCommitted?.(captureCurrentSavePayload(),payload,globalThis.__openingCauseRuntimeLoadId?.(payload))',
        ),
      )
    }
    if (file.endsWith('/present/present.ts')) assert.equal(result.anchors.actualGamePartyFrame, 1)
    if (file.endsWith('/world-scene-presentation.ts'))
      assert.equal(result.anchors.actualReforgePartyFrame, 1)
  }
})
test('003 actual synchronous nudge commit observes post-body gait even on thrown camera update', () => {
  const file = 'packages/reforge/src/main.ts'
  const source = readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8')
  const code = instrumentKitchenTrace(source, file).code
  const ast = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true)
  const matches = []
  const walk = (node) => {
    if (ts.isPropertyAssignment(node) && node.name.getText(ast) === 'nudgeParty')
      matches.push(node.initializer.getText(ast))
    ts.forEachChild(node, walk)
  }
  walk(ast)
  assert.equal(matches.length, 1)
  for (const failCamera of [false, true]) {
    const cameraError = failCamera ? new Error('camera failed') : undefined
    const { points, caught, displaced, trail } = new Function(
      'cameraError',
      `
      'use strict';
      const points=[], player={pos:{col:0,row:0}}, trail=[], facing='right';
      const canonicalScript={vars:{'sys:partyLayer':8}};
      let walking=false, stepFrame=1;
      const runner={running:true}; let displacedParty=null,authoredPartyFacing={owner:runner,facing:'left'};
      const takeByScript=()=>{}, pixelDeltaToGridDelta=(dx,dy)=>({dcol:dx,drow:dy}),
        recordDeparture=(path,pos,dir,departure)=>path.push({pos:{...pos},dir,departure}),
        displacementFacing=()=>facing, worldPresentation={clearPartyPoses:()=>{}},
        updateCamera=()=>{if(cameraError)throw cameraError},
        __openingPoint=(source)=>points.push({
          source,pos:{...player.pos},partyLayer:canonicalScript.vars['sys:partyLayer']??0,walking,stepFrame,
          authoredFacing:authoredPartyFacing?.facing??null,
        });
      const nudge=${matches[0]};
      let caught; try {nudge(10,10,0)} catch(error) {caught=error}
      return {points,caught,trail,displaced:displacedParty?.owner===runner && displacedParty.facing===facing};
    `,
    )(cameraError)
    assert.equal(caught, cameraError)
    assert.equal(displaced, true)
    assert.deepEqual(trail, [{ pos: { col: 10, row: 10 }, dir: 'right', departure: 'right' }])
    assert.deepEqual(
      points.map((p) => p.source),
      ['before:nudgeParty', 'commit:nudgeParty'],
    )
    assert.equal(points[0].stepFrame, 1)
    assert.equal(points[0].authoredFacing, 'left')
    assert.deepEqual(points[1], {
      source: 'commit:nudgeParty',
      pos: { col: 10, row: 10 },
      partyLayer: 0,
      walking: true,
      stepFrame: 2,
      authoredFacing: null,
    })
  }
})
test('003 frame anchors fail closed when actual selected leader draw is removed', () => {
  for (const file of [
    'packages/game/src/present/present.ts',
    'packages/reforge/src/world-scene-presentation.ts',
  ]) {
    const source = readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8')
    assert.throws(
      () =>
        instrumentKitchenTrace(
          source.replace(
            file.includes('/game/') ? 'if (partyFrame)' : 'sprites.push(partySprite(leaderFrame,',
            file.includes('/game/')
              ? 'if (partyFrame && true)'
              : 'sprites.push(partySprite(otherFrame,',
          ),
          file,
        ),
      /census changed|render evidence anchors changed/,
    )
  }
})
