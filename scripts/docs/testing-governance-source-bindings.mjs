import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'
import { parseTerminalJson } from './terminal-json.mjs'
import {
  battleFoundationPublication,
  createPublicationReplay,
  reportWithoutTestingMetadata,
  testingCatalogPath,
} from './testing-published-source-bindings.mjs'
import { assertTestingBridgeReference, testingBridgeSources } from './testing-source-bridge.mjs'

// Rebind the four shared comparison callers before checking the separate 039 append.
// Execution, claims, statuses and all earlier history come from the accepted 038 tree.
const villageBindings = new Map([
  [
    'e2e-037',
    {
      scope: '复核入村读回第一步的实绘和农夫动作节拍，保留原执行和验收范围。',
      callers: [
        [
          'scripts/e2e/baihe-draws.mjs',
          '71-78',
          '0f9b2a5a70f8111257c619a8cf9eae3ee681db39092d92039d0c9cfde40f5aa8',
        ],
        [
          'scripts/e2e/baihe-farmer.mjs',
          '86-93',
          '6a2d22a5df93895a80cdee34893ad3cf88850f320683a2b75a3c7315636cdf26',
        ],
      ],
    },
  ],
  [
    'e2e-038',
    {
      scope: '复核煎药节拍、巡走与追逐，区分读档恢复和移动，保留原执行和验收范围。',
      callers: [
        [
          'scripts/e2e/baihe-prescription-draws.mjs',
          '408-415',
          'b5b50ddfcf0ae361206a130f818744b58f3fda587e821d5c563c8c24c92f3504',
        ],
        [
          'scripts/e2e/baihe-background.mjs',
          '386-393',
          'd37fd63169aa292f759338ebd113c7b59c8bf5904688323e78e752710d421cc4',
        ],
      ],
    },
  ],
])

const gateBindings = new Map([
  [
    'e2e-038',
    {
      scope: '核白河村巡行和药炉实绘，复核两版追击步态来源，保留原执行和验收范围。',
      callers: [
        [
          'scripts/e2e/baihe-background.mjs',
          '387-394',
          'ab86a17b89a76979185a48b2a1293ab89e0f154f73a07063b515cfd6c74f799c',
        ],
      ],
    },
  ],
  [
    'e2e-039',
    {
      scope: '核转场首亮时巡行者步态变更与相邻实绘的亮度，保留原执行和验收范围。',
      callers: [
        [
          'scripts/e2e/baihe-ingredients-draws.mjs',
          '386-393',
          '8dbfca9eb51f5287c8aba47719850aee6b8a02278e8d1abf5db720d2df6caf75',
        ],
      ],
    },
  ],
])

