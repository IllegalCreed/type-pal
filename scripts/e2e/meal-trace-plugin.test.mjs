import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import ts from 'typescript'
import { instrumentMealTrace, MEAL_TRACE_TARGETS } from './meal-trace-plugin.mjs'

test('004 actual isolated transforms retain reviewed restore/commit and menu dispatch/render anchors', () => {
  for (const file of MEAL_TRACE_TARGETS) {
    const source = readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8'),
      result = instrumentMealTrace(source, file)
    assert.equal(
      ts.createSourceFile(file, result.code, ts.ScriptTarget.Latest, true).parseDiagnostics.length,
      0,
    )
    if (file.endsWith('/reforge/src/main.ts')) {
      assert.equal(result.anchors.actualReforgeMenuRender, 1)
      assert.equal(result.anchors.restorePayloadCommitted, 1)
      assert(result.code.includes("'e15','e16','e19','e20','e24','e25','e26'"))
    }
    if (file.endsWith('/menu-session.ts')) assert.equal(result.anchors.actualReforgeItemDispatch, 1)
    if (file.endsWith('/event-system.ts')) assert.equal(result.anchors.actualGameItemDispatch, 1)
  }
})

test('004 dispatch and rendered-view census fails closed under primary-source anchor removal', () => {
  for (const [file, from, to] of [
    ['packages/reforge/src/main.ts', 'if (menus.active) {', 'if (menus.active && true) {'],
    [
      'packages/reforge/src/menu/menu-session.ts',
      'private dispatchItemUse(',
      'private changedDispatch(',
    ],
    [
      'packages/game/src/core/event-system.ts',
      'export function startOverworldItemScript(',
      'export function changedUse(',
    ],
  ]) {
    const source = readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8')
    assert(source.includes(from))
    assert.throws(
      () => instrumentMealTrace(source.replaceAll(from, to), file),
      /meal actual menu\/dispatch census changed/,
    )
  }
})

test('004 observes actual synchronous materialization before player placement and preserves original throws', () => {
  const file = 'packages/reforge/src/main.ts',
    source = readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8')
  const transformed = instrumentMealTrace(source, file)
  assert.equal(transformed.anchors.actualSceneMaterialization, 1)
  const execute = (code, fails) => {
    const ast = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true)
    const functions = []
    const find = (node) => {
      if (
        ts.isFunctionDeclaration(node) &&
        ['commitSceneSwitch', 'clearArrivalPose'].includes(node.name?.text)
      )
        functions.push(node)
      ts.forEachChild(node, find)
    }
    find(ast)
    assert.equal(functions.length, 2)
    const body = ts.transpileModule(functions.map((fn) => fn.getText(ast)).join('\n'), {
      compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
    }).outputText
    return new Function(
      'fails',
      `
      'use strict';
      const points=[], failure=new Error('actual commit failed'), player={pos:{col:1,row:1}},
        spriteCache={prune:()=>{}}, resetFrameAnimationPresentation=()=>{},
        canonicalScript={vars:{'sys:partyLayer':8}},worldPresentation={clearPartyPoses() {}},
        activeScene={scene:{id:'old'},commit(plan){this.scene={id:'new'};if(fails)throw failure}},
        seedFormationTrail=()=>[], followerFrozen=[], followerPos=[], followerAuth=new Map(),
        motion={resetCadence:()=>{}}, updateCamera=()=>{}, bgm={stop:()=>{},play:()=>{}},
        __openingPoint=source=>points.push({source,scene:activeScene.scene.id,pos:{...player.pos}});
      let displacedParty={owner:{}},facing='up',authoredPartyFacing=null,walking=true,stepFrame=2,trail=[],caught;
      ${body}
      try{commitSceneSwitch({neededSprites:[],spawn:{pos:{col:2,row:3},facing:'down'},def:{}},{})}catch(error){if(error!==failure)throw error; caught=error}
      return {points,state:{arrivalCleared:displacedParty===null,pos:player.pos,facing,partyLayer:canonicalScript.vars['sys:partyLayer'],walking,stepFrame,trail},sameThrow:caught===failure};
    `,
    )(fails)
  }
  for (const fails of [false, true]) {
    const original = execute(source, fails),
      instrumented = execute(transformed.code, fails)
    assert.deepEqual(instrumented.state, original.state)
    assert.equal(original.sameThrow, fails)
    assert.equal(instrumented.sameThrow, fails)
    assert.deepEqual(original.state, {
      arrivalCleared: !fails,
      pos: fails ? { col: 1, row: 1 } : { col: 2, row: 3 },
      facing: fails ? 'up' : 'down',
      partyLayer: fails ? 8 : undefined,
      walking: fails,
      stepFrame: fails ? 2 : 0,
      trail: [],
    })
    const success = instrumented.points.filter((p) => p.source === 'commit:scene-materialization')
    if (fails)
      assert.deepEqual(success, [], 'throwing materialization cannot emit a successful commit')
    else
      assert.deepEqual(success, [
        { source: 'commit:scene-materialization', scene: 'new', pos: { col: 1, row: 1 } },
      ])
  }
  assert.throws(
    () =>
      instrumentMealTrace(
        source.replace(
          'activeScene.commit(plan, restoreActions)',
          'activeScene.changed(plan, restoreActions)',
        ),
        file,
      ),
    /census/,
  )
  assert.throws(
    () =>
      instrumentMealTrace(
        source.replace(
          'activeScene.commit(plan, restoreActions)',
          'await activeScene.commit(plan, restoreActions)',
        ),
        file,
      ),
    /asynchronous|parse|census|not a direct statement/,
  )
})
