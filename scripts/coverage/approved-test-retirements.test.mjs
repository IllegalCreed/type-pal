import assert from 'node:assert/strict'
import test from 'node:test'
import { approvedTestRetirements, isApprovedTestRetirement } from './approved-test-retirements.mjs'

const proof = (approval) => ({
  removal: {
    kind: 'test-count',
    value: approval.file,
    previous: approval.previous,
    current: approval.current,
  },
  previous: {
    file: approval.file,
    testCount: approval.previous,
    identityDigest: approval.previousIdentityDigest,
  },
  current: {
    file: approval.file,
    testCount: approval.current,
    identityDigest: approval.currentIdentityDigest,
  },
  fileSha256: approval.fileSha256,
})

test('批准账只含精确历史/审计文件，运行时不能扩大', () => {
  const palAutoFile = 'packages/reforge/src/pal-unified-steps-content.test.ts'
  const workspaceFile = 'packages/editor/src/ui/SceneScriptWorkspace.test.tsx'
  const scriptEditorFile = 'packages/editor/src/core/script-editor.test.ts'
  const planFile = 'packages/migrate/src/migration-plan.test.ts'
  const historical = approvedTestRetirements.filter(
    (entry) =>
      entry.file !== palAutoFile &&
      entry.file !== workspaceFile &&
      entry.file !== scriptEditorFile &&
      entry.file !== planFile,
  )
  assert.deepEqual(
    approvedTestRetirements.filter(
      (entry) => entry.file === 'packages/reforge/src/pal-inn-stairs-target.test.ts',
    ),
    [
      {
        file: 'packages/reforge/src/pal-inn-stairs-target.test.ts',
        previous: 18,
        current: 13,
        previousIdentityDigest: '219f9c2eeabf703d418c52c2e8a92dd5287f62fc812035cbb801ce75295816e2',
        currentIdentityDigest: '4c2a233777536ca677d4fccd12ec1aeb73cca27dc0ebe4f39c2b8bb24feeb91b',
        fileSha256: 'f4eca614a967daebe30b21c1b4f818ef18faa11eb848dbe899f2be8e2fca5073',
      },
    ],
  )
  assert.deepEqual(
    approvedTestRetirements.filter((entry) => entry.file === palAutoFile),
    [
      {
        file: palAutoFile,
        previous: 5085,
        current: 297,
        previousIdentityDigest: 'a31d21537feab416d48bab556d0ce8dce0b8cdbb54139d65d575c9beb2a63a00',
        currentIdentityDigest: '879f35ae5210dd0171b85aa2bf498688e88b8a48818e2be146a300ad575fba84',
        fileSha256: '3ceacf6cb4c45b3d1e1873d753635aed172590b484d0167a5cd3e2feee6afeab',
      },
      {
        file: palAutoFile,
        previous: 5092,
        current: 5085,
        previousIdentityDigest: '31a8a85cee0c6ad5d2e7caa9a907ac23899138cb34bd73e36ba6834afac7490f',
        currentIdentityDigest: '9f3e26e04c0cf472298b352813ff53ea307e4c7a0870538e87e65b084472818a',
        fileSha256: '7c1ea7e18527f5df0133249843620d3d6b4d8de87326c0361939a6d093561de3',
      },
      {
        file: palAutoFile,
        previous: 5131,
        current: 5092,
        previousIdentityDigest: '78035d963485aaa35acff4a793f995502db647537f4b6f3d422525c54a3c7e2c',
        currentIdentityDigest: '31a8a85cee0c6ad5d2e7caa9a907ac23899138cb34bd73e36ba6834afac7490f',
        fileSha256: 'cce4f6482870cea103a09044d510a37f89db77b21e0ad7a6c1bf871211454d66',
      },
      {
        file: palAutoFile,
        previous: 5163,
        current: 5131,
        previousIdentityDigest: '0cd30adcfb9a363f04465ca2c0b77716b56b903041c0c99b8b71eb284faeb9c4',
        currentIdentityDigest: '78035d963485aaa35acff4a793f995502db647537f4b6f3d422525c54a3c7e2c',
        fileSha256: '1db499f9a6f5b9191252f22257aeb2791458ed0c88d653e93c354248c565f1db',
      },
      {
        file: palAutoFile,
        previous: 5163,
        current: 5148,
        previousIdentityDigest: '0cd30adcfb9a363f04465ca2c0b77716b56b903041c0c99b8b71eb284faeb9c4',
        currentIdentityDigest: 'ded5231aa84380bc5711d3b4775e8e41072a7f53ce658138488f96c3201795a3',
        fileSha256: 'f32c3c7f28165e7bc4499b419be54e5879f807bd2407a15a9edf1d750892e7f0',
      },
      {
        file: palAutoFile,
        previous: 5167,
        current: 5163,
        previousIdentityDigest: '69987d4f175eb1250205fbc4d76f6453aff6398393cce2c8fe51fe7720a56f85',
        currentIdentityDigest: '0cd30adcfb9a363f04465ca2c0b77716b56b903041c0c99b8b71eb284faeb9c4',
        fileSha256: 'df78da33df898da1d97d59eadfda0e48e292b1cd5661713df4b913d9f1512cc2',
      },
      {
        file: palAutoFile,
        previous: 5414,
        current: 5410,
        previousIdentityDigest: '1952a3f8f7cb645ee161bbae45050334a83094c44796bd2d9072faba4e55855b',
        currentIdentityDigest: '00b739bc6c5e5465fe69a24cda7beeedd7a9c95d4e4c657cf1241e37cab2e450',
        fileSha256: '6dc2404d5fac5ea54fd62ec4101d830405842a352395ce9f32b47f8707ca1523',
      },
      {
        file: palAutoFile,
        previous: 5410,
        current: 5406,
        previousIdentityDigest: '00b739bc6c5e5465fe69a24cda7beeedd7a9c95d4e4c657cf1241e37cab2e450',
        currentIdentityDigest: '3fbc8654e47b43b9a3a377a57acb507751bff58afac3b4d7e250bb883e566efa',
        fileSha256: '2efbeacc654c8df2dbfc1cebb0b61f85259a34c2d5bddd9e26664a7adf7feea5',
      },
      {
        file: palAutoFile,
        previous: 5406,
        current: 5404,
        previousIdentityDigest: '8b4314499191fa049c7ccf96d2a6491f92b6369b8fd31ef4b6087177a2a2e7b2',
        currentIdentityDigest: 'ae3a7f9cfdc2290a1588205cface1f180d605aaeae0d689be06c26243fcb5a84',
        fileSha256: '64a697fc706c100bd295dbebf50a2fc6d549969ab3f7ad7568d5e2387b4fdd21',
      },
      {
        file: palAutoFile,
        previous: 5404,
        current: 5167,
        previousIdentityDigest: 'ae3a7f9cfdc2290a1588205cface1f180d605aaeae0d689be06c26243fcb5a84',
        currentIdentityDigest: '69987d4f175eb1250205fbc4d76f6453aff6398393cce2c8fe51fe7720a56f85',
        fileSha256: 'df78da33df898da1d97d59eadfda0e48e292b1cd5661713df4b913d9f1512cc2',
      },
    ],
  )
  assert.deepEqual(
    approvedTestRetirements.filter((entry) => entry.file === workspaceFile),
    [
      {
        file: workspaceFile,
        previous: 10,
        current: 9,
        previousIdentityDigest: '474a9a8c7713d19f5a43384187a2f9443d6667bb48804e55d8144944bb6dfc6f',
        currentIdentityDigest: 'd919abf76fd922bf736e4e6c6371533dc020632c976f32d39e742bcc98c32d92',
        fileSha256: '5e2fb0fc53dc4b959d285af8f38d4a9d08a5d2d1d1a232a5a09908abc63949db',
      },
    ],
  )
  assert.deepEqual(
    approvedTestRetirements.filter((entry) => entry.file === scriptEditorFile),
    [
      {
        file: scriptEditorFile,
        previous: 31,
        current: 30,
        previousIdentityDigest: '70ac58065fcfecd9faf0893466114bc3447e091a2e5ed521c081b9546fc1b7f3',
        currentIdentityDigest: '86208fb0da052eadf76c749f55b43f78d2a7886c0a983c71f61633914f184a8b',
        fileSha256: '0990cc308acb3a4d4c3c38b0af975c88260d4667481084a7fe9934a16a76648a',
      },
      {
        file: scriptEditorFile,
        previous: 32,
        current: 31,
        previousIdentityDigest: 'd52ea58c3f1940f7e2e3feb21991d45d1a2c1c4ee22df5c1953226042b74cca2',
        currentIdentityDigest: '70ac58065fcfecd9faf0893466114bc3447e091a2e5ed521c081b9546fc1b7f3',
        fileSha256: '7d765f59e0f867efdc57840071c4dd206e1525541006af5878ec960e6b4ddc30',
      },
    ],
  )
  assert.deepEqual(
    approvedTestRetirements.filter((entry) => entry.file === planFile),
    [
      {
        file: planFile,
        previous: 9,
        current: 3,
        previousIdentityDigest: '79061fd9bacdcbf678c7e9a941d2f3ae9d19e990cfbb7cd822d05edfe363bd68',
        currentIdentityDigest: 'cb33910d894fc003137257b987b12cc3e1e991ae3175fae24072b5378a09c28e',
        fileSha256: '6ed55669afb95e2c8ca398ed8e1b152faae6f3abd37b342a459e2d076574fd9f',
      },
      {
        file: planFile,
        previous: 15,
        current: 9,
        previousIdentityDigest: '30d86b5148e228619dc996d448e074d0050cccc97177ea75d7e228e45e2e2eca',
        currentIdentityDigest: '79061fd9bacdcbf678c7e9a941d2f3ae9d19e990cfbb7cd822d05edfe363bd68',
        fileSha256: 'c18a1fd04a63cbbabf53a2e92f8b10ee197576323ae62b2b098239b5067cdd38',
      },
    ],
  )
  // CODE94 C5 +3；C01精确退役3条；C02合并1条undo和1条草稿回流用例；C03去掉1条纯宿主占位；接收3y的sell精确退役1条；CODE2退役1条重复delta；CODE2b转移4条YJ2合同；CODE3主文件转移3条注释合同；C1精简一条同输入BALL弱重复；C10合并G07两弱子集。
  // CODE3h 两个坏 PNG 弱摘要并入完整上下文与真实 cause oracle。
  // CODE3h 启动主测试的 glyph 降级并入保留的独立屏障例。
  // CODE3u: duplicate player snapshots transferred with the independent conservation mutant.
  // CODE53/79/80/81/90：两份精确快照新增，分别净少6和1例；合同迁移见五卡回执。
  // CODE88: one weaker identical-input length assertion is covered by the retained exact labels.
  // CODE62/64/67: four detector cases move to canonical factories; exact scope snapshots only.
  // CODE43-47: five more exact snapshots, net nine retirements; predicates unchanged.
  // User2026-10-21 OGG retirement: one new file snapshot (+2 cases); replace old
  // glm 3->2 snapshot with current 2->1, preserving its old authority in Git/receipt.
  // Main script corrections: exact326→324 retirement retained alongside loader7→4.
  // CODE3h: three weak loader subsets transfer to exact retained HTTP/cache contracts.
  // CODE3k/3l: five exact file snapshots retire ten duplicate/subset cases.
  // CODE3m/3n: two exact overlapping contracts, each retaining its stronger oracle.
  // CODE3q: 32 cases relocate; 4 redundant cases transfer to stronger literal/matrix oracles.
  // CODE1: main26->19; GLM-o input-axis splits increase its current count.
  // CODE42: two test-only rectangle placeholders removed; native full identities pinned.
  // Window100: five new exact snapshots; PNG replaces5→4 with4→3; nine current removals.
  // Window2: eight exact snapshots, 23 case retirements; four deleted files stay separately audited.
  // Recent200: two new snapshots; map15→8 replaced by current8→6. Active snapshot sum remains255.
  // Naming/organization: eleven current snapshots replace six old entries; transfers retain their contracts.
  // Localization: messages13→3 moves all old cases to their consumers; +10 is a per-file delta.
  // Pending93: five exact current snapshots; net66 per-file cases move/merge.
  // Q2 casualty sweep checks retire after real caller and render assertions.
  // Content + adjacent window: three exact Reforge snapshots (18 per-file moves/merges).
  // Migration source projections: four exact snapshots transfer or merge nine per-file cases.
  // PAL shop scanner retirement: one exact snapshot, three per-file cases.
  // Reforge presentation: seven exact snapshots transfer or merge eighteen per-file cases.
  // Startup intro: one exact predicate case transfers to the production boot host.
  // Reforge battle: two exact snapshots retire private source-string assertions.
  // Reforge battle closeout: eight exact snapshots transfer or retire 191 per-file cases.
  // Reforge world controls: six exact snapshots transfer or retire 23 per-file cases.
  // This census sums snapshot count deltas, not retired unique business contracts.
  // Scene governance: one target guard duplicate, five parameter-label duplicates,
  // and fifteen cases retained in responsibility-specific motion suites.
  // Editor authoring: two battle-field export duplicates and one image ID case
  // moved to the catalog suite. The per-file count decreases by three.
  // Editor previews: one unused draft helper case and four Cutscene tests
  // moved to the actual frame and resource lifecycle suites.
  // Sprite previews: combine real thumbnail placement checks and retire invalid loop fixtures.
  // Sprite authoring: move one catalog case and five net listbox cases.
  // Retire one barrel identity assertion, retaining six cases on the actual export.
  // Catalog governance: three cases move to the AST suite and two obsolete menu cases retire.
  // Map authoring uses seven exact file snapshots with 22 per-file moves or retirements.
  // Map and scene workspaces use five exact snapshots with 27 same-path count changes.
  // Author workspace governance transfers 12 diagnostic cases and consolidates two entity cases.
  // The old test-only recipe default retires after the dedicated workbench covers material eligibility.
  // Workbench case transfers and two exact surviving-file test inventories.
  // Project and script sessions add four snapshots and rebind an author-save snapshot to the current baseline.
  // Chapter one also retires five labels on removed inn auto behaviors.
  // Runtime governance adds three snapshots and rebinds the runner and author script snapshots.
  // The retired lifecycle adapter had a single whole-world copy contract.
  // Reforge entity, script and presentation contracts moved across 5 retained test files.
  // Separate the two script editor versions. Thirteen other suites have a first exact transition.
  // Five resource-only transitions add 40. Both plan transitions are pinned separately above.
  assert.equal(historical.length, 194)
  assert.equal(new Set(historical.map((entry) => entry.file)).size, 194)
  assert.equal(
    historical.reduce((sum, entry) => sum + entry.previous - entry.current, 0),
    1134,
  )
  assert.throws(() => approvedTestRetirements.push({}), TypeError)
  assert.throws(() => {
    approvedTestRetirements[0].current = 0
  }, TypeError)
})