// The chapter replay continues the previous music without reopening a save.
// Rebind only the changed callers of the five previously accepted stages.
const returnBindings = new Map([
  [
    'e2e-037',
    {
      scope:
        '复核农夫动作计时。打开背包暂停时核剩余时长，恢复后核新截止时间和首个到期帧。原执行与验收范围不变。',
      callers: [
        [
          'scripts/e2e/baihe-farmer.mjs',
          '109-116',
          'f7193a0f8e32d13675c7a8c468b26aeb08864cbdcf97f435c1107d42aebceb16',
        ],
      ],
    },
  ],
  [
    'e2e-038',
    {
      scope:
        '核白河村巡行来源和韩家配乐。连续入场延续村中曲目，独立读档仍核启动顺序。保留原验收边界。',
      callers: [
        [
          'scripts/e2e/baihe-prescription-compare.mjs',
          '177-184',
          'cfbd34504dd7ca37862c6db42c76f31a9929c3fd1b7e344dcc84c2c12ff968cb',
        ],
        [
          'scripts/e2e/baihe-background.mjs',
          '388-395',
          'e354e3b6b1c6985867f14d78ceeec413f015f2de3e526ef78c9b9b0ff319f54b',
        ],
      ],
    },
  ],
  [
    'e2e-039',
    {
      scope:
        '核采药配乐与取物音效。捕兽夹按 Game 逻辑拍和 Reforge 同次调用等待 100 毫秒后提交的隐藏指令复核。原执行与验收范围不变。',
      callers: [
        [
          'scripts/e2e/baihe-ingredients-compare.mjs',
          '57-64',
          'ef3c57d53ba8ba8a2c40c355673adcf25f31004779ce2e9a19aca1687ffd2dce',
        ],
        [
          'scripts/e2e/baihe-ingredients-draws.mjs',
          '489-496',
          '247faa918769c1322a44c4d18aa83d42e190f0c8cda438dd93fa359694923829',
        ],
      ],
    },
  ],
  [
    'e2e-040',
    {
      date: '2026-12-27',
      evidence: 'docs/tasks/evidence/E2E-CH3-1-revisit-20261227.md',
      scope:
        '核服药前后的曲目和菜单光标、换场时的画面与调色节拍、归队资源加载时的对白清页，以及按菜单键后的站姿。另从单段与连续实录复算，保留原执行和验收结论。',
      callers: [
        [
          'scripts/e2e/baihe-recovery-compare.mjs',
          '23-30',
          '8a4e03bdf4f8cef3f86f41447da6c440fcf76debed5cb5682db85988f33fdcb4',
        ],
        [
          'scripts/e2e/baihe-recovery-draws.mjs',
          '351-358',
          '6653ea6ae94ff2d6e523754cacae83e56f276943cd91453c4a1bfaa31825f5fc',
        ],
        [
          'scripts/e2e/baihe-recovery-dialogue.mjs',
          '132-139',
          '2973f229fa5224058e202b47cdceb3485d765b4b8ce52ef364b88c1a5370a047',
        ],
        [
          'scripts/e2e/baihe-recovery-state.mjs',
          '6-13',
          '1d18dfef6eec5f95a56c3e1fcff0e4032fe0a55a15c9f80b74b0476981206526',
        ],
        [
          'scripts/e2e/baihe-recovery-state.mjs',
          '78-85',
          '1d18dfef6eec5f95a56c3e1fcff0e4032fe0a55a15c9f80b74b0476981206526',
        ],
      ],
    },
  ],
  [
    'e2e-041',
    {
      scope: '核山门队形、独立读回试走和路僧初问、复问各自恢复的巡逻位置。原执行与验收范围不变。',
      callers: [
        [
          'scripts/e2e/jade-gate-party.mjs',
          '37-44',
          '782a10900735b490490e57f87672235b207e795d69b747eaffb53150d6621ad5',
        ],
        [
          'scripts/e2e/jade-gate-ambient.mjs',
          '272-279',
          '621dd957aa494489480567e73586f34aa130b640445eff565a02ec0700274ed2',
        ],
      ],
    },
  ],
])

// Rebind only the courtyard and split callers. Both earlier publications retain their own runs.
const guiyinBindings = new Map([
  [
    'e2e-038',
    {
      date: '2026-12-27',
      scope:
        '核 038 院内首屏蝴蝶变帧与照明。仅复用原有 courtyardLight 校验，保留独立分片的原始执行与裁定。',
      callers: [
        [
          'scripts/e2e/baihe-prescription-draws.mjs',
          '408-415',
          '2a12b40b12882bde55d3381df42cf1f19bdfa242893ed7041c6c19a226b3f994',
        ],
      ],
    },
  ],
  [
    'e2e-042-052',
    {
      date: '2026-12-27',
      scope:
        '核第三章分屏仍取回村终点、完整双端边界和分屏前重比。第四章另核扬州城外终点。保留原执行与验收范围。',
      callers: [
        [
          'scripts/e2e/continuous-story-split.mjs',
          '33-40',
          'a70057036cbc51c9aaf3fcc367d45b0fe68a6620ee51557af1bd25cd6f68905d',
        ],
      ],
    },
  ],
])

const yangzhouBindings = new Map([
  [
    'editor-command-form-families',
    {
      date: '2026-12-27',
      scope: '复核旁白切换至预制人物仍使用项目内人物 ID，保留原验证范围。',
      callers: [
        [
          'packages/editor/src/ui/CommandForm.dialogue-cue.test.tsx',
          '34-52',
          '2d54232931285d299de8a4dc0bb2d043e4dd78915a2365d19183a55d1b92bb79',
        ],
      ],
    },
  ],
  [
    'game-script-corrections',
    {
      date: '2026-12-27',
      scope: '核补充场景对象的调用位置，区分本次剧情精灵预载与原脚本纠错，保留原执行结论。',
      callers: [
        [
          'packages/game/src/shell/bootstrap.ts',
          '357',
          '7a9ef2e80fe2dff89d6c12d6aa7cf70581d6362a161356e7da81aabd9d8e392b',
        ],
      ],
    },
  ],
  [
    'e2e-042-052',
    {
      date: '2026-12-27',
      scope: '复核回村交接和终点仍按第三章裁定。新增两章分屏不改旧录像与结论。',
      callers: [
        [
          'scripts/e2e/continuous-story-split.mjs',
          '47-54',
          '79b461ab74f232d8b10ba53b87da4910660e81bd99d2b840fde6df426eb63fd7',
        ],
      ],
    },
  ],
  [
    'e2e-053-065',
    {
      date: '2026-12-27',
      scope: '复核鬼阴山下山路线、追击和遮挡，第四章分屏仍停在扬州门外。保留原验证记录。',
      callers: [
        [
          'scripts/e2e/guiyin-hike-compare.mjs',
          '47-49',
          'e8f814cbe4c28ccb359900d733361c4dae8b058a82f6519b36e57f794994f8ca',
        ],
        [
          'scripts/e2e/guiyin-hike-cast.mjs',
          '128-135',
          '9072c68c0a7fffedf7f704b6e48ad19693f61989aab8945c01e8208cea632202',
        ],
        [
          'scripts/e2e/continuous-story-split.mjs',
          '47-54',
          '79b461ab74f232d8b10ba53b87da4910660e81bd99d2b840fde6df426eb63fd7',
        ],
      ],
    },
  ],
])

