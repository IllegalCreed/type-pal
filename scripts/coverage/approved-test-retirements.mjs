// Authorization is per batch/entry, not inherited from a ledger-wide approval.
// QUALITY-OPQ-RETIREMENT-1 (2026-10-03) covers only its original five snapshots.
// Later rows need their own authority; the old five-file approval does not extend.
// Six snapshots used by f544b9b94: see receipt-audit/retirement-authorizations.json
// under docs/tasks/evidence/QUALITY-PRE94-RETROSPECTIVE-1/53-wave-gates.
// Those instruction sources are not individual user signatures or a general waiver.
// Exact historical snapshots only; this is not a scope-removal switch.
export const approvedTestRetirements = Object.freeze(
  [
    // ARCH-PAL-RESOURCE-SLIM-1. User requested removal of obsolete migration capabilities.
    // Map stamps are author-owned. Only resource tables and maps enter the snapshot.
    {
      file: 'packages/migrate/src/migration-baseline.snapshot.test.ts',
      previous: 12,
      current: 11,
      previousIdentityDigest: 'e344de9dbd96e23eddb8fa02371d11d5981cd10c08b0b50b765d5fe36854a0ea',
      currentIdentityDigest: '7292e14efad1705f25caf84b119c03a04566b710bb6a159d86b34479cb290044',
      fileSha256: 'cf09396a7e8054c43f2d4b2a4723f87e00b86deb1c68ae4e1231aee643c559b1',
    },
    // Only the four resource identity lists remain. Author scripts and nested scene orders no longer merge.
    {
      file: 'packages/migrate/src/migration-merge.arrays.test.ts',
      previous: 27,
      current: 6,
      previousIdentityDigest: 'fec9d0b283cfed1f0e9dfe1d6356d38dbf546b8d41d1c91a2c65422c52ac1c30',
      currentIdentityDigest: 'dcad4b5e22d63074ee0bc9d24430a4bbf67c95e0d725e30118f5de9500efb6a5',
      fileSha256: 'b4adc66c33e93e410a660101a2d6b5b901066ced02df3a119b4eb1894bfa0f1b',
    },
    // The author document is outside the target. Check exclusion at the planner and transaction boundaries.
    {
      file: 'packages/migrate/src/migration-merge.content-records.test.ts',
      previous: 4,
      current: 3,
      previousIdentityDigest: 'c6a7a9d1b443fff3c9d83dabeb823d025b0b674f44180ce6307cdf4781620783',
      currentIdentityDigest: 'a1da145bf46b6c82eb2eca99213cf4b8fa8d3afc3366407046c53fbfbaa7464c',
      fileSha256: '2e492fa0025ccdb798ea8ff383275161fa42074f9eb494638baa0208c6be666b',
    },
    // Remove special cases for retired author records. Keep resource ownership and changed order conflicts.
    {
      file: 'packages/migrate/src/migration-merge.test.ts',
      previous: 37,
      current: 21,
      previousIdentityDigest: 'dbb78e381cfe8bf1d58006e328f44d7ef11fd7111317f6eea2b09d1758c0543e',
      currentIdentityDigest: '9a2a42ea704bd68ff463e841757bb7634798f9d38965664c2916b3399b4caaab',
      fileSha256: 'afa132cd294460c7f9ea38fa4511788479492879d72b989d2cb0c86bf96a7ec9',
    },
    // Drop complete-project assembly cases. The resource plan now checks the partition and read-only view.
    {
      file: 'packages/migrate/src/migration-plan.test.ts',
      previous: 9,
      current: 3,
      previousIdentityDigest: '79061fd9bacdcbf678c7e9a941d2f3ae9d19e990cfbb7cd822d05edfe363bd68',
      currentIdentityDigest: 'cb33910d894fc003137257b987b12cc3e1e991ae3175fae24072b5378a09c28e',
      fileSha256: '6ed55669afb95e2c8ca398ed8e1b152faae6f3abd37b342a459e2d076574fd9f',
    },
    // Check the actual startup document. The deleted generator no longer chooses author defaults.
    {
      file: 'packages/migrate/src/pal-manifest.test.ts',
      previous: 4,
      current: 3,
      previousIdentityDigest: '9eee8311664381b5bc591eaba40620f98a682bc398d2bfc26b54dab6ecbd14e6',
      currentIdentityDigest: 'edaca4390e776073f8d8111d6ffe8faf4267b2d5aeb7187ff02086145003874c',
      fileSha256: '4da24297ba71f7f165349ca4a0d72d921ff778989df4e5b5a0a7bcdb08a9c4f2',
    },
    // QUALITY-PAL-SCRIPT-HOSTS-1. The user's test-quality and migration instructions
    // cover the following exact transitions. Review cases are tracked separately.
    // Equipment status and appearance cases moved to item-equipment-validation.
    {
      file: 'packages/content/src/author-item-validation.test.ts',
      previous: 13,
      current: 11,
      previousIdentityDigest: '5cc4fa00a44e26e6984d8bafd0942bc8b83465839ea5cff65091f92dc3cc8287',
      currentIdentityDigest: 'a6c9f46736ce1ffc3e1b6c6781cf82adefe5d753e3bc401b8c3804ef7397024c',
      fileSha256: 'f8a6de7833661cff6f03478130f3501155a57ac3df78cc22d224f471abc5279e',
    },
    // Effect fields moved to item-use-validation. Repeating the same combination under another ID added no distinction.
    {
      file: 'packages/content/src/item-use-policy.test.ts',
      previous: 21,
      current: 14,
      previousIdentityDigest: 'cf61f94737d4c17a58c2f803bcaa7e45fe45001aba8fa4c9ea2423eedcf7fd61',
      currentIdentityDigest: '91acdccfaf59d42b2ae3313531da83bc3b2939b350beefec2ce6c2f321979070',
      fileSha256: '2c6f57e56bb400d63de6b5ff22e4e7d4721cd5060e8f87f8305741d14da6859a',
    },
    // Animation rules moved to skill-animation-validation. Skill costs, effects and execution overrides remain here.
    {
      file: 'packages/content/src/skill-validation.test.ts',
      previous: 32,
      current: 22,
      previousIdentityDigest: '154cc5b2414e33e74080e43c64da9ec9813b26033b2ff8db35b9f12b350001df',
      currentIdentityDigest: '2067803da51258e8187234d169c48f7d30c236f3bb5829ffcd1ec9100386a8b9',
      fileSha256: 'f0f3ca655a71509d8cde38a3213b09a60ec60600ed631ed87ac765efb050adf1',
    },
    // Keep pose authority separate from save, scene transition, ship and clock cases.
    {
      file: 'packages/reforge/src/main.auto-pose-authority.test.ts',
      previous: 71,
      current: 22,
      previousIdentityDigest: 'b0f0fa8d974944a37c86a73a26673595fe696010cd46aa3e1b578394975021bf',
      currentIdentityDigest: '5d422c09ccf9977fec2613228cccc572948c5811601479bb9440c421527c84ec',
      fileSha256: '563ea827fa719eea3479e4fe286c34195593e165dbd26762fb264fab3acff23c',
    },
    // All 24 continue across this suite, chase contacts, diagonal routes and Pal inn routes.
    {
      file: 'packages/reforge/src/main.auto-save-flows.test.ts',
      previous: 24,
      current: 11,
      previousIdentityDigest: 'de2f482de101fa9962dafa67b519034e5ea94b7c98452cb558effc01ff705d55',
      currentIdentityDigest: '6b0f2fc0cdbeba6e7e9cfd30fe7fb74dac19cc63a43884a9829f34938d7f27c8',
      fileSha256: 'f5018b4a05386300964289e328fa110ed434f1c027342de6397c90a1c3be2ef3',
    },
    // Keep outcomes and rewards here. Contact, entry and return now exercise their respective hosts.
    {
      file: 'packages/reforge/src/main.battle-host-flows.test.ts',
      previous: 25,
      current: 9,
      previousIdentityDigest: '93ebe12ddf86247706d8a531be873ed9cbe8da6e4e7468a71ffd08ea10f2450f',
      currentIdentityDigest: '171697987eee46219cf871146d008a0f160293e5a7686d94f3ee95b590298993',
      fileSha256: '5545d39d0ebbd8d89f42362c8ed91de3365504941bfd8c98d5587d3a658092e9',
    },
    // Opening staging moved out of the meal sequence.
    {
      file: 'packages/reforge/src/pal-meal-shell.test.ts',
      previous: 9,
      current: 5,
      previousIdentityDigest: 'a918e53ba0377eb69a6d1275e5434b7e356f020b611785d4123f677050e5b079',
      currentIdentityDigest: 'd4e324ed2bcca3b38964b428583c7a3209190601361fd0fb50c5d30bdba52fab',
      fileSha256: '8832177aa0a80736ba423a22b3282a842a280ef413d20e13c5715a17348f81e2',
    },
    // The 5085-entry trace map is in pal-prove-inputs. Distinct environment and random inputs remain observable.
    {
      file: 'packages/reforge/src/pal-unified-steps-content.test.ts',
      previous: 5085,
      current: 297,
      previousIdentityDigest: 'a31d21537feab416d48bab556d0ce8dce0b8cdbb54139d65d575c9beb2a63a00',
      currentIdentityDigest: '879f35ae5210dd0171b85aa2bf498688e88b8a48818e2be146a300ad575fba84',
      fileSha256: '3ceacf6cb4c45b3d1e1873d753635aed172590b484d0167a5cd3e2feee6afeab',
    },
    // Scheme presentation is exercised through mounted form controls after removing the uncalled formatter.
    {
      file: 'packages/editor/src/core/script-editor.test.ts',
      previous: 31,
      current: 30,
      previousIdentityDigest: '70ac58065fcfecd9faf0893466114bc3447e091a2e5ed521c081b9546fc1b7f3',
      currentIdentityDigest: '86208fb0da052eadf76c749f55b43f78d2a7886c0a983c71f61633914f184a8b',
      fileSha256: '0990cc308acb3a4d4c3c38b0af975c88260d4667481084a7fe9934a16a76648a',
    },
    // Scene edits and persistence moved to App.scene-workspace.
    {
      file: 'packages/editor/src/ui/App.reference-navigation.test.tsx',
      previous: 41,
      current: 37,
      previousIdentityDigest: '6fdec1ae40be116c835bb79cf271477268f960f3a5e1e38bda7423c9d077eb8f',
      currentIdentityDigest: 'ecc830fa8706f7adfd0e36a13c07f410a0c6c3bdebf93e0f7bdefdc83b2712b4',
      fileSha256: 'ed29389e0d8328a67702af1fd353069c4a654e9e61116aac7e99ec16fb49a3ab',
    },
    // Partition project authoring by startup assets, resources, party, diagnostics and inventory.
    {
      file: 'packages/editor/src/ui/ProjectWorkbenchTab.test.tsx',
      previous: 47,
      current: 12,
      previousIdentityDigest: 'ff1eddc7cac7a49b6fc26373ef338ad54a5e4f82433c15ce7c98c8b2e9365a07',
      currentIdentityDigest: '782c743fd50fa648fa083d3962decc5de8aab0489bd75deab94e70afba7df3b6',
      fileSha256: '58b12311e0ef35d610392d017b86dd7be2e8b477d240d684046e26a4270bd3d4',
    },
    // Move entity editing to its own suite and combine the duplicate prepare tab check.
    {
      file: 'packages/editor/src/ui/ScriptEditor.test.tsx',
      previous: 30,
      current: 19,
      previousIdentityDigest: '0a336973c09a4d9720f9c70e972a9bb9bb393cd7f3c8cca338161b1be0ff7e88',
      currentIdentityDigest: '9d7b4c6d95723dd6c46d86d96aa4bc49b4f3db10ccbb265bb5f807175a468f90',
      fileSha256: 'd1f56b399a67525133b3c0fb2468bc012652d408aafa8c3e5e420e5b247e4c3d',
    },
    // Retire synthetic preview counts. Current script uses are checked in the world sprite library.
    {
      file: 'packages/editor/src/ui/SpriteFrameWorkbench.test.tsx',
      previous: 5,
      current: 3,
      previousIdentityDigest: '49177b641dc9c49a056406da05910fd1199c287dca4623a251e3aa2df51e0e49',
      currentIdentityDigest: '747d4603a9c703c631acaa15a5f627dfedce5aab909cc439593966d9cec7ff3e',
      fileSha256: '08f1bf42dfda04515ecdbf80713b5c7136afbf2f3c94a45b4d057fedf7356af5',
    },
    // The app exercises shortcut and view reset behavior in place of a factory-only assertion.
    {
      file: 'packages/editor/src/ui/app-layout-commands.test.ts',
      previous: 7,
      current: 6,
      previousIdentityDigest: 'cb47f59abe837a0147bc6afc1cbcacdc0e61c5fa494ae7d484432ba3b1902b5e',
      currentIdentityDigest: 'd2b7c1b831412ddbe3f02632d12a25195061cae32729b16e5c8c79dc37c59627',
      fileSha256: 'a2d19ef44bcb9c7ca5dd8b276f24c7d62436fe14ce431cd15e0dc7d9b1817fa5',
    },
    // Pointer gestures and identity matching have their own suites. Collection keyboard checks remain here.
    {
      file: 'packages/editor/src/ui/design-system/reorder.test.tsx',
      previous: 24,
      current: 11,
      previousIdentityDigest: 'df2b0a33d570984cf3e06db50d4a0109d54954e0855d9b3cc9d1a708a7fad5b8',
      currentIdentityDigest: '6e7dfa3214eb8df67d6455bf053977ba68b230fc14026ff1f5f22ca756620e70',
      fileSha256: '7fa8746da831e7a73d94e93feb1af657d50af0547105ef8ed96df8610277e54a',
    },
    // Quality review QUALITY-REFORGE-EXECUTION-1. Per the user’s runner retirement
    // and responsibility-based test migration, pin only these exact before/after identities.
    // Geometry and input validation have dedicated suites. Round-robin turns and exact obstruction checks stay in the planner.
    {
      file: 'packages/reforge/src/entity-motion.test.ts',
      previous: 45,
      current: 37,
      previousIdentityDigest: '7db71044396e9f01d932c57a9e19a0c06c8cd76c72a19594ac3fea4771362650',
      currentIdentityDigest: '1dd4adcdc151b510a5668b70ebe7c654a737247eae0ce4b65e1f69c61ab10b39',
      fileSha256: 'db26299754f5d5e62e53015055297207918c419f6c748f0a2b7772f61dd82470',
    },
    // Actual submitted fade and landing frames moved to the screen transition and touch suites.
    {
      file: 'packages/reforge/src/main.presentation-clock.test.ts',
      previous: 18,
      current: 11,
      previousIdentityDigest: 'ef94204905aceef1d3107ee72ff75c64e1fbd8f14fac452ec53490442a9b1ea3',
      currentIdentityDigest: '37dec85b17346b98471eff8f73f85335fd0f0ee8d69de0dbe82aa7242b7f2f21',
      fileSha256: '3045b13277ee6394f9054bce55b7cac3c41d8c1ba2f77b1ca73b4730fa9948e7',
    },
    // Separate live progress from saved command preflight, including the world-step chase boundary.
    {
      file: 'packages/reforge/src/runtime-auto-checkpoint.test.ts',
      previous: 37,
      current: 15,
      previousIdentityDigest: 'd983cbe94616618631a629dbf4a30cefab1de88b3f4d8f72df459a522403a3f6',
      currentIdentityDigest: 'b3ae96f9aabd4cb2e055919f318b5266d27dde1af86bee486be8b40b65ee37ee',
      fileSha256: '2fc7b2d89deac0f9cc80231824f19cfaf36691d6dbe387c8b4ff3ebaed2bfa80',
    },
    // The retired base scheduler barrier is exercised through the current runtime, including an entity child call.
    {
      file: 'packages/reforge/src/runtime-save-lineage.test.ts',
      previous: 22,
      current: 20,
      previousIdentityDigest: '2548112834e7d909169dc5153f8cfab24bbd323a12191865d73c2988a290e629',
      currentIdentityDigest: '7162c982f8455307895bf9f688095e17479864c6c22e4976e4ccd085e65e0a99',
      fileSha256: '46e5adf6cbb61911008cad36b7298ff080958d668b27f737ed9b7ec0a00dbd8c',
    },
    // The sprite projection suite owns frame priority and ordering. The compositor checks pixels and error cleanup.
    {
      file: 'packages/reforge/src/world-scene-presentation.test.ts',
      previous: 6,
      current: 3,
      previousIdentityDigest: '14e0e6f81e430946d92db7b3801b33ffdf2a5abe6ae5d689a97479e20a32ce4d',
      currentIdentityDigest: '9184d8f53a3859f200cfa45045b407b527c5d115d03f59c583cb285fa4e57248',
      fileSha256: 'c5b4c05d42c5809889b36d0e5ec9fda92a4c55f4ee3761e23b9cd73d8f0cc3ac',
    },
    // 2026-12-19, QUALITY-E2E-SUZHOU-1. User retired the world-copy adapter
    // and its single test. The live projection still checks reset-address isolation.
    {
      file: 'packages/reforge/src/entity-lifecycle-command.test.ts',
      previous: 6,
      current: 5,
      previousIdentityDigest: '5ad1de72b19eb1387a490d499fe54633b54ade7672c48d9f08ad2267b4c28086',
      currentIdentityDigest: 'f678af60eb167a06c802791b0e43bbd6d23db801e709b2bdc2fe9c53169446c3',
      fileSha256: 'ba25f19d497d800e81b120830730d61266c5defcace20274f82793dafa6f34b1',
    },
    // 2026-12-13, standing test-quality contract. Effective assertions move to the
    // battle queue/status, equipment, dialogue cue, script flow and world state suites
    // in QUALITY-DOC-SOURCE-ADMISSION-1, Coverage attribution.
    {
      file: 'packages/content/src/battle-formulas.test.ts',
      previous: 25,
      current: 17,
      previousIdentityDigest: '5f1a88ab8cb8ca59a2429da7c02135077923318df7a57eb72e21778c57890418',
      currentIdentityDigest: 'a8cf2607b2e79be592679d2a699810a709796355758272eae1fcfb773ebdc4f2',
      fileSha256: '3211d7e06a5448f54aa8b9c5725ab00b5c9af96ecdf864449cc39acd46ea0763',
    },
    {
      file: 'packages/content/src/item.test.ts',
      previous: 53,
      current: 34,
      previousIdentityDigest: '23aa2889820986114b8f6864c23e5342e7e87051f6e102a2173a83a8e308a443',
      currentIdentityDigest: 'e753f98ef6ad729b7c7b8de7751440662bcb758c10d4e6798de7fc1ebc0ef093',
      fileSha256: 'f2cc903ec6e9464b5e8196ca3459d1b55083a3f791a85bed4a0b7696d248a11d',
    },
    {
      file: 'packages/reforge/src/dialogue.test.ts',
      previous: 3,
      current: 2,
      previousIdentityDigest: 'a0a99d6e555b52e68039823ecd53a6b823eda6257164bae3d907dc760bd1e0cc',
      currentIdentityDigest: 'ec836ef4c07e7171c5eb422d092b35ebcf2f769094c958289b56b6c482c830ff',
      fileSha256: '735b42caf3a4aa49e1fc4206d7eb2a3d9878be56c9d73c0ec73e32b16633818d',
    },
    {
      file: 'packages/reforge/src/script-runner-core.test.ts',
      previous: 20,
      current: 10,
      previousIdentityDigest: 'ff6c31f33489b802300bd4d7cbffe447da66326003a9b50afa03cc083a57fa4a',
      currentIdentityDigest: '012635c124ecb303f651be4c505882928014a4cada704db28527dbd7b1cb8ef2',
      fileSha256: 'e29e9a0341bedbe3022ccd1f33e616101015d8d66168e47c065e5524030e9ef3',
    },
    // Current Editor project and script session windows apply the standing test-quality contract.
    // Case transfers: QUALITY-EDITOR-PROJECT-LIFECYCLE-1 and QUALITY-EDITOR-SCRIPT-SESSIONS-1.
    // The remount case moves to main.workspace-reopen.test.tsx with a real React root.
    {
      file: 'packages/editor/src/core/author-save-conflict.test.ts',
      previous: 28,
      current: 27,
      previousIdentityDigest: '5daca5dff2cd4afd21f661180c0d32a053bfb0f17d578610fffaa37b1d595871',
      currentIdentityDigest: '6c36009b5453a6c3ebcb7d920351a27b52ada144abf20f78ad1985692f3a1457',
      fileSha256: 'e61f38fe1601039aeff15d697a3da86f9cabfcef94536a17a0fe37180ad9d525',
    },
    // Cross-owner ordering and failure cases move to the coordinator suite. Paired authoring stays here.
    {
      file: 'packages/editor/src/core/editor-history-paired-workflows.test.ts',
      previous: 20,
      current: 8,
      previousIdentityDigest: '4a9c61d4185410464e0561826437f15f52ac69f6d3e50ae70c362e5b4b320914',
      currentIdentityDigest: '27a3498ec0d41a1c3505ea095c043994babd87003685cbc859f186a39454c6b9',
      fileSha256: '694d2ace995b872fb00bd601c8fe3ef1cab609b0c2de2447cfd8b43e89c82843',
    },
    // Unused copy and rename commands retire. Live deletion, undo and reference location oracles stay in the session suite.
    {
      file: 'packages/editor/src/core/script-editor.test.ts',
      previous: 32,
      current: 31,
      previousIdentityDigest: 'd52ea58c3f1940f7e2e3feb21991d45d1a2c1c4ee22df5c1953226042b74cca2',
      currentIdentityDigest: '70ac58065fcfecd9faf0893466114bc3447e091a2e5ed521c081b9546fc1b7f3',
      fileSha256: '7d765f59e0f867efdc57840071c4dd206e1525541006af5878ec960e6b4ddc30',
    },
    // Two test-only command guards retire. The current registry and hook session still check conflicts and default selection.
    {
      file: 'packages/editor/src/core/script-editor.validation.test.ts',
      previous: 7,
      current: 5,
      previousIdentityDigest: '78834e5dbe2bb94485f1d53bf1cb153c1961eb75f97f09d5964efa5e3d553f93',
      currentIdentityDigest: 'be0933b55919d238cb3d73935254d9562ca38f498e8314ed4bbe57efc6e351b7',
      fileSha256: '05b7ad1b6e040d75d1e0030f74b85885bd0da84eae15c040623c77c5ab514b0f',
    },
    // Publication moves to the save writer suite. Existing project identity cases retain the fingerprint oracle.
    {
      file: 'packages/editor/src/core/workspace-persistence.test.ts',
      previous: 31,
      current: 27,
      previousIdentityDigest: '574213fbc936c4b3d2a2f060a77d7b1111c291d525944965bc450e6156bbcb37',
      currentIdentityDigest: '7a1aefdd8193f9ce232c278e63c8b1632b7caa4489a28bb9d599fae75574abdf',
      fileSha256: '99bb8b5e534435c2887430ad853a96275093d696a8e77f8f6794155174068337',
    },
    // QUALITY-EDITOR-REFERENCE-INDEX-1 applies the standing test-quality contract.
    // The dedicated recipe workbench verifies material eligibility and undo.
    {
      file: 'packages/editor/src/ui/ItemUseEffectEditor.test.tsx',
      previous: 12,
      current: 11,
      previousIdentityDigest: '0ad2d4215e914349b3621033c8dad55a7fb6af903f2bfdbd99ae23e5994ddbeb',
      currentIdentityDigest: '825f1e9daa17e36edf9bc2f219dd92565d696e05057ddb94abac10b38bb9e122',
      fileSha256: '2b50e5bb9168d92963dbafbc2fcc007d2d3b54db9423f8c45c4f90706e9c9352',
    },
    // Data workbench governance moves item references and private scripts to their own suites.
    // Reward interval assertions move to Core; precise conditional presentation stays in the presenter.
    {
      file: 'packages/editor/src/ui/ItemTab.test.tsx',
      previous: 28,
      current: 13,
      previousIdentityDigest: '6928a8952adbe98d695fcb14295d4351e0c915f7f93197910d465e8a6abeb272',
      currentIdentityDigest: '8c3019fcb48b704db21915e68f40edae924f9db8f70981578884c669a5f5af9c',
      fileSha256: 'd9eab4dcb425ee4bffc42ce603e263f888034afeade7c936c107bda0f7955688',
    },
    {
      file: 'packages/editor/src/ui/enemy-defeated-events.test.ts',
      previous: 28,
      current: 25,
      previousIdentityDigest: '0574093de854c6808b2d461b2656ccd77a6ebc0a39e92ee8e2ce1e05ef2ef59e',
      currentIdentityDigest: '9dc8f14dc2f681936374a90c6e513cfe54781298e3a87f0281c0c27a27ee7d07',
      fileSha256: '41a3d75b0364b4dc7ed85918691224e6d9ffba457f4176849ec7bbc9bb6502ba',
    },
    // Author workspace governance separates derived diagnostics and uses the current entity index.
    {
      file: 'packages/editor/src/core/editor-derived-store.test.ts',
      previous: 22,
      current: 10,
      previousIdentityDigest: '1251c4058d01a6646359f14c4a6dd0aade2a7268ef0c29add569175563178ee6',
      currentIdentityDigest: 'c69ff969325132b5e383d7f270a023dd8290a5fde59f4d61862c6350de8e728d',
      fileSha256: 'c4fdcab037fcb16317f201bf3d14044cdd05d9c17fd8522ea242079976c2202e',
    },
    {
      file: 'packages/editor/src/core/entity-address-references.test.ts',
      previous: 5,
      current: 3,
      previousIdentityDigest: 'e5ca3f5b8866f5abddaedc92ce584a48ec50e0c6238830c425dadf190e08c198',
      currentIdentityDigest: '5174f1d143a0a2aa4a3e8bd5663930c4221d09e3761a340b1db85efa5dca2398',
      fileSha256: '77a53e88e675f61cb842c84ff660f8408b9b25f35845c940fe0f0aacc566188c',
    },
    // Map and scene workspaces: exact transfers and supported merges in QUALITY-EDITOR-MAP-WORKSPACES-1.
    {
      file: 'packages/editor/src/core/editor-history-foundations.test.ts',
      previous: 14,
      current: 6,
      previousIdentityDigest: 'd8f31b2c3095228dea6cac55aa0efc9700289dc76040b38c25220f00d3829564',
      currentIdentityDigest: '5b587322f92d1524eae7bbfc042b98eb5266176cb3cf2fdbc6758a3be937ffd8',
      fileSha256: 'fb949f256fa6aff71ff97a1a47db6c703bd8abb8ed01c43b71d2439b182e3b34',
    },
    {
      file: 'packages/editor/src/core/script-editor-projection.boundaries.test.ts',
      previous: 4,
      current: 3,
      previousIdentityDigest: '35a7e5c36c68a4020d01e3645779effe2719a1c775754c945fa82da503492298',
      currentIdentityDigest: '0356d97337068d5d91686b6d4ac4c74cdf3048b4d170e61ec1712ae45768429e',
      fileSha256: '38bd2869346ac6f4ad8886519f45ed827ce54ec392cec2764b10352776b2c68a',
    },
    {
      file: 'packages/editor/src/core/script-editor-projection.test.ts',
      previous: 5,
      current: 4,
      previousIdentityDigest: '41cb439d160f1b210c095dad86c733882bd9151e7d302c272624fe658230e934',
      currentIdentityDigest: 'f08db780bfeea446bc54c76f656043543fdb40c4a6bc7d45815c3e1d032d7f1f',
      fileSha256: 'add798878a7eec32482556ff3776110fe6ccc88914526056cf0ca122b2f591e1',
    },
    {
      file: 'packages/editor/src/core/zip.test.ts',
      previous: 10,
      current: 4,
      previousIdentityDigest: '08568d56bcafd68b882b3b6a8c6eb759b15164eda83a4b585644cb7e1b269c81',
      currentIdentityDigest: '9bf0e1e6792ac42a0486a00ba1c43e78ea42e350515aeefda1f96b9ae903dbd0',
      fileSha256: '447a94c78322335649164554f96f7b94da45436936c5bad674f531d7e1707118',
    },
    // Editor map authoring: exact case transitions in QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.
    {
      file: 'packages/editor/src/core/commands.test.ts',
      previous: 114,
      current: 106,
      previousIdentityDigest: '2bceaf343848835ec77109b3c730105bf8d79927101420a67e5c748da15c8a7b',
      currentIdentityDigest: 'e0a3c535d9a4344f0e347e5bfb42c7da336c8890841260756c069b8d239a67b8',
      fileSha256: 'f7d853b71edd8b5cf5bb255c97f649fd40b885e5a7121142d80700e2b65a62b3',
    },
    {
      file: 'packages/editor/src/core/map-patch.test.ts',
      previous: 14,
      current: 8,
      previousIdentityDigest: 'b39296509e3ed3f5786637c93ba3b0cc5216b29316673618edd4cdeab968ee96',
      currentIdentityDigest: 'ee48ffb1078ba6edce146ece8521ba82eea38346e799713c28989ae673dcd158',
      fileSha256: '4874f34531b8e0c11eafa79fab871a7e9abf113c889c735aa6f56242106c9016',
    },
    {
      file: 'packages/editor/src/core/map-transform.test.ts',
      previous: 20,
      current: 16,
      previousIdentityDigest: 'fe6df193ccbcbad12265dd1d424cd355fbf0162df291ecf5f12da26aa8acc9a2',
      currentIdentityDigest: 'a169871381b92b1071196987855477105e4bf08ce988c2a44d6c5fe74b054f70',
      fileSha256: '051716c72a09a21d5dc03392680ac3f2bc0655536697e82410eeba504f4c280e',
    },
    {
      file: 'packages/editor/src/core/stamp-placement-command.test.ts',
      previous: 7,
      current: 6,
      previousIdentityDigest: '1df0c46bff452cea3685ccf33c795938ea9c4298ad4e4510d0d3ea7c2dbee3a6',
      currentIdentityDigest: '82dbbbc8e5d3bc860fe045d65de05be6bed36acc92de12f6e1a7db93ec4bde9c',
      fileSha256: '9d99c7ae78091db804e7e500f218b8bdf556cb11a061631e62a77178415b1149',
    },
    {
      file: 'packages/editor/src/core/tileset-lifecycle.test.ts',
      previous: 7,
      current: 6,
      previousIdentityDigest: '027760dd6995e21a14f4a3b12e325db5addfc633644925d105311094719c2b94',
      currentIdentityDigest: '8ff17c99ef54966d88345cb15e3d36b9f02f64805429307e7ad6e14c864bbab2',
      fileSha256: '5bbc4451dd9cbea1594e5901f9989cfc1829a586b01a841bf3593b333f0267b2',
    },
    {
      file: 'packages/editor/src/core/tileset-references.test.ts',
      previous: 9,
      current: 8,
      previousIdentityDigest: '0052c42a116ae140916f9111450aa0304e6ed000dae38ef71810d80b37435e64',
      currentIdentityDigest: '39ff2135e743e97fdbd4e6241e8a2709dac8e656312faa769010d116c78a184b',
      fileSha256: '8650faad9f49ad0c8274cbcdb05451c255d43a95799bce69b420890c043abf75',
    },
    {
      file: 'packages/editor/src/ui/TilesetTab.test.tsx',
      previous: 9,
      current: 8,
      previousIdentityDigest: '65dfbedfe8c49d08ccb825e84c5ef800b29401893fa53c54b52dd85d897013eb',
      currentIdentityDigest: '43002a5f25e618bc01009c1bc8f3bc4721e2f9f5f434ba944ad1de682d4a696c',
      fileSha256: '44023fc09d35a0d26d73d14c66bae559658be54f9f50ee518eddf39e68e32011',
    },
    // Editor catalog window: the AST cases run under the scanner's own suite.
    {
      file: 'packages/editor/scripts/design-system-audit-layering.test.mjs',
      previous: 10,
      current: 7,
      previousIdentityDigest: '5558beae8369c904814bf41ee33bf3a1df03ce4d0d7266716cbaf64982ad349f',
      currentIdentityDigest: '4789610d5ad6655b5ee45070bbaf37161c9d83a7975994eb114e4969b698f359',
      fileSha256: '3ca53812216bf42c136a1dbdfdc7c51079b1087d884f433538dc652761186324',
    },
    // The user approved retiring the unused menu helper and its two direct cases.
    {
      file: 'packages/editor/src/ui/design-system/menu-bar.test.tsx',
      previous: 8,
      current: 6,
      previousIdentityDigest: '896b9f73b00fd37a8016deff089f3b74173ba459c90586687257659a697042a8',
      currentIdentityDigest: 'a575f3e777f65d81f56a63a610760c484473b440f6bdc8003452a585012fbdb1',
      fileSha256: 'e37f44ede110abc95d5cbe32c74a7a8ee7906b0e77f970ccd4e9846d8cb2cb74',
    },
    // Sprite authoring control responsibilities and original case identities are archived with the task.
    {
      file: 'packages/editor/src/ui/design-system/label-association.test.tsx',
      previous: 7,
      current: 6,
      previousIdentityDigest: 'bce11172a49f073737fa99f4b305b38d3fc86e98462b4e9580a1648386e21262',
      currentIdentityDigest: 'e364f2f1f93c674f98794dd5caf80b90dbd1f271ea8829fd94e9fdd8ce78573e',
      fileSha256: 'f30c83fb2b657b9ce1584e81335bc31615365b2209455109c6afd856c67c2ffd',
    },
    {
      file: 'packages/editor/src/ui/design-system/overflow-text.test.tsx',
      previous: 7,
      current: 6,
      previousIdentityDigest: 'a2bbad8de47d5bd53b82b16731ce3760a8f70308b5cdf94cd4deb777e2992a82',
      currentIdentityDigest: '8e8373ac698a4c3bf456f5ddf204fd8a74709c4f5becb0488d67803c5dd4bec5',
      fileSha256: '41e87f59316ac09f66ad25f6c7750f7d147d51a4d7a798acb749d8c01fd27346',
    },
    {
      file: 'packages/editor/src/ui/design-system/virtual-list.test.tsx',
      previous: 11,
      current: 6,
      previousIdentityDigest: '682af94c6f8cd0ceaa91ec3cd81cb3d550c40f63cb3732780cda93f9d0a2c7e1',
      currentIdentityDigest: 'ca87a8dcd000aacb70c77c86c5519a259454acc1341fc69d84e20041487705cc',
      fileSha256: '5db73201f0ea006380ad72630188d1e07121d50fdb49c35561f44b4757796ae6',
    },
    // The sprite preview window maps both former suites to real resources and pixel assertions.
    {
      file: 'packages/editor/src/ui/EnemyBattleSpriteThumbnail.test.tsx',
      previous: 5,
      current: 4,
      previousIdentityDigest: 'de8728c6b3ecd6bbbb49a9415689420c6f8aceada359049d63caa69e50b7d687',
      currentIdentityDigest: '44c666b782e8e113eca54aff4b515c41d37613bd72b0d2b01f4451e13591b50c',
      fileSha256: 'd50bcc4c495d7389ee63305f0efe71df41fc3fda87926ad5f2793acc77558087',
    },
    {
      file: 'packages/editor/src/ui/SpriteFrames.test.tsx',
      previous: 4,
      current: 3,
      previousIdentityDigest: 'b7b17c47835d70702ff916741c8823e1100c0c91f9e975b8ab84ed7d43b3e461',
      currentIdentityDigest: '164b1b138f5ab98b7b8c75851a0429a79bf65ee4cf5d48205d7bdcf36ac53274',
      fileSha256: '5b5aa76d5dad181d1650d7c81f7f69e251a11b0ce869d35210341513bd43da7b',
    },
    // Editor media scope and exact successor tests in the window archive.
    {
      file: 'packages/editor/src/core/frame-animation-draft.test.ts',
      previous: 18,
      current: 17,
      previousIdentityDigest: '19db475b38325f196af31fa156e64dfa316ebde793a46a6699106f671da6ad26',
      currentIdentityDigest: '53dac19f3489cbdbe26a32bf751b4dc3e1971f2efd9f32804a116bf2fa6160a3',
      fileSha256: '97ef324b67bf441fc58c0a956751da178fa18afdb25c900112b3d11f01d9bd7d',
    },
    {
      file: 'packages/editor/src/ui/CutsceneTab.test.tsx',
      previous: 6,
      current: 2,
      previousIdentityDigest: 'c5f7bb09167dfc67b59cc0d1614e2f842808a68185c56bf8f4c0108931f74f4a',
      currentIdentityDigest: '65dc295ce1fd83401b329ed777370bea23a311003dfd229c803fe76933f5672d',
      fileSha256: '0890733bfa4540a267e05aaea34181b638bde017198cdbb9581f8bd12ade6297',
    },
    // Editor author commands: exact case successors and redundant bindings in the window archive.
    {
      file: 'packages/editor/src/core/battle-field-commands.test.ts',
      previous: 6,
      current: 4,
      previousIdentityDigest: 'b8d5df2b01cd348d461aab657be706156984f9e91c3f77dcc75fcf38b7183479',
      currentIdentityDigest: 'a8e59cc4bb9a1c41c7574c8bf9e405a2561d55e3faf544c34d5a678f0938a5d5',
      fileSha256: '97645656e35096b89545991cf952dbd0684e1d81dfe266019dbda09acb3c2ea0',
    },
    {
      file: 'packages/editor/src/core/image-import.stages.test.ts',
      previous: 5,
      current: 4,
      previousIdentityDigest: '7e2f5f5b925763fd89a9e2e51bac6ca11f611de5ff79d1791e2031fd52f7300a',
      currentIdentityDigest: 'b51e4410288a5213706db6b89a0456e6068ed59788153b47c53f1a421fba15fa',
      fileSha256: '9ad28fcd3422da369bf056930481215e5f71951c0aae49c38d46f1f85b15c5d0',
    },
    // Reforge scene governance. Stable test identities and their successors live in the task archive.
    {
      file: 'packages/reforge/src/automatic-target-command.test.ts',
      previous: 7,
      current: 6,
      previousIdentityDigest: '67d57e574c16d05a3323e08d99f4edba972e4809a896c147ca88303dcf890e12',
      currentIdentityDigest: '83657ae1a1d6194e0fa3dd82e36971fe5c65a02c3e378223df0e61d41a18a1d1',
      fileSha256: 'ab6686774dfa60d4b0bb3ba19eff1b59cc4f26bb194b4bf571d45ea1e54a25f9',
    },
    {
      file: 'packages/reforge/src/motion-runtime-wiring.test.ts',
      previous: 23,
      current: 18,
      previousIdentityDigest: '78bee21606e6d18f319440a6ec792d9ed10c829e033cdc9bf6bc8c764584d33a',
      currentIdentityDigest: 'e63940a01087f0a3a520098bbe05e19fa32d70cf113b2778d7767d1eb810f278',
      fileSha256: '99b7784d109546479d8d1318da648349887367008f493ddf6a6ad02bf1b76c6b',
    },
    {
      file: 'packages/reforge/src/world-motion-runtime.test.ts',
      previous: 21,
      current: 6,
      previousIdentityDigest: '17dcc868c97c72b1265fd2b66ccb4fee04ae37ba96c95ae6aae7416c280aec8e',
      currentIdentityDigest: 'df0ead64a49a370ee491203f83623f3a5efa5faeb1617c31f6fca99e87981034',
      fileSha256: '0fae5a27905ca5ddd49fccfcfe93b8f769565387271b4d72854b3fb6aa6e1659',
    },
    // Reforge world controls: exact migrations and redundant old tests, with old and new case receipts in the task archive.
    {
      file: 'packages/reforge/src/equip-menu-state.test.ts',
      previous: 7,
      current: 6,
      previousIdentityDigest: 'f2c593ca2a43a212ff32d28e07da128afde9ad6e98b32ab1e1458d5acfd7ee7b',
      currentIdentityDigest: '0f50a5c1b74809182375872e4171f1d77c426ff6715d90bedf50c8af5bc1d3dd',
      fileSha256: 'c05e77c13c0f43e00b6479c11159efbfe019c1f765e32e1400e126645106dcb2',
    },
    {
      file: 'packages/reforge/src/magic-menu-state.test.ts',
      previous: 21,
      current: 8,
      previousIdentityDigest: 'a34954cc7f6373cb9a9262905baa257614413cefda6c43b86ff25d4206b3e5e6',
      currentIdentityDigest: '134319e20fc362d022be35eeace9573e2fc2fd0a6e8545ffe39abcb92b26ff0d',
      fileSha256: 'abff70c90cbe500eff10ae2799ae706feef6866f0a9b45e6f05b4492af9bccc8',
    },
    {
      file: 'packages/reforge/src/motion-batch.test.ts',
      previous: 8,
      current: 5,
      previousIdentityDigest: '377559e286ee794e64b59268ae2bf36da63cd56798218dafa0cc4e9211490f0c',
      currentIdentityDigest: '7583f07f256bf1f52fab414a51a67d5dde9a4c5964dc07cdc5443c9378c289a1',
      fileSha256: 'd2b94f3a7f435612c7b6215aeaad93ef066ad0cd620080b7e9d97e44d5353ac3',
    },
    {
      file: 'packages/reforge/src/project-map.test.ts',
      previous: 13,
      current: 9,
      previousIdentityDigest: 'b8e13b799bc97154f695a3d685c4867d2a2d7448f7c330717da3432083042ab4',
      currentIdentityDigest: 'e19cc0024d3d7711952e687bf5041c5b25ccfcdc5e2466457c161f06eaad21ce',
      fileSha256: 'fdbe95a196bbfdaf75c98aadffefeb00d75eb4f4f9859f37d22d1955f96bcd66',
    },
    {
      file: 'packages/reforge/src/system-menu-state.test.ts',
      previous: 9,
      current: 8,
      previousIdentityDigest: '31f5c6e8c6fac5b8c898e0c204dd1a481c10dd09d89717a7910bb63f5d94eb23',
      currentIdentityDigest: 'df702696850c1de029113ee331861e0cc1f285e4df771dd883711a1d27f5906f',
      fileSha256: 'b742ae09408eb0d220424fb3109168b1279daedd0bada448fb6e5ab4324206b2',
    },
    {
      file: 'packages/reforge/src/use-menu-state.navigation-boundaries.test.ts',
      previous: 6,
      current: 5,
      previousIdentityDigest: '97aac7f75c2b426b6cbe7d41ad2ede40f9a0885d7a9a878e0781dad9dd2bcaf9',
      currentIdentityDigest: 'adb06b40dbfb3047d0dd33d9e89b6f7f6160ace4e803464654bb208281e6cd00',
      fileSha256: 'e8fee7e553586b8683a922f082f99d4bd07254047af5c348e490b2fd39175c46',
    },
    // Reforge closeout. User-authorized responsibility-based migration and verified dead probes.
    // Original-to-current cases and retirements live in the referenced closeout archive.
    {
      file: 'packages/reforge/src/battle/battle-command-selection.test.ts',
      previous: 17,
      current: 16,
      previousIdentityDigest: 'fe569d4171c2153e3ff113fcdaaaaf0d228b095a12188ae7b900f4282ff634c7',
      currentIdentityDigest: '0b638c412ca6b33f5789d6c74d4835265e92e20f6960c642f20724f4f1eda1ec',
      fileSha256: 'ac3c81da961413bfb35d0f0b5bd81006f2a2f5919b0738570e8b94676df48b57',
    },
    {
      file: 'packages/reforge/src/battle/battle-core.rng-order.test.ts',
      previous: 23,
      current: 17,
      previousIdentityDigest: 'c69fd0ffddf56aeca3deff7cf3d876eb2646306b74ab577ab82bdf5aba446f94',
      currentIdentityDigest: '3d9608ea829fc01b5a11296f0985ae5454b8e98852b06998e200e9ae7464e4f1',
      fileSha256: 'b9d898d625d340a2abc97bb45b5590345e30b92d2a5fdb549d2d436c0af0d92e',
    },
    {
      file: 'packages/reforge/src/battle/battle-core.test.ts',
      previous: 123,
      current: 22,
      previousIdentityDigest: 'b4ea7b05d47d81a1e69382ae313d940ea218e004b3c2a7af8353629ef5ac1ceb',
      currentIdentityDigest: '43caca9f52ee810ffbc2b4ecea1f5e0e3bef07bc988104d9139b24ac906a4bee',
      fileSha256: 'b8ab4431434c61200a044f029e513ec23f1613dadec0ea3b66ccf2c2b2e2e9c3',
    },
    {
      file: 'packages/reforge/src/battle/battle-session.action-flows.test.ts',
      previous: 47,
      current: 8,
      previousIdentityDigest: '59bb97434c710cf242b61ecfb354d5b70c7800da62e987000d2cc9e56f39a2b4',
      currentIdentityDigest: '7585035f0ddc56e8187cd62ffb94c2c2f9540a5905861adabba96a1acfd9e305',
      fileSha256: 'e909e04a90ea92e6080db037e44bfb592858426c32d0fec2b729f4304e1f5e6c',
    },
    {
      file: 'packages/reforge/src/battle/battle-session.test.ts',
      previous: 43,
      current: 5,
      previousIdentityDigest: '9f083f05cbd96c0f74d3aceecded9f8b53df9e9d0a6835c33007b065ae64ec36',
      currentIdentityDigest: 'ac0d1e7be77b8f40713159da9c5f52c97bfa9e98af4a656dcf1414d2cc6fd456',
      fileSha256: '129aa08cf31d3c88c63429c98bae6fe2b87901b6037de5ab03dcc97995b73f75',
    },
    {
      file: 'packages/reforge/src/battle/battle-sprite-readiness.test.ts',
      previous: 4,
      current: 1,
      previousIdentityDigest: 'addc59b0beabe5ef7dec2b5146dd37d95d4c5d31fba79efc00adffc069146547',
      currentIdentityDigest: '8e2f2df70e7b7447919823f03b0cb70d35e96fe1a98735bbdc46933bd1f6b9c0',
      fileSha256: '9fda091096e5d0fbc732e298325cce77d508595a220a0f5a683e34919b76b12c',
    },
    {
      file: 'packages/reforge/src/battle/battle-turn-readiness.test.ts',
      previous: 8,
      current: 7,
      previousIdentityDigest: 'a32513988c724ca939bbaefd94336d088776fd60d8c20131782dc5bc9825bdd7',
      currentIdentityDigest: '1a7d663cb229b0253b3a6409c615d6934ef42db3a50b7dd8161a8b6179595ca7',
      fileSha256: '138aa20f5f6b883aa88b922981b6647cfebad7d4263fac54742b5a6868ff7591',
    },
    {
      file: 'packages/reforge/src/battle/present-battle.composition.test.ts',
      previous: 5,
      current: 3,
      previousIdentityDigest: '02cf5355b39237666f7f16191eb85ea34be82993431a7559d55498beddbc3f73',
      currentIdentityDigest: '463a581dcc33233d9b8f0bca333dd57146ee3a332602e239b5b66fc5647c0661',
      fileSha256: 'ba1fc1bb4509f768f8a80cb227ca98ee0faf1c3a7afe058223304a3f87fea6aa',
    },
    // E2E-CH1-1: the five legacy e56 automatic walks now belong to 022 and 023.
    {
      file: 'packages/reforge/src/pal-inn-stairs-target.test.ts',
      previous: 18,
      current: 13,
      previousIdentityDigest: '219f9c2eeabf703d418c52c2e8a92dd5287f62fc812035cbb801ce75295816e2',
      currentIdentityDigest: '4c2a233777536ca677d4fccd12ec1aeb73cca27dc0ebe4f39c2b8bb24feeb91b',
      fileSha256: 'f4eca614a967daebe30b21c1b4f818ef18faa11eb848dbe899f2be8e2fca5073',
    },
    // E2E-027-1: the four seed/environment combinations yielded the same trace
    // for each of s026/e505 and e509. One onEnter test now checks the single
    // toast and the farewell walk, turn, dialogue, clear and exit in order.
    {
      file: 'packages/reforge/src/pal-unified-steps-content.test.ts',
      previous: 5092,
      current: 5085,
      previousIdentityDigest: '31a8a85cee0c6ad5d2e7caa9a907ac23899138cb34bd73e36ba6834afac7490f',
      currentIdentityDigest: '9f3e26e04c0cf472298b352813ff53ea307e4c7a0870538e87e65b084472818a',
      fileSha256: '7c1ea7e18527f5df0133249843620d3d6b4d8de87326c0361939a6d093561de3',
    },
    // E2E-CH1-1: 44 old auto traces and three completion tails transfer to foreground
    // playback, four row-away traces and four dedicated scene contracts. See the card.
    {
      file: 'packages/reforge/src/pal-unified-steps-content.test.ts',
      previous: 5131,
      current: 5092,
      previousIdentityDigest: '78035d963485aaa35acff4a793f995502db647537f4b6f3d422525c54a3c7e2c',
      currentIdentityDigest: '31a8a85cee0c6ad5d2e7caa9a907ac23899138cb34bd73e36ba6834afac7490f',
      fileSha256: 'cce4f6482870cea103a09044d510a37f89db77b21e0ad7a6c1bf871211454d66',
    },
    // 011 and 014 replace 19 automatic cases with four foreground contracts.
    // 018 replaces 18 automatic-only cases with native s001/e27 route evidence.
    // 017 adds the paired messenger continuation case, for a net retirement of 32.
    {
      file: 'packages/reforge/src/pal-unified-steps-content.test.ts',
      previous: 5163,
      current: 5131,
      previousIdentityDigest: '0cd30adcfb9a363f04465ca2c0b77716b56b903041c0c99b8b71eb284faeb9c4',
      currentIdentityDigest: '78035d963485aaa35acff4a793f995502db647537f4b6f3d422525c54a3c7e2c',
      fileSha256: '1db499f9a6f5b9191252f22257aeb2791458ed0c88d653e93c354248c565f1db',
    },
    // 011 and 014 moved four deterministic auto routines into the foreground.
    // Sixteen seed/environment runs and three auto-tail checks have four actor-specific successors.
    {
      file: 'packages/reforge/src/pal-unified-steps-content.test.ts',
      previous: 5163,
      current: 5148,
      previousIdentityDigest: '0cd30adcfb9a363f04465ca2c0b77716b56b903041c0c99b8b71eb284faeb9c4',
      currentIdentityDigest: 'ded5231aa84380bc5711d3b4775e8e41072a7f53ce658138488f96c3201795a3',
      fileSha256: 'f32c3c7f28165e7bc4499b419be54e5879f807bd2407a15a9edf1d750892e7f0',
    },
    // User-approved retirement of the redundant handkerchief auto scheme. Its
    // four historical traces remain in the oracle and the live trigger is covered.
    {
      file: 'packages/reforge/src/pal-unified-steps-content.test.ts',
      previous: 5167,
      current: 5163,
      previousIdentityDigest: '69987d4f175eb1250205fbc4d76f6453aff6398393cce2c8fe51fe7720a56f85',
      currentIdentityDigest: '0cd30adcfb9a363f04465ca2c0b77716b56b903041c0c99b8b71eb284faeb9c4',
      fileSha256: 'df78da33df898da1d97d59eadfda0e48e292b1cd5661713df4b913d9f1512cc2',
    },
    // The Reforge battle review retired two source-string checks of private fields.
    // The timeline and settlement contracts stay covered by the executable cases.
    // See QUALITY-REFORGE-BATTLE-1 and the exact identity mapping in its archive.
    {
      file: 'packages/reforge/src/battle/battle-action-presentation-scheduler.test.ts',
      previous: 6,
      current: 5,
      previousIdentityDigest: 'd646062f70276532c4dcffc32b1cf80f842d522e8a87f17996cacc035c86af92',
      currentIdentityDigest: 'bdaaf1c729aafbea79d5058081a6b16c78618244638a7df7110ce850503c95d8',
      fileSha256: '48c3688d3b161d4f5703323ab21edcc6c791848bd5570b7aef4c51e8b5b97bf8',
    },
    {
      file: 'packages/reforge/src/battle/battle-settlement-presentation.test.ts',
      previous: 14,
      current: 13,
      previousIdentityDigest: 'b7338458e25da890c32ef884b78cf77fe97911a26e121321e6d775d393d21d04',
      currentIdentityDigest: '5bd06e920e0dee989eafdb35065750817d870af6ea7e4794e7e5d46a92b68a3d',
      fileSha256: 'c8645be24a7570ed1a18cc42c6f66c4511b08a842b7bf7466fffc66edb44e4bc',
    },
    // Reforge presentation window: responsibility-based transfers and evidenced duplicates.
    // User authorized test organization. Exact identities and Code Owner decisions are in
    // QUALITY-REFORGE-PRESENTATION-1.tar.gz, window/coverage-test-identity-delta.json.
    {
      file: 'packages/reforge/src/audio/midi-preview.test.ts',
      previous: 8,
      current: 7,
      previousIdentityDigest: 'fee8fc4e895374ddfffe0ac46516dab651dc825fe5d1df06de444942b431327a',
      currentIdentityDigest: 'a66262a627bb95f8460d02168cf7844d910b9ea06b0185d85d5c0cfb4c30a5ee',
      fileSha256: '0fbd3b625bfe26357bac0e3002e20ff62694f4a765e2230fa1e5814d29e9f45b',
    },
    {
      // The old route predicate's intro contract moved to the production boot host.
      file: 'packages/reforge/src/startup-entry.test.ts',
      previous: 5,
      current: 4,
      previousIdentityDigest: '9aa9810714d469a704fb2296a2bcea054d0cebe2b894d00bc8f184955ef56904',
      currentIdentityDigest: '7d3887c371e7c9a28f49078f673457ba86174ba3897e17de19ee8c7554a5abce',
      fileSha256: '46126b8d4d52c9fe6b062590cb5824b098f15df8034ff4b0f0471df5c77dc6a6',
    },
    {
      file: 'packages/reforge/src/audio/sfx-readiness.collections.test.ts',
      previous: 5,
      current: 4,
      previousIdentityDigest: '5fdbf9172206ed1e01a5d22fe5effae73886f2dae2c82ff971626e02db96b74c',
      currentIdentityDigest: '2316855bfc00e58c64dc8d6790dc8080c01990b901188f5a2610c663223fa3b4',
      fileSha256: '346b920bde36165ab69d7fe9de0e32adf8429b1cbe04b48919d51f905cc3dbd9',
    },
    {
      file: 'packages/reforge/src/dialog/layout.test.ts',
      previous: 11,
      current: 9,
      previousIdentityDigest: 'd1e6e0a6fd033fe1c3b4d4a61a9567944427298e2fd0b352f163494f99a87e87',
      currentIdentityDigest: '72ab287390f5019386f1403ad004d9c36e8d0e05bfa979788aaff9fbecb4b8fe',
      fileSha256: '581dc302861903fc19b1ee8fb64088d254619f7ecb000c8eb96eb6e90212fb15',
    },
    {
      file: 'packages/reforge/src/engine-chrome/registry.test.ts',
      previous: 3,
      current: 2,
      previousIdentityDigest: '1d600484c307de75b4702a9b8041e77d9369e519685019417b83ef7d2d172913',
      currentIdentityDigest: '0b9b17608988913519a31c7ee3f2d9917f9eccb67c29712ed9ef5a4eeef16c61',
      fileSha256: '4377a853f81a6d367c50245108456fb0fc83af173f30f7a116a1ceae494e3746',
    },
    {
      file: 'packages/reforge/src/menu/reward-gain-queue.test.ts',
      previous: 6,
      current: 3,
      previousIdentityDigest: '97f3e18753209b1c09b6e44a88251d18ef532da6f44a35593f1f7a1957f0f65d',
      currentIdentityDigest: 'f0112d69c4fa531123a7e9444e89e4b616b3634eaf6dc2b55ddea870a882c0ce',
      fileSha256: 'b4d5ab08488c0f873736173f795b720eacd91891d9933ee91eb771fa85f3b7c5',
    },
    {
      file: 'packages/reforge/src/sprite-anim.test.ts',
      previous: 23,
      current: 16,
      previousIdentityDigest: '1b4785804c3b206374d2cb56b50daa58d57b0027b729b4ce1c715054e12303d0',
      currentIdentityDigest: '59a12d46cede61217b325b19f4c34dfae919daa896649fd4b215f658305476a5',
      fileSha256: 'e47bf01b1e4b414724f09ae6c7ae53a1bb377312968805fb7519d07c1c088822',
    },
    {
      file: 'packages/reforge/src/text/typewriter.test.ts',
      previous: 7,
      current: 4,
      previousIdentityDigest: '45e8b3baadaa7682e3f96660b52df55f0789b4a376d4ff6fc329682e7e71bf9c',
      currentIdentityDigest: 'c84851313625bc0e2d64806b04865e67c93f39c0b564901ef892d469ea410c3d',
      fileSha256: '99802ed9ff9e6bfbc5997de601796f8c701c688879e460e3773edc3ff138fc89',
    },
    // User 2026-11-20 approved the PAL shop scanner retirement. Live guards keep their cases.
    {
      file: 'packages/migrate/src/pal-supply-guards.glm-o.test.ts',
      previous: 29,
      current: 26,
      previousIdentityDigest: '15102dabcd831b58f47bbee6c7a16a5f5470a8855f301daa1542e065dca9d0ac',
      currentIdentityDigest: '96b7ae8be979dbd2f46194f9711b3d7ef54465e59ab810cbaaa50398817df7bc',
      fileSha256: '10c47741341af57fe589aa980be13e831d43eb7744d3709d74a11488a6c39d6e',
    },
    // 2026-11-20 migration source projections: exact caller-based transfers and deduplication.
    {
      file: 'packages/migrate/src/migration-plan.test.ts',
      previous: 15,
      current: 9,
      previousIdentityDigest: '30d86b5148e228619dc996d448e074d0050cccc97177ea75d7e228e45e2e2eca',
      currentIdentityDigest: '79061fd9bacdcbf678c7e9a941d2f3ae9d19e990cfbb7cd822d05edfe363bd68',
      fileSha256: 'c18a1fd04a63cbbabf53a2e92f8b10ee197576323ae62b2b098239b5067cdd38',
    },
    {
      file: 'packages/migrate/src/pal-item-scheme-labels.boundaries.test.ts',
      previous: 4,
      current: 3,
      previousIdentityDigest: '7ab45309efd6a8963269cef59cd1a2566b2d4ca27316692ad7e73f5d36ea19b1',
      currentIdentityDigest: 'cd1e2d406d8e6238946fd1ff9f43a021444cea0343b6c924368e168cced9e069',
      fileSha256: '9d36957693e9f5526461d6aa2c2ec86ebde99fe36185d96c61bf1795ae6ada24',
    },
    {
      file: 'packages/migrate/src/project-map-converter.boundaries.test.ts',
      previous: 4,
      current: 3,
      previousIdentityDigest: '4156e3ff6d5876f072f51bb791e44a516e2055366f26f24917d6438bd3e8fbc6',
      currentIdentityDigest: 'fa267ef2b9cce7873fb9a761346bca16a5bc3e20ccad059e730918a73ef9a480',
      fileSha256: '45425491aafb651d2d619aa526297b3c5274a083285e04ec46572a23d231d87f',
    },
    {
      file: 'packages/migrate/src/project-map-converter.test.ts',
      previous: 5,
      current: 4,
      previousIdentityDigest: '15eb30060cfcad8fcc85dbe13645ab2d3f00f8dc6edcccb12349f299b569cab7',
      currentIdentityDigest: '230582f98a8351e3cbe052e971ca0c44b04cc52d9c9813691c2f4c988d859122',
      fileSha256: 'ba72a7509ef55b14904e32c1e5f94ce2732d68fd4b601d6851ba48b3d31a452d',
    },
    // User2026-11-19 Content + adjacent quality window; Codex approved exact transfers.
    // Full identity maps: QUALITY-CONTENT-ASSET-CONTRACTS-1 execution archive.
    {
      file: 'packages/reforge/src/async-intent.test.ts',
      previous: 3,
      current: 2,
      previousIdentityDigest: 'ad4fe548d0fb4268e78ed9e4cde6a1c8cb2a106f1f8b80f39f143a630b458765',
      currentIdentityDigest: '3f6d645cdd017a14af614f143a4f6346993ddbc4d99fc09732bbbc8ad0b2e56c',
      fileSha256: '8fe8e9a360d44efc10cf32d81306c193a31e3afca9910d2ab158287bece808dd',
    },
    {
      file: 'packages/reforge/src/scene-switch-transaction.test.ts',
      previous: 23,
      current: 7,
      previousIdentityDigest: '3c6ee69ee247734b4548a4f29746bbddb713a810d22d050251a79bee9cb5fa93',
      currentIdentityDigest: 'c13ac2113075b6237f9f08e170357294986384e68e8f5acfbdce24d9a6e1ad54',
      fileSha256: 'e2e0ee6755806a3d46b76f2de995f12eff1d1ee7f1cbae9d2ed51843ebbbd381',
    },
    {
      file: 'packages/reforge/src/screen-hold-transaction.test.ts',
      previous: 7,
      current: 6,
      previousIdentityDigest: 'c2d72957627756d2317ffd9d8ddee33aeecba159ef232694d8b3893b164b0247',
      currentIdentityDigest: 'e393b1efb29255962f5cce8d16c2cc1c68a418f3822d9dab2879032991c12e9e',
      fileSha256: 'd8dd062fa5d30d68a4903c63d26a074ae75c7e5e8f28cb469cb25ec80303368f',
    },
    // User2026-11-03/05: responsibility-based phase1 pending93 test quality.
    // Five exact per-file count reductions include transfers and proven subsumption,
    // not66 deleted contracts. Full old-to-new maps and native reports: parent audit/archive.
    {
      file: 'packages/game/src/core/battle/__tests__/coop-magic.test.ts',
      previous: 15,
      current: 9,
      previousIdentityDigest: '04b7b108545c6e0f2d3975fbda2e907de01bfa3899e536cf9f739ef4a3b772bb',
      currentIdentityDigest: '9eafea9be52a430faf030db948f9e821a3f4aacc6396f026d7ff2e8b8794380a',
      fileSha256: '33faf1b320aec4775e57a5f134eaae562ec1801437162bd8aab2af3530d28330',
    },
    {
      file: 'packages/game/src/core/battle/__tests__/death-fade.test.ts',
      previous: 16,
      current: 10,
      previousIdentityDigest: 'c5848ad4780c9371f32ad9734a057de3776815fa7b94f9a8da4c8b26aedbd141',
      currentIdentityDigest: '22dae3f548ca89c8bdd72c6789c8181677fdc4f3c85406adfa3ed83357719b37',
      fileSha256: '9b4f6a56a081e109a4b2693d40e7fbd2bd15283cc9d747d66392ee001e165f50',
    },
    {
      file: 'packages/game/src/core/battle/__tests__/magic-inline-damage.test.ts',
      previous: 33,
      current: 10,
      previousIdentityDigest: 'cf3a8254a419939da955618062848809cfd97e431d0483f460c0d74fcf5d2bf6',
      currentIdentityDigest: 'd1bf5ff029332e64644cf3f28087a951402200bd962d0827000c2211e76a2595',
      fileSha256: '8f326ab2cc1dc422ed114bfe6ee124b4ea81e24c5c27865cb983eccc6199e2ae',
    },
    {
      file: 'packages/game/src/core/equip-effect.test.ts',
      previous: 36,
      current: 6,
      previousIdentityDigest: '0234f713ca93455d83ca7c45446c272957e2a1002fcf83045850582496d964b6',
      currentIdentityDigest: 'f9dfd610b46ecbd01d63d0afdea12cd52299c59045ba8d3f40b5fac5c8514f61',
      fileSha256: '79505fac62dbe6338c669dba6e1c182de4e6054daf1ac0fa63cf73f1a196ef3c',
    },
    {
      file: 'packages/game/src/core/menu/script-desc.test.ts',
      previous: 6,
      current: 5,
      previousIdentityDigest: '0f0c5a24ce655c3b2ff35c746f927477393182c1a51953454bba22f3cf8b9c22',
      currentIdentityDigest: '9e548f29c09c146081c7f6666742ce7c2574c98ebcdb554e36cc068865193960',
      fileSha256: 'cdc2ac33b921eb8f453717375cbc2ffd74174f4c414e5def0febc6720a42d778',
    },
    // Q2 2026-11-13: obsolete casualty sweep helper checks replaced at the real
    // battle caller. Five prior caller cases retained; see the Q2 task receipt.
    {
      file: 'packages/game/src/core/battle/__tests__/casualty-sounds.test.ts',
      previous: 18,
      current: 8,
      previousIdentityDigest: '32b5ae14ae0054723c5eeb952d932d8fe3e36694c4723d4448859bfbfb2d8840',
      currentIdentityDigest: '85c35f35d905cd34ce695ceea7433bfcc08111ec70719cb86d26dfd7e2ee12bf',
      fileSha256: '7f63c5d452b1dd7b5e233666bb1f078b0b13edae2bd64652546a65bd7aa2d748',
    },
    // User2026-11-02: exact boat auto retirement; dedicated ride proof stays active.
    {
      file: 'packages/reforge/src/pal-unified-steps-content.test.ts',
      previous: 5414,
      current: 5410,
      previousIdentityDigest: '1952a3f8f7cb645ee161bbae45050334a83094c44796bd2d9072faba4e55855b',
      currentIdentityDigest: '00b739bc6c5e5465fe69a24cda7beeedd7a9c95d4e4c657cf1241e37cab2e450',
      fileSha256: '6dc2404d5fac5ea54fd62ec4101d830405842a352395ce9f32b47f8707ca1523',
    },
    // E2E010 author acceptance 2026-11-07: retire only the four scenarios for the
    // removed s019/e270 auto. The original oracle hashes remain in the content
    // test; the foreground replacement is checked by its wait proof and native dual run.
    {
      file: 'packages/reforge/src/pal-unified-steps-content.test.ts',
      previous: 5410,
      current: 5406,
      previousIdentityDigest: '00b739bc6c5e5465fe69a24cda7beeedd7a9c95d4e4c657cf1241e37cab2e450',
      currentIdentityDigest: '3fbc8654e47b43b9a3a377a57acb507751bff58afac3b4d7e250bb883e566efa',
      fileSha256: '2efbeacc654c8df2dbfc1cebb0b61f85259a34c2d5bddd9e26664a7adf7feea5',
    },
    // Q2 scripted defeat: four cases for the removed s093/e1759 auto retain their
    // historical hashes. The compiled trigger and native playthrough cover the real retreat.
    {
      file: 'packages/reforge/src/pal-unified-steps-content.test.ts',
      previous: 5406,
      current: 5404,
      previousIdentityDigest: '8b4314499191fa049c7ccf96d2a6491f92b6369b8fd31ef4b6087177a2a2e7b2',
      currentIdentityDigest: 'ae3a7f9cfdc2290a1588205cface1f180d605aaeae0d689be06c26243fcb5a84',
      fileSha256: '64a697fc706c100bd295dbebf50a2fc6d549969ab3f7ad7568d5e2387b4fdd21',
    },
    // Q2's verified foreground scripts replace 56 recurring oracle inputs and
    // 14 obsolete completion tails. The 12 altar waits keep their source checks
    // on the foreground clock, and one guard covers all absent registrations.
    {
      file: 'packages/reforge/src/pal-unified-steps-content.test.ts',
      previous: 5404,
      current: 5167,
      previousIdentityDigest: 'ae3a7f9cfdc2290a1588205cface1f180d605aaeae0d689be06c26243fcb5a84',
      currentIdentityDigest: '69987d4f175eb1250205fbc4d76f6453aff6398393cce2c8fe51fe7720a56f85',
      fileSha256: 'df78da33df898da1d97d59eadfda0e48e292b1cd5661713df4b913d9f1512cc2',
    },
    // User2026-11-01: split message resolution from playback/wrap/steal consumers.
    // All13 old identities preserved; proof.json maps54 across the whole module.
    {
      file: 'packages/game/src/localization/messages.test.ts',
      previous: 13,
      current: 3,
      previousIdentityDigest: '6581703331d419e702965d11645e5f3ac17ecd71e2327eda1055e2978cda2e8d',
      currentIdentityDigest: '93895cd84806d2cd89c63c550b41c602ff7ca8c5fe7d1f0d62c0420883358caa',
      fileSha256: 'af746d9dac5ec1eaaf2ec209ac287c5791a45857159a6792da621007af5cfde7',
    },
    // User2026-10-29/31: responsibility-based reorganization and exact approved deduplication.
    // Eleven current snapshots; most case-count changes are transfers, not retired contracts.
    // Full identity maps and superseded snapshots: QUALITY-PENDING-100-3/coverage-recount.json.
    {
      file: 'packages/migrate/src/migration-write-guard.test.ts',
      previous: 13,
      current: 11,
      previousIdentityDigest: 'acc08f52ebb21e75a037cf9eec89011c877960b5cde914c2cd2ba194eb02b396',
      currentIdentityDigest: 'ad274e903804e9622c7bf40d5b55565c3ee5ab5a3f40d2387c6c83bf8f6a0a99',
      fileSha256: '36c11c4d5f3aeda40b52e9db2816127abc91010a0c1e3f16b3d05984c467bc8f',
    },
    {
      file: 'packages/game/src/core/menu/inventory-menu.test.ts',
      previous: 23,
      current: 7,
      previousIdentityDigest: '9d059a4497c84faf46c46c91976bbde1fb4d91556d609707954feb45604b263d',
      currentIdentityDigest: '35d4b1d6da8e1bb549383c58348e7457e7825512c4abdcdd5e98d4f2e540c09b',
      fileSha256: 'c3e79347951efb08c9661d84f09abd6741709b5c9a0816abef09805032f32b70',
    },
    {
      file: 'packages/game/src/core/menu/magic-script.test.ts',
      previous: 31,
      current: 4,
      previousIdentityDigest: 'b0cd51bab955bbc043143ffe6608ffd9a856f5e190cb85a66a313b49b2ecb228',
      currentIdentityDigest: '70ce18a7601021e63de99343213b091a4e351891a1a5e088447ae444845a1a61',
      fileSha256: '62cb16ed0f10305f9b809bb5970dd60b5e8d9ec6cc61cd5885dfe6bf03d6a570',
    },
    {
      file: 'packages/game/src/core/menu/save-slot-menu.test.ts',
      previous: 14,
      current: 12,
      previousIdentityDigest: 'f6a16d9a1cc984e5883367385e63e5417fae61b51a39366aac5c47eda15a582c',
      currentIdentityDigest: '47a0d6b16f5b9be98c03e91dc4aa2bac79713a33fa89137668124d718517542a',
      fileSha256: 'fff1072bc467edc6c95c089e00d640ed0ed123d80eadf3134ca1ca5ee49397be',
    },
    {
      file: 'packages/game/src/present/battle/__tests__/draw-battle-sprites.test.ts',
      previous: 40,
      current: 35,
      previousIdentityDigest: '189ff0e5a0f5f6a61faf4c7cb1ff117f98b293fa1a2c5a2978c85fb0e9d2be7b',
      currentIdentityDigest: 'a9601284d2bd8d69b009bff995b78bcb7eb1b2f2412037e2fae6abf9b5160acc',
      fileSha256: '741c1edf76e98ca06147bb5039bd4cf4108f11110c3291afeee15bdabde75bf8',
    },
    {
      file: 'packages/game/src/present/battle/__tests__/draw-battle-ui.test.ts',
      previous: 21,
      current: 7,
      previousIdentityDigest: '2f12e8c8f92e6f2e77adb15780750428dc1ee43c7adadfc056dcc9ec1e3ea9d3',
      currentIdentityDigest: '1b505e2b3ade52d9655e135d0e918cb31c83921fe3228fe508c9ff75ed529696',
      fileSha256: 'd283ca82dfed5b42661360afa97af77fa10c04b5825758ecda0725ef4726196c',
    },
    {
      file: 'packages/game/src/present/dialog-box.test.ts',
      previous: 68,
      current: 32,
      previousIdentityDigest: 'b4234ba5b207bef23640e8280bd55b65bef884176645266f9b0e3bf0868d2470',
      currentIdentityDigest: '3decd0cef2b269379267a6120ce381a5922f03ac2f77e74469fb8b54ad4ce999',
      fileSha256: 'a0d8da9139561d8f3d454ceb1ec565b8d6b4dfaaaaa57b53fc69205c955c9554',
    },
    {
      file: 'packages/game/src/present/present.test.ts',
      previous: 52,
      current: 13,
      previousIdentityDigest: '8c37c01f705877b4c9c704de9db7cf35a3260f8b6fbdecabe3c2a748f4b881f3',
      currentIdentityDigest: 'ab9140aef6e87b202136b980a1ff61e0374f146701b1f453076f046dfc7f7aa7',
      fileSha256: 'e7e130033bf84abe1c84818ff31f67367e78e8704c2dc3d735be58901bb9a7f3',
    },
    {
      file: 'packages/game/src/shell/avi-player.test.ts',
      previous: 12,
      current: 9,
      previousIdentityDigest: 'c81fb7cbeb7e6da820ce1e48328b783f63e14e7f27cc7ec29d5facd1b1bd137b',
      currentIdentityDigest: 'f341e804f635796f52e52fbf730721fdf94007fe6942e6ceea5f9dbddbe2f08a',
      fileSha256: '4933e3396ca51f24a51c46f544b82b7b779b719236f26dc31f6a57fc248b5056',
    },
    {
      file: 'packages/game/src/shell/boot-loading.test.ts',
      previous: 11,
      current: 9,
      previousIdentityDigest: '7558b87f9f460cbe37b81675163c477ed61408f6a3ea32a95c3e368b81b4d3e3',
      currentIdentityDigest: 'c5aa7c942a1063bf6a7be8a6ef8840a7b9112f25b08d080fdb53dc4e55e9d8d4',
      fileSha256: '82cb65c725151cea7430738c80a30106aa701aebb45b4803f62b9c550cc3eab2',
    },
    {
      file: 'packages/editor/src/ui/ScriptEditor.coverage-workflows-2.test.tsx',
      previous: 14,
      current: 12,
      previousIdentityDigest: '21acfb5a30c9cdd277ae078a4fb1d22bbb7d153d2e18e26cc677566471417797',
      currentIdentityDigest: '164b6f0dc635a6815f79ea170acd50f8d2fb17a920f7ff6d749f45c6693d551e',
      fileSha256: '189518553e704571ab1a3e23d2563da9091208306710f22b977fdfebe59a9ab8',
    },
    // User2026-10-28 remaining200 recheck + standing precise-dedup authority.
    // Exact snapshots/contracts: QUALITY-RECENT-200-CONTENT-AUDIT-2/retirement-recount.json.
    {
      file: 'packages/content/src/small-guards.glm-o.test.ts',
      previous: 14,
      current: 10,
      previousIdentityDigest: '68e8c56944d37d059494514cd15dc07de4f3805c16cc665312dc6e0b2a2fc367',
      currentIdentityDigest: '27b134b1bfa277e3e92022c145b9bde90bb7813d8d2fc79f7b28d79e6347ac5d',
      fileSha256: '5e48a098a1e2e62b10f1a7346e64ee0ea40ba05c9c30869bd6aca4c2cf40d8a8',
    },
    {
      file: 'packages/pal-extract/src/events/disasm.glm-runtime-resource.test.ts',
      previous: 6,
      current: 5,
      previousIdentityDigest: 'b1d7fda90c903b5b8440c70629e695c67f71f06a03c2e0bc8b80880d9b263c28',
      currentIdentityDigest: 'a48af0663a3832eb57dceca95c8d5a0d05e5379f841ca97473a9dc7553fd9445',
      fileSha256: '4645cfabba700611e2c481e03ebdbefc5e02e1b64657ba8013a70e5fa994559d',
    },
    // User2026-10-28: second 100-file quality window; exact deduplication snapshots.
    // Contracts and native identity provenance: QUALITY-PENDING-100-2/uniform/recount.json.
    {
      file: 'packages/content/src/author-dialogue.contracts.test.ts',
      previous: 7,
      current: 4,
      previousIdentityDigest: '7f0b2bf107da8cb5fc9d59035dbf65ca6820c539475779a92ea8d47e0ae54a0d',
      currentIdentityDigest: 'a5d8a0cda3706538e9df26259d7fab7823767422b0f5a35052086d68b08e9c12',
      fileSha256: '71df64259e2a54b0abdfa3b7ad76b9a8428bc1150a4f0b81e3a0079936bbea51',
    },
    {
      file: 'packages/content/src/frame-sequence.glm-leaf-wave.test.ts',
      previous: 5,
      current: 2,
      previousIdentityDigest: '5c53f92cf7921e343d7d1a97ac7c985c8a6ed52df940e6748addb1d972507a41',
      currentIdentityDigest: '5b9800e174038632c1a91c2333f98e65cd63ab68773ebc6132a61b03f0f8cb95',
      fileSha256: '7fbb21fc16a6c88dd43bdc3ff3363488efe724c82cee0328dbd591f72d8fb675',
    },
    {
      file: 'packages/content/src/map-index.contracts.test.ts',
      previous: 8,
      current: 6,
      previousIdentityDigest: '4a91bda677af06f5dd5754baa005b4dc555fce8247bf290b4f2016a7d0e26092',
      currentIdentityDigest: 'f078f7801ad6378be7561b8bac461fe9e4bb15053aa5ece0b3a506ecaff718a4',
      fileSha256: '56b758fc152ac41c936fd09db89e90532067e83d644f2c0f9b08635cf9605891',
    },
    {
      file: 'packages/content/src/map-index.residual.test.ts',
      previous: 8,
      current: 7,
      previousIdentityDigest: '5db05ca42c095f7cf73311ecac725cd5f69878ac21cd5a46bd311fa3795bcbc8',
      currentIdentityDigest: '10911bc6b9ccfa5456a59d6227847b763e18b2c0e4f4850ba55246f110e906e4',
      fileSha256: '72dea3d5e5dd5a1a81ac510aa807e50578716bd3bc8677a872c111e0832b0dd4',
    },
    {
      file: 'packages/content/src/project-map.contracts.test.ts',
      previous: 5,
      current: 4,
      previousIdentityDigest: '96ac92c8f9b870ad27e5dda0172703b86bef48d555beed9d3917d15265d86ced',
      currentIdentityDigest: '6ca3530f03f93769e6c34fc3a3ad7fa8f3e8f831cd6620b8ab9a0bf859819a1f',
      fileSha256: '21cf589fe97b64bb94ba0766fb9d9b1fce1ec2333ac8a8004f7149c24dbeaa71',
    },
    {
      file: 'packages/content/src/tileset-stamp.contracts.test.ts',
      previous: 4,
      current: 3,
      previousIdentityDigest: '6c36033e381396720c5af700e12a2ca28e4c2b08c284ce90490cf05c7b6626bd',
      currentIdentityDigest: '409023099b0db69014dfce795633f21893f50850102105f102dc76c9ba0a135d',
      fileSha256: 'cc4383d7c4f8597597be632c28374dc27dbbba77a8c85725fe63c80007aa406e',
    },
    {
      file: 'packages/game/src/shell/splash-fallback.test.ts',
      previous: 6,
      current: 5,
      previousIdentityDigest: 'e6c04c686f97ae13acd7a01054509b1f4a042801b09c293cc524f94e68c40fe1',
      currentIdentityDigest: 'ad0afe6d97b95331eaae517cdb2e5ce193e26fbcd51f169f8650fc9d4dac7dc7',
      fileSha256: '8724a235a2b6ed1268ddd4d4fd68db1b6b6164758fcef896334d4ca607266753',
    },
    // User2026-10-27: precise quality deduplication and current-producer transfers.
    // Six exact main/current snapshots and case maps: QUALITY-TOOLS-CONTRACT-TESTS-1/uniform/recount.json.
    {
      file: 'packages/game/src/assets/scene-cache.grok-r1.test.ts',
      previous: 10,
      current: 9,
      previousIdentityDigest: '2c89a4bd5f39660f4ce2e3f5f787315dcf4d0b42316d2f19081cbb71b3e3644d',
      currentIdentityDigest: '2e552d12f8025046b8d606a859e535ac238490018c8bc7f1e774b01728be6ff9',
      fileSha256: '4ab6a1fa912fdfed0b961bf43b0734c7d69a41eb5e7b61eedc98d7da61e6dce0',
    },
    {
      file: 'packages/pal-extract/src/events/disasm.test.ts',
      previous: 14,
      current: 12,
      previousIdentityDigest: 'dca24c92e2400cf3ca1bb44e766a8dbe4d5973cbd7be7b72302f8295ce966231',
      currentIdentityDigest: '93ecb99064c0a8c6470bb4b1a04cecd461d812c7c4beeb49db35a83e57a2bd56',
      fileSha256: 'eeb11963b6761c5ad16694df2046aab3e1a627161af891f2e1f613e8eef70df2',
    },
    {
      file: 'packages/pal-extract/src/font/__tests__/bdf-to-json.test.ts',
      previous: 2,
      current: 1,
      previousIdentityDigest: '6425f15ef52f6ae8b40a6a935b681135fd32f543868dbe503ff04246003f9db0',
      currentIdentityDigest: '7c43f1b9f85de76953cb3d5c5dcaec3deed77620c0c60fec69ce619797922e30',
      fileSha256: 'cd19f360ffd314bf602920c5f5bfcc47e7d5ebe52db872300d56741742e2d4d6',
    },
    {
      file: 'packages/pal-extract/src/io/rle.test.ts',
      previous: 3,
      current: 1,
      previousIdentityDigest: '89cb40d8b1829accec2a93a68df4cf412aed9e214614fa7a74476eb423140fad',
      currentIdentityDigest: '108ccdbbdb6ab7c57fe9093600aa6312f45519209ffa16350f20ad9c493b34a1',
      fileSha256: '16b2f6ab8b5cfe0a5b1aa2203aa45e16033085bf84cd7a79264289861f18b074',
    },
    {
      file: 'packages/pal-extract/src/resources/scene.test.ts',
      previous: 5,
      current: 3,
      previousIdentityDigest: 'e38950e400c0826b63c6586c882c6b8ce3d73422e4c194dce86ffe9db5f2037d',
      currentIdentityDigest: 'd69654b5cc00e9cf804bbe545d9f496e25f9ba1f4b6f77ab1d835923a2822054',
      fileSha256: 'bd602764b568f4a7610fd601d5dacca96abd3ab8dd9f55d1713489ef05851373',
    },
    // User2026-10-26 explicit sprite-wrapper and bus-protocol retirement.
    // Exact protected old/new identities and kept contracts: review52 retirement-freeze.json.
    {
      file: 'packages/pal-extract/src/resources/misc-guards.kimi-r1.test.ts',
      previous: 16,
      current: 15,
      previousIdentityDigest: 'fa35f09edc8a7c4eed46f61204faf8f6d027004ffc9a50c5d51957367f3ca3be',
      currentIdentityDigest: '3891ac1cd63e163a4ad2d00e5252529df678d763e79c34118d8ea5ec6b6cb504',
      fileSha256: '229c6433140e78fcb7df5a9e8a4e576698ff7cae3909011316f19718db2d9790',
    },
    {
      file: 'packages/pal-extract/src/resources/sprite.glm-runtime-resource.test.ts',
      previous: 4,
      current: 3,
      previousIdentityDigest: 'e4c4d3dcb8cc086f2825b866b2e8fe9c9177d3abfaf60278710b2a08d82cbc66',
      currentIdentityDigest: '6fd045f04a02606659fcd8ee87364fad16b5ab4ea38c82f9ad98c14f362a10d9',
      fileSha256: 'c02fe8adea672225ac43017baa84d1b0039a23e762d6b24487455890e11acc80',
    },
    // User2026-10-25 approved old-menu API removal; exact per-file mappings
    // and native originals are in CODE94 approved-closeout. Predicate unchanged.
    {
      file: 'packages/game/src/core/menu/__tests__/primitives.test.ts',
      previous: 18,
      current: 7,
      previousIdentityDigest: '02f0e03fcd5d9af00f5b6b64d1f576581ca42e8a7ed07476c613834e68d8424a',
      currentIdentityDigest: '53e74497733cfa8a25fe094f17a8b901cea1d00388db38073602a7fc73867df0',
      fileSha256: 'f2a43473509d2a9fd6ea9bba334b027e6398f4c6fdb2ffd971944e00ff0031c3',
    },
    {
      file: 'packages/game/src/core/menu/primitives.glm-phase1-leaves.test.ts',
      previous: 10,
      current: 3,
      previousIdentityDigest: '4eb15ca39810af7ebf75ce75bc07cc15795205e3558d5344d09ff856825174ea',
      currentIdentityDigest: '7abcb86c340744e419d790ba59860e9fd5444cac3e3b2aaa3c3bf597ada34b1f',
      fileSha256: '3deb623f2073ddf3b08aa8f459cf177f0bf9aec9a4c62f6cfe0e021944f4b0f9',
    },
    {
      file: 'packages/game/src/core/menu/item-select.glm-phase1-leaves.test.ts',
      previous: 8,
      current: 5,
      previousIdentityDigest: '3693e9e4c0a653f71743386441f80365952db3433f2bef9e24d57bf010a36779',
      currentIdentityDigest: 'edc458e8a07d95e035a9c4394f10e2d297ff1db3d19af78caf395584e1a8a236',
      fileSha256: '767dc6720228343197421a3e4e2a80237ca87a30fa3c8f1cff0fb77cf72276fa',
    },
    // User standing exact-dedup/dead-code authority; CODE42 getDialogBoxRect had no production/E2E caller.
    // Two exact placeholder-only identities removed; mapping and official/native snapshots: final-pre94-gates/recount.json.
    {
      file: 'packages/game/src/present/dialog-box-chrome.grok-r1.test.ts',
      previous: 13,
      current: 12,
      previousIdentityDigest: '16800c9fcd0d82decff30d83e1b96334e318c89618fe216c66e5f810a7fa6480',
      currentIdentityDigest: 'ac2379ec430460fc1ab5b6f2c13672192b3ef5930ac12a7c4bb1adf3c1a4a97b',
      fileSha256: 'a91059d33c007b149b7ada27401f85952aa7dd5f6acb523f1273e9f42a4d7b0c',
    },
    // User2026-10-24 pre94 quality scope and standing exact-dedup authority.
    // Same-position keep assertion transfers to exact append content case; see battle-dialog-quality.
    {
      file: 'packages/game/src/core/battle/__tests__/battle-dialog.test.ts',
      previous: 13,
      current: 12,
      previousIdentityDigest: 'd9312ec7b02e005ff9672d5ee6cd7c11e635567afda9e5e72744822eb5aabafa',
      currentIdentityDigest: '6b709c786a9223c79b41388d0276195dd1de1fdd0031f73bb713c03ad900238f',
      fileSha256: '87f17696fe6e5fb649601a6fb27212f0e6d872964a9dc7c1dbc507e65b5982cd',
    },
    // User2026-10-24 current pre94 test-quality instruction and standing exact-dedup authority.
    // Two overlapping contracts retained in full-status tick and dependency-ownership history.
    // Native identities/old-to-new assertions: pre94/battle-core-fade-quality/review.json.
    {
      file: 'packages/game/src/core/battle/__tests__/status.test.ts',
      previous: 7,
      current: 6,
      previousIdentityDigest: '1f95c2cb88e3d8c93e43de80d5147f78689862c5f1617119c3aa48d6ed515ca8',
      currentIdentityDigest: '45304ac5e9e9f9e2585e43044c735be396fbb6c9ee41395ebca6939f787a8026',
      fileSha256: 'c6db00a9d1c3963487abda7a03d7bc49e90065eee560029062050ee8a8d6aca3',
    },
    {
      file: 'packages/game/src/core/cross-module-boundaries.test.ts',
      previous: 4,
      current: 3,
      previousIdentityDigest: 'a37e666648b00c40c4a54d437302c013d4beb32cf977edd8173cfd48f49848d6',
      currentIdentityDigest: 'e2a7fe63737fff4194259ab6816da594b10219ae9dcd5649e30e88e9baf9cb4f',
      fileSha256: '18349e6552d9b5bf181d60db94a207b9a055bf4c2d76bbb72337e4d5575887c4',
    },
    // User2026-10-24 pre94 test quality / standing precise-dedup authority.
    // 32 cases move to collision/loading files; 4 redundant cases merge into stronger oracles.
    // Native all-111 mapping and business counters: pre94/scene-quality/review.json.
    {
      file: 'packages/game/src/core/scene-system.test.ts',
      previous: 111,
      current: 75,
      previousIdentityDigest: '83990a58b44244ed68b06125a966cc2dbae7ddcfab70c32eb4b3de8f2b891e18',
      currentIdentityDigest: '2f450b9636dcd731c5fb1445ce2147aae9829a21783375cd170ed8c7102a1a77',
      fileSha256: '5be484c2c918aca6514b86eb638dd224638e6f22322725274e0f866f37b4633e',
    },
    // CODE3l: standing user authority for proven dead-code and duplicate-test retirement.
    // Exact old-to-new contracts and native originals: pre94/battle-present-quality/review.json.
    {
      file: 'packages/game/src/present/battle/__tests__/present-battle.test.ts',
      previous: 25,
      current: 20,
      previousIdentityDigest: '01b1c8c92a9f600c8c89a3a5ea69bb551637092d5ce7ae454e2afffdeea7a427',
      currentIdentityDigest: '48eef6b9d9961afd1bafa9f50f22a811ded7a901e6dd262b32e9c74bc36b22ed',
      fileSha256: '1867a092d5873b149574fdafb4602b062845ee2487f706de1b2e69f08f258d0d',
    },
    // CODE3k/3l: user standing precise-dedup authority; full old-to-new contracts,
    // native identities and restored counters in pre94/present-primitives-quality/review.json.
    {
      file: 'packages/game/src/present/battle/__tests__/draw-battle-num.test.ts',
      previous: 6,
      current: 4,
      previousIdentityDigest: '38150445e96fa2cca4cc74c403bfccced5cb710078e81987c0b944bfb4da9d17',
      currentIdentityDigest: 'd85730d4dca5aa15f086b4be5d36bbf60ce68acde86aca8048e89b8eab56f074',
      fileSha256: '9bfe64fbda591834aa6bb05b1941a9fee98468849c6897e8c0f74984d7621f23',
    },
    {
      file: 'packages/game/src/present/follower-pos.test.ts',
      previous: 10,
      current: 6,
      previousIdentityDigest: 'f13e4b4b9aee465fa9e971e72855969d1fcd5a18b937919f4bd52d7e2aacb5ab',
      currentIdentityDigest: '3bb146a4417fe7ff1cb44734217c648681b7a18ca60cac1298bd81361edfdb49',
      fileSha256: '2c6989647938b42e379a0ffaee99baa64aec72b9544da42a44033c58dfb8576c',
    },
    {
      file: 'packages/game/src/present/screen-shake.test.ts',
      previous: 6,
      current: 4,
      previousIdentityDigest: 'af7db43d48d4075af846b424197df1c5d45355f90a13a0445c18a1cab5cf839c',
      currentIdentityDigest: 'd13d4597f2e42ee8ad27557c649281cc8cd285c5d8c18cfeb1f700d31061b158',
      fileSha256: '947d456cc8f6d9aad80bd2f4f590ce0f4b6e94a2ddffe0813171d30ff489e786',
    },
    {
      file: 'packages/game/src/present/screen-wave.glm-phase1-leaves.test.ts',
      previous: 4,
      current: 3,
      previousIdentityDigest: '70528b5a0ff7aacfe8af752c9e5975b539ca626577e262eb5642300af647c418',
      currentIdentityDigest: 'a45176126d36651bc0adc70e42d04508f008d89837d9d37ccb6e4fb151243fa7',
      fileSha256: '7a0758ed115203df0d0cea41cf5f2beb95120a25985d482a65f00c72f78f7a81',
    },
    {
      file: 'packages/game/src/present/screen-wave.test.ts',
      previous: 5,
      current: 4,
      previousIdentityDigest: '7848c46807ad12cc7d2b374016f72eb559824047e8ffe214c6dcb06103813bf7',
      currentIdentityDigest: 'a935519fd611da8df3e47453c7f0890ffa7574a3b8c54a5fe2b5a1e4ffc24063',
      fileSha256: 'aa3c4e54215380dcbfab2919839b9a716c11ebc22156d699fb94734032eeceff',
    },
    // CODE3i: ready-after start/pause/resume duplicate transfers to the exact ordered
    // main-client protocol case; the unique early pause/resume negative remains.
    // User current 3i test-quality instruction + standing precise-dedup authority.
    {
      file: 'packages/game/src/shell/precache-client.glm-phase1-leaves.test.ts',
      previous: 2,
      current: 1,
      previousIdentityDigest: '9fa0085a93536699ce589564f03b6e71870cb1d4f1e27f54ea7324272d3b2fd3',
      currentIdentityDigest: '0182a4e4b78c1559218f78ed2c14f34f32e33ab4550ff12e037a8e7211ce56b8',
      fileSha256: '67256f548bd47c406cfecaaedd1bcff9dec9ad005d5a3342ffeea5f1b717be5c',
    },
    // CODE3h: four shared-codec repetitions transfer to existing canonical full-plane
    // oracles; internal game facade keeps only its live dialog entry.
    // User current RLE dedup instruction + standing test-quality authority.
    {
      file: 'packages/game/src/assets/rle-decode.test.ts',
      previous: 6,
      current: 2,
      previousIdentityDigest: 'b202ef061bcbad3589734304e5ec144778120cd6aae2d4ed2121be7eb8054503',
      currentIdentityDigest: '4ae69c1cb9241cc4431fa204e693d41ffaa5295e4567767f42252ab5b3fd0b17',
      fileSha256: '37f6896cfc773c970652f0aab175160a47f2df5f64c99f08cf0b99a0954e9284',
    },
    // CODE3h blob/dialog exact snapshots: standing user test-quality/dedup authority.
    // Full assertion transfers/native identities: pre94 3h/blob-quality/review.json.
    {
      file: 'packages/game/src/assets/tileset-blob.test.ts',
      previous: 15,
      current: 13,
      previousIdentityDigest: '7b4dc1698d94e06f095034788959cbc4ff537728a57eb074e2720c5300ca716a',
      currentIdentityDigest: '244d7e5a4cf432f66ec318c9b50674abad671fceb88c3c21c58838a3a9cd6a8e',
      fileSha256: '60ac6e213354989a5e34a06612fc7917e48e349a6bc9e372c536fe10b362f1b7',
    },
    {
      file: 'packages/game/src/assets/tileset-gzip.grok-r1.test.ts',
      previous: 9,
      current: 8,
      previousIdentityDigest: 'd146d281cd8951bfbc2ca34be73029e821f9862816448b0fe2985424ee5a722b',
      currentIdentityDigest: 'd3d931a7a5d324bfea991d409a09a9c3d4cc46cfaca7c8dcf7529f3a573abad0',
      fileSha256: 'b855fe0b4072e7bc2f4c077aff77d8ed8bf2afc62a6d47d0f6ef8f4d77cd75e9',
    },
    {
      file: 'packages/game/src/assets/dialog-icons.grok-r1.test.ts',
      previous: 14,
      current: 13,
      previousIdentityDigest: 'e7d4c3d2569a08c09b8d0d2b0b8240ac22f018ea02bd64cd682552aac3b9831a',
      currentIdentityDigest: '0c8a791fb0ad1635ef9ff0823384c99b3718971fb0d80ea709882055b7335b66',
      fileSha256: 'c4acee0bdd146721ffffa1355c149c8b22e438033a0334bec60903cc220fd500',
    },
    {
      file: 'packages/game/src/assets/dialog-assets.glm-phase1-leaves.test.ts',
      previous: 2,
      current: 1,
      previousIdentityDigest: '55ea28df2daa97d3705047bae4dc387f5526d1891231c1f8ca39984152a961ac',
      currentIdentityDigest: '608c146cbe209e2e7b492d8e4fb89ea1dc756a13eb6b83c4820f26d730b1b933',
      fileSha256: '60bf26531054a6f3e213703a18edcb7929f9c4e9806dfb76b64b10eb245cd744',
    },
    // CODE3h: weak HTTP, generic hit and field subsets transfer to G01-B07/D01
    // and retained LRU results. User standing test-quality/dedup authority.
    // Exact contracts/native proofs: pre94 3h/assets-quality/quality.json.
    {
      file: 'packages/game/src/assets/loader.test.ts',
      previous: 7,
      current: 4,
      previousIdentityDigest: '5f98ca22f6e487c5cc5f4fef1b753d6f1bd87a962c0041c10d08262c34abb431',
      currentIdentityDigest: '8462c7758c5590e831f140d410f5f3708fab13e0a22a0c1315a639b22fd4f776',
      fileSha256: '9bfb8abd59603935e60ce8ee2baa2e9510b18a336244dc788bf272e12c01b437',
    },
    // GAME-SCRIPT-CORRECTIONS-1: the runtime treasure patch and its two tests retire.
    // The same three rewards now have guarded extraction and real resource/caller tests.
    // User authorized both-phase script correction and corresponding test changes.
    {
      file: 'packages/game/src/core/event-system.test.ts',
      previous: 326,
      current: 324,
      previousIdentityDigest: '24e82b8729c2a4e0a52585be13715f384ba7f1d445b70d77004e6cd0169a1bde',
      currentIdentityDigest: 'fa4c6ed40c3eba6b3d4963a1656a864520a7519ac3554bb35e8fcae576310822',
      fileSha256: '8fbee836f3f25165daa6156cb807a515a746836040b9c6423869b4828fd75f96',
    },
    // CODE2 2026-10-21: later small-plane duplicate transfers to retained complete
    // MARK-plane delta oracle; exact failure-set subtraction in shared-codecs/evidence.json.
    {
      file: 'packages/shared/src/rng.boundaries.test.ts',
      previous: 17,
      current: 16,
      previousIdentityDigest: '31fb86b20cb39bf54a8c122f19b95557ad62adb4e3c7a7531d0daa15fef5fa7a',
      currentIdentityDigest: '3c4b172f0bad3cf14018ff9b65854fbfc9e34166ae10d579d63ab4f6167a9723',
      fileSha256: '941aa095d350a5b093e37b4de2ea082d92a74b7ec3f3c0e27bd3385153c3649b',
    },
    // User2026-10-21: delete unused OGG backend and its two release tests.
    // Current MIDI/RIX/manager oracles retained; exact removed identities and
    // source preservation proof are in the pre94 input/audio closeout receipt.
    {
      file: 'packages/game/src/shell/audio.test.ts',
      previous: 20,
      current: 18,
      previousIdentityDigest: 'b59841fd098d9d90e1af14028a26f84b385210e133c873934e4b4267d9650b7c',
      currentIdentityDigest: 'c8e6f8253b3f2f05dca3392a27a3f44e8b0f948687b66f3fabc40a2a6e1918bd',
      fileSha256: '080bf74a0a111219093299908f93728d44c8735dbfbf3c3bb1f6ce86a56f1475',
    },
    // User2026-10-20 complete pre94 + standing quality/dedup authority.
    // CODE43-47: exact duplicate/no-product/sparse-fixture retirements;
    // contract destinations and full native identities: present-leaves-local.json.
    {
      file: 'packages/game/src/present/draw-sprite-clip.grok-r1.test.ts',
      previous: 8,
      current: 7,
      previousIdentityDigest: '2d759a3882d8f4edb40a4fb51841e9b65904650f48a27eebdb35afcc5cece457',
      currentIdentityDigest: 'c99d72fdd8f7b69d34ab0c89bb705e289f73ff075b94f8ffb705c7104f5d1b3f',
      fileSha256: '72e2e06ce3b72b4877c9b24cfe064699a880efe1d95394f7d3e30f53ea0d006d',
    },
    {
      file: 'packages/game/src/present/follower-render-gap.grok-r1.test.ts',
      previous: 4,
      current: 3,
      previousIdentityDigest: 'f45e3d68b49b72d1355ddcf6455a174890504b6d9bb8882378952d257bd0152d',
      currentIdentityDigest: 'e5fe95c23e045031fe4aadc8c00e5409a10617fc2be2e35982203427f71b0063',
      fileSha256: '546e86fa49e027289554d79297578a163b177358774b1e65253a247f00a326cc',
    },
    {
      file: 'packages/game/src/present/font-width.grok-r1.test.ts',
      previous: 14,
      current: 10,
      previousIdentityDigest: '78375df326e9d603337bf01614068b5058b7ade1b5676fcd2ebfe4f9805e4fc4',
      currentIdentityDigest: '229690aeaad0984ebae36553d1bd131da7f90049eaeaaecb1dd10bcb900f436f',
      fileSha256: '1b5024cd2d448c38a619cb8a545a3c92d51851185b7b1b7fcaf54a819cb616f3',
    },
    {
      file: 'packages/game/src/present/font.test.ts',
      previous: 15,
      current: 13,
      previousIdentityDigest: '64c0e0987fa1dbf02d678d704405e0df9309afef0dcb1ee935eb27a508c30ce9',
      currentIdentityDigest: '3ad5f16d871ba526e0598c7c0cdc57a7f5108a4d2d5ecc332436e2775b5c4dc7',
      fileSha256: 'd502acc90f477b56a28eef745e17e4f219514ffacb9bbcf96d39992d3219cc6f',
    },
    {
      file: 'packages/game/src/present/menu/draw-box.glm-phase1-leaves.test.ts',
      previous: 5,
      current: 4,
      previousIdentityDigest: 'bdd0b805e6ed539b0d052213e7fca4ad029ea08817ccc4b0f8e25ee5496d5c2b',
      currentIdentityDigest: '0a0afb1cd010018b305e6c94f97425b71017b7e969aa4aa923a3f94b2948267b',
      fileSha256: '2ddaa6efbaf2016f40191c7c8cf49f77191ad62c187c76a2ac25aaa5e54c4295',
    },
    // User2026-10-20 complete pre94 + standing test-quality/dedup authority.
    // CODE51 weak cursor subset -> precise L12 colors; CODE54 test-only wrapper
    // -> public drawTilemap subrow/A01/A04 pixel contracts. Exact maps/native:
    // docs/tasks/evidence/QUALITY-PRE94-RETROSPECTIVE-1/renderer-local.json
    {
      file: 'packages/game/src/present/menu/draw-opening-menu.test.ts',
      previous: 7,
      current: 6,
      previousIdentityDigest: '0f01489a0ffa307688e36c0515eac199b8f77231e20db2230f76d7aab18f0bbd',
      currentIdentityDigest: 'dce325b87355bf895244e0efe2d15c34e2b3553355011d69adcf3edee8f21c9b',
      fileSha256: 'e95f8638f167900a8600086c126d1a770d04624793459cc37bbd69795e27dd36',
    },
    {
      file: 'packages/game/src/present/draw-tilemap-pixels.grok-r1.test.ts',
      previous: 11,
      current: 10,
      previousIdentityDigest: 'd98e3f0efa261f0ccd1787a599448288e91719dd49ca8bfb9c69e960c0b5b17f',
      currentIdentityDigest: 'f773a1c54f4691aa1f4d21cef18b0d2e7b41f0607b49ac7d965c77d0112dbcbd',
      fileSha256: '77d84c6b6a974bcb50631dcd3d59e18e3153d901016d5e0ea868fdac9bc82487',
    },
    // User2026-10-20 complete pre94 + standing test-quality/dedup authority.
    // CODE62/64/67: H07 and leaf duplicate assertions move to canonical detectors.
    // Exact transfer/oracle map: pre94 present-speedrun-local.json; no predicate changes.
    {
      file: 'packages/game/src/tools/speedrun/timer.boundaries.test.ts',
      previous: 6,
      current: 3,
      previousIdentityDigest: '663e4d930277b1e9f7c28485439836454d9c19035766385e7560d5747f07ac0c',
      currentIdentityDigest: '37a51262d5836e57f22ee399b9ce714585eab39e92ca2a22b7f60aedaca04283',
      fileSha256: 'd23e3b3a2e5cf85515c7769c4c8587b28f65e8ea429da916c7151110349b6d90',
    },
    {
      file: 'packages/game/src/tools/speedrun/detectors.glm-phase1-leaves.test.ts',
      previous: 4,
      current: 3,
      previousIdentityDigest: 'e9d38b19b402b9c9d27a5c4bfbbc09d523beef0622e11327334731bd5cad96a1',
      currentIdentityDigest: 'cf5817d2ba128fa2454d2414c2e3ce7996ed3198339a9fc1f7099ff606061248',
      fileSha256: 'c13eaf0ad4f95c7e0d4cddcaa71824b9b685872ff7a3b7098089b8928ea5eacc',
    },
    // User2026-10-25: six old item-factory cases retire;four real magic contracts remain.
    // Previous exact snapshot retained in Git and CODE94 approved-closeout mapping.
    {
      file: 'packages/game/src/core/menu/__tests__/item-magic-select.test.ts',
      previous: 10,
      current: 4,
      previousIdentityDigest: '6cfcd76b318d44b6db25ca39e8e2ba51e4ac4ad070be5ce8d15899d85e2c91a5',
      currentIdentityDigest: 'eff142c43507abf695d43361ef954cdc5fceb8da6750103eea868dc900311a30',
      fileSha256: '8bdf986b89edbc5f7b74cd28ae1eccea91854ea00861d5037e736d92cbfcc702',
    },
    // User2026-10-20 five-card necessary rework + standing test-quality/dedup authority.
    // CODE90 seven weaker/invalid cases map to stronger retained tests;three names corrected.
    // CODE80 fake-mode party case maps to realstartBattle DOM lifecycle tests.
    // Exact native old/new identities,assertion transfers and business counters:
    // docs/tasks/evidence/QUALITY-PRE94-RETROSPECTIVE-1/five-cards/review.json
    {
      file: 'packages/game/src/dev/dev-panel.glm-next-wave.test.ts',
      previous: 4,
      current: 3,
      previousIdentityDigest: '6e91e1d96388458d039cbc139fd7c10147c9c2b8d64d52cf06be428e753c8ac0',
      currentIdentityDigest: 'e4afc9331554032827966b60d868476397d5d8538d3e5f721eaa728484d28a70',
      fileSha256: 'ba9b3b17067c32305fc1f1dec50e7fc26bb6f2011da56a6171c9987f020f9c9f',
    },
    // CODE3u, Codex 2026-10-18: duplicate player-snapshot assertions transferred
    // to the stronger main case, including source mutation/isolation. Both old
    // and retained tests reject the missing-scriptPrevHp mutant. Standing user
    // test-quality authority; 2026-10-20 closeout forbids restoring weak tests.
    // Proof directory: docs/tasks/evidence/QUALITY-PRE94-RETROSPECTIVE-1/3u-state-factory/
    // Files: assertion-transfers.json and snapshot-conservation.json.
    {
      file: 'packages/game/src/core/battle/battle-state.glm-next-wave.test.ts',
      previous: 4,
      current: 3,
      previousIdentityDigest: '1182f6845ae1357b585818e1f98fb31d566ea8969d71267e2d0adff61b1be558',
      currentIdentityDigest: '7905303e5cc3ae432c17e1bad4dd2a6700dab267a12f4fd80be2eee54e536686',
      fileSha256: 'cdbe9414af48e3da5dca54b77c7516f3df1ba5556ef0193adaa4771ed348128d',
    },
    // CODE-QUALITY-93, 2026-10-14: user-required precision/deduplication.
    // The non-empty shrink/clamp oracle remains in sell-menu.test.ts.
    // Pin this exact accepted file snapshot; no future retirement is authorized.
    {
      file: 'packages/game/src/core/menu/sell-menu.glm-phase1-leaves.test.ts',
      previous: 3,
      current: 2,
      previousIdentityDigest: 'dd67b18ef8f80d571eb72081f40814f9714ac2c3468eaa803997a21a09019064',
      currentIdentityDigest: 'fd69e9746ea0c03527cef4411f4cc5c0256daf750e7f15de7d9d5934cff1d7f1',
      fileSha256: '8d12759e5045d6cef2abcd52897ea9b1510c3ea0d89990e612f4a968e2509a5f',
    },
    // Original OPQ approval: only the following four migrate snapshots and render.test.ts.
    {
      file: 'packages/migrate/src/pal-authored-overlays.test.ts',
      previous: 9,
      current: 7,
      previousIdentityDigest: '780bbc530a2977c1c7de6f3eb811a1ff59dc437b1a60213bc65566bf2942a575',
      currentIdentityDigest: '7c1553cce3b077559d53217b63869f7010bffa6e8e478e3956b1955b8073b2eb',
      fileSha256: 'f6803fdee87e573551cca66c0f393a88030714e5ac5fd48b0325d5f072c7bc14',
    },
    {
      file: 'packages/migrate/src/pal-battle-sprites.glm-runtime-resource.test.ts',
      previous: 8,
      current: 1,
      previousIdentityDigest: '90fb15943fb53f520eaf141f163c7821bd4657773b6945078746086291e19bc7',
      currentIdentityDigest: '27764260b6d82fcc6c73213133c21ecabbc470544f4bf628a4b24ada7b6d07e0',
      fileSha256: '1da70dfe87bd21e56dd83fb1ab238ec2cc52f4f50a6149dc6bbed98094e9fb6a',
    },
    {
      file: 'packages/migrate/src/source-facts.boundaries.test.ts',
      previous: 3,
      current: 1,
      previousIdentityDigest: 'e1b7db2bd53c26f9bdbd36baf9ed1d9611dc7d95f92166622e724631157df3f6',
      currentIdentityDigest: '7e0720ea0cae3984fc77e0b590bc311ed6e25ff03165e5b61159370bcbafe7e1',
      fileSha256: '40500d5ed102f4dbb4a3873b18a49da80a8f93260b2a9a3a1bd8da3c6c5772c9',
    },
    {
      file: 'packages/migrate/src/world-sprite-layout-registry.test.ts',
      previous: 12,
      current: 11,
      previousIdentityDigest: 'baba8c49c53ef8a741ef1c605723ba72d227914206784bc3a5f719e12c8ff8ee',
      currentIdentityDigest: '1fa632b86555f5bd13b1050a308fd3f0b4267d6fe361da86e80a7bf83eb68849',
      fileSha256: '2aaef0130d9b20abe8af37183618648c82efcbb6fa15052b8f0e4b184fdfa3ea',
    },
    {
      file: 'packages/reforge/src/render.test.ts',
      previous: 5,
      current: 1,
      previousIdentityDigest: '9d10d12f28431582e8c59f761f4f03296f9e621129ff30389321edbe89d62deb',
      currentIdentityDigest: '6ff88bee5f7e7fd6fb2b7d4103d73c9db56948d05fabb39498f3746bdeb0cb4a',
      fileSha256: 'a4a475aea163b36b20a457cf1ca28805c2d3dec55c63e47d9b507e0301aed3da',
    },
    // User-approved 2026-10-15 CODE94 C5 rework (Codex codex-r2-review R2 counter
    // ordered removal of proven-duplicate / self-model tests; GLM handoff instruction
    // of the same date). Exact snapshots only, same rules as above.
    {
      file: 'packages/game/src/core/menu/equip-menu.glm-phase1-leaves.test.ts',
      previous: 4,
      current: 3,
      previousIdentityDigest: 'e78dc305842326ee719ff997624584df2de2b9e7156b5a2f56c18f6765c19cd4',
      currentIdentityDigest: '1889fb5557bfcc610ea4f3e25add02813e2c7044012cf70c08b8d61d30eac619',
      fileSha256: '5e3524a285f8ddf34e7fbe4f197b97cacdeee58ad716a62e1aaa7f2b0dc9ebf9',
    },
    {
      file: 'packages/game/src/core/menu/opening-menu.glm-phase1-leaves.test.ts',
      previous: 3,
      current: 2,
      previousIdentityDigest: 'bd2f2514088aac7ebd9d4c4dc924499c960d819ed3b6e12fad431342ef311b1a',
      currentIdentityDigest: '9f078317d0ffa967d9e6fb2731d2bf9899822c8f81e257bc30e61688bc087112',
      fileSha256: '28c3ba868156fd1db229dd152f030b5bb7e4b0e228e511a4beec88df974bea46',
    },
    // User2026-10-25 94–102 quality repair and standing proven-dedup authority.
    // savedTimes=42 moves to the existing API list case; old approval snapshot
    // remains in Git and CODE94/current-review/review.json. Predicate unchanged.
    // User-approved 2026-10-03 audit baseline reconciliation. These six files
    // were already stale relative to main 8efe0486; pin exact identities so
    // protected strict distinguishes this migration from later deletions.
    {
      file: 'packages/content/src/author-flow.guard-residual.test.ts',
      previous: 9,
      current: 4,
      previousIdentityDigest: '13c27a6c3c9f584e6fb13ccd41bb3beb9babae9036d3e9458099726c04894162',
      currentIdentityDigest: '64753f83f76dc41707d78a06199f5032028c6b66025cb0da48666d78ef9934b0',
      fileSha256: '046c66948bf93089f7b11460186c6a6b53e193b9a77a7336bc6faf8d4bf4227d',
    },
    {
      file: 'packages/content/src/author-script-core.test.ts',
      previous: 38,
      current: 34,
      previousIdentityDigest: 'df018a5f65fc45fb6e815fc0b4bca6c7caed973d5ed9e326592727528a7dbe7a',
      currentIdentityDigest: '30ba55a93b24e11df0c7fcd7d41c015c741c0dec2ee6aed235c333d4497bb8ab',
      fileSha256: '1cd2fb3b9da5721eb1468ac32447499514927b49203c278e86642ea866f9a473',
    },
    {
      file: 'packages/editor/src/ui/AudioAssetWorkbench.glm-ui-wave.test.tsx',
      previous: 3,
      current: 2,
      previousIdentityDigest: 'e370b496fa3aebb4ff5e099547f613f275bd9e75da39387e9d693b179a70f923',
      currentIdentityDigest: '241cacea581b93adf617e3c1508a6b503ab912341289a167bfa27e1d21df23c1',
      fileSha256: 'b5698bd4f76c53c0c770029b0e9ae7ccf3302a078a37236442b953f8b392088a',
    },
    {
      file: 'packages/reforge/src/script-compiler-core.test.ts',
      previous: 4,
      current: 3,
      previousIdentityDigest: 'c7cff4082e307f0846d3a517808774b79a9a1c428c0061ca9fd668a298565543',
      currentIdentityDigest: '271b8af0a37bafebbdcfe778e12e87885b6258410fbd735c0a0be485772cc87e',
      fileSha256: 'ec78840bce3538d8c8fd7078949e63a947e4f1e4eb25a84c10573ab3ac803633',
    },
    {
      file: 'packages/reforge/src/script-world.test.ts',
      previous: 15,
      current: 12,
      previousIdentityDigest: '32466b8856fa1cdbd366d9396d95736c8da13f1e379c9c168919110c2d426c76',
      currentIdentityDigest: 'd9d50583a636a229d30864551087460355ef98c2a321bd28de2db76081e599ed',
      fileSha256: 'fa794cf41a5d96e9ab8d27943b99255a5a6399d1d9fcd9e19a7c21ebcddd6417',
    },
    {
      file: 'packages/game/src/core/command-bus.test.ts',
      previous: 6,
      current: 3,
      previousIdentityDigest: '736f547d102e1581733d3aadae0328e7ce3d33d9f66d3383a97936a27601a7fe',
      currentIdentityDigest: '39245a5a74e429f89967f93523a8027a6762c7d39cdd9d6e3afa867ddf3b4fb2',
      fileSha256: 'b495592913a8458f125aa6025ee23074959d5b78f0d5325be345acea61989178',
    },
    // 2026-10-07 Codex accepted TEST-REFORGE-CURRENT-SAVE-TEST-PRECISION-1.
    // Six old rows all exercised both version conditions; three independent
    // representatives retain those oracles and isolate the two conditions.
    // Exact authorized test-precision snapshot, not a general removal waiver.
    {
      file: 'packages/reforge/src/save/current-save.current-characterization.test.ts',
      previous: 8,
      current: 6,
      previousIdentityDigest: '32bcd877b5a9d4376e45c3b2514dcb6c9618b8e2969b9eff2b5581b806444db1',
      currentIdentityDigest: 'cf8fc4b33d31182258a66a795db02590d18e497ee54f25985b08087c9c384d23',
      fileSha256: 'ef558dde1c1fa027c448666aefd8e05a63e3c4e96ff0e4642618fccf49805ddc',
    },
    // User2026-10-21 explicitly approved QUALITY-LEGACY-OGG-RETIREMENT-1.
    // Supersedes the old GAME-RIX-MUSIC-1 live snapshot for this file; that exact
    // 3->2 approval remains in Git and the input/audio retirement receipt.
    // Only the unused OGG volume case retires; the MIDI no-WebAudio case remains.
    {
      file: 'packages/game/src/shell/audio.glm-phase1-leaves.test.ts',
      previous: 2,
      current: 1,
      previousIdentityDigest: '4266df0b0afa52f15590c4750f6d6033b93691311e52be95fcc96904fe7c36f5',
      currentIdentityDigest: 'bef7ce839ab718a0425a5f682b2682d9201a5c59202887e4d3cbeae1ca742fe3',
      fileSha256: '8745b7ef54dd4ed3593d043c87c4a5e6e7694fbde4ac80030fb271f98cb1f6f8',
    },
    // Codex 2026-10-15, standing test-quality rule: C01 G01-10/G03-09/G03-10
    // are strict subsets of G07-06/G03-04/G03-05. Exact snapshots, no relaxed matcher.
    {
      file: 'packages/editor/src/ui/WorldSpriteLibrary.c01.cursor-r1.test.tsx',
      previous: 70,
      current: 67,
      previousIdentityDigest: '46baea1df50d2f6a042bf0921c9e8d1bb1316a3a85a872893003acc20ba90386',
      currentIdentityDigest: 'c85fe64ea13ce0c0b0dd4c0042aada51629b133373157a3f7b4051b667a7e892',
      fileSha256: '3daa2ec60779d95959cbd21fcdbf120e48afe5844b327d45b0aea08da3079d56',
    },
    // Codex 2026-10-15: G04-04 disk restore oracles merged into G04-05 undo/redo.
    // Exact C02 snapshot under the standing test-quality rule; predicates unchanged.
    {
      file: 'packages/editor/src/ui/BattleSpriteLibrary.c02-g04.cursor-r1.test.tsx',
      previous: 10,
      current: 9,
      previousIdentityDigest: '7bf7e47e40a170aaa72d29130bc792cf3f7ab87aeeb1959cce36a31abdcd12b5',
      currentIdentityDigest: '7bb478138d4d76b9b49fb0e408de429bba1616f31e4e525237f457b4a026c44e',
      fileSha256: 'e967c34abf1c71d590cca61dcfd5ac8df3ba1bf208c8f3c3121b426ae3428927',
    },
    // Codex 2026-10-15: G01-02 draft-reset oracles merged into G01-03.
    // Same external shrink input; oracle-transfer mutants recorded in diagnostics-3.
    {
      file: 'packages/editor/src/ui/BattleSpriteLibrary.c02-g01.cursor-r1.test.tsx',
      previous: 10,
      current: 9,
      previousIdentityDigest: 'eb92a404a3d7f85c7e94297d886cf65acbe67907cd105149f07b1e4d6212f315',
      currentIdentityDigest: '941f34314dc0e9a0a11b92388b596b2a42ff37fdbb3b94b04f3999452e02f157',
      fileSha256: '43951ad480d24a6f28d84773741d3bbdf20d1a632300a444836195dbea740b13',
    },
    // Codex 2026-10-15 C08: G03-10 only rendered a test-host placeholder.
    // Actual viewer call-through positive/absence traces retained; exact snapshot only.
    // Human authority: standing-test-quality and warehouse-governance;
    // plus editor-review-scope. Codex decision 2026-10-15.
    // Exact human source IDs: receipt-audit/retirement-authorizations.json.
    {
      file: 'packages/editor/src/ui/SpriteResourceViewer.c03-g03.cursor-r1.test.tsx',
      previous: 10,
      current: 9,
      previousIdentityDigest: '5772ecfbe5ee2d180df9ff094b09cc394198efabe2ca48e1f8cf25182a4acdb2',
      currentIdentityDigest: '4fabf6e373581b9b37868b1092b6365d903c4943403d26b4c47b6adc9eef84da',
      fileSha256: 'b1af3b6bca4725a5d310818597bd8179f48d1a43b76a9abf03b59dd5b40bbcf5',
    },
    // Codex 2026-10-16 CODE2 rereview: the small-surface delta case is covered by
    // the full-plane preservation oracle in rng.boundaries.test.ts; exact snapshot only.
    // Human authority: standing-test-quality and warehouse-governance;
    // plus all-pre94-review-scope. Codex decision 2026-10-16.
    // Exact human source IDs: receipt-audit/retirement-authorizations.json.
    {
      file: 'packages/shared/src/rng.test.ts',
      previous: 7,
      current: 6,
      previousIdentityDigest: 'c82002802a1d8ed74b892153bb9044c639050feac85457c28c582dda4b46446e',
      currentIdentityDigest: '641b8706672be8b2cabcdef152037416505698c1a20c892a2d3da9964acef0e2',
      fileSha256: '5d7a5003aca652fd319118df5a73d85f101b2239f8ead7d15c192254c139101a',
    },
    // User2026-10-03/18 precise-dedup + current complete-pre94 instruction.
    // CODE1 2026-10-25: seven main-suite duplicates transfer to retained full oracles.
    // All59 old identities/contract destinations and controls: pre94/rle/quality-closeout.
    {
      file: 'packages/shared/src/rle.test.ts',
      previous: 26,
      current: 19,
      previousIdentityDigest: '77d4afa83ab7f7792f5dc0bc5b87c06ee945e1869ecae9cd2091dc7841ffb72b',
      currentIdentityDigest: 'b4afaa74c82e91c72f3475ea86524a129114386269256f5f0c684c02cabe7975',
      fileSha256: 'ed84d346193a2001b271c65206d791405047e49841a4b191f81cdfbe241579b1',
    },
    // Historical CODE2b13->9 YJ2 move; current CODE1 GLM-o input-axis split has
    // twelve cases, so this old snapshot does not apply to the current candidate.
    // Human authority: standing-test-quality and warehouse-governance;
    // plus all-pre94-review-scope. Codex decision 2026-10-16.
    // Exact human source IDs: receipt-audit/retirement-authorizations.json.
    {
      file: 'packages/shared/src/rle.glm-o.test.ts',
      previous: 13,
      current: 9,
      previousIdentityDigest: '2bdb40b1ccfa60356eb0170a3115e9316fd93362296be501bd400ea6478f9400',
      currentIdentityDigest: '8fd8702977aa55db3bc17df8f85d0574cb9193e3390b5a94f828bdb7025bf848',
      fileSha256: 'b4ff29b83abd05b88307f3cad9eeed7957cc4508cda2f753c60925b20a97ddfc',
    },
    // Codex 2026-10-16 CODE3/3f: missing-name and raw passthrough oracles move
    // to the stronger boundary/actual-input suite; only this exact 9->6 snapshot.
    // Human authority: standing-test-quality and warehouse-governance;
    // plus all-pre94-review-scope. Codex decision 2026-10-16.
    // Exact human source IDs: receipt-audit/retirement-authorizations.json.
    {
      file: 'packages/pal-extract/src/events/annotate.test.ts',
      previous: 9,
      current: 6,
      previousIdentityDigest: 'a209db9c0916cd71bcd4b6890576e6ad6f7e6ef234cf9e2fe540f37f2457812f',
      currentIdentityDigest: 'd6cf3075334ed29bb5cc2e924d93771383fc3b4965f347d3208e1be6d689c62d',
      fileSha256: '3b9e4ee25e88f59523ce87daa23ee6ac627fcdb1669b7a09557452fc3e89093d',
    },
    // Codex C1: exact duplicate bare-prefix case transfers to the full PNG oracle.
    // Human authority: standing-test-quality and warehouse-governance;
    // plus all-pre94-review-scope. Codex decision 2026-10-16.
    // Exact human source IDs: receipt-audit/retirement-authorizations.json.
    {
      file: 'packages/pal-extract/src/resources/parsers/ball.glm-runtime-resource.test.ts',
      previous: 5,
      current: 4,
      previousIdentityDigest: '42d8a66508e7ba7a3f3a9e30c6b5d4bc29806a189bec974ca833395899822846',
      currentIdentityDigest: '2a3c1107905b8a668d0e63cb23d3cce8a8db28cab54c48637c4327e07dee7a7c',
      fileSha256: '1047364fe2958538103ab65aa398c695bd627d4f36fb1dffe8b4636d20aaef83',
    },
    // Codex C10: G07-03/09 weak subsets transfer to G07-02/04.
    // Human authority: standing-test-quality and warehouse-governance;
    // plus all-pre94-review-scope. Codex decision 2026-10-16.
    // Exact human source IDs: receipt-audit/retirement-authorizations.json.
    {
      file: 'packages/editor/src/ui/SpriteUploadWizard.c03-g07.cursor-r1.test.tsx',
      previous: 10,
      current: 8,
      previousIdentityDigest: 'fc9bebd5c34d31489d370fc8b30d8a8a594f9b5dcf137c62d7295eb15f9f44c4',
      currentIdentityDigest: 'c8eefd745361b56760813d1bdf57f471bf10377ee6a68f62709b93a54c56ab5f',
      fileSha256: 'ba9ef577509da8aa427dffaf37cddf56b92e95e9fdb8edfaa1498f93695d4bb5',
    },
    // Codex CODE3h: A04 and L23 bad-Blob subsets move to the full native cause oracle.
    {
      file: 'packages/game/src/assets/png-decode.grok-r1.test.ts',
      previous: 4,
      current: 3,
      previousIdentityDigest: '16119a6654a2b67d2886ae0814162e008ca43071d4b243c61044345944ca3290',
      currentIdentityDigest: 'c5a738582c4539f2af688ac597869c823f2b7533f8863f5ac1040cd17119b61d',
      fileSha256: '58fa7709e4a859fdc57ab5eae736806a392e8cfe668df1c06c88e1ad05d097b7',
    },
    {
      file: 'packages/game/src/assets/png.glm-phase1-leaves.test.ts',
      previous: 2,
      current: 1,
      previousIdentityDigest: 'ae803708fa9f8fe2f30bff06fe7b74aaf02172f3db26a5f2bad4749e71370018',
      currentIdentityDigest: 'd7224527d2ccf4893eefb5ec6fad84b84b1d11824e99ecd7b6e5092affd7bd86',
      fileSha256: '5b087d2c8d8d530a3a5d8b636de3289354441b84abc95da121563eb51ab61428',
    },
    // Codex CODE3h bootstrap: glyph degradation transfers to the stronger held-resource case.
    {
      file: 'packages/game/src/shell/bootstrap-resources.test.ts',
      previous: 4,
      current: 3,
      previousIdentityDigest: '820efc27ef15c3c737fb37250049bcc193e09461862305b53dd1cd415ad22d24',
      currentIdentityDigest: 'a9f2fee19cf165466ec949abbcb3cb5a56d1edae92d106402365d34e495b96e9',
      fileSha256: '4ae59bab77937826270a8f005dd6ad4bd64a5f75668365ac09a1a697b8e1d47b',
    },
    // User2026-10-03/18/24 pre94 test-quality authority: two type-only cases, one
    // illegal caller and two JSON-self oracles retire; required fields migrate to
    // real save-io codec. Exact identities/proof: gamestate-save-closeout/review.json.
    {
      file: 'packages/game/src/core/game-state.test.ts',
      previous: 61,
      current: 56,
      previousIdentityDigest: '5c2929f5339eeef64004a6c7cb40a34c552cdd2b4f3c7d5fdddbcb690d500812',
      currentIdentityDigest: '0620f5871091791b7eeca26a9cdcdf4f77d446f9e019bc4d64912d7a26cb77a6',
      fileSha256: '59fa4eda5dc5f088df79d4e6c8e8bc0bb8c3d89c7b832967470cd714bb2b664c',
    },
    // Codex 2026-11-05: the user-approved independent initial-state workspace
    // receives the old canvas selection/drag contract; the nested Tab route retires.
    // Exact migration proof: ED-ENTITY-STATE-PLAN-1-initial-state-workspace-20261104.
    {
      file: 'packages/editor/src/ui/SceneScriptWorkspace.test.tsx',
      previous: 10,
      current: 9,
      previousIdentityDigest: '474a9a8c7713d19f5a43384187a2f9443d6667bb48804e55d8144944bb6dfc6f',
      currentIdentityDigest: 'd919abf76fd922bf736e4e6c6371533dc020632c976f32d39e742bcc98c32d92',
      fileSha256: '5e2fb0fc53dc4b959d285af8f38d4a9d08a5d2d1d1a232a5a09908abc63949db',
    },
  ].map((entry) => Object.freeze(entry)),
)

export function isApprovedTestRetirement({ removal, previous, current, fileSha256 }) {
  if (removal.kind !== 'test-count') return false
  return approvedTestRetirements.some(
    (approval) =>
      removal.value === approval.file &&
      removal.previous === approval.previous &&
      removal.current === approval.current &&
      previous?.file === approval.file &&
      previous.testCount === approval.previous &&
      previous.identityDigest === approval.previousIdentityDigest &&
      current?.file === approval.file &&
      current.testCount === approval.current &&
      current.identityDigest === approval.currentIdentityDigest &&
      fileSha256 === approval.fileSha256,
  )
}