for (const approval of approvedTestRetirements) {
  test(`仅精确历史快照获准：${approval.file} ${approval.previous} → ${approval.current}`, () => {
    // Actual file bytes are checked by the protected runner only when a retirement applies.
    // Do not prohibit legitimate future test edits after the new baseline is established.
    assert.equal(isApprovedTestRetirement(proof(approval)), true)
  })
}

const exact = proof(approvedTestRetirements[0])
const refusals = [
  [
    '未批准的其它文件',
    { ...exact, removal: { ...exact.removal, value: 'packages/migrate/src/other.test.ts' } },
  ],
  ['test-file删除不是计数退役', { ...exact, removal: { ...exact.removal, kind: 'test-file' } }],
  ['生产范围删除不适用', { ...exact, removal: { ...exact.removal, kind: 'source' } }],
  ['额外删除一例', { ...exact, removal: { ...exact.removal, current: exact.removal.current - 1 } }],
  ['其它旧数量', { ...exact, removal: { ...exact.removal, previous: exact.removal.previous + 1 } }],
  ['旧身份摘要漂移', { ...exact, previous: { ...exact.previous, identityDigest: 'different' } }],
  ['同数替换新身份', { ...exact, current: { ...exact.current, identityDigest: 'different' } }],
  [
    '候选数量伪造',
    { ...exact, current: { ...exact.current, testCount: exact.current.testCount + 1 } },
  ],
  [
    '旧数量伪造',
    { ...exact, previous: { ...exact.previous, testCount: exact.previous.testCount + 1 } },
  ],
  ['旧文件不相同', { ...exact, previous: { ...exact.previous, file: 'different.test.ts' } }],
  ['新文件不相同', { ...exact, current: { ...exact.current, file: 'different.test.ts' } }],
  ['文件字节漂移', { ...exact, fileSha256: 'different' }],
  ['缺旧条目', { ...exact, previous: undefined }],
  ['缺新条目', { ...exact, current: undefined }],
]
for (const [name, input] of refusals) {
  test(`退役判据拒绝：${name}`, () => assert.equal(isApprovedTestRetirement(input), false))
}