// The same split source selects the terminal state and cuts the city and mountain recordings.
const capitalSplit = (lines) => [
  'scripts/e2e/continuous-story-split.mjs',
  lines,
  '06edf316c4c1cbc9a0feffaa7eb452a56a1dfcd167211392aa63695e37c92754',
]
const splitExit = capitalSplit('48-57')
const splitCut = capitalSplit('366-373')
const capitalBindings = new Map([
  [
    'game-script-corrections',
    {
      date: '2026-12-28',
      scope: '复核补充场景对象的调用点。读档保留下次入场才消费的游标覆盖，沿用原脚本纠错结论。',
      callers: [
        [
          'packages/game/src/shell/bootstrap.ts',
          '357',
          'b229d99d520d17c27192045a6c0cfcb3d8ba40c794a73613ef7a8db5df0b9a83',
        ],
      ],
    },
  ],
  [
    'e2e-038',
    {
      date: '2026-12-28',
      scope: '复核庭院巡逻对移动版本的识别，保留原巡走几何、煎药过程和实测结果。',
      callers: [
        [
          'scripts/e2e/baihe-background.mjs',
          '391-398',
          'be8aa5ff62c58c6317f84224ade6faf26e05e84ab4483361cc6d8a0cc43acfb3',
        ],
      ],
    },
  ],
  [
    'e2e-042-052',
    {
      date: '2026-12-28',
      scope: '分屏新增蜀山山门终点。第三章仍以返回白河村还权为准，保留原录制和结论。',
      callers: [splitExit],
    },
  ],
  [
    'e2e-053-065',
    {
      date: '2026-12-28',
      scope: '复核分屏终点的章节选择，第四章仍在扬州城外还权，保留原录制和结论。',
      callers: [splitExit],
    },
  ],
  [
    'e2e-066-081',
    {
      date: '2026-12-28',
      scope: '复核第五章从同页录制中按出城边界分片。保留原扬州段及结论。',
      callers: [splitCut],
    },
  ],
  [
    'e2e-082-096',
    {
      date: '2026-12-28',
      scope:
        '新增月如带队的核验路径。复核原领队步相、分屏边界及末帧的实际覆盖时段，保留第六章原录制和结论。',
      callers: [
        [
          'scripts/e2e/mountain-dialogue.mjs',
          '166-173',
          '07858aa0a77a15aca5962a0573f055676c4caa6a9678a11acbe28a20a4240af5',
        ],
        [
          'scripts/e2e/continuous-media-probe.mjs',
          '65-90',
          '5a409c77291c23cb87705d3d4ec518242e9af885e9363145a77035cd5f3df22b',
        ],
        splitCut,
      ],
    },
  ],
])

// The same split source selects the terminal state and cuts the previous chapter recordings.
const shushanSplit = (lines) => [
  'scripts/e2e/continuous-story-split.mjs',
  lines,
  '6df0fea2197f245a14cc59621cd27906f1757e622901645f3855ff591dc2e2c2',
]
const shushanExit = shushanSplit('49-60')
const shushanCut = shushanSplit('369-376')
const shushanBindings = new Map([
  [
    'game-script-corrections',
    {
      date: '2026-12-30',
      scope:
        '启动时仍补全当前地图的静态对象。换图沿用已选调色板，未改变该处的对象补全。保留原验证及版本。',
      callers: [
        [
          'packages/game/src/shell/bootstrap.ts',
          '357',
          'd4754ea7552679b2604fafaf23ec6ee432efcf03d2951872fc01e1984609045b',
        ],
      ],
    },
  ],
  [
    'q2-battle-foundation',
    {
      date: '2026-12-30',
      scope: '复核敌方脚本恢复后行动队列耗尽时的收尾入口。原战斗试验、版本和判定保持不变。',
      callers: [
        [
          'packages/game/src/core/battle/battle-system.ts',
          '2846',
          '3e805f65b46eb991214c9ca063dccab24b646ef3a66a38f33e3b3a2a98afb7db',
        ],
      ],
    },
  ],
  [
    'e2e-042-052',
    {
      date: '2026-12-30',
      scope: '复核白河村还权的分屏终点。第三章仍取原回村终档，保留原录制和判定。',
      callers: [shushanExit],
    },
  ],
  [
    'e2e-053-065',
    {
      date: '2026-12-30',
      scope: '复核扬州城外还权的分屏终点。第四章仍取原城外终档，保留原录制和判定。',
      callers: [shushanExit],
    },
  ],
  [
    'e2e-066-081',
    {
      date: '2026-12-30',
      scope: '核对同页录制的分片边界。第五章仍使用原扬州段，保留原录制和判定。',
      callers: [shushanCut],
    },
  ],
  [
    'e2e-082-096',
    {
      date: '2026-12-30',
      scope: '核对同页录制的分片边界。第六章仍使用原山道段，保留原录制和判定。',
      callers: [shushanCut],
    },
  ],
  [
    'e2e-097-120',
    {
      date: '2026-12-30',
      scope: '复核蝶恋结局的直接入口、跨段交接、单段分屏选项和同页山门还权终点。保留原录制和判定。',
      callers: [
        [
          'scripts/e2e/capital-sacrifice.mjs',
          '80-80',
          '5ab0a18e7062daf5fc35efbeea3ab1c49c22eb91a8b3f1156bcb82dc6042443f',
        ],
        [
          'scripts/e2e/suzhou-encounter-handoff.mjs',
          '176-183',
          'cefb376859611a1a51a457c2c26fd2488d0a5c3021c012bf16771b8ba809000f',
        ],
        [
          'scripts/e2e/capital-split.mjs',
          '15-16',
          '53da6996bfb4c3a7562e2be61df71de0238f685d015a83e3749e53fde0a230ab',
        ],
        [...shushanExit, 'const finalControl ='],
      ],
    },
  ],
])

// A terminal lookup changed. The 081 cut still uses the shared recording.
const miaoSplit = (lines) => [
  'scripts/e2e/continuous-story-split.mjs',
  lines,
  'ad923f9f42071b67f7c694b2a5547cb6f545dac7728e8009d45e99b87ccb2a77',
]
const miaoExit = miaoSplit('45')
const miaoCut = miaoSplit('354-361')
const miaoAmbience = [
  'scripts/e2e/yangzhou-ambient.mjs',
  '26-33',
  'f0dd634a8d6a6944e2108a80dc715b76af746b2b83febc5fb369440973d51f9e',
]
const miaoBindings = new Map([
  [
    'game-script-corrections',
    {
      date: '2027-01-01',
      scope:
        '鬼阴坛告别的断言和入口不变。同文件中桃花林阿奴退场改为一次进场完成，回访及恢复后不再揭场。保留原验证及版本。',
      callers: [
        [
          'packages/reforge/src/pal-story-corrections.test.ts',
          '5-5',
          '14a4dbf1afb375b088132d0b2c24ce7c6a71ce2a66056631cb1765e809dc9acd',
        ],
      ],
    },
  ],
  [
    'e2e-038',
    {
      date: '2027-01-01',
      scope: '复核菜园人物巡路的来源判别与末步。保留原实录和判定。',
      callers: [
        [
          'scripts/e2e/baihe-background.mjs',
          '393-400',
          '4a0b3d6987315fc9d2d3433dd4f1b3ee3bed605104eaa9cdffc39d8370aa0541',
        ],
      ],
    },
  ],
  [
    'e2e-042-052',
    {
      date: '2027-01-01',
      scope: '核对分屏终点改从章节登记读取后，第三章仍在白河村还权。保留原实录和判定。',
      callers: [miaoExit],
    },
  ],
  [
    'e2e-053-065',
    {
      date: '2027-01-01',
      scope:
        '复核鬼阴山场景动画的帧序和分屏终点。新增的两种动画精灵只在大理出现，第四章仍在扬州城外还权。保留原实录和判定。',
      callers: [
        [
          'scripts/e2e/guiyin-hike-cast.mjs',
          '133-140',
          'd9f02d4a9f8663bf6358682a9a0916de340c7eaca1fd4e9328fabc230b7de8d6',
        ],
        miaoExit,
      ],
    },
  ],
  [
    'e2e-066-081',
    {
      date: '2027-01-01',
      scope: '核对扬州环境声调用者、081 切分位置与原录制边界。保留原实录和判定。',
      callers: [miaoAmbience, miaoCut],
    },
  ],
  [
    'e2e-082-096',
    {
      date: '2027-01-01',
      scope: '核对山道环境声调用者及共用录像中 081 后的起点。保留原实录和判定。',
      callers: [miaoAmbience, miaoCut],
    },
  ],
  [
    'e2e-097-120',
    {
      date: '2027-01-01',
      scope: '核对分屏终点改从章节登记读取后，第七章仍在蜀山山门还权。保留原实录和判定。',
      callers: [miaoExit],
    },
  ],
  [
    'e2e-121-157',
    {
      date: '2027-01-01',
      scope: '核对分屏终点改从章节登记读取后，第八章仍在圣姑家还权。保留原实录和判定。',
      callers: [miaoExit],
    },
  ],
])

export function loadMiaoSourceBindings(base, readBase, readCurrent) {
  return loadVillageBindings(
    base,
    readBase,
    readCurrent,
    miaoBindings,
    'docs/tasks/evidence/E2E-CH9-1-miao-20270101.md',
    'miao-chapter-source-rebinding',
  )
}

export function loadShushanSourceBindings(base, readBase, readCurrent) {
  return loadVillageBindings(
    base,
    readBase,
    readCurrent,
    shushanBindings,
    'docs/tasks/evidence/E2E-CH8-1-shushan-20261230.md',
    'shushan-chapter-source-rebinding',
  )
}

export function loadCapitalSourceBindings(base, readBase, readCurrent) {
  return loadVillageBindings(
    base,
    readBase,
    readCurrent,
    capitalBindings,
    'docs/tasks/evidence/E2E-CH7-1-capital-20261228.md',
    'capital-chapter-source-rebinding',
  )
}

export function loadYangzhouSourceBindings(base, readBase, readCurrent) {
  return loadVillageBindings(
    base,
    readBase,
    readCurrent,
    yangzhouBindings,
    'docs/tasks/evidence/E2E-CH5-1-yangzhou-20261227.md',
    'yangzhou-chapters-source-rebinding',
  )
}

export function loadGuiyinSourceBindings(base, readBase, readCurrent) {
  return loadVillageBindings(
    base,
    readBase,
    readCurrent,
    guiyinBindings,
    'docs/tasks/evidence/E2E-CH4-1-guiyin-20261227.md',
    'guiyin-chapter-source-rebinding',
  )
}

export function loadBaiheReturnSourceBindings(base, readBase, readCurrent) {
  return loadVillageBindings(
    base,
    readBase,
    readCurrent,
    returnBindings,
    'docs/tasks/evidence/E2E-CH3-1-baihe-20261226.md',
    'baihe-chapter-source-rebinding',
  )
}

export function loadBaiheSourceBindings(base, readBase, readCurrent) {
  return loadVillageBindings(
    base,
    readBase,
    readCurrent,
    villageBindings,
    'docs/tasks/evidence/E2E-039-1-baihe-ingredients-20261226.md',
    'baihe-comparison-source-rebinding',
  )
}

export function loadJadeGateSourceBindings(base, readBase, readCurrent) {
  return loadVillageBindings(
    base,
    readBase,
    readCurrent,
    gateBindings,
    'docs/tasks/evidence/E2E-041-1-jade-gate-20261226.md',
    'jade-gate-comparison-source-rebinding',
  )
}

function loadVillageBindings(base, readBase, readCurrent, bindings, evidence, action) {
  const catalog = parseTerminalJson(readBase(testingCatalogPath))
  const before = testingBridgeSources(readBase)
  const sources = testingBridgeSources(readCurrent)
  assert(readCurrent(evidence)?.length, 'village comparison receipt missing')
  const entries = new Map()
  const reboundSources = new Set()
  for (const [
    id,
    { scope, callers, date = '2026-12-26', evidence: receipt = evidence },
  ] of bindings) {
    if (receipt !== evidence)
      assert(readCurrent(receipt)?.length, 'missing stage comparison receipt')
    const entry = catalog.entries.find((row) => row.id === id)
    // A file can supply several anchors. Bind each selected reference in catalog order.
    const paths = callers.map(([path]) => path)
    const previousSourceRefs = entry.sourceRefs.filter((ref) => paths.includes(ref.path))
    assert.deepEqual(
      previousSourceRefs.map((ref) => ref.path),
      paths,
    )
    const sourceRefs = entry.sourceRefs.map((ref) => {
      const index = previousSourceRefs.indexOf(ref)
      if (index === -1) return ref
      const [, lines, sha256, anchor = ref.anchor] = callers[index]
      const current = { ...ref, lines, sha256, anchor }
      assertTestingBridgeReference(ref, before)
      assertTestingBridgeReference(current, sources)
      reboundSources.add(ref.path)
      return current
    })
    const event = {
      action,
      base,
      date,
      evidence: receipt,
      scope,
      previousSourceRefs,
    }
    entries.set(id, { entry, sourceRefs, event })
  }
  function expectedRecord(previous, id, kind) {
    const { entry, sourceRefs, event } = entries.get(id)
    assert.equal(previous.id, id)
    assert.deepEqual(previous.sourceRefs, entry.sourceRefs)
    const history = [...entry.revision.history, event]
    if (kind === 'evidence') {
      assert.deepEqual(previous.history, entry.revision.history)
      return { ...previous, sourceRefs, history }
    }
    assert.deepEqual(previous.revision, entry.revision)
    return { ...previous, sourceRefs, revision: { ...previous.revision, history } }
  }
  const rebound = catalog.entries.map((row) =>
    entries.has(row.id) ? expectedRecord(row, row.id, 'catalog') : row,
  )
  return {
    // Older publications need the precise caller this revision replaced.
    // Every unrelated file still goes through the live reader.
    readPrevious: (path) => (reboundSources.has(path) ? readBase(path) : readCurrent(path)),
    publishedEntry(entry, path) {
      const prior = entries.get(entry.id)
      if (!prior || prior.event.previousSourceRefs.some((ref) => ref.path === path)) return entry
      return isDeepStrictEqual(entry, expectedRecord(prior.entry, entry.id, 'catalog'))
        ? prior.entry
        : entry
    },
    publicationBase: Buffer.from(JSON.stringify({ ...catalog, entries: rebound })),
    restore: createPublicationReplay(catalog, readBase, entries, expectedRecord),
    assertUnchanged() {
      for (const { callers } of bindings.values())
        for (const [path] of callers)
          assert(
            sources.read(path).equals(readCurrent(path)),
            `village source changed during read: ${path}`,
          )
    },
  }
}

const receipt = 'docs/tasks/cards/QUALITY-DOC-SOURCE-ADMISSION-1.md'
const farewellTest = 'packages/reforge/src/pal-story-corrections.test.ts'
const farewellEvent = {
  action: 'story-corrections-oracle-rebinding',
  base: 'dd1fd4bf0aed43ca33bb590c3093caa4ac19b4a1',
  date: '2026-12-19',
  evidence: 'docs/tasks/cards/QUALITY-E2E-SUZHOU-1.md',
  scope: '鬼阴坛告别专测改用共用对白观察，复核现行断言位置。保留原执行与判定。',
}
const priorFarewellHash = '3af77c502ff6f96fc7cc3184181b86793a84003184d1f1b74e6855efb9e9bf12'
const handoverEvent = {
  action: 'insect-handover-source-rebinding',
  base: '722323eb41943b45a04386d4ef383b1baaac466b',
  date: '2026-12-19',
  evidence: 'docs/tasks/cards/QUALITY-REFORGE-EXECUTION-1.md',
  scope: '交虫扣物与复谈断言补入同文件。鬼阴坛告别正文未变，原执行记录与结论保留。',
}
const formId = 'editor-command-form-families'
const formRanges = new Map([
  ['packages/editor/src/ui/CommandForm.tsx', '43-120'],
  ['packages/editor/src/ui/command-form-contract.ts', '62-73'],
])
const formEvent = {
  action: 'command-form-draft-source-rebinding',
  base: '84e65b5c5a759000517996f3038cdfce48caaa82',
  date: '2026-12-20',
  evidence: 'docs/tasks/cards/QUALITY-PAL-SCRIPT-HOSTS-1.md',
  scope: '核对指令表单的四类分派和提交时的种类与对白身份检查。保留原运行记录和判定。',
}
const sceneTest = 'packages/reforge/src/active-scene.test.ts'
const recoverySource = 'packages/content/src/rewards.ts'
const recoveryEvent = {
  action: 'reward-growth-source-rebinding',
  base: '41335ebc9236463c2bfaabc03d41a739d1beecb1',
  date: '2026-12-20',
  evidence: 'docs/tasks/cards/QUALITY-PAL-REIMPORT-1.md',
  scope: '复核战后脚本之后的半恢复。成长校验移动了函数位置，原执行与判定保留。',
  // The intervening battle tool update retained this reference from the first rebinding.
  previousSourceRefs: [
    {
      path: recoverySource,
      anchor: 'export function recoverBattleParty(',
      role: 'post-world-script-half-recovery',
      lines: '271',
      sha256: '9c0753765092ccf6e029ecb3ae63027145bd1c2153857d208be5eda88fb4bd62',
    },
  ],
}

// Each range belongs to one existing claim. The original execution and all other
// sources, including chapter one's earlier main.ts, keep their published identity.
const ranges = new Map([
  [formId, formRanges],
  [
    'runtime-active-scene',
    new Map([
      ['packages/reforge/src/active-scene.ts', '65-94'],
      [sceneTest, '54-79'],
    ]),
  ],
  ['game-script-corrections', new Map([[farewellTest, '5-5']])],
  ['legacy-flat-audit', new Map([['scripts/docs/classify-testing-legacy.mjs', '24-45']])],
  [battleFoundationPublication.id, new Map([[recoverySource, '304-309']])],
])

function updatePointer(claims, id, old, replacement) {
  const claim = claims.find((row) => row.id === `${id}-source-contract`)
  assert.equal(claim?.result, 'source-backed')
  const index = claim.evidence.indexOf(old)
  assert(index >= 0 && index === claim.evidence.lastIndexOf(old))
  claim.evidence[index] = replacement
}

function formReport(previous, pointers) {
  let text = reportWithoutTestingMetadata(previous)
  for (const [old, next] of [
    ...pointers,
    ['Last reviewed: 2026-10-15', 'Last reviewed: 2026-12-20'],
    ['现行二阶段源常量为content22/minimumSave12', '现行二阶段源常量为content23/minimumSave12'],
  ]) {
    assert(text.includes(old) && text.indexOf(old) === text.lastIndexOf(old))
    text = text.replace(old, next)
  }
  return text
}

const battleEvent = {
  action: 'battle-tool-source-rebinding',
  base: 'd0b6e340a50a0bf03a8259781b601f3b2cbf6168',
  date: '2026-12-17',
  evidence: 'docs/tasks/cards/QUALITY-E2E-BATTLE-1.md',
  scope: '按现行双端战斗工具更新来源位置和文件指纹。原执行、画面和判定保留各自版本。',
}

// Pin the ordered replacements (including role, anchor, line and full-file SHA)
// separately from the candidate catalog. Two callers moved to new modules.
function battleTools(catalog, currentCatalog, before, sources) {
  const { id } = battleFoundationPublication
  const entry = catalog.entries.find((row) => row.id === id)
  const successor = currentCatalog.entries.find((row) => row.id === id)
  assert(entry && successor, 'battle publication missing')
  const isTool = (ref) => ref.path.startsWith('scripts/e2e/battle-')
  const refs = successor.sourceRefs.filter(isTool)
  assert.equal(
    createHash('sha256').update(JSON.stringify(refs)).digest('hex'),
    'b7bdd10ea5f94a02702096127beed3e525f36e89259577bb0ca8779b4f7830a9',
    'unexpected battle tool projection',
  )
  const previousSourceRefs = []
  const previous = new Set()
  const current = new Set()
  let index = 0
  const sourceRefs = entry.sourceRefs.map((ref) => {
    if (!isTool(ref)) return ref
    const candidate = refs[index++]
    assert.equal(candidate.role, ref.role)
    assertTestingBridgeReference(ref, before)
    assertTestingBridgeReference(candidate, sources)
    if (!isDeepStrictEqual(candidate, ref)) previousSourceRefs.push(ref)
    previous.add(ref.path)
    current.add(candidate.path)
    return candidate
  })
  assert.equal(index, refs.length)
  return { sourceRefs, previous, current, event: { ...battleEvent, previousSourceRefs } }
}

export function loadGovernanceSourceBindings(admission, readBase, readCurrent) {
  const before = testingBridgeSources(readBase)
  const sources = testingBridgeSources(readCurrent)
  assert(readCurrent(receipt)?.length, 'governance source receipt missing')
  const catalog = parseTerminalJson(readBase(testingCatalogPath))
  assert(readCurrent(battleEvent.evidence)?.length, 'battle tool source receipt missing')
  assert(readCurrent(recoveryEvent.evidence)?.length, 'battle recovery source receipt missing')
  const tools = battleTools(
    catalog,
    parseTerminalJson(readCurrent(testingCatalogPath)),
    before,
    sources,
  )
  assert(readCurrent(farewellEvent.evidence)?.length, 'story oracle receipt missing')
  const checkedPaths = new Set(tools.current)
  const entries = new Map()
  for (const [id, paths] of ranges) {
    const entry = catalog.entries.find((row) => row.id === id)
    assert(entry, `missing publication ${id}`)
    const previousSourceRefs = []
    const battle = id === battleFoundationPublication.id
    const sourceRefs = (battle ? tools.sourceRefs : entry.sourceRefs).map((ref) => {
      if (!paths.has(ref.path)) return ref
      const candidate = { ...ref, lines: paths.get(ref.path), sha256: admission.hashes[ref.path] }
      assertTestingBridgeReference(ref, before)
      assertTestingBridgeReference(candidate, sources)
      checkedPaths.add(candidate.path)
      previousSourceRefs.push(ref)
      return candidate
    })
    assert.deepEqual(new Set(previousSourceRefs.map((ref) => ref.path)), new Set(paths.keys()))
    assert.equal(previousSourceRefs.length, paths.size)
    if (id === formId) {
      assert(readCurrent(formEvent.evidence)?.length, 'command form receipt missing')
      const pointers = previousSourceRefs.map(({ path, lines }) => [
        `${path}:${lines}`,
        `${path}:${paths.get(path)}`,
      ])
      entries.set(id, {
        entry,
        sourceRefs,
        pointers,
        events: [{ ...formEvent, previousSourceRefs }],
        expectedReportText: formReport(readBase(`docs/testing/${entry.canonical}`), pointers),
      })
      continue
    }
    if (id === 'game-script-corrections') {
      assert(readCurrent(handoverEvent.evidence)?.length, 'handover source receipt missing')
      const prior = sourceRefs.find((ref) => ref.path === farewellTest)
      assert(prior)
      entries.set(id, {
        entry,
        sourceRefs,
        events: [
          { ...farewellEvent, previousSourceRefs },
          { ...handoverEvent, previousSourceRefs: [{ ...prior, sha256: priorFarewellHash }] },
        ],
      })
      continue
    }
    const event = {
      action: 'governance-source-rebinding',
      base: admission.baseRevision,
      date: admission.date,
      evidence: receipt,
      previousSourceRefs,
      scope: '复核分类规则、场景提交与旧动作释放、战后半恢复各自的现行来源。沿用原执行和验收边界。',
    }
    const events = battle ? [event, tools.event, recoveryEvent] : [event]
    entries.set(id, { entry, sourceRefs, events })
  }

  function expectedRecord(previous, id, kind) {
    const { entry, sourceRefs, events } = entries.get(id)
    assert.equal(previous.id, id)
    assert.deepEqual(previous.sourceRefs, entry.sourceRefs)
    if (kind === 'evidence') {
      const result = structuredClone(previous)
      if (id === 'runtime-active-scene')
        updatePointer(result.claims, id, `${sceneTest}:53-77`, `${sceneTest}:54-79`)
      if (id === formId)
        for (const [old, next] of entries.get(id).pointers)
          updatePointer(result.claims, id, old, next)
      return { ...result, sourceRefs, history: [...previous.history, ...events] }
    }
    const revision = { ...previous.revision, history: [...previous.revision.history, ...events] }
    return { ...previous, sourceRefs, revision }
  }

  return {
    restore: createPublicationReplay(catalog, readBase, entries, expectedRecord),
    // Earlier publications compare these specific callers against their own Git bytes.
    priorSource(path) {
      return formRanges.has(path) || path === farewellTest || tools.previous.has(path)
        ? before.read(path)
        : undefined
    },
    // Only an exact successor can reuse the previous reader for unchanged refs.
    publishedEntry(entry, path) {
      const old = entries.get(entry.id)?.entry
      if (
        !old ||
        ranges.get(entry.id).has(path) ||
        (entry.id === battleFoundationPublication.id && tools.current.has(path))
      )
        return entry
      return isDeepStrictEqual(entry, expectedRecord(old, old.id, 'catalog')) ? old : entry
    },
    assertUnchanged() {
      for (const path of checkedPaths) {
        assert(
          sources.read(path).equals(readCurrent(path)),
          `governance source changed during read: ${path}`,
        )
      }
    },
  }
}
