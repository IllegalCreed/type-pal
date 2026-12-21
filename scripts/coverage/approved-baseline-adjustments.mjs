import { createHash } from 'node:crypto'
import { aggregateMetrics, normalizeMetrics } from './metrics.mjs'

// User-authorized structural recounts, pinned to complete old baseline and current
// source bytes. These are finite migrations, never a percentage tolerance or flag.
const approvedAdjustments = [
  {
    id: 'pal-resource-slim-20261221',
    authority:
      'User requested retirement of obsolete author migration and approved structural recounts. Five production files retired, one resource planner added. Migrate has fewer uncovered statements, branches, functions and lines after the change.',
    evidence: 'docs/tasks/cards/ARCH-PAL-RESOURCE-SLIM-1.md#覆盖率归因',
    baselineSha256: 'fe5761fe69d169ac99c49a146c42dca654e51c5786c50d23f42197c06ac3f706',
    sources: [
      {
        path: 'packages/migrate/scripts/migrate-content.mts',
        sha256: '9b920de91abc8a2b2eea94f93e7bde4c7085f0138986aa955136c96bca5e88c4',
      },
      {
        path: 'packages/migrate/src/migration-baseline.ts',
        sha256: '4ef419ecf067fc2ef31a9abbdeffd09b5f23550d715f1b2e6b66deb6a2ced4da',
      },
      {
        path: 'packages/migrate/src/migration-merge.arrays.test.ts',
        sha256: 'b4adc66c33e93e410a660101a2d6b5b901066ced02df3a119b4eb1894bfa0f1b',
      },
      {
        path: 'packages/migrate/src/migration-merge.ts',
        sha256: '73c6a78ea6d54224cecd2595a001175fc3a9aef1a7ed48216880a85a735bcc1f',
      },
      {
        path: 'packages/migrate/src/migration-project-io.discovery.test.ts',
        sha256: '6e57f01521b55db5cfc4e31f4fef9f317c54d9f63fce579301164dca8cea4795',
      },
      {
        path: 'packages/migrate/src/migration-project-io.ts',
        sha256: '42621a64c7df54ab4b1a923b42fe1e5e4415610293e1938971cab2a70dfd7d1f',
      },
      {
        path: 'packages/migrate/src/migration-transaction.ts',
        sha256: '49f5c67a57a40d33d675be5c780119fb7962684f71884b9a66c12e002e24d3f8',
      },
      {
        path: 'packages/migrate/src/migration-write-plan.ts',
        sha256: 'a8f534251252eede59ca0c102b88e4c344bf68d1fc0e9c510f51cf65a97ebdd7',
      },
      {
        path: 'packages/migrate/src/pal-content-supply.ts',
        sha256: '88376c95de2dc58d118568f2e18c5a8300cf602ec0e18e8fa9d5752b7434c06d',
      },
      {
        path: 'packages/migrate/src/pal-current-publication.ts',
        sha256: '2e8df4d0cbd2b8bc73c248dfa4e73ee44dc23212f513dc561f9587469ed7bb78',
      },
      {
        path: 'packages/migrate/src/pal-item-message-source.ts',
        sha256: '8646d5ee222f4cb28c28890e179426f21ec10cf8d5701b4ec155f78308630bd5',
      },
      {
        path: 'packages/migrate/src/pal-resource-cli.pal.test.ts',
        sha256: '3929eec6082aadbf0245da764ce8f56ef10fb5d8abf141c0e601351033419a57',
      },
      {
        path: 'packages/migrate/src/pal-resource-plan.test.ts',
        sha256: '5f087c6b639d828891fa1f2aeb163707cde3c7552fa82c212c4cf27612734666',
      },
      {
        path: 'packages/migrate/src/pal-resource-plan.ts',
        sha256: '22b7adb649ce63835a1e9222d2b8390855f6608abdd6de26eeeea59c78a1e608',
      },
      {
        path: 'packages/migrate/src/pal-source-io.ts',
        sha256: '08215385355b0011dd16e5469651db41a52711f5b4c58cb5dd5f931ef17d8fa2',
      },
      {
        path: 'packages/migrate/src/pal-world-sprite-semantic-alias.ts',
        sha256: '314011039ef42c629899b3ca962bd7ecc08c2760f1ba50aa27b6c705302841a0',
      },
    ],
    packages: {
      migrate: {
        before: {
          statements: {
            covered: 2361,
            total: 2605,
          },
          branches: {
            covered: 1658,
            total: 1820,
          },
          functions: {
            covered: 403,
            total: 423,
          },
          lines: {
            covered: 2063,
            total: 2273,
          },
        },
        after: {
          statements: {
            covered: 2115,
            total: 2347,
          },
          branches: {
            covered: 1453,
            total: 1605,
          },
          functions: {
            covered: 355,
            total: 374,
          },
          lines: {
            covered: 1851,
            total: 2048,
          },
        },
      },
    },
  },
  {
    id: 'pal-host-shared-direction-20261220',
    authority:
      'User approved exact structural recounts. Follower rendering now uses the direction table in party-frame. The removed table cost one covered line and one covered statement. All branch and function counts stay unchanged.',
    evidence: 'docs/tasks/cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#方向表覆盖率归因',
    baselineSha256: 'dac3e3f34a4941def1ee0f1688f8cd69400fbf7247cfaef6f94dccdda4e07bf6',
    sources: [
      {
        path: 'packages/game/src/core/party-frame.ts',
        sha256: 'b6f5335fb934d506c901f766226f6a4232f82c4fbe0b0781b288c199225b555c',
      },
      {
        path: 'packages/game/src/present/follower-render.ts',
        sha256: 'd80578054e0b6774c0eaf978689fbfab460e18ddd2705bbd8a09a56d8f3278af',
      },
      {
        path: 'packages/game/src/present/follower-render.test.ts',
        sha256: '623847d2ed93579bc3bc8351cf4be638fe1e6db288b04afae5a3c71759c8ea69',
      },
    ],
    packages: {
      game: {
        before: {
          statements: {
            covered: 16406,
            total: 17790,
          },
          branches: {
            covered: 10706,
            total: 13009,
          },
          functions: {
            covered: 2002,
            total: 2249,
          },
          lines: {
            covered: 14634,
            total: 15584,
          },
        },
        after: {
          statements: {
            covered: 16405,
            total: 17789,
          },
          branches: {
            covered: 10706,
            total: 13009,
          },
          functions: {
            covered: 2002,
            total: 2249,
          },
          lines: {
            covered: 14633,
            total: 15583,
          },
        },
      },
    },
  },
  {
    id: 'runtime-governance-migrations-20261213',
    authority:
      'The user permits an exact recount after justified refactors and test-contract migrations. Only measured hits attributable to the retired test-only paths are deducted. The retired private cue reader is also removed from the denominator. Current editor asset and runtime flow tests retain the live contract.',
    evidence: 'docs/tasks/cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#覆盖率归因',
    baselineSha256: '61d617fde8f5a7e4a21eaddd07ae864c64f814bf2c5130baa9bb4a4f848f327a',
    sources: [
      {
        path: 'packages/content/src/validate.ts',
        sha256: 'ed2d6967de4191059e118cb2387fcf41e20160234f3a8ffec9af2f9c04ac50b8',
      },
      {
        path: 'packages/editor/src/core/playback.ts',
        sha256: '869a163923a8e5ee6656f811c8b35799cf7136c0f0707ca7f68fa256271a879e',
      },
      {
        path: 'packages/editor/src/ui/PreviewCanvas.tsx',
        sha256: '39bdac8ac6c4fd14a34c34e11b4da200a06db59982ac1867c05170bb12372f6d',
      },
      {
        path: 'packages/editor/src/ui/PreviewCanvas.assets.test.tsx',
        sha256: '43b2d3a6bbfd7ab55bf5b187fb039da356eb0d314155f1f5b5f7d952d955ab8c',
      },
      {
        path: 'packages/editor/src/ui/SceneScriptWorkspace.tsx',
        sha256: '1da49a35adc9c94c5abac7b9ce672f018165ff1ec1bc801fbf3b1bb49b4fd6cd',
      },
      {
        path: 'packages/editor/src/__tests__/preview-canvas-fixture.tsx',
        sha256: '56cef4062f32d03b7b2c1dea1caa570947654ea73875a6572f217701bcc6a5df',
      },
      {
        path: 'packages/reforge/src/dialogue.ts',
        sha256: '405ba1d09fa36d14124372af655e6cd7e549f75d6b7d186a0a8c95728df5fa48',
      },
      {
        path: 'packages/reforge/src/dialogue.test.ts',
        sha256: '735b42caf3a4aa49e1fc4206d7eb2a3d9878be56c9d73c0ec73e32b16633818d',
      },
      {
        path: 'packages/reforge/src/entity-lifecycle-command.ts',
        sha256: '3d6fc43be351eaefed12552f8fdd8b99c6f61d96ff44045111db91779019febc',
      },
      {
        path: 'packages/reforge/src/entity-lifecycle-command.test.ts',
        sha256: 'dd68b38fe842c231356835e50f2449191c7f31ff532d023ab768e24f24ce5898',
      },
      {
        path: 'packages/reforge/src/runtime-script-project.ts',
        sha256: '940ebb823f47313952cf64b68eb59323c077738df41b193f1e04177d3808b509',
      },
      {
        path: 'packages/reforge/src/script-project-core.ts',
        sha256: 'd527d93d16cb308236baee92e0c97d04535cd03a961cfde231c282dd23b115e4',
      },
      {
        path: 'packages/reforge/src/script-world-mutations.test.ts',
        sha256: '7cc245c4541b3096adaf4d45ba77d6c8d4e6a3499421e493c864b18ebf5e6023',
      },
      {
        path: 'packages/reforge/src/script-entity-movement-commit.test.ts',
        sha256: 'ce5fe9e512a6a6a9514fdb33652792da5cf71937c345ee65116de9306945807f',
      },
      {
        path: 'packages/reforge/src/script-continuation-execution.test.ts',
        sha256: 'c9477554d51d64bc8864ef4f480ad63631704e224da64c7ff0374d35cc403560',
      },
      {
        path: 'packages/reforge/src/world-scene-presentation.ts',
        sha256: 'e50de7c5f86dd8849e04a78ec884a0fa9436b66390837155977bbd5e98fdde16',
      },
      {
        path: 'packages/reforge/src/world-sprite-projection.test.ts',
        sha256: '1ac84631432f638c8559552dcc16e4d39505aa58d8b35a9e04bd84f3b2315022',
      },
    ],
    packages: {
      editor: {
        before: {
          statements: {
            covered: 31277,
            total: 34384,
          },
          branches: {
            covered: 25164,
            total: 29870,
          },
          functions: {
            covered: 8005,
            total: 8815,
          },
          lines: {
            covered: 28021,
            total: 30026,
          },
        },
        after: {
          statements: {
            covered: 31264,
            total: 34384,
          },
          branches: {
            covered: 25146,
            total: 29870,
          },
          functions: {
            covered: 8004,
            total: 8815,
          },
          lines: {
            covered: 28008,
            total: 30026,
          },
        },
      },
      reforge: {
        before: {
          statements: {
            covered: 19141,
            total: 20852,
          },
          branches: {
            covered: 12848,
            total: 15046,
          },
          functions: {
            covered: 3091,
            total: 3358,
          },
          lines: {
            covered: 17140,
            total: 18213,
          },
        },
        after: {
          statements: {
            covered: 19136,
            total: 20851,
          },
          branches: {
            covered: 12845,
            total: 15046,
          },
          functions: {
            covered: 3086,
            total: 3357,
          },
          lines: {
            covered: 17135,
            total: 18212,
          },
        },
      },
    },
  },
  {
    id: 'editor-sprite-authoring-20261129',
    authority:
      'User permits exact recounting after justified structural changes. The native before/after branch inventory, per-file attribution and real-case retention distinguish Editor control extraction and tests moved to their owning workflows. Only the measured Editor branch fraction is recounted.',
    evidence: 'docs/tasks/evidence/QUALITY-EDITOR-SPRITE-AUTHORING-1.tar.gz',
    baselineSha256: '67242dfd05d93c37363575f33eea6f700acde7e7ca420fd6f2dcf71a7e9ddf35',
    sources: [
      {
        path: 'packages/editor/src/core/battle-sprite-asset-commands.ts',
        sha256: '9f9663253ffd4547b86137df8cdb6ee65abfa4c48a92cb05bda6ac5d4558cb34',
      },
      {
        path: 'packages/editor/src/core/battle-sprite-commands.ts',
        sha256: 'd2ba270569295469175906115db220da3aefee027fe717997ff9be13ae6f0277',
      },
      {
        path: 'packages/editor/src/core/battle-sprite-frame-deletion.ts',
        sha256: '73431b49e2092b39de0751ae176dfc78f4598ded296b8c67ba2835c4e31d5809',
      },
      {
        path: 'packages/editor/src/core/command-asset-record.ts',
        sha256: '855db5e134872cda030b67d5f8c1705d816039592427ccb5cc79359a9f0ff433',
      },
      {
        path: 'packages/editor/src/core/commands.ts',
        sha256: 'c2a9cc8cd876a2a23bab3cd04fd0cf5f5a67320accd644f4319c614cbfbba303',
      },
      {
        path: 'packages/editor/src/core/sprite-action-steps.ts',
        sha256: 'b8b2c62575d23c5f12045e8d4b44015fc557fdc65ccc70c31c90b8b33d5f6b9f',
      },
      {
        path: 'packages/editor/src/core/sprite-actions.ts',
        sha256: 'e96946197c0104fca5aab57b9aacec1def28293502dd6dd39175080f6e84ec68',
      },
      {
        path: 'packages/editor/src/core/sprite-asset-commands.ts',
        sha256: '6fa4042292186e2327b45f0b0008aa7cf4e8466bce2f0dac69411e1e195a7ce9',
      },
      {
        path: 'packages/editor/src/core/sprite-commands.ts',
        sha256: 'f0fe4e452b7d77b282227cc88a2a1701b28cb39dc11eda0665a045542f43929a',
      },
      {
        path: 'packages/editor/src/core/sprite-script-frame-preview.ts',
        sha256: '7aa6025f7084a61a9d1432f7dc4e8752f8a2cd52aaf8b966bdd2d3572aa48750',
      },
      {
        path: 'packages/editor/src/core/sprite-script-preview-projection.ts',
        sha256: '1c325acaf3418cc703d68630c7afe4c957b7bbca5cd27804a9487f7941fcda86',
      },
      {
        path: 'packages/editor/src/core/world-sprite-behavior.ts',
        sha256: '03690a092d3bf0802d10156b1564158f5ed65444f3f8919829d5fba7d6e96f9b',
      },
      {
        path: 'packages/editor/src/core/world-sprite-frame-deletion.ts',
        sha256: 'f780a855aadddd1a631670a0cee03fd17721d2173bbed5790372e6807e011049',
      },
      {
        path: 'packages/editor/src/ui/BattleSpriteLibrary.tsx',
        sha256: '9d12556dc41244e3d3f41f08aeb0e994416fabcba38ef72a3b5ff540ab900455',
      },
      {
        path: 'packages/editor/src/ui/SpriteActionEditor.tsx',
        sha256: '36f32ce07fb571b0a43ede7c180f8ef151a78858f8c095d0172e3f74465a2b13',
      },
      {
        path: 'packages/editor/src/ui/SpriteActionEditorDialog.tsx',
        sha256: 'ce5eeca85a397278dee312e3c1f7a527e84b1e0d2bc7ca0810ff656d464b5a8d',
      },
      {
        path: 'packages/editor/src/ui/WorldSpriteLibrary.tsx',
        sha256: '303de927bc80c095669de23ea75b2b63ea9f2d894d9cc7b79fb14664671f3487',
      },
      {
        path: 'packages/editor/src/ui/design-system/add-picker.test.tsx',
        sha256: 'e0dbd9832485920f86362007ce23c6f61403853400e1889d8d8c0679b7a0b1a7',
      },
      {
        path: 'packages/editor/src/ui/design-system/add-picker.tsx',
        sha256: 'dade60e8182136ecb1839351c4b5e7817c14a7b27b7f1ba53a05698edc701c38',
      },
      {
        path: 'packages/editor/src/ui/design-system/buttons.tsx',
        sha256: '95734f401ebf6a103124372b2c175b27ae52953c3d06b4ffe1c02de6f057ef58',
      },
      {
        path: 'packages/editor/src/ui/design-system/choice-controls.tsx',
        sha256: 'ed0acd17c7fcc72cb85b363b336d5dcc9a1f896ee0268290b59c8af1f3e89037',
      },
      {
        path: 'packages/editor/src/ui/design-system/draft-input-state.ts',
        sha256: '8061069f0fae1625025b21783145a354b8ed43d6442e437c3d842f40c1b6d7ee',
      },
      {
        path: 'packages/editor/src/ui/design-system/draft-text-inputs.tsx',
        sha256: '27df8a2b1b1407d28fddc1d5aa442916d9cf65bc7d07714c515e291a3ddca8cc',
      },
      {
        path: 'packages/editor/src/ui/design-system/floating-layer.tsx',
        sha256: '4d6c1401a641fd79fd84a829c8acbbd7c378690497c0ef1d7f821c85b39b2858',
      },
      {
        path: 'packages/editor/src/ui/design-system/help-tips.tsx',
        sha256: '7a44fd536b23fd309c593be63158e1fe33168c899317d3f599d6b50f4e1ed5b9',
      },
      {
        path: 'packages/editor/src/ui/design-system/index.ts',
        sha256: '0d1a15080a5b737724b9fb5d0c91de83257bd71554702cc3091a371e49cdd599',
      },
      {
        path: 'packages/editor/src/ui/design-system/label-association.test.tsx',
        sha256: 'f30c83fb2b657b9ce1584e81335bc31615365b2209455109c6afd856c67c2ffd',
      },
      {
        path: 'packages/editor/src/ui/design-system/media.tsx',
        sha256: 'c315be5838801e22ed42d3100e6b5ca98de1a10e4d6e563cf96a8a1e1af54887',
      },
      {
        path: 'packages/editor/src/ui/design-system/multi-select.tsx',
        sha256: '4129e35e60b99001e9fbe44fe6a826c48b2fe0575db88d3831513ea9fb0532ee',
      },
      {
        path: 'packages/editor/src/ui/design-system/navigation.tsx',
        sha256: '73cbad93f0af42d53b6149dfbd17b275d7eb4413445388806acbd4d93a8a2dde',
      },
      {
        path: 'packages/editor/src/ui/design-system/number-inputs.tsx',
        sha256: '0b0bebbc0ff5e63c394a23360045fd405873b0d45f1ff4bb5842482301407e42',
      },
      {
        path: 'packages/editor/src/ui/design-system/overflow-text.test.tsx',
        sha256: '41e87f59316ac09f66ad25f6c7750f7d147d51a4d7a798acb749d8c01fd27346',
      },
      {
        path: 'packages/editor/src/ui/design-system/overflow-text.tsx',
        sha256: 'b9497e746723922359b776f42ed61d2e16c153b8d278060fa50f4fe60f16b91e',
      },
      {
        path: 'packages/editor/src/ui/design-system/overlays.tsx',
        sha256: 'c740d8918e088e7fd76bed879992ba3b8b6e6d75fe547304b706b4b386144340',
      },
      {
        path: 'packages/editor/src/ui/design-system/select.tsx',
        sha256: 'c801df4b8812e1b048d0a207cc98152a5fa287ef37f1fe8617004f628832fb6f',
      },
      {
        path: 'packages/editor/src/ui/design-system/status-values.tsx',
        sha256: '8868f3ac8c73014f51cf09ea14ad7b830f5a6ad2cd5845e7e29cb6e76d57c1e1',
      },
      {
        path: 'packages/editor/src/ui/design-system/toolbar.tsx',
        sha256: '42917e12c3c25908a5394c96c9556b013f09dd56c1e20c2457b2a6d6b41caaa6',
      },
      {
        path: 'packages/editor/src/ui/design-system/tooltip-dismissal.ts',
        sha256: '2aec09efa8814dcde3ce6bdefe8d4668b388cce34c18e2eb48431257d4ecace0',
      },
      {
        path: 'packages/editor/src/ui/design-system/virtual-list.test.tsx',
        sha256: '5db73201f0ea006380ad72630188d1e07121d50fdb49c35561f44b4757796ae6',
      },
      {
        path: 'packages/editor/src/ui/design-system/virtual-list.tsx',
        sha256: 'cea5cd3f6142a888f3851d0c06e59b0789b8321f19556f8b0bd42086b1f1e8dd',
      },
      {
        path: 'packages/editor/src/ui/design-system/virtual-listbox.test.tsx',
        sha256: '86baba6b0cc6c111c3a7361f0a0182715f6e1844874c0118e24a16281382accd',
      },
      {
        path: 'packages/editor/src/ui/design-system/virtual-listbox.tsx',
        sha256: '6a630d3415071c06b3db4bb129a98967d4c5a045e20be03e44d7badeb824b095',
      },
      {
        path: 'packages/editor/src/ui/design-system/virtual-window.ts',
        sha256: '9ab9735a4e2f753634a803cf9d28a202825743b67df4e1efa1df63b3a15a59d6',
      },
    ],
    packages: {
      editor: {
        before: {
          statements: {
            covered: 31614,
            total: 34996,
          },
          branches: {
            covered: 25614,
            total: 30618,
          },
          functions: {
            covered: 8070,
            total: 8973,
          },
          lines: {
            covered: 28340,
            total: 30606,
          },
        },
        after: {
          statements: {
            covered: 31614,
            total: 34996,
          },
          branches: {
            covered: 25508,
            total: 30508,
          },
          functions: {
            covered: 8070,
            total: 8973,
          },
          lines: {
            covered: 28340,
            total: 30606,
          },
        },
      },
    },
  },
  {
    id: 'editor-combat-sprite-previews-20261128',
    authority:
      'User permits precise rebasing for justified refactoring. The Editor report retains 23 additional covered statements and 12 additional covered lines after extracting frame planners, strengthening real PNG and canvas oracles, and removing invalid legacy layout fixtures. The two fraction changes are fixed by the native counts; branch and function floors, all other packages and test membership stay under the original comparison.',
    evidence: 'docs/tasks/evidence/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.tar.gz',
    baselineSha256: 'd87a63ddfba252eed8b1b4307b4d3d5afdbc3e1cd11694e74bc133d201b32b4f',
    sources: [
      {
        path: 'packages/editor/src/core/battle-sprite-frame-deletion.ts',
        sha256: 'eb4e18a6626fa44636e6c210872980f744cfb95390685feb684d68615313a22b',
      },
      {
        path: 'packages/editor/src/core/sprite-image-pixels.ts',
        sha256: 'f275098eab4b31c0225be23ef511df0bbd2dd3373944d3889f9ea262341f978d',
      },
      {
        path: 'packages/editor/src/core/world-sprite-frame-deletion.ts',
        sha256: 'b3c883cf8e9485226659fba4bc895923834d5af7cb133ef0f7adeb4519393db9',
      },
      {
        path: 'packages/editor/src/ui/BattleSpriteInlinePreview.tsx',
        sha256: '1ac76b7be7f95a8a300e246325705d06cbdc87ffa5b47edc40780251eaacd49b',
      },
      {
        path: 'packages/editor/src/ui/BattleSpriteLibrary.tsx',
        sha256: '70e1c005ee0176dff0fadcfe7638be78967fa665cf15b4cdb7059006f2f33590',
      },
      {
        path: 'packages/editor/src/ui/BattleSpriteUploader.tsx',
        sha256: 'a801bf1ed4f7bce4d31af8c52e1bc264cc143750de05df3be6080085fc43a2e7',
      },
      {
        path: 'packages/editor/src/ui/EnemyAnimPreview.tsx',
        sha256: '18ab07f1869edac5d1e0b3a02c64edabb93be685a5693cab918264b216665b24',
      },
      {
        path: 'packages/editor/src/ui/FireEffectPreview.tsx',
        sha256: '73bafadf40b8fb407b7f7ee7d1284495d91b10638b5f37b0dc543c29eae09ba8',
      },
      {
        path: 'packages/editor/src/ui/SkillAnimationEditor.tsx',
        sha256: 'e7b00908a189ffd2baa60fe95b7b8828e08a27bb84cf529bcf0f9aa1fa0525fb',
      },
      {
        path: 'packages/editor/src/ui/SpriteFrameWorkbench.tsx',
        sha256: 'e48311f2073da5428957e0cb2bbd966cba0066473d75321361fd17185da34cc6',
      },
      {
        path: 'packages/editor/src/ui/SpriteResourceViewer.tsx',
        sha256: '902af921ad1af2fb1dc1c5d3c602eb2993c2c7343bae9ede4443054c8b188e14',
      },
      {
        path: 'packages/editor/src/ui/SpriteThumb.tsx',
        sha256: '5bbf42eeef5b06f9bb6a59bafce75a078d4aaaff3db65b8c07b827dcee02d78b',
      },
      {
        path: 'packages/editor/src/ui/SpriteUploadWizard.tsx',
        sha256: 'bf79f38e1b094f8a0d27a4dcac62c8ce5ee38e29d89e965093e804185698b907',
      },
      {
        path: 'packages/editor/src/ui/WorldSpriteLibrary.tsx',
        sha256: '2fd38628a340918254cf58343c7144c73e23f1a767bf69e0067d2daa2b525a12',
      },
      {
        path: 'packages/editor/src/ui/sprite-frame-canvas.ts',
        sha256: '2bc0c6ac9694c6967e80f9d46d1c76a4de3bf4f841c94663e78cf92bf049d435',
      },
      {
        path: 'packages/editor/src/ui/use-fire-preview-playback.ts',
        sha256: 'a7a1e9fb7f211e1e36fedcc844e2bb45135880dd624c1685ad45898a4ddfee2d',
      },
      {
        path: 'packages/editor/src/ui/world-sprite-action-preview.ts',
        sha256: 'c772e793daaec6f211c897cc07389f11d7b7a04615c474ee763a9443fca9594f',
      },
    ],
    packages: {
      editor: {
        before: {
          statements: {
            covered: 31591,
            total: 34970,
          },
          branches: {
            covered: 25608,
            total: 30611,
          },
          functions: {
            covered: 8068,
            total: 8971,
          },
          lines: {
            covered: 28328,
            total: 30592,
          },
        },
        after: {
          statements: {
            covered: 31614,
            total: 34996,
          },
          branches: {
            covered: 25608,
            total: 30611,
          },
          functions: {
            covered: 8068,
            total: 8971,
          },
          lines: {
            covered: 28340,
            total: 30606,
          },
        },
      },
    },
  },
  {
    id: 'editor-preview-lifecycles-20261128',
    authority:
      "User permits exact recounts for justified refactoring. The protected run's Editor report (GitHub artifact 15250685938) and the candidate report attribute all function differences to media/growth responsibility changes and two formerly executed synthetic editor fixture methods. Actual UI and lifecycle cases retain their stronger tests. Only Editor functions are recounted, and no source or comparison rule is exempted.",
    evidence: 'docs/tasks/evidence/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.tar.gz',
    baselineSha256: '9e6f154e60e3b4cd165c1e3c47a16df7fa0f491c8e96cae005830ae930041a1e',
    sources: [
      {
        path: 'packages/editor/src/core/asset-commands.ts',
        sha256: '949e7da4fcf7db6925691752ef126eb38981554b56ea1397306b0dec6b1de61e',
      },
      {
        path: 'packages/editor/src/core/audio-preview-cache.ts',
        sha256: '5cc8866a02dc16a7906c1f515d92563f03a51eb0104778f9029494a37450c31f',
      },
      {
        path: 'packages/editor/src/core/audio-preview.ts',
        sha256: '9d56c40a0cb73719d8af93c627c6250adcd09b4d262ac56c315fb749714a17a4',
      },
      {
        path: 'packages/editor/src/core/experience-curve.ts',
        sha256: '5213c33ccfca1fba2bec1e3a3862e7b0505f966515b7142d42ab88643ff3c40e',
      },
      {
        path: 'packages/editor/src/core/frame-animation-draft.test.ts',
        sha256: '97ef324b67bf441fc58c0a956751da178fa18afdb25c900112b3d11f01d9bd7d',
      },
      {
        path: 'packages/editor/src/core/frame-animation-draft.ts',
        sha256: 'bcc188f45216e327e611ac895e5942291ea6e95ba6db38976c8d001845013a2c',
      },
      {
        path: 'packages/editor/src/core/music-picker-preview.ts',
        sha256: '8045938da4d86275c77517624d8381177551afd977a59f0080ef8a070d6d433d',
      },
      {
        path: 'packages/editor/src/core/pcm-preview-peaks.ts',
        sha256: '978e2823f0137df2c7d39419396c61ee2ab54f2e13326c504ebfdfe8321bf048',
      },
      {
        path: 'packages/editor/src/core/sound-picker-preview.ts',
        sha256: 'bb9f5a7cd04a82b7f8f5ceadf6e1e4399f56e14757306d95d74cf3f4ad88eccd',
      },
      {
        path: 'packages/editor/src/core/video-metadata.ts',
        sha256: 'c043b26253d3b878d806eda774df191ec7e6f5b4e4e2c81a34a88bf16a1491f6',
      },
      {
        path: 'packages/editor/src/ui/AudioAssetPlayer.tsx',
        sha256: 'cb888e4215139fb45cc73c141a3cf3d92ac2753b9fbbdda2f90902a75b5fe3fb',
      },
      {
        path: 'packages/editor/src/ui/AudioAssetWorkbench.tsx',
        sha256: '7ee96e55ed01ae27c8b625c4c2335a303d8be00b2d8a8365c36c98ac603ae84d',
      },
      {
        path: 'packages/editor/src/ui/CutsceneTab.frame-import.test.tsx',
        sha256: '51999e2d34816116f1f1dca453841447326c11fc81a85f1aecafcb8040898459',
      },
      {
        path: 'packages/editor/src/ui/CutsceneTab.lifecycle.test.tsx',
        sha256: 'ecda5ba837cdb45647dfb92c6f65a9993950c4fe824aef8c1592f3fc323d0c1f',
      },
      {
        path: 'packages/editor/src/ui/CutsceneTab.test.tsx',
        sha256: '0890733bfa4540a267e05aaea34181b638bde017198cdbb9581f8bd12ade6297',
      },
      {
        path: 'packages/editor/src/ui/CutsceneTab.tsx',
        sha256: '24bd990d9c057e29eb7b247df074b9cba1c76129188b93696bba98adea308ddc',
      },
      {
        path: 'packages/editor/src/ui/FrameAnimationEditor.tsx',
        sha256: 'eff1942f13ae20ef9594be9e8526eaa2856a92bfc466d6f9168cde0bfd21a659',
      },
      {
        path: 'packages/editor/src/ui/ImageTab.catalog.test.tsx',
        sha256: '67eea219c738c527b7492392b7dd4c716d6971deb142050caf56807e0b635db4',
      },
      {
        path: 'packages/editor/src/ui/ImageTab.references.test.tsx',
        sha256: '12d09640d1779f110f987c85eefd567acc0fe303a18512c969e3774a1310be2d',
      },
      {
        path: 'packages/editor/src/ui/ImageTab.tsx',
        sha256: '58ea79c142c823a174bcdf138ef65c7cf5fca10e0ba007875d532014c4627cad',
      },
      {
        path: 'packages/editor/src/ui/ImageWorkspacePreview.tsx',
        sha256: '239ed8d8fb046e672361b874b8da59934ca00105c7b527620286d52f9df0f901',
      },
      {
        path: 'packages/editor/src/ui/LevelCurveEditor.tsx',
        sha256: '41007258b77669ae3db05409fe9884795919f7dd576f510f229c5a8d93dd995e',
      },
      {
        path: 'packages/editor/src/ui/LevelingEditor.tsx',
        sha256: 'b913a43bc52ac14d4bfc7398c86e96a425ed79d8b14fbb4eb776a87bec83d54d',
      },
      {
        path: 'packages/editor/src/ui/MusicPicker.lifecycle.test.tsx',
        sha256: '8c5ed5d80b2831e20d3aede5098513370ad9613a54e695d40941b629cb273aa7',
      },
      {
        path: 'packages/editor/src/ui/MusicPicker.tsx',
        sha256: 'b2592a10b928902a59f1847dba5ce2893fe361597cd756afb353f624ec5dc159',
      },
      {
        path: 'packages/editor/src/ui/MusicTab.tsx',
        sha256: 'b353a94b5d0b9e28e0594cfd9a8c3f104cf31d45168a89a9fa6bcdca1ed27847',
      },
      {
        path: 'packages/editor/src/ui/ProjectAudioPreviewButton.tsx',
        sha256: 'e66e09238b79f0c1c6230e7f874c23a76b352b1438b293792a3d62ede95ea708',
      },
      {
        path: 'packages/editor/src/ui/SoundPicker.preview-ownership.test.ts',
        sha256: 'af1c86c4dc82aba798433c1b25207e9be05d5a2c9483a5c60ebcb335556105dd',
      },
      {
        path: 'packages/editor/src/ui/SoundPicker.tsx',
        sha256: '93d299876af7e4b2ff62d2a74b744b2bec8700048f5750b6c98eab8a6c764694',
      },
      {
        path: 'packages/editor/src/ui/SoundTab.tsx',
        sha256: '5f5cbe3c0167f8d716f806365e11a13814b8c71e5b51ff5363d5d9286f13660d',
      },
      {
        path: 'packages/editor/src/ui/VideoAssetPreview.tsx',
        sha256: 'ef71e09177a2e657d165154ef9701d1f7548351e9ed0b220734c6db15105f348',
      },
      {
        path: 'packages/editor/src/ui/catalog-controls-test-utils.ts',
        sha256: 'be50c76f30dc9aee1c18c53719b2554c8122596e3305552580c1c3dc37543134',
      },
      {
        path: 'packages/editor/src/ui/indexed-battle-preview.ts',
        sha256: 'eae5584a564392553ca82107a61922b476521237423b282d2c64c02be68da703',
      },
      {
        path: 'packages/editor/src/ui/media-asset-readout.ts',
        sha256: '81e664fcfb36c5c94b83467230646663aaf2646f901468c611c09255e0e3c691',
      },
      {
        path: 'packages/editor/src/ui/use-frame-preview-canvas.ts',
        sha256: '96335f2f594368f0f323d2aee5cfece5ee829e4090ff7c9ec9a49971babc344a',
      },
      {
        path: 'packages/editor/src/ui/use-owned-audio-transport.ts',
        sha256: 'dd7a53db1176748edb28893fa453bbfa7130fed0aef3f7d2832606478407e012',
      },
    ],
    packages: {
      editor: {
        before: {
          statements: {
            covered: 31599,
            total: 34986,
          },
          branches: {
            covered: 25600,
            total: 30616,
          },
          functions: {
            covered: 8083,
            total: 8984,
          },
          lines: {
            covered: 28331,
            total: 30609,
          },
        },
        after: {
          statements: {
            covered: 31599,
            total: 34986,
          },
          branches: {
            covered: 25600,
            total: 30616,
          },
          functions: {
            covered: 8068,
            total: 8971,
          },
          lines: {
            covered: 28331,
            total: 30609,
          },
        },
      },
    },
  },
  {
    id: 'editor-author-commands-20261128',
    authority:
      'User permits exact recounts for justified refactoring. Editor merged effective command and image tests around current authoring and real history. The measured scope removed a dormant hit test, repeatedly tested export aliases, and duplicated or unreachable fixtures. Legal actor reference rejection and resource identity cases were retained and remeasured. The original protected baseline, changed source bytes, test dispositions, and per-file measurements are pinned. Only Editor metrics that actually fall are rebased; all other floors and scope protections remain unchanged.',
    evidence: 'docs/tasks/evidence/QUALITY-EDITOR-AUTHOR-COMMANDS-1.tar.gz',
    baselineSha256: '332f60726864f88a29a4d540391e503a3f79605cb34524331b66cad65f999275',
    sources: [
      {
        path: 'packages/editor/src/core/actor-commands.test.ts',
        sha256: '8b8ad814ce44b22f3e4f7049eb07467bad81e68ce36a62383202f535f355a128',
      },
      {
        path: 'packages/editor/src/core/actor-commands.ts',
        sha256: '3a30cda22798d2cc3db9a87af865135d9676345d3bc303f545ecc7879a36e822',
      },
      {
        path: 'packages/editor/src/core/actor-dialogue-commands.test.ts',
        sha256: '80ca5bc2fea0e4ef2afcdcc22ec9db65fd21ba7f923c393cf41c976aae48223a',
      },
      {
        path: 'packages/editor/src/core/actor-dialogue-commands.ts',
        sha256: 'ada1a3f9e9077e6ccf599126e7d6356c8ed911879999b5b181e296b16021e156',
      },
      {
        path: 'packages/editor/src/core/actor-references.ts',
        sha256: '6fc2e5f5ea20a7e4a229218dc6d19a319515219a4c8b1fcec5822b52917508d3',
      },
      {
        path: 'packages/editor/src/core/ambience-commands.ts',
        sha256: '7a9a36864fb6c8f4f5e5fb15ed9835e7036bcf26a18ee17c6c3f986add518d4f',
      },
      {
        path: 'packages/editor/src/core/asset-commands.ts',
        sha256: '9fb8f913d9bc4abb1bc6aff6742282068faef9c956b0518faa48a8722334731c',
      },
      {
        path: 'packages/editor/src/core/asset-label-command.ts',
        sha256: '39198772acd4d30e2c9a260a18e58b9e278a47f645e6c8881ce626d907fd4a00',
      },
      {
        path: 'packages/editor/src/core/battle-field-commands.test.ts',
        sha256: '97645656e35096b89545991cf952dbd0684e1d81dfe266019dbda09acb3c2ea0',
      },
      {
        path: 'packages/editor/src/core/battle-field-commands.ts',
        sha256: '95bc035315b22677b9563148e81e61a264ae53339284a6f2853fb243ce354f68',
      },
      {
        path: 'packages/editor/src/core/command-scene-state.ts',
        sha256: '40bf49300d0ca6f12ec525778b5e752f8262b1c4b21d99ddbbaf63ab77d505a2',
      },
      {
        path: 'packages/editor/src/core/definition-patch.ts',
        sha256: 'f83a75b2d48b2b6c10fcab17cdafe3d63bdf90211c17ab5175df87e3d9048688',
      },
      {
        path: 'packages/editor/src/core/editor-asset-reader.ts',
        sha256: '5c2a49453f5c7b1b96634537df0c610e4e7b1a5876482ba2588b8c143f4dafa6',
      },
      {
        path: 'packages/editor/src/core/enemy-commands.ts',
        sha256: 'a73d7b00b4e7af4832014b3bbb0264c3aa56c08eff1e763779339aa51ac70e89',
      },
      {
        path: 'packages/editor/src/core/enemy-team-commands.ts',
        sha256: 'f8d2eb9b4de3697cbb3d1028bd6755853abf7ede7eda6ebe1b63e7044e1935a3',
      },
      {
        path: 'packages/editor/src/core/entity-display.ts',
        sha256: 'fc06021cb3f3df438ed655d2b7a91c14803fa55a277f217d56250a2183e54923',
      },
      {
        path: 'packages/editor/src/core/image-import-catalog.test.ts',
        sha256: 'd7dffd800f75f2ba6a822a56636ec82d85df8ca65c945b330e61fdffe70019b4',
      },
      {
        path: 'packages/editor/src/core/image-import.stages.test.ts',
        sha256: '9ad28fcd3422da369bf056930481215e5f71951c0aae49c38d46f1f85b15c5d0',
      },
      {
        path: 'packages/editor/src/core/image-import.ts',
        sha256: 'e5b7f98d3da2ad4d73049c5c64cdcaf3313f3c9eae4ea8fe180857a4432e0430',
      },
      {
        path: 'packages/editor/src/core/isometric-brush.ts',
        sha256: 'cef5c2b8cbe14fcd5f75d7fd6f8220a7a08ca41df7a24168b3f40a1cb9c0d1b1',
      },
      {
        path: 'packages/editor/src/core/item-alchemy.ts',
        sha256: '9785ec4f1b61e58bf022fa2ecfa174aea1aef46e5d061779f06233d76aeece2c',
      },
      {
        path: 'packages/editor/src/core/item-commands.ts',
        sha256: '09040b50f2f672c7a2afa1931b947178dc735eeb7756087bb7edcd24203db7d8',
      },
      {
        path: 'packages/editor/src/core/level-up-commands.ts',
        sha256: '7ef5dcc99e02ede943a355f16673f499928f29b5ed643e1f63100bf12a3747bb',
      },
      {
        path: 'packages/editor/src/core/locale-commands.ts',
        sha256: 'e9b2e1fa1ebc888136e12cc433b9ab5a29fcd599e821c83a605c0b929db75616',
      },
      {
        path: 'packages/editor/src/core/poison-commands.ts',
        sha256: 'bcbb7fba81ecceeefa37efe73571f5a95f3808d44b2b4275dd23c7d4a8863bda',
      },
      {
        path: 'packages/editor/src/core/shop-commands.ts',
        sha256: 'e1207d8a728af53a8470509613e2fd849f1138e4003f1d3ee02110a25e3a3557',
      },
      {
        path: 'packages/editor/src/core/skill-commands.ts',
        sha256: '282b15abdd138f61ccc6022e2974b24fd5edfc2cd6a946fbc3e08fdca37d3226',
      },
      {
        path: 'packages/editor/src/core/sprite-actions.test.ts',
        sha256: '8221f8a381dda2eeb7261f151fef9322ff7f161b54f616c9899d5ebc602cbac3',
      },
      {
        path: 'packages/editor/src/core/sprite-actions.ts',
        sha256: '9d32c218e0ccb4d464c8cba8139813a2b3899d7eea05ff8dccc62db6cbc7b5d7',
      },
      {
        path: 'packages/editor/src/core/sprite-assets.ts',
        sha256: '8cd0acd97d50505f5a50f9e131efecb3c7815a083b168f9757dfcfe437aa1781',
      },
      {
        path: 'packages/editor/src/core/world-variable-commands.ts',
        sha256: '6f13aa09025f1731d36d8046460110e51e4c1c2581b8b623e85e9739382fbba0',
      },
      {
        path: 'packages/editor/src/ui/ActorMode.tsx',
        sha256: 'b780c71447fa4ead858d0b5e1ac0c5a52494cfe01cc1f2bbf14bc40810a6e26e',
      },
      {
        path: 'packages/editor/src/ui/VarsTab.tsx',
        sha256: '53199ee93a63f11c019300d18def6c486c8b5db49747ec7fc3d344b0591a6ab9',
      },
    ],
    packages: {
      editor: {
        before: {
          statements: { covered: 31726, total: 35093 },
          branches: { covered: 25690, total: 30672 },
          functions: { covered: 8084, total: 8988 },
          lines: { covered: 28404, total: 30685 },
        },
        after: {
          statements: { covered: 31599, total: 34986 },
          branches: { covered: 25600, total: 30616 },
          functions: { covered: 8084, total: 8988 },
          lines: { covered: 28331, total: 30609 },
        },
      },
    },
  },
  {
    id: 'reforge-world-controls-20261126',
    authority:
      'User authorizes exact coverage recounts for justified refactoring and test reorganization. The unused movement adapter had four covered statements, exercised only by its retired test. Reforge world runtime still uses the real motion planner. Recount only those four statements. All branch, function and line floors, every other package floor and production scope checks remain strict. The measured per-file deltas and exact test successors are in the archive.',
    evidence: 'docs/tasks/evidence/QUALITY-REFORGE-WORLD-CONTROLS-1.tar.gz',
    baselineSha256: '2ad0751f8e3bda185416daa58b4176af09f4fc57e649c1b065e3a8719812d5b4',
    sources: [
      {
        path: 'packages/reforge/src/collision.ts',
        sha256: 'e2f0fd5bd5cd42a308c10175c75727e67ac6e1bd8030d7eeed516094f6276f49',
      },
      {
        path: 'packages/reforge/src/debug-tools-inspector.ts',
        sha256: 'b24178fabc0da7bb0204c86e22cae3bb919b9c587a3c01007b4f6c571a1f1f3b',
      },
      {
        path: 'packages/reforge/src/debug-tools-styles.ts',
        sha256: 'be16733cd7db38f097d65f3d238920600627e5990d928c23770dc9d62157c53c',
      },
      {
        path: 'packages/reforge/src/debug-tools.ts',
        sha256: 'd940b7f781a5dd0208bca32c84b3dca9ad1de09287bee3a995bf62b5b0e797ab',
      },
      {
        path: 'packages/reforge/src/equip-menu-state.ts',
        sha256: 'd195d3d758427d12497a4b3837a141e65ab9efcc4d6d4ba382882bcfcdabf54b',
      },
      {
        path: 'packages/reforge/src/follower.ts',
        sha256: '2366e99e77ed6aa95831c933f613df50c9878618a4d7b6e073f4fc20b2d3bc9e',
      },
      {
        path: 'packages/reforge/src/magic-menu-state.ts',
        sha256: 'b39e3fd19876df72da7f1240e050498686a5c017d6c63c8f26d35a8af5944e7a',
      },
      {
        path: 'packages/reforge/src/main.ts',
        sha256: 'f4425aeed4a9c2ee82ae05305f13ec159eaf73ce5c135f3aa52aaa61adee27b3',
      },
      {
        path: 'packages/reforge/src/map-lattice.ts',
        sha256: 'd68dd555168d888f0c112dac973101b79b59fd0ba7bd66e7e56b2c92d6695c6d',
      },
      {
        path: 'packages/reforge/src/menu-state.ts',
        sha256: 'fd0d705ac1de82389a94737945ac4b7438532e75b03fa0fde111144fcc5691b5',
      },
      {
        path: 'packages/reforge/src/menu/equip-box.ts',
        sha256: 'aae9f851007f9b77bb93eb990ad65150c3dfac692cfe5f39e2fc3d17b8017d31',
      },
      {
        path: 'packages/reforge/src/menu/grid-cursor.ts',
        sha256: '314e37ba96aecd8d0be71d2a0251b4203d3ada652f5fc65a0eee57291d433ed1',
      },
      {
        path: 'packages/reforge/src/menu/item-list.ts',
        sha256: 'fca38c231fe0db32edee206358ffbd52994304769bce4be3ff9635f98f2d36b4',
      },
      {
        path: 'packages/reforge/src/menu/menu-session.ts',
        sha256: '1129a966426a9aa9154e9e119dac7e363e2e11ae63e75eb966a7d09202b988ba',
      },
      {
        path: 'packages/reforge/src/menu/use-box.ts',
        sha256: 'bd966c80beacd2af68d16686f92547cd29fbb0349d72ad6d12aa13e728a22e40',
      },
      {
        path: 'packages/reforge/src/motion-batch.test.ts',
        sha256: 'd2b94f3a7f435612c7b6215aeaad93ef066ad0cd620080b7e9d97e44d5353ac3',
      },
      {
        path: 'packages/reforge/src/motion-batch.ts',
        sha256: '77f326044f4fa876fce7e6501b31df13cef632d8c73d98698fdb9769dc0dc7ad',
      },
      {
        path: 'packages/reforge/src/outdoor-skill-execution.ts',
        sha256: '19d5c293fe30311ab81554cdc27eeb86c6595631c2821b144250cd5d87c5f768',
      },
      {
        path: 'packages/reforge/src/project-map.test.ts',
        sha256: 'fdbe95a196bbfdaf75c98aadffefeb00d75eb4f4f9859f37d22d1955f96bcd66',
      },
      {
        path: 'packages/reforge/src/project-map.ts',
        sha256: 'd72bf5c421900f081d8b67f66e9e07800b5e5129b3fdd426d3214ac576245f48',
      },
      {
        path: 'packages/reforge/src/runtime-frame-session.ts',
        sha256: 'bb81872f80ee4b696a864338bbe1cf7be7359a3b2156fc1f569c31ec1be46d79',
      },
      {
        path: 'packages/reforge/src/screen-fx.ts',
        sha256: 'b16ada8f66ecc38ded91c72e59d07fe61544d6be7c82fc7a9db64629505f2fd9',
      },
      {
        path: 'packages/reforge/src/screen-wave.ts',
        sha256: '68d96caf4d76171faf0a76ceed716981ea88a119b560cfdb6312b832013b2ae3',
      },
      {
        path: 'packages/reforge/src/shop-trial.test.ts',
        sha256: '556d36ae140cae9120375827dd8c9b9480e1a90efaecce4e2bb5f804a59b5740',
      },
      {
        path: 'packages/reforge/src/system-menu-state.ts',
        sha256: 'd1db50d6c74e582b81ab3615ba6d4ff614c3ceae2f2b9cb2defe7a40ad8094c9',
      },
      {
        path: 'packages/reforge/src/use-menu-state.ts',
        sha256: 'e9a3887aebbafe42525afd49b976ccf3159860791a1bbd16cf504d78eaa20aa0',
      },
      {
        path: 'packages/reforge/src/wave-distortion.ts',
        sha256: '71e805b24c007d3ef6901ef01e38780e9f4c2ef0bb278922a66b62230e1d9c34',
      },
      {
        path: 'scripts/coverage/config.mjs',
        sha256: 'a5212eb9aa028496112903b7f0f5b9064a296facb9fa4d6bd0064f7ef80867d7',
      },
    ],
    packages: {
      reforge: {
        before: {
          statements: {
            covered: 18802,
            total: 20570,
          },
          branches: {
            covered: 12312,
            total: 14541,
          },
          functions: {
            covered: 3044,
            total: 3328,
          },
          lines: {
            covered: 16827,
            total: 17951,
          },
        },
        after: {
          statements: {
            covered: 18798,
            total: 20566,
          },
          branches: {
            covered: 12312,
            total: 14541,
          },
          functions: {
            covered: 3044,
            total: 3328,
          },
          lines: {
            covered: 16827,
            total: 17951,
          },
        },
      },
    },
  },
  {
    id: 'reforge-battle-review-closeout-20261125',
    authority:
      'User authorizes exact baseline recounts for justified code and test organization. The candidate removes an unreachable private painter, moves the animation player and world mutation ownership into named modules, and replaces test-only core inputs with production actions. Fifteen changed Reforge production files account for every measured counter delta; no unchanged production file lost coverage. The separately exercised item-growth writeback adds a real business oracle to the final candidate. The comparison uses the already measured pre-addition count against the exact old baseline. All other package baselines, test settings and protection remain strict.',
    evidence: 'docs/tasks/evidence/QUALITY-REFORGE-BATTLE-CLOSEOUT-1.tar.gz',
    baselineSha256: '0a763eedc1ec7082147b197d6ea96a09747de717d77aa8c47e0db405c8a52486',
    sources: [
      {
        path: 'packages/reforge/src/battle-trial-assets.ts',
        sha256: 'd1a80a120e222b99f0ca4d03d4d04bd72813cb45b2bdb0bf82ffa373616b5305',
      },
      {
        path: 'packages/reforge/src/battle/battle-anim.attack-all.test.ts',
        sha256: '461da45be303fc7e60177b3266e1c3677f1d8f0a158cf534f4ca8511b7c351f5',
      },
      {
        path: 'packages/reforge/src/battle/battle-anim.ts',
        sha256: 'aa0e5076c06da9dc46a940f8a3fc133ecffddb932d7c6daa186da117999aa89d',
      },
      {
        path: 'packages/reforge/src/battle/battle-animation-player.ts',
        sha256: '076fc8a61070935e77531f665c7fcafcce4c172a907c4d39f135e528c553080a',
      },
      {
        path: 'packages/reforge/src/battle/battle-core.ts',
        sha256: '5d3a8ad1d3300c4b2a1b8fe5c239187549e64e64a61753f30701b7f1e4bc9f63',
      },
      {
        path: 'packages/reforge/src/battle/battle-finalization.world-result.test.ts',
        sha256: '61206be3e36fe02cf1b9d04a64db275d052846fed79303cb7534d0ef1b00419b',
      },
      {
        path: 'packages/reforge/src/battle/battle-fire-readiness.ts',
        sha256: 'a6cd1cae1a9955c5d6fd8e32942ecd5e1256a83df4d3dc858f79ec487cfcd2bf',
      },
      {
        path: 'packages/reforge/src/battle/battle-launch-preparation.ts',
        sha256: 'f29a849d36453360fe72f2bb871956c39539118f3258e7eef508f3254cb626f5',
      },
      {
        path: 'packages/reforge/src/battle/battle-off-magic.ts',
        sha256: 'be44b06b7736f377c55689d85ae3ae6ab4554689ad559bdb978d3d2a8b66689d',
      },
      {
        path: 'packages/reforge/src/battle/battle-player-input.ts',
        sha256: '6f2069d358d7d79d951dfa15edf7d9460d30fa96f708d5a13d40d4dc86ff669c',
      },
      {
        path: 'packages/reforge/src/battle/battle-session.ts',
        sha256: 'c1040936e18650009554b1f33b982d9ad6c96f2b39edbbba5faf4c87d15522c2',
      },
      {
        path: 'packages/reforge/src/battle/battle-session.writeback-flows.test.ts',
        sha256: '99ce9657d92fea5ca1a98738bb0d25672f66191975e21846c831c615a7093538',
      },
      {
        path: 'packages/reforge/src/battle/battle-skill-uses.ts',
        sha256: 'a34ea4a605370ebf76f001afc8d1486a4a8f1ea15009d8e683eb7013048ad7e8',
      },
      {
        path: 'packages/reforge/src/battle/battle-sprite-readiness.ts',
        sha256: '9976d0e9619cc96184b0ef1c8720d59de78d8694951b683b1bba8fa76990bb6a',
      },
      {
        path: 'packages/reforge/src/battle/battle-world-mutations.ts',
        sha256: '657d6a5d9f057ea5f4af1d10253e723b3b650a91cc0bc75f4d768c6787a8cbdf',
      },
      {
        path: 'packages/reforge/src/battle/battle-world-result.ts',
        sha256: '244cc4794fe326e53a4bc4b4460fc5cfa8bba1ca857a8a92a8605c10e4c1d336',
      },
      {
        path: 'packages/reforge/src/battle/enemy-closure.ts',
        sha256: 'a1120afe31fe1cfbb46e1a8336fa7de7d43f4e075eb2a234a64785c31c65908d',
      },
      {
        path: 'packages/reforge/src/battle/present-battle.ts',
        sha256: '2f4694ae2a22c79f4dfdad8f120fb27521632c5b781ef2af92370d7ad15552e2',
      },
      {
        path: 'scripts/coverage/config.mjs',
        sha256: 'a5212eb9aa028496112903b7f0f5b9064a296facb9fa4d6bd0064f7ef80867d7',
      },
    ],
    packages: {
      reforge: {
        before: {
          statements: {
            covered: 18886,
            total: 20643,
          },
          branches: {
            covered: 12370,
            total: 14605,
          },
          functions: {
            covered: 3036,
            total: 3318,
          },
          lines: {
            covered: 16897,
            total: 18011,
          },
        },
        after: {
          statements: {
            covered: 18795,
            total: 20570,
          },
          branches: {
            covered: 12310,
            total: 14541,
          },
          functions: {
            covered: 3043,
            total: 3328,
          },
          lines: {
            covered: 16821,
            total: 17951,
          },
        },
      },
    },
  },
  {
    id: 'reforge-battle-organization-20261124',
    authority:
      'User authorizes exact baseline recounts for justified structural changes. The approved outcome timing removes a subsequent empty-enemy target arm, and four fully covered unused result helpers were retired. Canonical tests also replace an empty palette and an inconsistent cooperative-cast input. The evidence identifies per-file metrics and exceptional LCOV arms. Reforge statements and branches receive a comparison recount. Targeted counterexamples preserve the HP recovery and omitted portrait status contracts. The approved PAL handkerchief change adds a guarded current-publication census. The real PAL suite covers its specific authored route, which is outside fast. The Migrate recount is the measured change in the single publication file; live covered counts increased in all four metrics. Scope selection and protection remain exact.',
    evidence: 'docs/tasks/evidence/QUALITY-REFORGE-BATTLE-1.tar.gz',
    baselineSha256: '359649c2191b180926eddbab28779322b2055146fa622f388f90e2e8d285ca77',
    sources: [
      {
        path: 'packages/reforge/src/__tests__/battle-workflows/controlled-io.ts',
        sha256: '0f2a584ff8acd256ff846695f738874b48d7e6dd59d22da061b5cfe6886eb155',
      },
      {
        path: 'packages/reforge/src/battle-trial-host.ts',
        sha256: 'cd0e336821ef154dbda66fcaa06d649a25e7cc259e1e607f60e6a0aeb5b7ac2b',
      },
      {
        path: 'packages/reforge/src/battle-trial-host.lifecycle.test.ts',
        sha256: 'c09d07b49aec6f0d1c817b20abd960d2d31597d7340ed25677d5366b98eaf696',
      },
      {
        path: 'packages/reforge/src/battle/battle-anim.ts',
        sha256: '2cedde255969fb039af40fcd13b79d68e263655cefb052bb3a4d84603bbcb60c',
      },
      {
        path: 'packages/reforge/src/battle/battle-anim.cooperative-cast.test.ts',
        sha256: '312bb5c3823c27eeff8509043afba3842020d78617e288a1359fb4e179bd0d0d',
      },
      {
        path: 'packages/reforge/src/battle/battle-command-selection.ts',
        sha256: 'c2663b97aed6480b87bfb42e910c0c9867418692ee254ab58f8dbbeb6cf73e5e',
      },
      {
        path: 'packages/reforge/src/battle/battle-command-selection.lists-and-targets.test.ts',
        sha256: '85620d99c42bb2c52b92d27bc118a7f6a836aa6bf005e9b2a3be2db6a462747a',
      },
      {
        path: 'packages/reforge/src/battle/battle-core.ts',
        sha256: '1b1e823d68a66b8a3233d924a2f8727bc29e62013174cc5db451d8a43151fc1d',
      },
      {
        path: 'packages/reforge/src/battle/battle-result.ts',
        sha256: '762757b9cd42b3d1c2def5df28b530afa8b54c00fb3135d57467c8a2ed9e7ca4',
      },
      {
        path: 'packages/reforge/src/battle/battle-session.ts',
        sha256: '10427686b92d6bc35389dd142fb9fff9181ba0a94f7978fa970fe9a06280ed3c',
      },
      {
        path: 'packages/reforge/src/battle/battle-session.round-outcomes.test.ts',
        sha256: '5daff54bdb4d62339936df912ca9c4b6f7257c04fd451b6d6eac74718732e315',
      },
      {
        path: 'packages/reforge/src/battle/battle-ui.ts',
        sha256: '8ff76d428d17a28c4b0244407694c102b3ad48bbb6f7093801ef267321a3e4eb',
      },
      {
        path: 'packages/reforge/src/battle/enemy-hook-runtime.test.ts',
        sha256: '4f046a64ea3d2f6523ca27a9ad7830d1d10da5f359b9ec5fe23cd69ce15a2803',
      },
      {
        path: 'packages/reforge/src/battle/settlement.ts',
        sha256: 'a144efcfb83be1f5b91a516e3bdb986dcf4599bf2a00866ed49a0682e4289575',
      },
      {
        path: 'packages/reforge/src/render.ts',
        sha256: '3c63a27dc112c0a958c08774e51d279839e57462b122267515bd84202900449c',
      },
      {
        path: 'scripts/coverage/config.mjs',
        sha256: 'a5212eb9aa028496112903b7f0f5b9064a296facb9fa4d6bd0064f7ef80867d7',
      },
      {
        path: 'packages/reforge/src/battle/battle-round-effects.test.ts',
        sha256: '3a8dd662e0db125e602b1e45f38faaa5a4040200c2afa0117b0c8cfd46192b4b',
      },
      {
        path: 'packages/reforge/src/battle/battle-ui.status-portraits.test.ts',
        sha256: 'cb57d9c8b2f710bf8aaa3c11093af2368b6b84b8d85bf0afb0ac76df0f3c4495',
      },
      {
        path: 'packages/migrate/src/pal-current-publication.ts',
        sha256: '01cd97f3e7c23690819d4d59f452df72c340ce61b8b35d8c5329ce4c5665d075',
      },
      {
        path: 'packages/migrate/src/pal-current-publication.pal.test.ts',
        sha256: '68602048935f1445cc3ce8801f4a7b6ea85871119b5936f46a16ce75743a3463',
      },
      {
        path: 'packages/reforge/src/pal-unified-steps-auto-oracle.json',
        sha256: '94889f724ffc90f7251ca01a2b6ac150dee51f495664f3e6b5c9cdb8454d9d61',
      },
      {
        path: 'projects/pal/content/scenes/s273.json',
        sha256: 'a2b80173ba2ee2e5f674ee7f28855d107334f5d9fd968374c998f9da67ef52dc',
      },
    ],
    packages: {
      reforge: {
        before: {
          statements: {
            covered: 18877,
            total: 20633,
          },
          branches: {
            covered: 12379,
            total: 14613,
          },
          functions: {
            covered: 3030,
            total: 3312,
          },
          lines: {
            covered: 16888,
            total: 18003,
          },
        },
        after: {
          statements: {
            covered: 18886,
            total: 20643,
          },
          branches: {
            covered: 12370,
            total: 14605,
          },
          functions: {
            covered: 3030,
            total: 3312,
          },
          lines: {
            covered: 16888,
            total: 18003,
          },
        },
      },
      migrate: {
        before: {
          statements: { covered: 2275, total: 2527 },
          branches: { covered: 1580, total: 1752 },
          functions: { covered: 373, total: 397 },
          lines: { covered: 1996, total: 2213 },
        },
        after: {
          statements: { covered: 2280, total: 2535 },
          branches: { covered: 1582, total: 1764 },
          functions: { covered: 375, total: 402 },
          lines: { covered: 2001, total: 2221 },
        },
      },
    },
  },
  {
    id: 'editor-open-map-baseline-fixture-20261122',
    authority:
      'User authorizes exact baseline recounts for justified structural changes and approved the retirement of the test-only bulk map loader. Main CI and the candidate LCOV differ by one hit branch in the unchanged author-disk-baseline.ts. The former editor session fixture preloaded each map before baseline capture. The real local open and HTTP author entry leave map body reads to baseline capture. Both prepare the same author data, and the fixture now uses the real local opener. Only one Editor covered-branch count is recounted. Production sources, profile selection, test identities and every other metric are preserved.',
    evidence: 'docs/tasks/evidence/QUALITY-POST-GAME-ACCEPTANCE-AUDIT-1.tar.gz',
    baselineSha256: '68506a748bfc3ec7f90463f67e8290f742ac4391db99fb0ccf82398e7240611e',
    sources: [
      {
        path: 'packages/editor/src/core/author-disk-baseline.ts',
        sha256: '0cf9f5b47f74717dfdacda2e859dc0ff06d5532f570925f2b2ee1baf1026b6e2',
      },
      {
        path: 'packages/editor/src/core/open-local.ts',
        sha256: '9827172aba70019998717d3a306085fe82f7a2c0ff5b3572f89224d089f56651',
      },
      {
        path: 'packages/editor/src/main.tsx',
        sha256: '43352a834103d90de20b103c57bd688d68217ea989497737254485d636ae333e',
      },
      {
        path: 'packages/editor/src/ui/use-editor-project-session.glm-large-wave.test.ts',
        sha256: 'b6281c18ed92ebca49c206f208052d649376d9b8f6ac845ff9ce609b6639a04f',
      },
      {
        path: 'packages/reforge/src/project-loader.ts',
        sha256: 'b284dc1e9a152f9d6a5f8beb61975f30b4123cc294d75357e05bcfa8815adc47',
      },
      {
        path: 'scripts/coverage/config.mjs',
        sha256: 'a5212eb9aa028496112903b7f0f5b9064a296facb9fa4d6bd0064f7ef80867d7',
      },
    ],
    packages: {
      editor: {
        before: {
          statements: {
            covered: 31726,
            total: 35093,
          },
          branches: {
            covered: 25691,
            total: 30672,
          },
          functions: {
            covered: 8084,
            total: 8988,
          },
          lines: {
            covered: 28404,
            total: 30685,
          },
        },
        after: {
          statements: {
            covered: 31726,
            total: 35093,
          },
          branches: {
            covered: 25690,
            total: 30672,
          },
          functions: {
            covered: 8084,
            total: 8988,
          },
          lines: {
            covered: 28404,
            total: 30685,
          },
        },
      },
    },
  },
  {
    id: 'reforge-presentation-migrate-boundaries-20261120',
    authority:
      'User authorizes exact baseline recounts for justified structural changes and approved the removal of the test-only PAL shop scan and write-before-validation gaps. The archive compares main CI and candidate V8 file reports. The retired scanner had fully covered statements, and the real POSIX PAL bake command and seven isolation cases require data outside fast. The other two file deltas are fully observed map validation branches. These are all Migrate deltas. Runners, packages, source inventory, other floors and protected checks remain intact.',
    evidence: 'docs/tasks/evidence/QUALITY-REFORGE-PRESENTATION-1.tar.gz',
    baselineSha256: '7460534b123c1da08b25ea3b71d4d2793c71ca8ca08b2222ad02f9b53b73057b',
    sources: [
      {
        path: 'packages/migrate/scripts/bake-assets.mts',
        sha256: 'fb46d0ea5a080a23f8a6cf30cd3facdf9dd60f3f7ee08ece5de4720ab19719e9',
      },
      {
        path: 'packages/migrate/src/pal-store-boundary.ts',
        sha256: 'd77944ff28fa5ebd52f594bc7e503e1c60dbbe5d1cd1da493133746db3b4ba0e',
      },
      {
        path: 'packages/migrate/src/project-map-audit.ts',
        sha256: '9ad5cea854771ff5b2b3ab11c519a38ac23c7fd643c9a1c8eac95f0720a04bf0',
      },
      {
        path: 'packages/migrate/src/project-map-converter.ts',
        sha256: '1e1a1ba50e3bf1c53d7a651fe78e461d0ec04664661af20cc0e3b7eea41411a4',
      },
      {
        path: 'packages/migrate/src/pal-current-publication.ts',
        sha256: 'd80fd6536f89950f1586859b3cf8167c0c92d341f75194c59f7cf80682a1c7d3',
      },
      {
        path: 'packages/migrate/src/pal-store-boundary.test.ts',
        sha256: '45a424a6decb3fdba7fcb86ef37f0ee11e60be9ccc8f43385a2e88faac74f1f4',
      },
      {
        path: 'packages/migrate/src/pal-supply-guards.glm-o.test.ts',
        sha256: '10c47741341af57fe589aa980be13e831d43eb7744d3709d74a11488a6c39d6e',
      },
      {
        path: 'packages/migrate/src/bake-engine-chrome.pal.test.ts',
        sha256: '763e878282b427be69b01b74b91acee9079cfe516f2ce00ef33e1b5fc177499b',
      },
      {
        path: 'scripts/coverage/config.mjs',
        sha256: 'a5212eb9aa028496112903b7f0f5b9064a296facb9fa4d6bd0064f7ef80867d7',
      },
    ],
    packages: {
      migrate: {
        before: {
          statements: {
            covered: 2316,
            total: 2547,
          },
          branches: {
            covered: 1614,
            total: 1772,
          },
          functions: {
            covered: 376,
            total: 399,
          },
          lines: {
            covered: 2030,
            total: 2229,
          },
        },
        after: {
          statements: {
            covered: 2275,
            total: 2527,
          },
          branches: {
            covered: 1580,
            total: 1752,
          },
          functions: {
            covered: 373,
            total: 397,
          },
          lines: {
            covered: 1996,
            total: 2213,
          },
        },
      },
    },
  },
  {
    id: 'migration-source-projections-20261120',
    authority:
      'User authorizes exact baseline recounts after justified restructuring and responsibility-based test deduplication. Local isolated main and candidate V8 unit profiles match the protected base counts. Migrate branches alone decrease 1639/1799 to 1614/1772. The attached native hit maps show removal of duplicate graph, labeling and audio branches, a partial RGBA pixel outside the production PNG contract, and synthetic loop, static role aliases and duplicate entity IDs excluded by the PAL producer. The existing legacy-tail loader branch was retained and rerun. The statement, function and line floors, test and production selection rules, measured gains, and every other package floor are preserved.',
    evidence: 'docs/tasks/evidence/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.tar.gz',
    baselineSha256: 'df13aef72443c75ca67655849f4a60abb862056a958d9a4b8c0fe86757c07b65',
    sources: [
      {
        path: 'packages/migrate/src/bake-indexed-rgba.ts',
        sha256: 'cd03da96ae8cadc9fc8230b957e93cfc6c7ae380409a492c447f65d1e81381c1',
      },
      {
        path: 'packages/migrate/src/pal-authored-overlays.ts',
        sha256: '7e875b69f1c7d95eb8a7ee0eb897d534e17d6554c3c70698eb42b321ead35fb0',
      },
      {
        path: 'packages/migrate/src/pal-content-supply.ts',
        sha256: '077dae8fea0e46ad22423c7e80f0f9e69d6e46f4947963400471915b776857f7',
      },
      {
        path: 'packages/migrate/src/pal-item-message-source.ts',
        sha256: '1f2f9df4706796239df0100fa406ec441d31d2688e2e2c7a27cf0e3351d2e173',
      },
      {
        path: 'packages/migrate/src/pal-item-scheme-labels.ts',
        sha256: '344fa8292fb30b392d54c95b42409b4a8db31072bf15c91bac4896f48ff67b5e',
      },
      {
        path: 'packages/migrate/src/pal-shop-projection.ts',
        sha256: '73dc93107d319a61395b7ade4838c40e8670904883804eca3e9ddb8cc930aa03',
      },
      {
        path: 'packages/migrate/src/pal-sound-assets.ts',
        sha256: '7785f953354495afda05e3ef5784f23b08326185d27e3ac1780ec49c6ba6f9c5',
      },
      {
        path: 'packages/migrate/src/pal-world-sprite-layouts.ts',
        sha256: '0018896c1b8a4cb1926d0c72b338caf382c5dead0493b0d61bed3aa6174d4408',
      },
      {
        path: 'packages/migrate/src/pal-world-sprite-registry.ts',
        sha256: 'd6afc8819ce4417f01b3536878fa03db8521b9125c89b1d85714dac4eee77871',
      },
      {
        path: 'packages/migrate/src/pal-world-sprite-semantic-alias.ts',
        sha256: 'f26f0f6bf3df74a327fcb9d1b002c7f788aa985f1fac53c59f8ff9ded472d3f6',
      },
      {
        path: 'packages/migrate/src/sound-migration.ts',
        sha256: '984bfb4532fc6ba10166418e4754ecb7b0bcd16d6e8534465187e75a495db5e9',
      },
      {
        path: 'packages/migrate/src/bake-indexed-rgba.test.ts',
        sha256: 'be492054106a9dad6ec9a630289d9531ca0f33720d09f41ef80ff20b08c9e9a4',
      },
      {
        path: 'packages/migrate/src/pal-sprite-loaders.test.ts',
        sha256: '7bfc9cb3245fc10e010671119b8355e0024a9caee08e52625d1f73f6b92fa2d5',
      },
      {
        path: 'packages/migrate/src/pal-world-sprite-registry.test.ts',
        sha256: 'b4e58224cd244f6de1ee722e796d4302e867d17bf4559c792c2f69d7aab3ec68',
      },
      {
        path: 'scripts/coverage/config.mjs',
        sha256: 'a5212eb9aa028496112903b7f0f5b9064a296facb9fa4d6bd0064f7ef80867d7',
      },
    ],
    packages: {
      migrate: {
        before: {
          statements: {
            covered: 2335,
            total: 2572,
          },
          branches: {
            covered: 1639,
            total: 1799,
          },
          functions: {
            covered: 381,
            total: 405,
          },
          lines: {
            covered: 2049,
            total: 2250,
          },
        },
        after: {
          statements: {
            covered: 2335,
            total: 2572,
          },
          branches: {
            covered: 1614,
            total: 1772,
          },
          functions: {
            covered: 381,
            total: 405,
          },
          lines: {
            covered: 2049,
            total: 2250,
          },
        },
      },
    },
  },
  {
    id: 'content-script-writer-retirement-20261119',
    authority:
      'User approved retiring four test-only script writer exports and exact baseline recounts after justified restructuring. Native Content V8 runs use the same profile before and after retirement. The archive accounts for each changed source counter. The three declining ratios come from removed covered code and validated guard boundaries. Preserve every other floor and all source selection.',
    evidence: 'docs/tasks/evidence/QUALITY-CONTENT-ASSET-REVIEW-CLOSEOUT.tar.gz',
    baselineSha256: '9b621a70849a9cd6a25e8b8a11361823f1e646f46fa3928495db93c60be3b329',
    sources: [
      {
        path: 'packages/content/src/script-library.ts',
        sha256: 'df4f394a7f6c5211a859f3621c20b3a286b39908e40ec0b9cdcaa374051c7222',
      },
      {
        path: 'packages/content/src/migration-diagnostic.ts',
        sha256: '99b13ea11a13e15d47ddb7eb8e6fa1d34602de98ff4799cb01bb26ee903bf954',
      },
      {
        path: 'packages/content/src/migration-diagnostic.test.ts',
        sha256: 'd1bd55c5f517d132b0539962d3884681527269fd8219780deeba0532f481d022',
      },
      {
        path: 'packages/content/src/script-chunk-validation.test.ts',
        sha256: 'fa12dadd8aaf08154eef7afba2ddc3b559e2c4ff6daa3dbc2c5ce930cabdef2b',
      },
      {
        path: 'packages/content/src/script-command-validation.test.ts',
        sha256: 'a70fb2d002587ac1cd394f33508eb8f0b3befbce171d6bf4836e6e14ed102d9f',
      },
    ],
    packages: {
      content: {
        before: {
          statements: {
            covered: 5869,
            total: 6114,
          },
          branches: {
            covered: 5097,
            total: 5409,
          },
          functions: {
            covered: 846,
            total: 869,
          },
          lines: {
            covered: 5239,
            total: 5407,
          },
        },
        after: {
          statements: {
            covered: 5869,
            total: 6114,
          },
          branches: {
            covered: 5044,
            total: 5354,
          },
          functions: {
            covered: 838,
            total: 861,
          },
          lines: {
            covered: 5179,
            total: 5347,
          },
        },
      },
    },
  },
  {
    id: 'content-assets-structural-recount-20261119',
    authority:
      'User permits exact baseline adjustment for justified restructuring. Content covered statements change by -2 in asset.ts and +1 in validate.ts; asset.ts loses one covered function as duplicate old scriptChunks checks leave. Reforge removes one covered scene-preparation callback. Editor covered lines change by -12 in command-asset-record.ts, -3 in clone.ts, -3 in frame-animation-codec.ts, -2 in frame-animation-draft.ts, and +2 in frame-animation-worker-client.ts. Three resource signatures share their validation, clone and codec paths lose redundant lines, and production frame/timing assertions replace the test-only metadata projection. All other metric floors and source selection remain fixed. The execution archive compares the native counters.',
    evidence: 'docs/tasks/evidence/QUALITY-CONTENT-ASSET-CONTRACTS-1.tar.gz',
    baselineSha256: '3148647c9803d2ab27fef90c60874ec047a8eedef58ea9f24a130b602682c218',
    sources: [
      {
        path: 'packages/content/src/asset.ts',
        sha256: '62fa1cd851160649b1eef2c8fbe6295d64b8acbf0b491aa4aa0898ca20dcbd37',
      },
      {
        path: 'packages/content/src/asset-project-references.test.ts',
        sha256: '080ff3965fa57f74594bb93ca71bbbf87fda369407273b6ca87d99c6841b3032',
      },
      {
        path: 'packages/content/src/asset-command-references.test.ts',
        sha256: '5d8205dcbb63970c48bca07ee65b9259d08910de552cea57b17c577c91a5ec35',
      },
      {
        path: 'packages/content/src/validate.ts',
        sha256: '4402b150741930a195b6da676e141bffb5015e3a60f49c3e731b9326fb4b538b',
      },
      {
        path: 'packages/reforge/src/scene-preparer.ts',
        sha256: '7f4c45acc64312a53bd1a12e73744546e25ebee7d33e56b04665692d44107899',
      },
      {
        path: 'packages/reforge/src/scene-preparer.test.ts',
        sha256: 'b92ca73f73ee777c371cb1c848d6922c990588fe5d7cb147439d383708ac0b39',
      },
      {
        path: 'packages/reforge/src/__tests__/scene-preparation-fixture.ts',
        sha256: 'd484d5f9accf3a8e6b4d007ca8e3a1d25b6c00427b31e57203d95aac669f78b7',
      },
      {
        path: 'packages/editor/src/core/command-asset-record.ts',
        sha256: 'ef739e9cff2cd4ccd7111233d42efe2a9287c14282dcfbafc3b5df54666f3537',
      },
      {
        path: 'packages/editor/src/core/clone.ts',
        sha256: 'eeb7937165a1cd8f7a2c86fcdf9f74200843a31e917977e0a730f080d7ba8fb0',
      },
      {
        path: 'packages/editor/src/core/frame-animation-codec.ts',
        sha256: 'e2a161845a514c836373bcb6b905434457f3818b4b455ed669de38e99c20f7c0',
      },
      {
        path: 'packages/editor/src/core/frame-animation-draft.ts',
        sha256: 'df551929357629660e260f32e2d021592b483842b1f60deaae1f3d688045667b',
      },
      {
        path: 'packages/editor/src/core/frame-animation-draft.test.ts',
        sha256: '5386d43790c131dac13ad04486d5380a5ad6930bb92df3711fa0b5c5585c1d8e',
      },
      {
        path: 'packages/editor/src/core/frame-animation-codec.test.ts',
        sha256: '3cd3f7050fa14a6e73d5544639e0468bb76e2eefd445349b69d6701c2b8ac543',
      },
      {
        path: 'packages/editor/src/core/frame-animation-worker-client.ts',
        sha256: '4691a1a556c4df58fd46ed8f11d84ae5c2808401e68b14442ea3471b0d5c4c04',
      },
    ],
    packages: {
      content: {
        before: {
          statements: {
            covered: 5870,
            total: 6114,
          },
          branches: {
            covered: 5088,
            total: 5409,
          },
          functions: {
            covered: 847,
            total: 869,
          },
          lines: {
            covered: 5239,
            total: 5407,
          },
        },
        after: {
          statements: {
            covered: 5869,
            total: 6114,
          },
          branches: {
            covered: 5088,
            total: 5409,
          },
          functions: {
            covered: 846,
            total: 869,
          },
          lines: {
            covered: 5239,
            total: 5407,
          },
        },
      },
      reforge: {
        before: {
          statements: {
            covered: 18203,
            total: 19922,
          },
          branches: {
            covered: 11769,
            total: 13928,
          },
          functions: {
            covered: 2931,
            total: 3211,
          },
          lines: {
            covered: 16297,
            total: 17393,
          },
        },
        after: {
          statements: {
            covered: 18203,
            total: 19922,
          },
          branches: {
            covered: 11769,
            total: 13928,
          },
          functions: {
            covered: 2930,
            total: 3210,
          },
          lines: {
            covered: 16297,
            total: 17393,
          },
        },
      },
      editor: {
        before: {
          statements: {
            covered: 31688,
            total: 35061,
          },
          branches: {
            covered: 25651,
            total: 30633,
          },
          functions: {
            covered: 8065,
            total: 8968,
          },
          lines: {
            covered: 28361,
            total: 30644,
          },
        },
        after: {
          statements: {
            covered: 31688,
            total: 35061,
          },
          branches: {
            covered: 25651,
            total: 30633,
          },
          functions: {
            covered: 8065,
            total: 8968,
          },
          lines: {
            covered: 28343,
            total: 30625,
          },
        },
      },
    },
  },
  {
    id: 'content-references-structural-recount-20261119',
    authority:
      'The user permits exact coverage baseline changes for justified restructuring. The content reference window retired test-only scanners and unsupported projection fixtures, removed redundant counters, and restored two missed legal diagnostics. Main CI and the same local V8 profile agree on the old counts. The execution archive compares actual per-file counters and maps retained diagnostics. Only content floors change. All current source remains in coverage.',
    evidence: 'docs/tasks/evidence/QUALITY-CONTENT-REFERENCES-1-execution.tar.gz',
    baselineSha256: '6b3fa1e8f36a5812c9820d009139d337e44146d596e0347720fa326a35f9c824',
    sources: [
      {
        path: 'packages/content/src/actor-condition.ts',
        sha256: 'ad65008aefe4878d61d24e1ae4eb8183aff8a453a7dce58e2ea3898247fa96f6',
      },
      {
        path: 'packages/content/src/actor-reference.ts',
        sha256: '2f399a7c988afd84d0b24c8f8599801895c4fde97ab13b5006520fff866da512',
      },
      {
        path: 'packages/content/src/command-target-reference.ts',
        sha256: 'ff3036b5e5b7dd09cd6e86d24809e38805340e906077961e1c61319211360042',
      },
      {
        path: 'packages/content/src/enemy-reference-validation.test.ts',
        sha256: '13f5865bbacacecce2a3601d31c0ff87d34d382902075cba279d4902a2df8bd4',
      },
      {
        path: 'packages/content/src/frame-sequence.ts',
        sha256: '7f1442484e9822e1cbf8361efd5350b4ee3eeec8853fbce432a1a2b064e1056c',
      },
      {
        path: 'packages/content/src/project-data-references.test.ts',
        sha256: 'c5fd6bddf2ed2175f45f26e83d82a12d55c3dd86e703259ec4e97ff92c8da2b7',
      },
      {
        path: 'packages/content/src/runtime-script.ts',
        sha256: 'e111ed46e4fd734aa5dbecc9888a8b34f4ed68473d01ee43a3b0aa5d36bf5020',
      },
      {
        path: 'packages/content/src/sprite-reference-validation.test.ts',
        sha256: '6d4cc1664d50497b64dc09a468f35e908b0b95c4da582c8e7a1bc33f559b3378',
      },
      {
        path: 'packages/content/src/sprite-references.ts',
        sha256: '17ac8dab835a01385fe8028dc4f38c317aaba2954d41e1ba6f6fb8c6d31310d1',
      },
      {
        path: 'packages/content/src/sprite.ts',
        sha256: 'd060cf9128c695e03833cb13ec3bf1b20564f751f2f4b56b781099ef08a950a7',
      },
      {
        path: 'packages/content/src/startup-reference-validation.test.ts',
        sha256: '4c5e8f6dc5f5c70d7462405cbcbf18feda4452cb8941670d2b4100d3bb5b6740',
      },
      {
        path: 'packages/content/src/validate-refs.ts',
        sha256: 'c6752bad2e336ffe64bea555ef7e3776dfa993cea93b9bad0f3df397fb440939',
      },
      {
        path: 'packages/content/src/world-start-validation.test.ts',
        sha256: '5f48fd86bdcb862e203ca16ebe30477bb94742296bf795c8d2e7edab1cab69fc',
      },
    ],
    packages: {
      content: {
        before: {
          statements: { covered: 5942, total: 6155 },
          branches: { covered: 5158, total: 5471 },
          functions: { covered: 858, total: 870 },
          lines: { covered: 5305, total: 5441 },
        },
        after: {
          statements: { covered: 5837, total: 6085 },
          branches: { covered: 5067, total: 5390 },
          functions: { covered: 841, total: 863 },
          lines: { covered: 5214, total: 5386 },
        },
      },
    },
  },
  {
    id: 'phase1-pending93-quality-20261105',
    authority:
      'Standing user authority permits justified exact baseline changes after code/test-quality restructuring, without dead code restoration or weak tests. The user approved this 93-subject phase1 batch, semantic organization, legal fixtures, throw-inventory/co-op/own-key fixes and final-only coverage. Conserved/strengthened test identities and timeline declaration equivalence are in the single audit. One official collection passed20273 tests. Game branches change9954/12268 to9961/12278 (only this metric, about0.009 percentage-point decline); retain all uncovered counters. Current per-source summaries are retained, but no pre-window per-source V8 capture exists: this is a finite aggregate mixed restructuring/approved-guard recount, not a claimed single-helper counter proof. Keep the other3 game metric floors and all6 other packages. No scope exclusion, tolerance, predicate, timeout, random-bound or assertion weakening.',
    evidence: 'docs/tasks/evidence/QUALITY-PHASE1-PENDING-93-1/README.md',
    baselineSha256: '154524a5809ba8bce7a6eaf9a1351e77574cc539404929109e3d92efa39d12c4',
    sources: [
      {
        path: 'packages/game/public/spessasynth-LICENSE.txt',
        sha256: 'cfc7749b96f63bd31c3c42b5c471bf756814053e847c10f3eb003417bc523d30',
      },
      {
        path: 'packages/game/public/spessasynth_processor.min.js',
        sha256: '2b01a0e28af38aefb21fc32bcd8a288c68fba36b391e5d495b865322f9ae0a25',
      },
      {
        path: 'packages/game/public/sw.js',
        sha256: '9ed72cfdb37dfaebc70f7e278fbe291aa72d8301bbe7359698b8dd9727bac8ec',
      },
      {
        path: 'packages/game/src/__tests__/scripted-rng.ts',
        sha256: '9f0980ba4a55f0a235958e660ea2d9c1aa6e7e5c58e918d5779e9ddc8786e4d8',
      },
      {
        path: 'packages/game/src/core/battle/__tests__/action.test-fixtures.ts',
        sha256: 'bdef67bf998617cf824ec677e79c7c7f2a9ad06bb1c3ee00aba2b88d5a0b90f3',
      },
      {
        path: 'packages/game/src/core/battle/__tests__/battle-anim-driver.test.ts',
        sha256: 'f3b50b6b96fdf643539f2a099eb9dba9c3b8e21a6ca5903cb4cf086350fb3c61',
      },
      {
        path: 'packages/game/src/core/battle/__tests__/battle-anim-integration.test.ts',
        sha256: '41fa3c2af02410a983447ea8d3ec4529d19ec62aca5fb9b44b83e3bcfebaeae5',
      },
      {
        path: 'packages/game/src/core/battle/__tests__/battle-auto-selection.test.ts',
        sha256: '3adbd5683686cff32bf408ced78f26b7252f07ba9ea3ac91cf0e9c3526639c41',
      },
      {
        path: 'packages/game/src/core/battle/__tests__/battle-opcodes.test.ts',
        sha256: 'c880557b26815c69e7386857b83299a770533ed123955d8458c3e87cc3b89d47',
      },
      {
        path: 'packages/game/src/core/battle/__tests__/casualty-sounds.test.ts',
        sha256: '2a0451fbd52d5333bbad3486dbbe47b5b556cc031c6370306fe4eedff8680e7a',
      },
      {
        path: 'packages/game/src/core/battle/__tests__/coop-magic.animation.test.ts',
        sha256: 'bd8a1e9d9f9150e4b533d9a4c8f40a3228eb6aa55a29d839fa97a7eab305cbfa',
      },
      {
        path: 'packages/game/src/core/battle/__tests__/coop-magic.test-fixtures.ts',
        sha256: '176d33c583e022cf4e2fc90dd75914e8897e696a4d10e47ca6883836389ee9e3',
      },
      {
        path: 'packages/game/src/core/battle/__tests__/coop-magic.test.ts',
        sha256: '33faf1b320aec4775e57a5f134eaae562ec1801437162bd8aab2af3530d28330',
      },
      {
        path: 'packages/game/src/core/battle/__tests__/death-fade.test.ts',
        sha256: '9b4f6a56a081e109a4b2693d40e7fbd2bd15283cc9d747d66392ee001e165f50',
      },
      {
        path: 'packages/game/src/core/battle/__tests__/defend.test.ts',
        sha256: 'f9d0443e497d46c75478abd48fe67d6e90b86aa3720233a4ac9c967542fcde1b',
      },
      {
        path: 'packages/game/src/core/battle/__tests__/enemy-ai.test.ts',
        sha256: '3fe9524eb3945aef6dd0e04b71a01608918e916dae9b5ba1a45c3c39476ecec4',
      },
      {
        path: 'packages/game/src/core/battle/__tests__/enemy-confused-attack.test.ts',
        sha256: 'cf04cc147d45aa4cbd71ed9d4fc3882225b3353fac27b8358fc97c382724a77b',
      },
      {
        path: 'packages/game/src/core/battle/__tests__/enemy-magic.test.ts',
        sha256: '9feec10c97123804badd6e5f3ea4718aae70525a3693a1289c35f373b3bb0836',
      },
      {
        path: 'packages/game/src/core/battle/__tests__/flee.test.ts',
        sha256: 'e5125131613851d847dc5c9b661b1d53604e49c10c14ff99c69b3738cbb822fd',
      },
      {
        path: 'packages/game/src/core/battle/__tests__/item-use.test.ts',
        sha256: '4b97a55112fe3dc693599b8aff6e240ea4dbc533b2a883e1cfeb3c9c120d9096',
      },
      {
        path: 'packages/game/src/core/battle/__tests__/magic-action.test-fixtures.ts',
        sha256: '27c798a79b4c73d4c69685a2b86b9484a45a07420c77ce84717abbfd9d0e1e45',
      },
      {
        path: 'packages/game/src/core/battle/__tests__/magic-action.test.ts',
        sha256: 'c1f5ec947f8944037479a6726ad1de062af0a652bfe9da3ce4864e3fac036a2c',
      },
      {
        path: 'packages/game/src/core/battle/__tests__/magic-inline-damage.test.ts',
        sha256: '8f326ab2cc1dc422ed114bfe6ee124b4ea81e24c5c27865cb983eccc6199e2ae',
      },
      {
        path: 'packages/game/src/core/battle/__tests__/magic-input.test.ts',
        sha256: '1d4cace8ba0d171d8ca34aacb504332266af6632f683714f9e1ffcd6b47f6df7',
      },
      {
        path: 'packages/game/src/core/battle/__tests__/magic-scripts.test.ts',
        sha256: 'e61aece47f6411f152d6ba3e6e317d0b9e2147ff9a44b7268228fb9a50d720c8',
      },
      {
        path: 'packages/game/src/core/battle/__tests__/object-script-progress.test.ts',
        sha256: '669c62a1760c27d6d4073bb9fd69e6be1cb39ad12e7ed98519ee57caf082e0bc',
      },
      {
        path: 'packages/game/src/core/battle/__tests__/physical-attack.test.ts',
        sha256: 'ef3dd5a86cac5367f7b39f0f72c44b0cf42821550f20e8be7f790fb1c060cabe',
      },
      {
        path: 'packages/game/src/core/battle/__tests__/player-magic-animation.test.ts',
        sha256: '183129dfdb66eb9a2ca0ef8b25342564cc714b62d775660ba9551cd132339b4c',
      },
      {
        path: 'packages/game/src/core/battle/__tests__/runscript-rearm.test.ts',
        sha256: 'e1fe8b443382a08c49d2312c0fe0a54d842d431fbe387b133faf0e83d6e5e6a7',
      },
      {
        path: 'packages/game/src/core/battle/__tests__/status-action-effects.test.ts',
        sha256: 'baf806a564c7609500793da7f831ff280a98eef27c8a2922d574541e6ab23641',
      },
      {
        path: 'packages/game/src/core/battle/__tests__/summon-loop-render.test.ts',
        sha256: '1d0b88f17414f096a6d49ca0948b217683c5897685ad30dec1bc8ba36d1d317c',
      },
      {
        path: 'packages/game/src/core/battle/__tests__/throw-item.test.ts',
        sha256: 'e02cb7709032659bd1b7817492b548767ec0ba63d97ee45c67c1e247174a0f71',
      },
      {
        path: 'packages/game/src/core/battle/actions/attack-effects.test.ts',
        sha256: 'b3646cae2f0db24aa72ce1b18a4911ff1b5e3ac9a7cde4f8b041ed3c4d9f4ad1',
      },
      {
        path: 'packages/game/src/core/battle/actions/coop-magic.ts',
        sha256: '6d5b55bc65f13ec62be51f53a4d562eb038cc7f51e001db9a5d5ef186d632cb2',
      },
      {
        path: 'packages/game/src/core/battle/actions/item-poison-boundary.test.ts',
        sha256: 'dc8098da59b311c39a6c8d901a700885964b9159980f29add2bc1c95c7b96281',
      },
      {
        path: 'packages/game/src/core/battle/actions/magic-animation.ts',
        sha256: 'a1efdd02ffee4302da02aeb14b1eb24dcc1b5e3a13c5f773de839fb60b98c755',
      },
      {
        path: 'packages/game/src/core/battle/actions/throw-item.ts',
        sha256: '406ec7aa7d09620fc028d6fb847913c453b3928895dca57b22b4fcc9fa4feafe',
      },
      {
        path: 'packages/game/src/core/battle/anim-timeline.ts',
        sha256: '0e102f0362bfc3d7717775aeb737bffe4b9db6e60c9fb8725e34695f380a31ae',
      },
      {
        path: 'packages/game/src/core/battle/animation/action-gestures.test.ts',
        sha256: '266e94037a07a62fb2bf59c476bf0a1055da2b60bf8a41b637049732305b71f7',
      },
      {
        path: 'packages/game/src/core/battle/animation/action-gestures.ts',
        sha256: '889c235b2d02f475a7ee440c4bfa35ec99051440f4b223f89594f98ad48b6c6b',
      },
      {
        path: 'packages/game/src/core/battle/animation/cooperative-magic.test.ts',
        sha256: 'bb6afbfea13e65d2d585fd4cc06ecbe3eb510adfd8fe4c00d2e8da87f7c1ce03',
      },
      {
        path: 'packages/game/src/core/battle/animation/cooperative-magic.ts',
        sha256: '8d06e703380d6ac1a15e4ed732843f2b4607ff34b7a166b1d1fca26d1d6e4773',
      },
      {
        path: 'packages/game/src/core/battle/animation/enemy-transformation.test.ts',
        sha256: 'bae315451791ba2cbd5d2dcdb3d2909881dd7eb4f43fff8856639bdae5cccd0c',
      },
      {
        path: 'packages/game/src/core/battle/animation/enemy-transformation.ts',
        sha256: '36f23eb86879997644d21bad0479331a3a3d06aa4e2a097479e8119612ced448',
      },
      {
        path: 'packages/game/src/core/battle/animation/frames.ts',
        sha256: '6711a483df2575ec2cc72d8abc7659ee1150cdfe754ce7c3792d8277e335fd98',
      },
      {
        path: 'packages/game/src/core/battle/animation/hit-reaction.test.ts',
        sha256: '23f0a3006a653e8eb2b8bda4a14270bc24a07f433a499e6f7600f4edcbeb3e15',
      },
      {
        path: 'packages/game/src/core/battle/animation/hit-reaction.ts',
        sha256: '439e3e463ae06a3e4084266fe66e57e0bc7fb7b7113a71300110db13b92fa751',
      },
      {
        path: 'packages/game/src/core/battle/animation/magic-effects.test.ts',
        sha256: 'f79638d7f38212428d759171fae32fd30c2f127ef0b28264cd1e18f6e6d7e6bc',
      },
      {
        path: 'packages/game/src/core/battle/animation/magic-effects.ts',
        sha256: '504617a8fdd5d38a1ccbf5acad92694920c00c3a648ba5a0e21d71e80562f4e5',
      },
      {
        path: 'packages/game/src/core/battle/animation/physical-attack.test.ts',
        sha256: '5a7b47e77b30a10aa9208e753208be8048d32179bb526a62a51213f84c96b62b',
      },
      {
        path: 'packages/game/src/core/battle/animation/physical-attack.ts',
        sha256: 'd4f9066cc45263906c309b92ea905307b05334fd583a3589c29e38b377479f66',
      },
      {
        path: 'packages/game/src/core/battle/animation/summon.test.ts',
        sha256: '2ee117574e2b7075f3efa64eeb94c2e54f174ad2676a9032f65b0b31f13d9a8b',
      },
      {
        path: 'packages/game/src/core/battle/animation/summon.ts',
        sha256: 'e02c51000e4210ee53e6ee4436e7504d25d87d5c7ad5dbbf4836ac26d47225cf',
      },
      {
        path: 'packages/game/src/core/battle/battle-action-wiring.test.ts',
        sha256: 'aefa180f0a525211421f4ea2d05057c4808707387dc2537de464299d256d8a12',
      },
      {
        path: 'packages/game/src/core/battle/battle-anim-driver.ts',
        sha256: 'b847cb5597b4391fe34931e1eda6737ffdd066b7427b3f581094d885a81a2c83',
      },
      {
        path: 'packages/game/src/core/battle/battle-escape.test.ts',
        sha256: '6b19ad9d5c0b18b1fdd1472bd1dc52b21736192fab49d3f33af2f1450250e053',
      },
      {
        path: 'packages/game/src/core/battle/battle-finalization.test.ts',
        sha256: 'be0bb00ea7c9ec1d87d8688756ec70ebb573d746d7a2df5e7f520208ef1a55c0',
      },
      {
        path: 'packages/game/src/core/battle/battle-flow.pal.test.ts',
        sha256: 'be5a20c2dea348c37602eebc6a76607f0e7c3fc78728fbf423c6d2c4f7570ab3',
      },
      {
        path: 'packages/game/src/core/battle/battle-opcode.test-fixtures.ts',
        sha256: 'c202ed6b15eca607d491ad151e482d4bdfffe662de248bddd593a675e1370e10',
      },
      {
        path: 'packages/game/src/core/battle/battle-opcodes.control.test.ts',
        sha256: 'a13f2b4f526b6c802fd519ad79295d3ff2b6fd7c90660b79d382ce484a95a893',
      },
      {
        path: 'packages/game/src/core/battle/battle-opcodes.damage.test.ts',
        sha256: '4c50ce79ee3fc4279b3146b192b24a84851f22d6f5ee823b682f3956db251d5f',
      },
      {
        path: 'packages/game/src/core/battle/battle-opcodes.status.test.ts',
        sha256: '8e88de35aab21e29cfad35b5ab949a4eb50f1bdf00654b2c0773bdf65337c06a',
      },
      {
        path: 'packages/game/src/core/battle/battle-opcodes.summon-slots.test.ts',
        sha256: '0d482bb5ab2dc3021bef4bf1c5ee611181e90ef5c01c57ea9a3f21eae4101075',
      },
      {
        path: 'packages/game/src/core/battle/battle-progression.level-up.test.ts',
        sha256: '84026ae5de12fac973c04a756ffce01cfeb8cde3a01e47f7fae121b398f657d1',
      },
      {
        path: 'packages/game/src/core/battle/battle-round-lifecycle.test.ts',
        sha256: '77385200c586e5f10a87141864d6b2b11d49cd82ec745b311e7c96b0a8552f68',
      },
      {
        path: 'packages/game/src/core/battle/battle-round-order.test.ts',
        sha256: '9e656d6521d39d0fed17fd4d5e2c8381f999876ca2bc0beede5a41aa0d5ca865',
      },
      {
        path: 'packages/game/src/core/battle/battle-round.test-fixtures.ts',
        sha256: 'e3df25a349c313661b894a26bb50a3b74902555717c2cc125428e0a4d45c16e7',
      },
      {
        path: 'packages/game/src/core/battle/battle-settlement.screens.test.ts',
        sha256: 'e5e877095a089cc152b0dda7e3f914c7d37e9e35444b249fe8ddb3940ab79081',
      },
      {
        path: 'packages/game/src/core/battle/battle-start.test-fixtures.ts',
        sha256: '86a71a6f2ad0870209cf0fdf659d3fd5d627deaf621cda095353b29e96e07290',
      },
      {
        path: 'packages/game/src/core/battle/battle-system.lifecycle.test.ts',
        sha256: '1a46f6b6f2936807419e6e66e958fa928be918b44e4304232baefdd99849337a',
      },
      {
        path: 'packages/game/src/core/battle/battle-system.ts',
        sha256: '9e75a0ed990e39229029ed59d9c31eecd748e7bb8a235f5d8f93a63618445593',
      },
      {
        path: 'packages/game/src/core/battle/enemy-ai.ts',
        sha256: '824439736c9ac56e5e661ac53f611699ddc03b4fda6eaa470d9dce3e52142970',
      },
      {
        path: 'packages/game/src/core/battle/magic-object.ts',
        sha256: 'accf84c763a6e3e8ba782994812d0429d4aea3ffc032d530b743cecd2a850c5d',
      },
      {
        path: 'packages/game/src/core/equip-effect.status.test.ts',
        sha256: '411c92786dd0ed8f9d6a1bdc92377bbd0467c10fa84f34ac4a95fd5f45037826',
      },
      {
        path: 'packages/game/src/core/equip-effect.test.ts',
        sha256: '79505fac62dbe6338c669dba6e1c182de4e6054daf1ac0fa63cf73f1a196ef3c',
      },
      {
        path: 'packages/game/src/core/equipment-state.test.ts',
        sha256: '9ed14e93137b227594e5b34db8566f67749bb81a304ad106b08977b183790896',
      },
      {
        path: 'packages/game/src/core/equipment-state.ts',
        sha256: '4a6eff269afe9dd42c71d6ea6cd65fa990f0b8237c0c949cf79b838aab809fcd',
      },
      {
        path: 'packages/game/src/core/event-dialogue-lifecycle.test.ts',
        sha256: 'b9c3b720741cc7d0afe75fa454c5ef8d36629c02048e6e07541bfab1dd200941',
      },
      {
        path: 'packages/game/src/core/event-dialogue-pagination.test.ts',
        sha256: '12eae65d24b97b6e5eb2f983d76a456ecafa5fcc0d1fbc7b5cccbe99462e4a8e',
      },
      {
        path: 'packages/game/src/core/event-rng-scene-restore.test.ts',
        sha256: 'df45f4aa956e449e44c33b8db99550ecf52104de9298d7061a0fc1cbd7257d60',
      },
      {
        path: 'packages/game/src/core/event-scene-fade.test.ts',
        sha256: '97c9a17fc0ec7c9e417ed8a92080279e9f577aefce0b47c089f9d78a3669f464',
      },
      {
        path: 'packages/game/src/core/event-scene-state.test.ts',
        sha256: '022314da1ec66077ed2b9b7d3bf7c21388a0fc938d935e5c7a12e472b345354d',
      },
      {
        path: 'packages/game/src/core/event-script.auto.test.ts',
        sha256: 'a7577134595a882594731f3f749a0dc00140ad4565f1f1bb9ce634ad42acffb5',
      },
      {
        path: 'packages/game/src/core/event-script.battle.test.ts',
        sha256: '8989625d7f824f44d8322024278ff9362f2bafc8e634da9090ff70a9d17b17ec',
      },
      {
        path: 'packages/game/src/core/event-script.lifecycle.test.ts',
        sha256: 'e24bcfdd9a2a58855f6dd771eb7fe155ed8792cc580714d13eb228c585c929b1',
      },
      {
        path: 'packages/game/src/core/event-script.resume.test.ts',
        sha256: '37a0fdea13a98cb952ed971e25802894d5fe0b4ccc4ab1473e64e5b830bd2f83',
      },
      {
        path: 'packages/game/src/core/event-script.wait.test.ts',
        sha256: 'c4537547d0601d8205661e6b9d41612b54583b142aabaa592c163820601d5e9e',
      },
      {
        path: 'packages/game/src/core/inspect/__tests__/readout-fixture.ts',
        sha256: '292860fa9736140a5fcc9f07b2a59e102aefb55714ecea0e72faba446da3e30d',
      },
      {
        path: 'packages/game/src/core/inventory-state.ts',
        sha256: '3a104dc4f754f7a55511c864092a17f5592f655d138773609fe0c878af01f4d2',
      },
      {
        path: 'packages/game/src/core/menu/menu-mode.test.ts',
        sha256: '68b6f771ed4362fbd687c8fc1defa9fd06752816971702a958499b5a808aa3d9',
      },
      {
        path: 'packages/game/src/core/menu/save-slot-menu.flow.test.ts',
        sha256: 'd00298f4a3af8eb88813d6202bb228061f3d5f83cfd8af027d8109f9afb6c327',
      },
      {
        path: 'packages/game/src/core/menu/script-desc.test.ts',
        sha256: 'cdc2ac33b921eb8f453717375cbc2ffd74174f4c414e5def0febc6720a42d778',
      },
      {
        path: 'packages/game/src/core/menu/script-desc.ts',
        sha256: '8425ac43645c7fb8b9d78a9cedc793be18abc04e1674747bfeb7427530736df5',
      },
      {
        path: 'packages/game/src/core/menu/shop-menu.flow.test.ts',
        sha256: '45c6ed4d7312c7838319bffaaf18908563554198905354ced0e6f92557d01a7c',
      },
      {
        path: 'packages/game/src/core/object-script-progress.test.ts',
        sha256: 'e84502946c4d47eeee28aba58234f7bc16407482a7efab72637207e9ffe61ace',
      },
      {
        path: 'packages/game/src/core/object-script-state.ts',
        sha256: '166c96f50691fe04823ee876ec90c231ecbf4c30ccde0304e019f36985b66871',
      },
      {
        path: 'packages/game/src/core/overworld-item-script.test.ts',
        sha256: '661a10c141e4abcddd4f7f03dea427fa4b90bf5f58627381e5083022a5484bb4',
      },
      {
        path: 'packages/game/src/core/player-poison-entry.test.ts',
        sha256: '57f4c987bbddef4c8ae680fd0355cfe9e3e2c256a3c339d7a9a102c0eb51aea7',
      },
      {
        path: 'packages/game/src/core/player-poison-state.test.ts',
        sha256: '20ed890d5a91b8a4e5e681802bad0b82d642a213ae64cd67abe6b7b7248d94fb',
      },
      {
        path: 'packages/game/src/core/scene-supplemental-objects.pal.test.ts',
        sha256: '1506d5c485ed5396c79f8a7490325b71419400dc5bd25a376b90432dfcf2e8c5',
      },
      {
        path: 'packages/game/src/core/scene-supplemental-objects.test.ts',
        sha256: 'ab5eb3f3a14557ae861fd8ff1a14162f3dddc1a564548f82eccc58b4a5b91904',
      },
      {
        path: 'packages/game/src/core/scene-supplemental-objects.ts',
        sha256: '155e2f84ab3c30a5ff475833b89a8492ab86e3331fd8ff045f58ca9737d51620',
      },
      {
        path: 'packages/game/src/core/script-corrections.pal.test.ts',
        sha256: 'eaff460edef96cc4abf5e63f2e4bc24eb5b7fffb2bb2e3a8a78ae1f684097a8a',
      },
      {
        path: 'packages/game/src/core/script-story-corrections.pal.test.ts',
        sha256: '9caa5abc77a3a36e3ae9b16e371ed25271cf986ce09323aeff3167f3ab6bf31c',
      },
      {
        path: 'packages/game/src/core/script-topology-corrections.pal.test.ts',
        sha256: '58c479cec773d53ce304f8f156a22626bf1dfaa993144e0f69f3bcf8ef67585f',
      },
      {
        path: 'packages/game/src/dev/dev-panel.ts',
        sha256: '2171c00361099209656f3e5cd9cae3531d8eebeb455190450e51441d54467caf',
      },
      {
        path: 'packages/game/src/dev/fixtures/battle-fixtures.json',
        sha256: '2688c71ba118bc2e0808a50d5f6fe7e272e22270c9b8e00e09c01680a68a487d',
      },
      {
        path: 'packages/game/src/dev/fixtures/scene-jumps.json',
        sha256: '210981434be425910ec16f8b654d2ff03b809597ec1f2b55d88ddc417ae68dc7',
      },
      {
        path: 'packages/game/src/dev/fixtures/scene-names.json',
        sha256: '7269e962fc4f09f52671f191a26891cc23addcd9acb7e1a2c69c09d1af1e8579',
      },
      {
        path: 'packages/game/src/dev/scene-jumps.pal.test.ts',
        sha256: '40acb5a5830d35c25e74f0c336ea37f46ab6870b094b2792f3ec197c101b2f52',
      },
      {
        path: 'packages/game/src/dev/state-dump.test.ts',
        sha256: '08cf9ebcbe0f0a9e481780bc8ca03b6d13c2f54bed3712e298ce8bb6ebaf3645',
      },
      {
        path: 'packages/game/src/dev/state-dump.ts',
        sha256: '0bfb0b21e25861ceaa82bd6db98f9f6d4548bbb32d26ff69fb37fa8468059fd2',
      },
      {
        path: 'packages/game/src/localization/map-names-en.ts',
        sha256: 'ef57733e5f7158b80024e6c0dd04f2eacfc8378dbd69a72954af45872dcf0f06',
      },
      {
        path: 'packages/game/src/localization/settlement-language.test.ts',
        sha256: '2a6119849b0e4de772b8de3f72707e69bdc28145a116660b9cd2336647239482',
      },
      {
        path: 'packages/game/src/localization/ui-text.test.ts',
        sha256: '833bbf1ac40e0b60a87d687a7c55a0c96050eba8046a719f029b236cb0d6a682',
      },
      {
        path: 'packages/game/src/localization/ui-text.ts',
        sha256: 'ab2b4e1627d27f1ca49acfdf37f3a7c7370faf218a9f24dce7bdfb216a25c964',
      },
      {
        path: 'packages/game/src/present/__tests__/magic-menu-fixtures.ts',
        sha256: 'e9c8251fa4a513ef258203c193f9cad73d5a1120263d0de0baadcec806e2bb67',
      },
      {
        path: 'packages/game/src/present/battle/__tests__/draw-battle-effect.test.ts',
        sha256: '4236afda3402c4c1039a0282d298f3acd1875e86e0928af8425a2a94550cb8ca',
      },
      {
        path: 'packages/game/src/present/battle/__tests__/draw-battle-ui.selection-pixels.test.ts',
        sha256: 'b23990896fb2f347a398f1697cbe9c6ef89f2b1b46ff0bfebe959e03eb1d6d96',
      },
      {
        path: 'packages/game/src/present/dialog-draw.canvas.test.ts',
        sha256: '6eb028124022da56afd625f5bd6bbbde40e2a832e65bab0339572be5c29b1bb6',
      },
      {
        path: 'packages/game/src/present/menu/draw-equip.localization.test.ts',
        sha256: 'fb2daeb86a86ad3a8f5036b36b4bbf39f8cddd7ad284ea9ee86035cdb5a60092',
      },
      {
        path: 'packages/game/src/present/menu/draw-inventory.canvas.test.ts',
        sha256: '78eab09518d631ab6d695b8ea8b2aca2c47c90e141c5deec7a4052f483aa26c2',
      },
      {
        path: 'packages/game/src/present/menu/draw-shop.canvas.test.ts',
        sha256: '5f89fd7e2cee6bd76488ecc556b94134f17fdbf2e7493b07ed9a097a07866142',
      },
      {
        path: 'packages/game/src/present/menu/localized-background.test.ts',
        sha256: 'a56804f8a30f9796e288887c86564787c2d244db2fb8c1d320c3e8496064dd4b',
      },
      {
        path: 'packages/game/src/present/menu/localized-background.ts',
        sha256: '3ac70f1791f9c83b5adea4fc0550e27a824b8e5fb850c7259deedcd22901c2bf',
      },
      {
        path: 'packages/game/src/present/palette-brightness.ts',
        sha256: '7b46d99032de38e900db40987c7a5f852e0b6a6813e9636bcde504c572bcb794',
      },
      {
        path: 'packages/game/src/present/small-font.ts',
        sha256: '126e1059b63a940419fda70b2354697fc95a0938af65b1bd9482894d82e8fec9',
      },
      {
        path: 'packages/game/src/shell/boot-loading.dom.test.ts',
        sha256: 'd8ab8300aa7cdb8bc667874aeadf491b1b42d25abf4c7dd8f49c47f7ba2bed54',
      },
      {
        path: 'packages/game/src/shell/bootstrap-audio.test.ts',
        sha256: '2f12fa3584bd67fe4e5a4c2357b91a1b473ec1d07e89da30e25b901ef7667e2e',
      },
      {
        path: 'packages/game/src/shell/bootstrap.ts',
        sha256: '0359ab376ef4969136baabbdf639cf885baf3c09ad549f5ba1ce1000e432f39e',
      },
      {
        path: 'packages/game/src/shell/ending-player.test.ts',
        sha256: '7383c54fff4ec493ce71091688228325143162dd86ca9e0a4e650249d98f9235',
      },
      {
        path: 'packages/game/src/shell/ending-player.ts',
        sha256: 'ffc5f87bbe021a7eb78f168d4eb872e87501428bd2f6ff3f9e552434d016dd42',
      },
      {
        path: 'packages/game/src/shell/fbp-player.ts',
        sha256: 'af84be834b916e847166fc837d4f9aa0a6968ba9185c6e5ffb2d7f19a9120208',
      },
      {
        path: 'packages/game/src/shell/main-loop.lifecycle.test.ts',
        sha256: '5c2a5959c16acc050c8a8fc90ea3c142f37cfab9e970087ebb94969f6926ed67',
      },
      {
        path: 'packages/game/src/shell/precache-client.test.ts',
        sha256: 'b8e071710e2075d3397b6f29e99ed6b4f2f562e4a36ade5f46d636950270cd30',
      },
      {
        path: 'packages/game/src/shell/precache-ui.test.ts',
        sha256: '51e20fafbf326472266949a75e953fe86cb931bf3d16d1ed374ccaa3a9de6f27',
      },
      {
        path: 'packages/game/src/shell/precache-widget.test.ts',
        sha256: '24992d5e791336af87c3392e38926f755b82243f92fb19424002ef87ea2ac902',
      },
      {
        path: 'packages/game/src/shell/splash-fallback.ts',
        sha256: 'c22b575b836efdbef716e3a5dd457f43e5672129e72b14671c59bcbb72849ffd',
      },
      {
        path: 'packages/game/src/shell/trademark-fallback.test.ts',
        sha256: '5edfedf419b3302e2b093515c89f236e46470b67e9ba799f64bb7035fd40b7c7',
      },
      {
        path: 'packages/game/src/shell/trademark-fallback.ts',
        sha256: '27c2894ea81bd1dc5c3f2389210a4214a5783cdee507b19cf49466ada079d2cb',
      },
      {
        path: 'packages/game/src/tools/tools-panel.english.test.ts',
        sha256: '5d19965ea3cb56f7f6c754b0583cb0867c4a17921cba11659ce537ee899a888b',
      },
      {
        path: 'packages/game/vendor/rix/source-manifest.json',
        sha256: '3f1363a2908f292c63ca66daf376550cfc9eec21488029f9c8138e31f075c523',
      },
      {
        path: 'packages/game/vite.config.ts',
        sha256: 'c6a3fe8ecac55523b4a5dd01e7f2039d87b8d52493961c594486f12e43aae144',
      },
      {
        path: 'packages/game/vitest.config.ts',
        sha256: '3dd92ad4886bc72c88e7a7b2e6bdacc3aaf9e2a24ac72153f3b619ba37feb7d4',
      },
      {
        path: 'packages/pal-extract/src/cli-localization.pal.test.ts',
        sha256: 'fbbc7bd02587a23cdb6044afa0dc400c031cd7d917a6d14fe68cb3a2a6675e88',
      },
      {
        path: 'packages/pal-extract/src/cli-localization.test.ts',
        sha256: '5a22eff6a35023efd64ce0ac65f5a7fef9a0dc1c7a52175f0d583b22dce328f1',
      },
      {
        path: 'packages/pal-extract/src/cli-script-corrections.pal.test.ts',
        sha256: '5e7838e939f92c706c55f37e7082757b4f456324cade1b893e0ab302cbb9dfaf',
      },
      {
        path: 'packages/pal-extract/src/events/script-corrections.pal.test.ts',
        sha256: '9ac61b1d705a889ecadb1a16554bf7c4962e289173f0ec74ca185b70d00571df',
      },
      {
        path: 'packages/pal-extract/src/events/script-corrections.test.ts',
        sha256: 'bdbd9e1ee70f3e65028e23b2b59b95618c62e890b384b2ba77ccd4940c54caed',
      },
      {
        path: 'packages/pal-extract/src/events/script-corrections.ts',
        sha256: '05e3cb0844eb8cd24b5f7d64c2b5ca30ab9aef3fe36ecf5a1913b31b5fc4593d',
      },
      {
        path: 'packages/pal-extract/src/events/win-script-corrections.json',
        sha256: '323331dff539ba2fa4dcb6c0aeaa6e834987b3d10699bf39a12b9cd5e05017cd',
      },
      {
        path: 'packages/pal-extract/src/io/slf.test.ts',
        sha256: 'a03264080e9b67bb759f0e445a5e717348fd0a1f634bd7c01ca198df03be0818',
      },
      {
        path: 'packages/pal-extract/src/io/slf.ts',
        sha256: '485d53265abddc3619a325d1a8543e3f0b5b6027c062dbc0a6cdf3831d3842c2',
      },
      {
        path: 'packages/pal-extract/src/localization/build-language-pack.test.ts',
        sha256: '75ac8ebdf7464c43fde8c504caba137cf5494f21f66dd447a0a93c0e44b93e96',
      },
      {
        path: 'packages/pal-extract/src/localization/build-language-pack.ts',
        sha256: 'e55266cd6fcde40b777184118a271ec58adb430d98082e92753bac513410eb88',
      },
      {
        path: 'packages/pal-extract/src/localization/english-message-revisions.json',
        sha256: '56c8b451e2aa63a4fec581cf336363e180d356e128083334a07c5f7ce28e3aeb',
      },
      {
        path: 'packages/pal-extract/src/localization/english-revisions.ts',
        sha256: '8a88ef573de1c96d1f3f0e766890474dfb63ad6d71304a51bb528130f7b2cad6',
      },
      {
        path: 'packages/pal-extract/src/localization/english-word-revisions.json',
        sha256: '5890ffcc042561f44125c25291e909bb7037083420b565b9bf3209a8b0a584c8',
      },
      {
        path: 'packages/pal-extract/src/resources/scene-supplemental.test.ts',
        sha256: 'b01ec8ace3707d39ecd47650c0f7a6ff1e1d715503de5e32b173f822ee528dad',
      },
      {
        path: 'pnpm-lock.yaml',
        sha256: '3e9c669950c68c0f996a7007fdd198270a079630e277b1e6de575ec1d738da65',
      },
      {
        path: 'scripts/coverage/config.mjs',
        sha256: 'c1d178414601d769f8bb67497862aa2843919bf68065eefe43a08f165ad9f3e0',
      },
    ],
    packages: {
      game: {
        before: {
          statements: {
            covered: 15526,
            total: 17185,
          },
          branches: {
            covered: 9954,
            total: 12268,
          },
          functions: {
            covered: 1890,
            total: 2170,
          },
          lines: {
            covered: 13851,
            total: 15075,
          },
        },
        after: {
          statements: {
            covered: 15526,
            total: 17185,
          },
          branches: {
            covered: 9961,
            total: 12278,
          },
          functions: {
            covered: 1890,
            total: 2170,
          },
          lines: {
            covered: 13851,
            total: 15075,
          },
        },
      },
    },
  },
  {
    id: 'language-test-ownership-20261101',
    authority:
      'User2026-11-01 authorizes responsibility-based pending-module quality work, reusable fixtures and standing exact baseline adjustment for justified restructuring. All seven product executable ASTs unchanged. New language.test-fixtures.ts alone adds10/12 statements,3/5 branches,2/2 functions,8/10 lines under unchanged selection. Rebase only game statement/branch/line floors; function floor and all six other packages unchanged. No ignored source, weakened test or runner/predicate change.',
    evidence: 'docs/tasks/evidence/QUALITY-GAME-LOCALIZATION-1/coverage-recount.json',
    baselineSha256: '008796b4ad32174df536cdcac9f868018e2c8b05c5cf4bd082969fb2e8c07977',
    sources: [
      {
        path: 'packages/shared/src/localization.ts',
        sha256: '70560f236b3fdc2162b6f843e237f577cf81350c50b9ada26d8a68bc9fc307a1',
      },
      {
        path: 'packages/game/src/assets/language-pack.ts',
        sha256: '90823c2c79881f5783c04d2bd070d1f6837a43685814ea6b6123a927b342fca4',
      },
      {
        path: 'packages/game/src/localization/language.ts',
        sha256: '797951a38e183da545893402316581d6372b962d2091a433cb38d2f11ebc5853',
      },
      {
        path: 'packages/game/src/localization/layout.ts',
        sha256: '4cc6b0ca5041452fa4f192325129ffc88a8609dd4980a7c08f7de085aa60c0eb',
      },
      {
        path: 'packages/game/src/localization/static-shell.ts',
        sha256: 'f1ce70512971b2f042a6630136193c13324ba590baee16c68da5b886283a34f5',
      },
      {
        path: 'packages/game/src/localization/messages.ts',
        sha256: '4b45a14ce88e46221510a5f36fa2be8b4257e8a34ea08f8ef54515ea0a312035',
      },
      {
        path: 'packages/game/src/present/menu/draw-description.ts',
        sha256: '4d06005cabcd67c300540c62898453022fcaafacd00256a99bdb6a6f055fb485',
      },
      {
        path: 'packages/game/src/assets/language-pack.test.ts',
        sha256: 'd8097a8e21204fd3d60f306d09373c3a6bf5adc46aa7e0aa6bf8411baf5e4a28',
      },
      {
        path: 'packages/game/src/localization/language.test.ts',
        sha256: 'b31055140c11ca9c4c31eeeee62cc34dccda108e8e56b785b059b1e4278bf902',
      },
      {
        path: 'packages/game/src/localization/messages.test.ts',
        sha256: 'af746d9dac5ec1eaaf2ec209ac287c5791a45857159a6792da621007af5cfde7',
      },
      {
        path: 'packages/game/src/localization/dialog-playback.test.ts',
        sha256: 'c4d74ac10e90b831cdb2a0db7610743a0053d1b0280d9a41c921c8fc47656d3e',
      },
      {
        path: 'packages/game/src/localization/dialog-wrap.test.ts',
        sha256: '9db01d4c3617c4ec19734473e4a58b2588f2f5a28eef0565a8e41cf964b756d5',
      },
      {
        path: 'packages/game/src/localization/layout.test.ts',
        sha256: 'e9aa232f0dce57eeb413c986425f3d95152124ceaa9885b5c967095abbd6d8be',
      },
      {
        path: 'packages/game/src/localization/static-shell.test.ts',
        sha256: 'b92638e8abd5d22d766c968ddcfd9aec1bc30de813b812fa85c14352199cb656',
      },
      {
        path: 'packages/game/src/present/menu/draw-description.test.ts',
        sha256: '1cef158e914aeb9084874d315ddfb00c1dfb21eac7f4f38d25be190e0c130429',
      },
      {
        path: 'packages/game/src/present/menu/draw-equip.localization.test.ts',
        sha256: 'd65596ba9ee30424e76a08640d4340ece6237dc3d5595a1220c7c6c94fe5cecd',
      },
      {
        path: 'packages/game/src/core/battle/battle-steal-localization.test.ts',
        sha256: '3c5c74f9a0dd305718bbd6d8d63becdd5cd5e1bc3edbf5b8bf42ffc322f13001',
      },
      {
        path: 'packages/game/src/analytics/analytics-consent-ui.localization.test.ts',
        sha256: '10a7d0db808ee9d41978e5b563c7c4b0803c3e8d33ba80e944f6192402fcba21',
      },
      {
        path: 'packages/game/src/core/word-lookup.test.ts',
        sha256: '70bb019a54faeb3f7877625720af88884f89dd4fe3b41cb14ad67472f754c297',
      },
      {
        path: 'packages/game/src/tools/map-names.test.ts',
        sha256: '0de52836a80703235203f37fc3a3e713f75ab07d0811e7a4ddced631cad0ed0a',
      },
      {
        path: 'packages/game/src/localization/language.test-fixtures.ts',
        sha256: '20e25a22279b06b6be0bf30062d62e00781169830dc59796de99af8fb671e1f8',
      },
    ],
    packages: {
      game: {
        before: {
          statements: {
            covered: 15516,
            total: 17173,
          },
          branches: {
            covered: 9951,
            total: 12263,
          },
          functions: {
            covered: 1888,
            total: 2168,
          },
          lines: {
            covered: 13843,
            total: 15065,
          },
        },
        after: {
          statements: {
            covered: 15526,
            total: 17185,
          },
          branches: {
            covered: 9954,
            total: 12268,
          },
          functions: {
            covered: 1888,
            total: 2168,
          },
          lines: {
            covered: 13851,
            total: 15075,
          },
        },
      },
    },
  },
  {
    id: 'responsibility-test-organization-20261031',
    authority:
      'User2026-10-29/31 authorizes responsibility-based restructuring, precise deduplication, approved migration/input repairs and justified exact baseline adjustments instead of restoring dead code or adding weak tests. One official20199-test collection:10 per-source metric deltas are fully attributed. Recount only game statements to15493/17150 and branch denominator12233->12248 while retaining old9927 covered floor; the actual10 covered-branch gain remains for ratcheting. New/shared fixtures and approved own-key guard add finite denominator; dead magic arguments remove two statements. Existing selection counts these fixture modules; no new exclusion. All other game floors and all six other package floors are unchanged, including migration whose ratio improves after authorized removals/guards. Eleven exact file-count snapshots primarily represent responsibility transfers, not blanket case retirement. First draft over-rebased improved migration floors and was correctly rejected before writing baseline; this revision narrows adjustment to the two necessary game floors. Runner/comparator/predicate/selection and zero-diagnostic rules unchanged.',
    evidence: 'docs/tasks/evidence/QUALITY-PENDING-100-3/coverage-recount.json',
    baselineSha256: '1e33ba8339591862422fdb61a98918d97feff4befa9af9432bde06cc7fc5f44b',
    sources: [
      {
        path: 'packages/game/src/__tests__/asset-fetch-fixture.ts',
        sha256: 'ff84eca6c30fea07e3b00828b2c4be96716751e7509f1531eb88d9625d6e504a',
      },
      {
        path: 'packages/game/src/__tests__/asset-load-scenario.ts',
        sha256: '5f934ec14f37768b9418ed5a693084e644d279257b5abf99cbdad595424b259d',
      },
      {
        path: 'packages/game/src/__tests__/battle-fixture.test.ts',
        sha256: 'e43a978b2749005659947a28a5ab67af6c979f7efb9b0809a63e5f787de432e4',
      },
      {
        path: 'packages/game/src/__tests__/battle-fixture.ts',
        sha256: 'a206ad63f9f8f4302380b5996a5c2f96715e9b598e4b4a41b9501f40d446a32c',
      },
      {
        path: 'packages/game/src/__tests__/battle-records.ts',
        sha256: 'e06702ce034d7b7b7680b649d2c6d11d948acd6daa9aeac0ad20478c62afc575',
      },
      {
        path: 'packages/game/src/__tests__/coverage85-glm-game/harness.ts',
        sha256: 'f8bb20fe42370423e506b4ef9ad1aa634fe3ca6ac8f547f2b85e2170d8071e5c',
      },
      {
        path: 'packages/game/src/__tests__/menu-clock-fixture.ts',
        sha256: '3369307f1425eeb83b3af39613ecddb8142df5fbf552fb8253d4151e74fadce5',
      },
      {
        path: 'packages/game/src/__tests__/menu-text-fixture.ts',
        sha256: '97b96d85209f644ada8e23f7bdaa3afeb930bc732f3592115e24a6748b017250',
      },
      {
        path: 'packages/game/src/__tests__/png-atlas.ts',
        sha256: '33aae796cd3b4cbeea4430f6a43d91025f4939b5eff47466f9b752e72b42eef6',
      },
      {
        path: 'packages/game/src/__tests__/precache-client-host.ts',
        sha256: 'a361c21347341c0baa9fe41c4998875309bf49b933a0e7b63d1b7e48a2146dfa',
      },
      {
        path: 'packages/game/src/__tests__/precache-ui-host.ts',
        sha256: '0bdc991cdfd963230ab4b8c103517e1469e2919d58fa1e10eb1eebb6042b2104',
      },
      {
        path: 'packages/game/src/__tests__/rgba-png.ts',
        sha256: '2d560bc0abf7a40698e3aa532b54580492eab080abf60f389bfd8c00a65aa00a',
      },
      {
        path: 'packages/game/src/__tests__/scene-cache-fixtures.ts',
        sha256: '4314b401bb67f4848e4de804527741829c92b1abc1dfd336634c8a6e851fe37d',
      },
      {
        path: 'packages/game/src/__tests__/scripted-rng.test.ts',
        sha256: 'a15ac450c9fe45fee8357e6b29aca300878360b94ad92de9c8aeb44c6d745386',
      },
      {
        path: 'packages/game/src/__tests__/scripted-rng.ts',
        sha256: 'a6938391f6d3169d3c62ffb0e93b9b6877eb1d9ae483157a3393689d48c3eb47',
      },
      {
        path: 'packages/game/src/assets/dialog-assets.lifecycle.test.ts',
        sha256: 'c6dd984971c01194e4cc0b9b1e7faca9f78794e622cf36358493b53a4d9cf7f1',
      },
      {
        path: 'packages/game/src/assets/dialog-assets.loading.test.ts',
        sha256: '41de5d8dc74c3e6dbbf1db4c55dedfe8d246cfd7644efacb38d8b30d3e68ca46',
      },
      {
        path: 'packages/game/src/assets/fetch-palette.test.ts',
        sha256: '3776b8675b6e58baeb4290b3c9a21596930558bb1d04ce60c02e095e69d88213',
      },
      {
        path: 'packages/game/src/assets/load-all-ui-frame-identity.test.ts',
        sha256: 'd0623dc9fcaa0bde0fb905fcf4eca1b4016c745bc07ab887ae367ce128568312',
      },
      {
        path: 'packages/game/src/assets/load-all.assembly.test.ts',
        sha256: '558eeb2568ef04db749925bbbda58faed1f67598eacd2f19309ae22125d9dffa',
      },
      {
        path: 'packages/game/src/assets/load-all.boundaries.test.ts',
        sha256: '5cafb9da014b2bb4deccad3044651414255a56662c91836ddb5b45112fc6b287',
      },
      {
        path: 'packages/game/src/assets/load-all.optional-assets.test.ts',
        sha256: '6a0fd1f45afe5d870c0b75dac1f2830b0cd3c25cbd5c052fc7ea7f4ebf038b1c',
      },
      {
        path: 'packages/game/src/assets/png.test.ts',
        sha256: 'c72d07bebed3a482cf89bb82773b146821e12076758c61211fc6ad4fd448ae66',
      },
      {
        path: 'packages/game/src/assets/rle-decode.test.ts',
        sha256: '4af965a3d3ca5227a5d791a6e59b21bb9bbbaf0b7e560ad820ff2d35eed653e3',
      },
      {
        path: 'packages/game/src/assets/scene-cache.callbacks.test.ts',
        sha256: '18d62c017b96c59a369d06a92f69c7e8635fd009e16a05123bf9f61d2166e967',
      },
      {
        path: 'packages/game/src/assets/scene-cache.eviction.test.ts',
        sha256: '5ca1c46fb150689aec32a4a31e7441afc991da9244542adf6bbe0a4cde3ae511',
      },
      {
        path: 'packages/game/src/assets/scene-cache.lifecycle.test.ts',
        sha256: '881c955daef73112a380d627746532dd3127e0d3d4135922aa4ce40c656b8b9a',
      },
      {
        path: 'packages/game/src/assets/tileset-blob.fetch.test.ts',
        sha256: '2c0de4aea8617bb4beba8ac92600107dd947935d5e1d58777252dd3762a3b0ca',
      },
      {
        path: 'packages/game/src/assets/tileset-blob.frames.test.ts',
        sha256: '3631bf76b46d0d510532eadc71957476d9de947ae7a8a374c3b2309a648b4cff',
      },
      {
        path: 'packages/game/src/assets/tileset-blob.gzip.test.ts',
        sha256: '9a18af6808bd140734f9e2db3cbfeb76a52f5321f6818649e815f7ee8f812d55',
      },
      {
        path: 'packages/game/src/core/battle/__tests__/attack-mate.test.ts',
        sha256: '41322fd42285e28b8c93825df11c4bacde847369fd3e068ee1f6555698552749',
      },
      {
        path: 'packages/game/src/core/battle/__tests__/battle-levelup.test.ts',
        sha256: 'b0d7f5fd7565f21666b9e1e90c27b4d9a9ea9462fb15ab04bb69ccf33485612b',
      },
      {
        path: 'packages/game/src/core/battle/__tests__/battle-opcodes.test.ts',
        sha256: 'cee51dbfdeb665e6378a5eb9b2682c4071bb288956af82403bece9ad64d3fb7d',
      },
      {
        path: 'packages/game/src/core/battle/__tests__/battle-state.test.ts',
        sha256: '08f0cc3e0f581e2ec688a9386dd5dbd2c7cf7c8e813623f2369fd00c8f62c9fb',
      },
      {
        path: 'packages/game/src/core/battle/__tests__/magic-damage.test.ts',
        sha256: 'a3e86e4dd730a83b3b5d6cae36197821ca8f194efb2a4f4ba353a446cdcfebf1',
      },
      {
        path: 'packages/game/src/core/battle/__tests__/magic-numeric-assignment.test.ts',
        sha256: 'a31d48fe788c85adf524784d66d7f88c6ab7f092ffc2e738f18faaa734d890d1',
      },
      {
        path: 'packages/game/src/core/battle/__tests__/magic-parity.test.ts',
        sha256: '9ed8c47fa6411daa70486c8818a26ed67256f133ce92a6bd6c71ba729442e9a6',
      },
      {
        path: 'packages/game/src/core/battle/__tests__/object-script-progress.test.ts',
        sha256: '0ec25613899eec637e5a020c71975f718eb34cf71e8eb9552f1845abd71230c2',
      },
      {
        path: 'packages/game/src/core/battle/__tests__/status.test.ts',
        sha256: '1ccb13259e04b0d5032534c29532fc893587c2563daa698f16e9e9b620037b15',
      },
      {
        path: 'packages/game/src/core/battle/__tests__/turn-queue-parity.test.ts',
        sha256: 'fd934eefee0494c1ac5ecf1fe20f1d973ad069ebbc1d12c3bd19e938f19ec335',
      },
      {
        path: 'packages/game/src/core/battle/actions/attack-effects.test.ts',
        sha256: 'bd79409573b930e49980e75f835cc757060960c7b9b9c45ac0c32de2d35c3e48',
      },
      {
        path: 'packages/game/src/core/battle/actions/coop-magic.glm-next-wave.test.ts',
        sha256: '9a2313e98c10700b64789636262043fb79f48663434a988bc6fab4b705c78a78',
      },
      {
        path: 'packages/game/src/core/battle/actions/item-poison-boundary.test.ts',
        sha256: '9362e5a3a4a1ad9d89865276804722160712b6f2e6519a5999e00bd9b525120e',
      },
      {
        path: 'packages/game/src/core/battle/actions/magic.glm-next-wave.test.ts',
        sha256: '3506f3b620e4abe12287a68ddf459cd07e528b2d767dc820d1455ad3ef8a85a0',
      },
      {
        path: 'packages/game/src/core/battle/battle-dialog.script.test.ts',
        sha256: '71dc7b00e3a642f3d297858956046630e8f7b5affb27656b69e0b2e792f169e0',
      },
      {
        path: 'packages/game/src/core/battle/battle-lifecycle.test-fixtures.ts',
        sha256: 'c0e36172655ee59615290cd210a06956f26e0bae9e5f78691a7ca4e20da08a76',
      },
      {
        path: 'packages/game/src/core/battle/battle-opcodes.cov85.test.ts',
        sha256: '1973920570f28749d1e12bae5aef0288a6cef5c093f8056c3651c7bf458c2521',
      },
      {
        path: 'packages/game/src/core/battle/battle-opcodes.summon-slots.test.ts',
        sha256: '3ce311b32156a789862937827bdd9f2eba6ac0c180eb2c90bc55cbafc5175fa5',
      },
      {
        path: 'packages/game/src/core/battle/battle-progression.hidden-exp.test.ts',
        sha256: '1688e439a8f7fe465f6bfa8d86511d6b1911486a328e28d590b502f9a39fdc70',
      },
      {
        path: 'packages/game/src/core/battle/battle-settlement.screens.test.ts',
        sha256: '8980d4aaa57417f060ecaeb0c5f3d22dfab190b2d809213fd68c3baa286cd32c',
      },
      {
        path: 'packages/game/src/core/battle/battle-settlement.scripts.test.ts',
        sha256: '89061cc2ec89962aa9979a8a215ea66440d8c2684e9a9930e42ada2c94686456',
      },
      {
        path: 'packages/game/src/core/battle/battle-settlement.test-fixtures.ts',
        sha256: '659ac474aa8dccc3c2f130a86444e81de21b3163d5f579f06067d06d052a7fef',
      },
      {
        path: 'packages/game/src/core/battle/battle-system.cov85.test.ts',
        sha256: '2535058ab864e0f3ede02d384d9e01aecab9028793a51326e96a4f8277675b22',
      },
      {
        path: 'packages/game/src/core/battle/battle-system.script-boundaries.test.ts',
        sha256: '911c0b82ff995b9b6ee138da80a15733736f4faba3a716b10870830179c8ec8e',
      },
      {
        path: 'packages/game/src/core/cross-module-boundaries.test.ts',
        sha256: 'a9c102b84743f778f82a35e155b5eb2b787f4cdd8fb821238d8bea7a5a570622',
      },
      {
        path: 'packages/game/src/core/event-opcode-player.cov85.test.ts',
        sha256: 'c76b60c9e44575586fa313ae98fa018e27f33b0b7612734abbb19e431773a901',
      },
      {
        path: 'packages/game/src/core/event-opcode-player.state-transitions.test.ts',
        sha256: '5268d4622ea6771b29d458a7a2bbf854e75bf04e5366658a1e57203e3ad8459b',
      },
      {
        path: 'packages/game/src/core/event-opcode-player.test-fixtures.ts',
        sha256: '6555d6ce7f6737b3eac355ae211b9d6ffec5e77ee3fcaf18e3f4ca73e1af21ea',
      },
      {
        path: 'packages/game/src/core/event-opcodes.cov85.test.ts',
        sha256: '77921c7c660aa1fd4c1254ae798c99df2dbe74ac096230b1a533f1ce99da15f7',
      },
      {
        path: 'packages/game/src/core/event-system.glm-event-contracts.test.ts',
        sha256: '61798186460528146afd938f94df33c76baff7d7b7c082e602a6f4e9ec9cf083',
      },
      {
        path: 'packages/game/src/core/event-system.map-change.test.ts',
        sha256: '1d22c39edb1744da89e4da3e27b4cbcba3c1b48a8bc9c2a5901e049dc46681f6',
      },
      {
        path: 'packages/game/src/core/event-system.object-layer.test.ts',
        sha256: '15ba81c7fbca2b044e38d5f027d65fb7908f4a96734f80efe143a21eda7bdd6f',
      },
      {
        path: 'packages/game/src/core/game-state.sprites.test.ts',
        sha256: 'd329359ee35ebbe75fb090535b0a4f593d57b3b94f0c82a3b52273771aae8642',
      },
      {
        path: 'packages/game/src/core/game-state.test.ts',
        sha256: '873b1b3aa52836b1bf8c38fc8a8bff8d4a097f26155f3b9342a4bae3177830c3',
      },
      {
        path: 'packages/game/src/core/inspect/__tests__/readout-fixture.ts',
        sha256: 'b1e027a62f78138d89c78a7c456162f58d774565987e4c33f7734d7c97f25053',
      },
      {
        path: 'packages/game/src/core/inspect/battle-inspect.enemy.test.ts',
        sha256: '0bc10b83e7fb13d556cfa76e316adc557546f2da4e293291e45f8eb0f917196b',
      },
      {
        path: 'packages/game/src/core/inspect/battle-inspect.field.test.ts',
        sha256: '058d15e51438848047e740bdf9bb4373e4844de5711ab5abf7e7319b6576bcfc',
      },
      {
        path: 'packages/game/src/core/inspect/battle-inspect.ownership.test.ts',
        sha256: '8db8ddbc104b34668241ac879e84a5ffe940596b3a003f4fc53b167015f160e5',
      },
      {
        path: 'packages/game/src/core/inspect/battle-inspect.party.test.ts',
        sha256: 'f743ed696c5f776ae3a91c11286e01536e414eb78d282193dd689638567b5856',
      },
      {
        path: 'packages/game/src/core/menu/__tests__/inventory-fixture.ts',
        sha256: 'f15703ad4128d029d190bf7dbb21a5a63d70494af1e5f1f94789357baf85fd3c',
      },
      {
        path: 'packages/game/src/core/menu/__tests__/magic-menu-catalog.ts',
        sha256: '80262794f8523ccc6f514ad8d10c681adbbb6f2c6882b2326639a1739d4a2844',
      },
      {
        path: 'packages/game/src/core/menu/__tests__/magic-menu-scenario.ts',
        sha256: 'c6ec8ddfa0526096309bb57ffa200c4bc3596c630ea5456ea7ba4578832a29c4',
      },
      {
        path: 'packages/game/src/core/menu/__tests__/magic-script-fixture.ts',
        sha256: 'e7901de36b827f686720b667559a851493ea2b823fdc03a2ca64bb197595f17c',
      },
      {
        path: 'packages/game/src/core/menu/__tests__/trading-fixture.ts',
        sha256: '47715c76d7401d4105ec205391d4680b7c13ae0546497a79e15b2465b4f3c131',
      },
      {
        path: 'packages/game/src/core/menu/equip-menu.test.ts',
        sha256: 'ceff3573558f0f65a8d9749f6442bb810e42041f2b5a8d68f6dfe348c0c85237',
      },
      {
        path: 'packages/game/src/core/menu/equip-menu.ts',
        sha256: '78ab856edb7b1ed15f5c536d4d702580b14feb81b883bf7ec68ef918072bd5f5',
      },
      {
        path: 'packages/game/src/core/menu/in-game-magic-menu.casters.test.ts',
        sha256: '06a75045b96d3ce34df1f94ad7586fd6d7df46c4c5a4c29644d545d9ba4862ac',
      },
      {
        path: 'packages/game/src/core/menu/in-game-magic-menu.lifecycle.test.ts',
        sha256: '841bddd3aee6891ec3ae8e3f8ac98c7ce7814703ec4204a099738204de6fc4cb',
      },
      {
        path: 'packages/game/src/core/menu/in-game-magic-menu.navigation.test.ts',
        sha256: '68a4af79505df6029d16e4928aea6cf18039f6f24815320ab6f6b52698ae2ce7',
      },
      {
        path: 'packages/game/src/core/menu/in-game-magic-menu.requests.test.ts',
        sha256: '89de252cf61cc2b9c09d96e854d8158a53b46207a4c9717b12185b5c9ccce16f',
      },
      {
        path: 'packages/game/src/core/menu/in-game-magic-menu.ts',
        sha256: '5f5409e405f2121c6f02acf705df7480e96aedd733c0f8c95d734e2ed4514ad5',
      },
      {
        path: 'packages/game/src/core/menu/in-game-menu.test.ts',
        sha256: '72f81daadc1071b55cbe19839fc53839b56a796f6170bfecee2d37e2efd68e23',
      },
      {
        path: 'packages/game/src/core/menu/inventory-action-menu.test.ts',
        sha256: '8b6f76f95fe052eff989bdd17817d9019de69eb1d31749eb902162cf5ef5723f',
      },
      {
        path: 'packages/game/src/core/menu/inventory-menu.navigation.test.ts',
        sha256: '3d5725832bf8f40823a44ed23463d7bef10acd3d9ec522323ed89a7f0847530a',
      },
      {
        path: 'packages/game/src/core/menu/inventory-menu.rules.test.ts',
        sha256: '43947648a9bfb918acf921f4604c8925df0db4e0759b9d94c08e5b7d0b405c19',
      },
      {
        path: 'packages/game/src/core/menu/inventory-menu.target.test.ts',
        sha256: '8e4393e6cb7275daf3d138af11635a261dcce984ec78a5ed40ee59184ad77e34',
      },
      {
        path: 'packages/game/src/core/menu/inventory-menu.test.ts',
        sha256: 'c3e79347951efb08c9661d84f09abd6741709b5c9a0816abef09805032f32b70',
      },
      {
        path: 'packages/game/src/core/menu/inventory-menu.ts',
        sha256: '4001b9ec49c06c67a554ea5b3fa4e0260083d5eb34f2d453e176aa1b0b07fb1f',
      },
      {
        path: 'packages/game/src/core/menu/item-select.test.ts',
        sha256: '05b2037277fbfba8a74500ce0517c1b1e1fdb35c90c671288c9e61be4aaf756a',
      },
      {
        path: 'packages/game/src/core/menu/magic-script.control.test.ts',
        sha256: '1ac77893485d67518de8010f9ffd994ec0fdc02c65e34b0dc3d4f3f763bfb34a',
      },
      {
        path: 'packages/game/src/core/menu/magic-script.test.ts',
        sha256: '62cb16ed0f10305f9b809bb5970dd60b5e8d9ec6cc61cd5885dfe6bf03d6a570',
      },
      {
        path: 'packages/game/src/core/menu/magic-script.ts',
        sha256: 'af2cbcd4e13bb8315a7ce23f34af46a773015fda68c06391cd31de2c7eac8c4d',
      },
      {
        path: 'packages/game/src/core/menu/magic-script.vitals.test.ts',
        sha256: 'd1c5d179f13f64c4a18a9656a2569b1f4cebd2126a2c705aa8644a7d9b9933bd',
      },
      {
        path: 'packages/game/src/core/menu/magic-select.test.ts',
        sha256: '201c6849702a5acd436a9d45a930ccb23e9d89eac00a6f626a94e6794b5155bc',
      },
      {
        path: 'packages/game/src/core/menu/magic-select.ts',
        sha256: 'bdf4336d4858245ec71283d20d0524845b210d898dd5a1ce3f04343b7eb32545',
      },
      {
        path: 'packages/game/src/core/menu/menu-driver.cov85.test.ts',
        sha256: '1d245e33205ccef8f15c87b29a8d56b5549471e430f3eacff75254c18cad688d',
      },
      {
        path: 'packages/game/src/core/menu/menu-driver.test.ts',
        sha256: '81695c8dc3d1176e74407b81c141728ff68183c6353dee7c6284282baac14f76',
      },
      {
        path: 'packages/game/src/core/menu/menu-driver.ts',
        sha256: '9aa46527f424b15f03e2ca78b302885a70d4ee2b18462261c9a0cce03da3269c',
      },
      {
        path: 'packages/game/src/core/menu/opening-menu.test.ts',
        sha256: '08100f04c49888db72a5d1a42a60777c414c6c39251b9b5374a0bb9764aff439',
      },
      {
        path: 'packages/game/src/core/menu/primitives.test.ts',
        sha256: '73a0fb3e328aa7de7ead1e9f60f9fbad5b287b72b4d5fb71e32f3b06d17f1d9d',
      },
      {
        path: 'packages/game/src/core/menu/save-slot-menu.metadata.test.ts',
        sha256: '0de5883301f4a4fd6146b827d801721e244bb13ff22db939cb599be03e962351',
      },
      {
        path: 'packages/game/src/core/menu/save-slot-menu.test.ts',
        sha256: 'fff1072bc467edc6c95c089e00d640ed0ed123d80eadf3134ca1ca5ee49397be',
      },
      {
        path: 'packages/game/src/core/menu/sell-menu.test.ts',
        sha256: '2f3b5ed96152d81adabe94ce739a012b04f0e8d83fbd2f6a1bb9d83f485fe03e',
      },
      {
        path: 'packages/game/src/core/menu/sell-menu.ts',
        sha256: '3467c4dc6ab5608dd62f3fb8797529b7ddd38a8055a3cff4815832db379eee6f',
      },
      {
        path: 'packages/game/src/core/menu/shop-menu.flow.test.ts',
        sha256: '18c9d0e4c7565bf4873fbcebaee31c38a6415134c23df2167892f01ab9e7ea27',
      },
      {
        path: 'packages/game/src/core/menu/shop-menu.test.ts',
        sha256: '730b0a77877ea48c85093984f9e39df3696c43c1a91f5f018c43882e7e407bd7',
      },
      {
        path: 'packages/game/src/core/menu/shop-menu.ts',
        sha256: '76f0e8d3eee8e16915cd9871d882b25de8faf6f5d7d0e7039529ae2293ad4780',
      },
      {
        path: 'packages/game/src/core/object-script-progress.test.ts',
        sha256: 'ba1edf13a583eb43178ce01eec847cfc0bbacf869fb98e873541e3f9ebee207d',
      },
      {
        path: 'packages/game/src/core/scene-system.test.ts',
        sha256: '809da377c3b49295f718bd6b6bc72542710b158d08eb305464632dd94c7367c1',
      },
      {
        path: 'packages/game/src/dev/dev-panel-party-lifecycle.test.ts',
        sha256: '58aaae796a0ce6e078a55f946e54ed49294391bb9d5bb41a2e70549c70126bbf',
      },
      {
        path: 'packages/game/src/dev/dev-panel-picker-lifecycle.test.ts',
        sha256: '373d9e32a09ae2c1490389d017bd8282581344f3500f2f5f375e680504ef7cd2',
      },
      {
        path: 'packages/game/src/dev/dev-panel.hotkeys.test.ts',
        sha256: 'd619223cde59dba51609b7501546c4e882f04ff9fc330393a8fc9052e7e92724',
      },
      {
        path: 'packages/game/src/dev/dev-panel.pure.test.ts',
        sha256: 'ea76f484d117bc40a22e1e109ff51bab6ca40bda0056f09a8a8632a772899fa3',
      },
      {
        path: 'packages/game/src/localization/messages.test.ts',
        sha256: '50fbf49a3d9dce585f277b2694f64cc56a350d3a6486a74f883f57101b636139',
      },
      {
        path: 'packages/game/src/localization/presentation.test.ts',
        sha256: '0bb7c9fcaf9ebb25c0e3fe94a431993a8131fd0c7d31dd06e1d6ffc7426e488e',
      },
      {
        path: 'packages/game/src/present/__tests__/battle-render-fixtures.ts',
        sha256: 'f9aabbe8c147ac9fd2bb846c17dc1485c85839e306c0a8db7bd2b918e064403e',
      },
      {
        path: 'packages/game/src/present/__tests__/composition-colors.ts',
        sha256: '2c4c5f759531520fa7734d195f72dfc45114bab0e4dee6feb0da3a20146258bf',
      },
      {
        path: 'packages/game/src/present/__tests__/dialog-state-fixtures.ts',
        sha256: '884531244c2ef67f6df959c99a0eeee76d3c9814e9f4feee26763164d5e6beb2',
      },
      {
        path: 'packages/game/src/present/__tests__/glyph-fixtures.ts',
        sha256: '226f7b472f8c065034db07c1f308ba5b5cc03a5f6d31b6f624f9cef27b701e2f',
      },
      {
        path: 'packages/game/src/present/__tests__/magic-menu-fixtures.ts',
        sha256: 'b82d37d28172c62d4fa43517e7bfdc88a1e4ccc3d1ff88b968439d4c03b9d305',
      },
      {
        path: 'packages/game/src/present/__tests__/menu-state-fixtures.ts',
        sha256: '0ce7df25cce554b54c080659494116c76908a531dd289359a32f4323fbabce7f',
      },
      {
        path: 'packages/game/src/present/__tests__/menu-ui-fixtures.ts',
        sha256: '0a5af0e46bd20ebe7ca655b9b75e0d63e4b7cc5321928cf83a5acbdaa71cd331',
      },
      {
        path: 'packages/game/src/present/__tests__/raster-fixtures.ts',
        sha256: '982d0ab4a7a73bd1d432554562ff9f628d097098be32af9e9b059bd1dbb2d291',
      },
      {
        path: 'packages/game/src/present/__tests__/render-input-snapshots.test.ts',
        sha256: '1673f6ac5a94deefd6ac0647a8cd52b96ed0c96b1b0452440e5c028bb0d63660',
      },
      {
        path: 'packages/game/src/present/__tests__/render-input-snapshots.ts',
        sha256: 'f2faddfd6a3c6dcbefe752eff487e8fabd92035b62cf673bd6c81289d8dd17b6',
      },
      {
        path: 'packages/game/src/present/__tests__/scene-render-fixtures.ts',
        sha256: 'e86d3b4d1facc1574dd2ffed6f64ba53e341f154c6ce1b1185fea4d307ebdd0c',
      },
      {
        path: 'packages/game/src/present/__tests__/shop-state-fixtures.ts',
        sha256: '832708399773559f19c2b117cebb88e0a0713e1da0e8f278d156eb4d35e327ce',
      },
      {
        path: 'packages/game/src/present/__tests__/status-state-fixtures.ts',
        sha256: 'f76fe730e092d215c04e442daaee4c6af6f991590b21f446a854c71453dbaf51',
      },
      {
        path: 'packages/game/src/present/__tests__/uniform-glyphs.ts',
        sha256: 'c1074d184e865cbe788b5e459b9390e32148c8ba9b2747aa4340861a85c01f87',
      },
      {
        path: 'packages/game/src/present/__tests__/world-composition.test.ts',
        sha256: '2403813cb65f21fc64cef3d5de59727aef9c28c1a370e874ce27aa55cff6796d',
      },
      {
        path: 'packages/game/src/present/__tests__/world-effects.test.ts',
        sha256: 'a391ac3a7e3c611aaadfb831fdf240e5e4796a95c46569c5c15734b3457958e5',
      },
      {
        path: 'packages/game/src/present/__tests__/world-render-fixtures.ts',
        sha256: '66e124e01c1dcdbc69d944a3de8c99d146efa6b215f8720e4b304db994946fb2',
      },
      {
        path: 'packages/game/src/present/battle/__tests__/battle-action-availability.test.ts',
        sha256: '9e030d5d81feb25b506de7e51619f6c2a0b0a167acff0cd2dc43f0d20636b44b',
      },
      {
        path: 'packages/game/src/present/battle/__tests__/battle-effects-composition.test.ts',
        sha256: 'c4883a17243502d45307378bd39ad750fb66fdec115d8b5fde92598589d06cbb',
      },
      {
        path: 'packages/game/src/present/battle/__tests__/battle-feedback-composition.test.ts',
        sha256: '3cb8b69703b6322d4b5533ea55c39888ab245bc9186e493c5487709c283670b4',
      },
      {
        path: 'packages/game/src/present/battle/__tests__/battle-present-lifecycle.test.ts',
        sha256: '89a7ab1da27ab92cbe20ec86a6026567718d5356299041862cf9d7aef8e5a814',
      },
      {
        path: 'packages/game/src/present/battle/__tests__/battle-sprite-frames.ts',
        sha256: '11bb25a21c6e402b2cccd1fdfd04635f35ad5ed88e04e7a2d24a57d22abc1086',
      },
      {
        path: 'packages/game/src/present/battle/__tests__/battle-sprite-pose.test.ts',
        sha256: '92abdc508bd67bec32c606879e6fa06bc7c5bb9f4adea466c7d24f9ab0aeda87',
      },
      {
        path: 'packages/game/src/present/battle/__tests__/battle-sprite-state.ts',
        sha256: '5c5b325d666a1906fa1a7f7ca0a3c8a4abfdac139e01cdb09b2e8a201bfea4b4',
      },
      {
        path: 'packages/game/src/present/battle/__tests__/battle-ui-fixtures.ts',
        sha256: 'e4ec11c23da545df309f56937495e5dcb702c305dcf55f4344e6d29481ecb450',
      },
      {
        path: 'packages/game/src/present/battle/__tests__/blit-battle-frame.test.ts',
        sha256: '42dc2c7d700275e320e797a7b832d7824880382e829ece2ad792635cae13d698',
      },
      {
        path: 'packages/game/src/present/battle/__tests__/draw-battle-bg.test.ts',
        sha256: 'e7e251010a6f732c93c647c2626c09fed72761db63e341333582859f81415905',
      },
      {
        path: 'packages/game/src/present/battle/__tests__/draw-battle-effect.test.ts',
        sha256: 'd6a1dc259c5fff5aa8ef4cc781c3546000b7543cb98b7edccd56ceacb643756d',
      },
      {
        path: 'packages/game/src/present/battle/__tests__/draw-battle-num.test.ts',
        sha256: 'a935d197b21bad6227b62d846589dffd62cfeb96c14fcc8703ec1ed8de68d541',
      },
      {
        path: 'packages/game/src/present/battle/__tests__/draw-battle-settlement.formula.test.ts',
        sha256: '1dbc094f09a1d3bae7567bfd050e78508b1b9c6c18ad92244f6ea316662d3e48',
      },
      {
        path: 'packages/game/src/present/battle/__tests__/draw-battle-settlement.test.ts',
        sha256: 'bcb090f5377afe6d3ac1f90b0ff41da0b92a7ad111e665b1b8b589f573d78674',
      },
      {
        path: 'packages/game/src/present/battle/__tests__/draw-battle-sprites.test.ts',
        sha256: '741c1edf76e98ca06147bb5039bd4cf4108f11110c3291afeee15bdabde75bf8',
      },
      {
        path: 'packages/game/src/present/battle/__tests__/draw-battle-ui.menu-pixels.test.ts',
        sha256: 'a8ea5ff666e15731f6ea61e4e54e11e702455d503416ccbd0a411f4692d4ec91',
      },
      {
        path: 'packages/game/src/present/battle/__tests__/draw-battle-ui.player-info.test.ts',
        sha256: '42ecbb9c956517689f118619312f55ee3161378d21077822782e5fa6f4a0bc6a',
      },
      {
        path: 'packages/game/src/present/battle/__tests__/draw-battle-ui.selection-pixels.test.ts',
        sha256: 'da3ac95e7df40d13172386fc37cfa25b8c3cb06f851ad3854d8fbb5dd4de3146',
      },
      {
        path: 'packages/game/src/present/battle/__tests__/draw-battle-ui.test.ts',
        sha256: 'd283ca82dfed5b42661360afa97af77fa10c04b5825758ecda0725ef4726196c',
      },
      {
        path: 'packages/game/src/present/battle/__tests__/player-face-color.test.ts',
        sha256: '806250159f4aab363af117b86a3e22b72757d9d416894e76f4c3ff7ec866298b',
      },
      {
        path: 'packages/game/src/present/dialog-box.composition.test.ts',
        sha256: 'a390b96d710377ec4e10daace4ac4eb978e5f79f40afbd13dae5960b56efc273',
      },
      {
        path: 'packages/game/src/present/dialog-box.test.ts',
        sha256: 'a0d8da9139561d8f3d454ceb1ec565b8d6b4dfaaaaa57b53fc69205c955c9554',
      },
      {
        path: 'packages/game/src/present/dialog-draw.canvas.test.ts',
        sha256: '9fcd2ba9e076dcb66a6de861cbe2d7eb606a4d222f202869e918eb7bc3be9b6e',
      },
      {
        path: 'packages/game/src/present/dialog-draw.layout.test.ts',
        sha256: '22603ecedb9dc121574ee0ace4896420665257a5a5b9fde5cd5294b97b692c51',
      },
      {
        path: 'packages/game/src/present/dialog-draw.test.ts',
        sha256: '00797a15407accc52fd7754cf4480b8786ac07d87af082c444ca57fe728d9cc2',
      },
      {
        path: 'packages/game/src/present/dialog-text.test.ts',
        sha256: 'dfece6dd4342407182aba641e46703cf5ff85d07185d5cb77d473d396a060ac4',
      },
      {
        path: 'packages/game/src/present/dither-fade.test.ts',
        sha256: 'ff8a6b0269da5dede77ef3adbb935068b8e529ae9a09df62ccbee0140ac5f5fe',
      },
      {
        path: 'packages/game/src/present/draw-number-nonfinite.test.ts',
        sha256: '74b92e8f7ac50c325b4a72c1dde7bc55822025f98d1ebdc3697976f0131303d5',
      },
      {
        path: 'packages/game/src/present/draw-number.test.ts',
        sha256: '8bf78783295ffebe9a1545fb1dfb0b5582f6e1be8ee59a5a2bb26b244c49ceb9',
      },
      {
        path: 'packages/game/src/present/draw-sprite.test.ts',
        sha256: 'e8d1cb90d5b16e76dfd7018b73d522e3af44c1f1990cd6cb6a3d44e994c88c07',
      },
      {
        path: 'packages/game/src/present/draw-tilemap-seams.test.ts',
        sha256: 'ba1d40a35da50ca04d3f8c8a40d26301c4fda80a96d2ee3234f09de85b9d813f',
      },
      {
        path: 'packages/game/src/present/draw-tilemap.test.ts',
        sha256: '7e977efeb8fbbad90eab4e7f413619021690623b8e73a2438d4e8f59a4ae951d',
      },
      {
        path: 'packages/game/src/present/follower-pos.test.ts',
        sha256: '388aea8acd03a04d5e2afd4f2ad816b4087157e2fb811af7500e34467c9c9d20',
      },
      {
        path: 'packages/game/src/present/follower-render.test.ts',
        sha256: '623847d2ed93579bc3bc8351cf4be638fe1e6db288b04afae5a3c71759c8ea69',
      },
      {
        path: 'packages/game/src/present/font-layout.test.ts',
        sha256: '3a634ccf185cfa226f01fcff1abca663478628a89789b6665b2c6adcfb253ce4',
      },
      {
        path: 'packages/game/src/present/font-loading.test.ts',
        sha256: 'b827c3fb915b2c0b4021553b3b3d7afe621eedc53b9295e19574f9e856bc5a06',
      },
      {
        path: 'packages/game/src/present/font.test.ts',
        sha256: 'c882888716c896d59970011ecafa27981e3eb50b6e4d1d4f3fb223213a429dce',
      },
      {
        path: 'packages/game/src/present/framebuffer.test.ts',
        sha256: 'fbe0b6e8657502552fa58392b87b98dd181ec69e18c28d9acc43082aa6124026',
      },
      {
        path: 'packages/game/src/present/menu/draw-box.test.ts',
        sha256: '176df22835866bb25cc4e1112feceeac413ee271a0d2b47aa827836abb2c5714',
      },
      {
        path: 'packages/game/src/present/menu/draw-confirm.test.ts',
        sha256: '8038c25b2c934bd01446f28c594979cb58f380dc4428a1e2898b712fe190a88a',
      },
      {
        path: 'packages/game/src/present/menu/draw-equip.test.ts',
        sha256: '66b2493921c31ec8f573fab48e8bbb79198b33e0600ec2aa36c64540d31627d9',
      },
      {
        path: 'packages/game/src/present/menu/draw-inventory.canvas.test.ts',
        sha256: 'c5d0a89d695b8b9f0d19d743d28362f4dca33fe521d7e22774ba1b7f7059093e',
      },
      {
        path: 'packages/game/src/present/menu/draw-inventory.description.test.ts',
        sha256: 'eb05303036ef32ea64bc9cf8e68797554c03c562cc75bc80b15d202826b69077',
      },
      {
        path: 'packages/game/src/present/menu/draw-inventory.list.test.ts',
        sha256: 'd9571bd40f56eca154525b9f9e8ad25a92951570d4febd33d9f9af098ff9aa27',
      },
      {
        path: 'packages/game/src/present/menu/draw-inventory.target.test.ts',
        sha256: 'ae0087220b41ef4325f0abc258e12b626d9fe4b6eb423ecfc4b2a9e5f6c0be7e',
      },
      {
        path: 'packages/game/src/present/menu/draw-magic.caster.test.ts',
        sha256: '6cb37eeff6b52c6c88b77adb3a03318a700ca0ea47c2f897a42981a8d79eecac',
      },
      {
        path: 'packages/game/src/present/menu/draw-magic.target.test.ts',
        sha256: '6d2c8076ff39a1182013e0eb3f4f80cd4c4bb379d75d2729748b2068f9d8342b',
      },
      {
        path: 'packages/game/src/present/menu/draw-magic.test.ts',
        sha256: 'e74171706cb7f16c7e2c4b08ea1b89d7dcc36b2b9f12d0fe0439f7f7d947ba5c',
      },
      {
        path: 'packages/game/src/present/menu/draw-menu.test.ts',
        sha256: '71f17d4f0998f31cd97e778cf88015e4b1922a0f6f61e29a64bc9583c73ed381',
      },
      {
        path: 'packages/game/src/present/menu/draw-opening-menu.test.ts',
        sha256: 'a807b68eeb81f6b1d629e7541c7a11ed38b639e4cb9a051a55e5d6005e2738f2',
      },
      {
        path: 'packages/game/src/present/menu/draw-player-status.entry.test.ts',
        sha256: '753bedbe5961881972c9d1b6d9e002a586d7a4cf3ea906f34dd031faf244d753',
      },
      {
        path: 'packages/game/src/present/menu/draw-player-status.equipment.test.ts',
        sha256: 'aceeeedc2e891e1f5452bbefd0b4c0bb49fdf997dcc7019ad2ceb73e3d7d4fd0',
      },
      {
        path: 'packages/game/src/present/menu/draw-player-status.poison.test.ts',
        sha256: 'b07726e04f06be18fe06ecffb1e37c3933db6514a72d9c07632e71ecff94e854',
      },
      {
        path: 'packages/game/src/present/menu/draw-player-status.test.ts',
        sha256: '83b0f387908eeb37fe60cc81b55889ddc97e230e062661f118a106a4fdf2323a',
      },
      {
        path: 'packages/game/src/present/menu/draw-sell-overlay.test.ts',
        sha256: '26568be47b5885955803637e0c8fabd818ff9c268556f881bc285361af6f216c',
      },
      {
        path: 'packages/game/src/present/menu/draw-shop.canvas.test.ts',
        sha256: 'd50368ab288e9df24cd336ea104df9ffdb4d18858edf644ba8e3d3355435cb3a',
      },
      {
        path: 'packages/game/src/present/menu/draw-shop.test.ts',
        sha256: '5283c029b6c6efbaa3a16028b87423bfcd6b9883cd96affc758c19a4af59f08b',
      },
      {
        path: 'packages/game/src/present/menu/magic-player-info.integration.test.ts',
        sha256: '4ae7aaaadad816ccface7a829cfcbdcc5e140905be633056a943d1fe0727a465',
      },
      {
        path: 'packages/game/src/present/present.canvas.test.ts',
        sha256: 'ef57ff018a3ba5ef3a09e3d8c61358f63ebfcafe414f35578e65e8465487b7fd',
      },
      {
        path: 'packages/game/src/present/present.fade.test.ts',
        sha256: 'f92ccf22a349d8ac36823ebfe69351c77029ffad4bd3ace7d793e3d9a0896737',
      },
      {
        path: 'packages/game/src/present/present.palette.test.ts',
        sha256: 'fc043d8b292064ae108834586630558d0be02b71ceb0d7de8f2c43e9b3297302',
      },
      {
        path: 'packages/game/src/present/present.party.test.ts',
        sha256: 'b104be4b68bab9f863dae57acd21201a52a4a3853e6384e16ad1de7b8f79ce1c',
      },
      {
        path: 'packages/game/src/present/present.scene.test.ts',
        sha256: 'bf359126322bebccaa57e0feab2f9fc79631035e0bd3829cfef25fa0bc346f86',
      },
      {
        path: 'packages/game/src/present/present.test.ts',
        sha256: 'e7e130033bf84abe1c84818ff31f67367e78e8704c2dc3d735be58901bb9a7f3',
      },
      {
        path: 'packages/game/src/present/present.ts',
        sha256: '05d47d41a8933fcdd8eab65fc340d9098c202ae813d901a6038a0367bf371219',
      },
      {
        path: 'packages/game/src/present/screen-shake.test.ts',
        sha256: '3c47e505b1000040406a4bab92b7a654d7dd282d53125fe8b8bee3c3b0c18f77',
      },
      {
        path: 'packages/game/src/present/screen-wave.test.ts',
        sha256: '02dba6c726e3d175a8a23f69fccf42e53a867e433e889fa56f6c3d3fed4d816f',
      },
      {
        path: 'packages/game/src/shell/__tests__/boot-loading-host.ts',
        sha256: '7aa88d404bdb68d4eaa1e3b0af0e9dee6ac82f7d22fc6fdb35fbff0bd3e847c6',
      },
      {
        path: 'packages/game/src/shell/__tests__/bootstrap-resource-load.ts',
        sha256: '9848955fd1153585a8cbd80d774748930dad84a80c2cc00299ea1b1565a98f4e',
      },
      {
        path: 'packages/game/src/shell/__tests__/keyboard-events.ts',
        sha256: '114a40f161efc139dfa68e01626cea6757e82957c9ec218637ab23f4187cb12c',
      },
      {
        path: 'packages/game/src/shell/__tests__/loop-context.ts',
        sha256: 'd938d2189a345dcc89fb08602aea1b07b7a08da481d4d944f1543549fea481cd',
      },
      {
        path: 'packages/game/src/shell/__tests__/loop-tilemap.ts',
        sha256: '7fe5d2a42be69889c5c529536be29d7d135f02bd127ff45082b587ec17232689',
      },
      {
        path: 'packages/game/src/shell/__tests__/opening-playback.ts',
        sha256: 'ff6d9e4d4ea130ad81111a6deee29b2c6522bfcd4aac19bc9e468f378c31701d',
      },
      {
        path: 'packages/game/src/shell/__tests__/rng-frames.ts',
        sha256: '6a71ffb63e8daaf7f0981af21971316e8e326dd86bdd2e628f8968a47543501d',
      },
      {
        path: 'packages/game/src/shell/audio-midi.fallback.test.ts',
        sha256: '407f9ce86b35615e37e304722ac002dbcb4a38607d32876ac0fc41f61f1e81ea',
      },
      {
        path: 'packages/game/src/shell/avi-player.async-lifecycle.test.ts',
        sha256: 'b989a672bdbb6a7d21ac833efd606d6bc547ee0f87111ca477858c1f9438402a',
      },
      {
        path: 'packages/game/src/shell/avi-player.autoplay.test.ts',
        sha256: 'fad19ddecde24882668192f1e9fde0ba219da0a9864e5ee1a03a63e33e657b5d',
      },
      {
        path: 'packages/game/src/shell/avi-player.test.ts',
        sha256: '4933e3396ca51f24a51c46f544b82b7b779b719236f26dc31f6a57fc248b5056',
      },
      {
        path: 'packages/game/src/shell/avi-player.volume.test.ts',
        sha256: 'dcc3a745a5f0526c14f1b9fce34d56f8bc3400e7ed0191ead46453a2bca7b544',
      },
      {
        path: 'packages/game/src/shell/boot-loading.dom.test.ts',
        sha256: '55e0e7309ecfad8900c6f05d977faf407b8b567f8351bf17a9e5e4bb2c3aede2',
      },
      {
        path: 'packages/game/src/shell/boot-loading.test.ts',
        sha256: '82cb65c725151cea7430738c80a30106aa701aebb45b4803f62b9c550cc3eab2',
      },
      {
        path: 'packages/game/src/shell/bootstrap-resources.http.test.ts',
        sha256: '5b32efd82bf8a80475150893397aeb1aba5260580fee6bb539cce89fdfda8193',
      },
      {
        path: 'packages/game/src/shell/bootstrap-resources.test.ts',
        sha256: 'ef2fbd4bee9fe3224682f6b5f56525812194b03a65354eb36e10ea38a7df7f7e',
      },
      {
        path: 'packages/game/src/shell/bootstrap.error.test.ts',
        sha256: 'facec95b90f51609c99047b7ba6d106c1be58b6e44736dd337b7ce982ff9fef0',
      },
      {
        path: 'packages/game/src/shell/ending-player.palette.test.ts',
        sha256: '8fed69e6489bfe09f134298d13ba90a795ea8426b14613235ce698c72e2571c5',
      },
      {
        path: 'packages/game/src/shell/ending-player.test.ts',
        sha256: 'c8d8337275c7148c251a0a48f631902a5de671458002d924ac05d01b3fde96d2',
      },
      {
        path: 'packages/game/src/shell/ending-player.wait-key.test.ts',
        sha256: 'bd3ae660da6801e4dedabfccb10a8f5912a4b327634c85f9297bd18a2b3952f9',
      },
      {
        path: 'packages/game/src/shell/fbp-player.scroll.test.ts',
        sha256: 'b63d93f406235d2b73cc3fd30c3df82bb5458ad2632c04c49dc22d0f7703c0a4',
      },
      {
        path: 'packages/game/src/shell/fbp-player.test.ts',
        sha256: 'b5b979e6a0e665024311e805ef65e29f8398ad461dbd402897de0422ce9e3906',
      },
      {
        path: 'packages/game/src/shell/fetch-retry.test.ts',
        sha256: '9c19458e3e5618560e432c8b34ba770b9d3846edcc823210460fcb135184a156',
      },
      {
        path: 'packages/game/src/shell/input.keyboard.test.ts',
        sha256: 'fdcc27629aa01a9e027e590ac63242984344b1ec30a45183f3212151a799987a',
      },
      {
        path: 'packages/game/src/shell/input.keymap-ownership.test.ts',
        sha256: 'e0ff559bf1873b2edaa36ce8d0ea235ce6343707fde9979f7f76d8f1ee0f789e',
      },
      {
        path: 'packages/game/src/shell/input.keymap.test.ts',
        sha256: '3c485d94c03339146d5ae3cf9ae40520b343ccd57bbb7b7a24ba70f8f98ddb3a',
      },
      {
        path: 'packages/game/src/shell/input.record-replay.test.ts',
        sha256: 'dc648349cb04bbf02c53a8bf1a80fcf56e4c723655982193526a696285a3b5f9',
      },
      {
        path: 'packages/game/src/shell/input.ts',
        sha256: '55a394a61514d6a6c4b4bae97f0fb30a257f741a4dc9dbc55a8de3eb0678640f',
      },
      {
        path: 'packages/game/src/shell/main-loop.lifecycle.test.ts',
        sha256: 'f134d4649b34c04227a4bc9a673bc0768c5805a2ffa1247e0b499ed85a0e3957',
      },
      {
        path: 'packages/game/src/shell/main-loop.menu-input.test.ts',
        sha256: 'e56dba5c6c2b0481bc607639d3c1ec289d8bb3c866eca2a543267a70a8437bbd',
      },
      {
        path: 'packages/game/src/shell/main-loop.test.ts',
        sha256: 'c5b534e65e468eedc0d2d893dcb1bafc0cd4585ab03f614b41fd08839ab25124',
      },
      {
        path: 'packages/game/src/shell/precache-client.test.ts',
        sha256: 'b470cc3890ae5125ff153945c70a699d1fe34f834be678f67a3756a97ac5db7f',
      },
      {
        path: 'packages/game/src/shell/precache-ui.test.ts',
        sha256: '384ecaffdfaac8c3c754e92744cd7bd5c2836bf327b27ab215a64782ec85b96b',
      },
      {
        path: 'packages/game/src/shell/precache-widget.test.ts',
        sha256: 'b2dd57adabc086f9d5958d7f5b407d51c17881a391ad35c030a006dbe2818077',
      },
      {
        path: 'packages/game/src/shell/rng-player.cache.test.ts',
        sha256: '7af1bba562be83e057890f5bb4a219dbbf0113c984cb1bccab23f4187b2b1912',
      },
      {
        path: 'packages/game/src/shell/rng-player.effects.test.ts',
        sha256: '62bc61882a5ac0cce70201236883bfb384f12e56cff451fa6c7871aab635ff62',
      },
      {
        path: 'packages/game/src/shell/rng-player.test.ts',
        sha256: '4ce384cb78af94c10fcf14a85eca6b439929797bf39a018dd9d181d3581c10f1',
      },
      {
        path: 'packages/game/src/shell/shell-bootstrap.glm-shell.test.ts',
        sha256: '19fbd37f6288a3f1718992cbcf57c369150c8fecd9f1c6f856517c1d9a66502b',
      },
      {
        path: 'packages/game/src/shell/splash-fallback.test.ts',
        sha256: 'a4109d1642f53527589cafa34e755fa9e5ae25cbae4366e3af8077874eba03de',
      },
      {
        path: 'packages/game/src/shell/trademark-fallback.test.ts',
        sha256: '992ba49b77ecb483e75948f3640c40df8523273c2b3d99e86cf7291a57d3c4ff',
      },
      {
        path: 'packages/game/src/tools/display-scale.test.ts',
        sha256: '2f40fb5b81c14132019eddb28dd18927a9104fc9afd8e2764fc9e6234d7d00f6',
      },
      {
        path: 'packages/game/src/tools/fps-overlay.test.ts',
        sha256: 'b7aa396816301d072f587072514c9864fed4388706ec0b43ad1a5cbc29c360ab',
      },
      {
        path: 'packages/game/src/tools/minimap.canvas.test.ts',
        sha256: 'c091d54a40a49a66c54df11088792362e1d6074d2c6fed93f32b4995055e1b90',
      },
      {
        path: 'packages/game/src/tools/minimap.controller.test.ts',
        sha256: 'b7924a7cf5252ebe02e49f9911c9cc6e3a26fce49f9e604aee7e94061eca7f37',
      },
      {
        path: 'packages/game/src/tools/minimap.model.test.ts',
        sha256: '14eb9c53d666448200ba0b98b0a3c847245a3819d86a898238a8597ba4d045f8',
      },
      {
        path: 'packages/game/src/tools/speedrun/countdown.test.ts',
        sha256: '108ebd9ed11281016c19f816ef4ba9421be3e5af998305db3c47741786a78053',
      },
      {
        path: 'packages/game/src/tools/speedrun/detectors.test.ts',
        sha256: '6af58bd39ddc7cf2b735a0bec939358c572e9fb9d02b1a671af68a8ea28bbd49',
      },
      {
        path: 'packages/game/src/tools/speedrun/index.test.ts',
        sha256: '5518316a1a45d5b89b9c187fccf5a314ffaa0c432b15fd723c53e3a3a8ec3809',
      },
      {
        path: 'packages/game/src/tools/speedrun/overlay.test.ts',
        sha256: '47deea61ed573130d556b1a867e9ac605ae078929b49704cc772903f398470c9',
      },
      {
        path: 'packages/game/src/tools/speedrun/store.test.ts',
        sha256: '07ad4871244e529da6db6aa449d12a610b6458d6c3567b48fb6214a16bb5f839',
      },
      {
        path: 'packages/game/src/tools/speedrun/time-format.test.ts',
        sha256: 'd37e1c62f593763a2a826b32534c0d628189cd04e4bb0b0ec4bf2c099ecbee27',
      },
      {
        path: 'packages/game/src/tools/speedrun/timer.test.ts',
        sha256: '1854cd0fd9324e6455d4bdd9f9b592ad2b1d2982532ebf61d925eb0f3b7c6a1f',
      },
      {
        path: 'packages/game/src/tools/tools-panel.display.test.ts',
        sha256: '812df8dcd521299b7b819896953b4418323212f396184975e9f35b0b7ed6a9a6',
      },
      {
        path: 'packages/game/src/tools/tools-panel.test-fixtures.ts',
        sha256: '1f1787b6460e0f98ceb76b218a3e20383b75de3aab6d070ab3c8e0257dd3a9d2',
      },
      {
        path: 'packages/game/src/tools/tools-panel.test.ts',
        sha256: '77d01b92d316b928ae2fa07ee0d55bd4bb1aacfe121104f55b5b2358d59df09d',
      },
      {
        path: 'packages/migrate/src/__tests__/migration-journal-fixture.ts',
        sha256: 'dc62130fa41ac612c114e5511a41e716701867e25fe454fcff661d89bcd4c7e1',
      },
      {
        path: 'packages/migrate/src/__tests__/transaction-contracts.ts',
        sha256: '778a9d057f4591488ffb98b584488927db9ecec4478fbe945a19da5e9937cf40',
      },
      {
        path: 'packages/migrate/src/migration-baseline-paths.test.ts',
        sha256: '061edd595233552325a32e5c6f50a64378fe386751e7d4885bacc7f68a1552c3',
      },
      {
        path: 'packages/migrate/src/migration-baseline.io.test.ts',
        sha256: '20d834726a86d4c34bc6209826c8aa675323cfb61c5931ad7f263ac04f0a93f3',
      },
      {
        path: 'packages/migrate/src/migration-baseline.snapshot.test.ts',
        sha256: 'fca44fa165edf5ca259e28e33cb2955d71e692e1a8e0765b42a8990eb2cd8435',
      },
      {
        path: 'packages/migrate/src/migration-baseline.ts',
        sha256: 'f1071d957dd1a5054e129a191e684afabb4475a85f9cd3b5d442fc9771415ee0',
      },
      {
        path: 'packages/migrate/src/migration-control-paths.test.ts',
        sha256: '9336b20ef21b42edc543f30a07203377783e804e0735b8b9da963f2e6f05fc74',
      },
      {
        path: 'packages/migrate/src/migration-hash.ts',
        sha256: '1dec1945762492a6a9737ee02568f21ec826a4d417e800066762ec3a6481d222',
      },
      {
        path: 'packages/migrate/src/migration-merge.arrays.test.ts',
        sha256: 'f692c459502e642787bd218aa42b8ed7b6fd377a0ba0365b5388b60675430386',
      },
      {
        path: 'packages/migrate/src/migration-merge.content-records.test.ts',
        sha256: '628c4ee87b6f0405ee80bcbfe22579634128ba2bf5099b208f559c05d0db0373',
      },
      {
        path: 'packages/migrate/src/migration-merge.json.test.ts',
        sha256: '026c8b0d0b43fe285020651ce9960e9a3cabe2ef9576ba2dd070e8f2e368218d',
      },
      {
        path: 'packages/migrate/src/migration-merge.test.ts',
        sha256: 'bbc86b8ec0c78c3d681c9266141ef5ed5b009924de68be6b58f0c24f5b4bb2a0',
      },
      {
        path: 'packages/migrate/src/migration-merge.ts',
        sha256: '5522c4158773effdf14f265136ff91add2b8159559e8ce5c709e8abab64ec182',
      },
      {
        path: 'packages/migrate/src/migration-path.test.ts',
        sha256: 'b3bb47476968142ae1ce07325dad382d01856096e0815cea2d0e2dea148a931a',
      },
      {
        path: 'packages/migrate/src/migration-plan.files.test.ts',
        sha256: 'c243eeacba3532ddd06717b05d21fe51d3af0a5647501d3ba88c148f29e3c1f5',
      },
      {
        path: 'packages/migrate/src/migration-plan.maps.test.ts',
        sha256: '35a4ca7cfe5ebcff9cc0d73867c39d3802249327a45d1b4078e1d4104e4f33f2',
      },
      {
        path: 'packages/migrate/src/migration-plan.ts',
        sha256: '5c8a2dd8ad0f16c14c9aea866195ccbcbcf3f96175f4be20b465d4f38a5c0d43',
      },
      {
        path: 'packages/migrate/src/migration-project-io.discovery.test.ts',
        sha256: '96a306ebc0f88dc62ced88161e1b0162a6346fcc6297f19c7f718ccec26b1a88',
      },
      {
        path: 'packages/migrate/src/migration-project-io.snapshot.test.ts',
        sha256: '0aec6e3d3622cea59d6774db068f76a617d42f4c796fb62c7cd0273771737476',
      },
      {
        path: 'packages/migrate/src/migration-project-io.ts',
        sha256: '76ff36d1655b5b87d4581581d30a653621a79451a6e4047ebd081ce1d9d0a742',
      },
      {
        path: 'packages/migrate/src/migration-transaction-ownership.test.ts',
        sha256: '2e280069f6d84514e1c8ceb3fccef83cf6519c2e88214c97854eafcaffad7305',
      },
      {
        path: 'packages/migrate/src/migration-transaction.inputs.test.ts',
        sha256: 'afb6e0bedc078d64a6f74fdce3d59d40d2031fbf5ee2cfd958a769c059892c93',
      },
      {
        path: 'packages/migrate/src/migration-transaction.journal.test.ts',
        sha256: '10a5e793f46365986710e2dd806257d55951d5aacc8454a20d8296da8b978ada',
      },
      {
        path: 'packages/migrate/src/migration-transaction.lifecycle.test.ts',
        sha256: '64e14860e54d4103c943c07c52d1cce5bfebb6363f9cc4c484e0bd823aa37640',
      },
      {
        path: 'packages/migrate/src/migration-transaction.ts',
        sha256: '799ab52026c2ff0bd5546860a8bdc7922f3d78c87cc3e0343242b702089cf529',
      },
      {
        path: 'packages/migrate/src/migration-write-guard.test.ts',
        sha256: '36c11c4d5f3aeda40b52e9db2816127abc91010a0c1e3f16b3d05984c467bc8f',
      },
      {
        path: 'packages/migrate/src/migration-write-plan.baseline.test.ts',
        sha256: '0ae7e3544c50066274309da04a0233677d79bc4215c117e66661c8c01bbd7ac6',
      },
      {
        path: 'packages/migrate/src/migration-write-plan.ordering.test.ts',
        sha256: 'f00dc3ea6001545225e1790827692ca6e725a529c854a8649317ad2bb691844e',
      },
      {
        path: 'packages/migrate/src/migration-write-plan.project.test.ts',
        sha256: 'b9d1e7745ab751a305f650a2b73b14ca107c38b7d1223a22728e01e6f9867f32',
      },
      {
        path: 'scripts/coverage/approved-test-retirements.mjs',
        sha256: 'd22144643747896424eab57e4a5c431510ef997eced817dff5a20d81d8d0be7e',
      },
      {
        path: 'scripts/coverage/config.mjs',
        sha256: 'decb63dda5d12a2269bef1dd75c3d1eb4efca071887c759deca8e9b06ef17a25',
      },
      {
        path: 'scripts/coverage/inventory.mjs',
        sha256: '8a709dbd233b4108d1f624f8b74e3b5b225db0e7553dea31c2dd4bf36cf1b6a2',
      },
      {
        path: 'scripts/coverage/metrics.mjs',
        sha256: '5bc99f26d81e11816a73f9d5e673769ed0ff1b0a7883eda7c130db1e4466dd74',
      },
      {
        path: 'scripts/coverage/protected-baseline.mjs',
        sha256: 'a36a3150baa4350fa5ce48d5b676071a1543aa85b32748ef7760b0522ca2f3c2',
      },
      {
        path: 'scripts/coverage/run.mjs',
        sha256: '87c5e8049444e8d5b6195b5d01ced2061420f04ed9a572a7e8f80f9b67a29d45',
      },
    ],
    packages: {
      game: {
        before: {
          statements: {
            covered: 15469,
            total: 17123,
          },
          branches: {
            covered: 9927,
            total: 12233,
          },
          functions: {
            covered: 1873,
            total: 2153,
          },
          lines: {
            covered: 13800,
            total: 15021,
          },
        },
        after: {
          statements: {
            covered: 15493,
            total: 17150,
          },
          branches: {
            covered: 9927,
            total: 12248,
          },
          functions: {
            covered: 1873,
            total: 2153,
          },
          lines: {
            covered: 13800,
            total: 15021,
          },
        },
      },
    },
  },
  {
    id: 'recent200-owned-definitions-path-extraction-20261028',
    authority:
      'User2026-10-28 requests full remaining200 recheck; standing explicit authorization permits justified exact baseline adjustments after quality refactors, never weak tests/dead code restoration. Content-only recount: two fully covered duplicate path policies share one internal14-branch policy; preserve public wrappers/errors. Statement -10/-10, branch -11/-10, line -8/-8. Added shop guard is fully covered; locale own-key guard adds2 branches, with3/4 covered: inner nullish fallback for an owned undefined value is outside legal Locale string inputs; do not fabricate an invalid typed fixture. Retain old function floor812/827 so the actual813/828 gain stays real. Other six package floors remain unchanged. Full main artifact member versus current per-file report has exactly five deltas, archived untrimmed with pinned CI artifact source. No runner/comparator/selection/threshold/deadline/ignore changes.',
    evidence: 'docs/tasks/evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/coverage-recount.json',
    baselineSha256: '6fe5297747ce54c3902809f704c03d5f1044c510bc30ab9949692feaa74b4f8c',
    sources: [
      {
        path: 'packages/content/src/locale.ts',
        sha256: '16aa937f2dece69d1fd7d58a5c738ce9a360f1e7529154629d45903426d62275',
      },
      {
        path: 'packages/content/src/map-index.ts',
        sha256: '565841f541e3e7cb9f4424622835c813024337aa53e31e7ca69f0a73c9510f4c',
      },
      {
        path: 'packages/content/src/project-json-path.ts',
        sha256: 'ff6ab6db271e923d87071a7929afba2997d3ec329fa026da042c0b52b40e22f1',
      },
      {
        path: 'packages/content/src/scene-index.ts',
        sha256: '0c02defd836dc8e6fc37ab9fae73e6b66cf061b7805477359257166468d05ee9',
      },
      {
        path: 'packages/content/src/shop.ts',
        sha256: '01ba2f28e378b10b00e35a12e48509dab8f292a67c637fd70b5617063dd11121',
      },
      {
        path: 'packages/content/src/locale.test.ts',
        sha256: 'afd2d9c36d4b7b4f8ef10b09ae59f4a3413a0906e8260c7d48d1391db37799c7',
      },
      {
        path: 'packages/content/src/shop.test.ts',
        sha256: '1fe3e993e5dce21fbeda7c8521641cb800bcee802f790e46b9af3b5834fc543b',
      },
      {
        path: 'packages/content/src/map-index.contracts.test.ts',
        sha256: '56b758fc152ac41c936fd09db89e90532067e83d644f2c0f9b08635cf9605891',
      },
      {
        path: 'packages/content/src/scene-index.boundaries.test.ts',
        sha256: '5224a6f1a468b8bf7740c692f106730b74c73062432f8d0c57c0b3a9bc6438d3',
      },
      {
        path: 'packages/content/src/tileset.test.ts',
        sha256: 'a6c691b0f9fcbad80683c344319ee0cf0a724f858cd8056208204541abc41e6f',
      },
      {
        path: 'scripts/coverage/run.mjs',
        sha256: '87c5e8049444e8d5b6195b5d01ced2061420f04ed9a572a7e8f80f9b67a29d45',
      },
      {
        path: 'scripts/coverage/config.mjs',
        sha256: '9845f41bf51e01b1ec809c7515305ec2534aff59b9e7c3c7557db1c68bdcca35',
      },
      {
        path: 'scripts/coverage/metrics.mjs',
        sha256: '5bc99f26d81e11816a73f9d5e673769ed0ff1b0a7883eda7c130db1e4466dd74',
      },
      {
        path: 'scripts/coverage/inventory.mjs',
        sha256: '8a709dbd233b4108d1f624f8b74e3b5b225db0e7553dea31c2dd4bf36cf1b6a2',
      },
      {
        path: 'scripts/coverage/protected-baseline.mjs',
        sha256: 'a36a3150baa4350fa5ce48d5b676071a1543aa85b32748ef7760b0522ca2f3c2',
      },
      {
        path: 'scripts/coverage/approved-test-retirements.mjs',
        sha256: '49b54478478b0ca1f1af953b0572d7086be8ec40932df1b1290bfbb254bd5a41',
      },
    ],
    packages: {
      content: {
        before: {
          statements: {
            covered: 5671,
            total: 5879,
          },
          branches: {
            covered: 4835,
            total: 5135,
          },
          functions: {
            covered: 812,
            total: 827,
          },
          lines: {
            covered: 5063,
            total: 5200,
          },
        },
        after: {
          statements: {
            covered: 5661,
            total: 5869,
          },
          branches: {
            covered: 4824,
            total: 5125,
          },
          functions: {
            covered: 812,
            total: 827,
          },
          lines: {
            covered: 5055,
            total: 5192,
          },
        },
      },
    },
  },
  {
    id: 'quality-window100-exact-test-migration-20261027',
    authority:
      'User2026-10-27 explicitly approved three unused extractor APIs retirement and test migration; standing instructions permit justified exact baseline adjustment after code/test quality improvements, never dead code restoration or weak tests. Only pal-extract branch floor changes673/796→661/790:12 removed covered branches (6 from retired adapters,6 from stronger legally parsed inputs/test transfers into existing fast-excluded files),6total branches removed. Keep4 real animation-writer branch gains. Other metrics and six packages retain old floors. Ten per-file deltas and six exact test-retirement identities are independently pinned; one official collection reused. No runner, comparator, selection, predicate, threshold, timeout or ignore changes.',
    evidence: 'docs/tasks/evidence/QUALITY-TOOLS-CONTRACT-TESTS-1/uniform/recount.json',
    baselineSha256: 'f569c4c715ad0031c70c9e6bf4f359d8460f423b588da0cb0fa72887d857ac1c',
    sources: [
      {
        path: 'packages/pal-extract/src/io/read.ts',
        sha256: '2dcd57f6a51469b9ce5b50d50a817e0922295e3281ef895c8a03e66a42ce75e2',
      },
      {
        path: 'packages/pal-extract/src/io/write.ts',
        sha256: '664539a20d5a23f296dcaeb08e54d32cba0a4789fc5fc8feb56b7de0bffbda77',
      },
      {
        path: 'packages/pal-extract/src/resources/animation-assets.ts',
        sha256: 'ba474bac4b6dc2dcb034f165a92d25186f2a29a6343bad835016ce04e58645b9',
      },
      {
        path: 'packages/pal-extract/src/resources/map.ts',
        sha256: '081d8e15132b74ae2d41f7300147bf5966e4a187e5f72ca7b5bc833f892bae9c',
      },
      {
        path: 'packages/pal-extract/src/resources/scene.ts',
        sha256: '2980e190a4133f2123cee42cab14b942e4ba7661932aa26170ba679cf8dfceee',
      },
      {
        path: 'packages/pal-extract/src/resources/parsers/data-misc.ts',
        sha256: 'bae489b9c04bc8a4ec85d82419b0b08694c25dfdfdb8a9afdd389a1de5bab5f2',
      },
      {
        path: 'packages/pal-extract/src/resources/parsers/spells.ts',
        sha256: '3bf94340d337fb9fee0ca019ce3a9a66f52cf42d671b748e9dfd68868ed4815d',
      },
      {
        path: 'packages/game/src/assets/png-decode.grok-r1.test.ts',
        sha256: '58fa7709e4a859fdc57ab5eae736806a392e8cfe668df1c06c88e1ad05d097b7',
      },
      {
        path: 'packages/game/src/assets/scene-cache.grok-r1.test.ts',
        sha256: '4ab6a1fa912fdfed0b961bf43b0734c7d69a41eb5e7b61eedc98d7da61e6dce0',
      },
      {
        path: 'packages/pal-extract/src/events/disasm.test.ts',
        sha256: 'eeb11963b6761c5ad16694df2046aab3e1a627161af891f2e1f613e8eef70df2',
      },
      {
        path: 'packages/pal-extract/src/font/__tests__/bdf-to-json.test.ts',
        sha256: 'cd19f360ffd314bf602920c5f5bfcc47e7d5ebe52db872300d56741742e2d4d6',
      },
      {
        path: 'packages/pal-extract/src/io/rle.test.ts',
        sha256: '16b2f6ab8b5cfe0a5b1aa2203aa45e16033085bf84cd7a79264289861f18b074',
      },
      {
        path: 'packages/pal-extract/src/resources/scene.test.ts',
        sha256: 'bd602764b568f4a7610fd601d5dacca96abd3ab8dd9f55d1713489ef05851373',
      },
      {
        path: 'packages/pal-extract/src/resources/animation-assets.fire.test.ts',
        sha256: 'ba4cd460bd6947c7a8afe3f44e56610ea27036bf6b39eb96bf44a53fc3b8e3d2',
      },
      {
        path: 'packages/pal-extract/src/resources/animation-assets.rng.test.ts',
        sha256: '50a55707f9ac594cf5c8bde3b60106f465b2d0736b337fcda015d7e72b36149c',
      },
      {
        path: 'packages/pal-extract/src/resources/map.test.ts',
        sha256: 'e12128fbee820a1b3b7f2f132af5ad8f5f9a60d3df5b12dba13b2dcad977bf5a',
      },
      {
        path: 'packages/pal-extract/src/resources/scene.glm-runtime-resource.test.ts',
        sha256: '021124b1842f5f7ac94a497843a965e30ed095351e377d6fcfbe70260a3ab6cb',
      },
      {
        path: 'packages/pal-extract/src/resources/parsers/__tests__/data-misc.test.ts',
        sha256: '831237c3fe3f42969c0f204ad686202ae170e544d475bdd87fb6d298ad35470f',
      },
      {
        path: 'packages/pal-extract/src/resources/tables.test.ts',
        sha256: 'f1977858301e9d01e609ba2f3a0a6d6ecb5a9b38f875d2f4f62cb5a71947ac28',
      },
      {
        path: 'scripts/coverage/run.mjs',
        sha256: '87c5e8049444e8d5b6195b5d01ced2061420f04ed9a572a7e8f80f9b67a29d45',
      },
      {
        path: 'scripts/coverage/config.mjs',
        sha256: '9845f41bf51e01b1ec809c7515305ec2534aff59b9e7c3c7557db1c68bdcca35',
      },
      {
        path: 'scripts/coverage/metrics.mjs',
        sha256: '5bc99f26d81e11816a73f9d5e673769ed0ff1b0a7883eda7c130db1e4466dd74',
      },
      {
        path: 'scripts/coverage/inventory.mjs',
        sha256: '8a709dbd233b4108d1f624f8b74e3b5b225db0e7553dea31c2dd4bf36cf1b6a2',
      },
      {
        path: 'scripts/coverage/approved-test-retirements.mjs',
        sha256: '5a43a8cccde1289e24f5614ebb3b54af6a0b4f80d217d1c8cb9e67d92c738302',
      },
      {
        path: 'packages/pal-extract/src/resources/animation-assets.rng.pal.test.ts',
        sha256: '54c93e4df0dc4db712b4a5ca6a622da31d4a87849afbf5d31d07870a04f747f3',
      },
    ],
    packages: {
      'pal-extract': {
        before: {
          statements: { covered: 1366, total: 1810 },
          branches: { covered: 673, total: 796 },
          functions: { covered: 134, total: 193 },
          lines: { covered: 1199, total: 1590 },
        },
        after: {
          statements: { covered: 1366, total: 1810 },
          branches: { covered: 661, total: 790 },
          functions: { covered: 134, total: 193 },
          lines: { covered: 1199, total: 1590 },
        },
      },
    },
  },
  {
    id: 'review52-approved-video-guards-and-sprite-retirement-20261026',
    authority:
      'User2026-10-26 explicitly approved output symlink rejection/atomic publish and zero-caller sprite-wrapper retirement; standing instruction permits justified exact baseline changes without dead-code restoration or weak tests. This finite adjustment includes behavioral CLI guards, not just pure restructuring: CLI subprocess byte/error regressions pass but the standalone script is outside in-process V8 execution. Its new uncovered denominators stay visible. Exactly two per-file deltas explain the pal-extract package change; other six packages and their real gains are not rebased. One official collection reused; no metric tolerance, exclusion, rule or predicate change.',
    evidence: 'docs/tasks/evidence/QUALITY-REVIEW-52-CLOSEOUT-1/uniform.json',
    baselineSha256: '8851d8d5b176469254e5504a3971917f1f02aa5541f6fba62983d91a49469c4a',
    sources: [
      {
        path: 'packages/pal-extract/scripts/extract-videos.ts',
        sha256: 'af09a60afc0340809c0edaa4289dffe1700ebdffe1bb1ea49c58d70791d01f20',
      },
      {
        path: 'packages/pal-extract/src/resources/sprite.ts',
        sha256: '95e171528c60e7c06f3b82aade6e991bed39546b7cff93e62a69037334b15b9a',
      },
      {
        path: 'packages/pal-extract/src/output-boundary.ts',
        sha256: '2b7f92f1d5713dd9d1753c14917dca80582add06f304712be857d1cc4e6a0bdd',
      },
      {
        path: 'packages/pal-extract/src/cli-entrypoint-paths.test.ts',
        sha256: 'f622af31fdef664f7607681b0e9f04512709c1123e5adf7ac4a95aee4c607f2b',
      },
      {
        path: 'packages/pal-extract/src/resources/sprite.test.ts',
        sha256: '03b9a0a2172040c0fca3e823956029d1b45196dad6f3e460e4bb1fed555e803f',
      },
      {
        path: 'packages/pal-extract/src/resources/sprite.glm-runtime-resource.test.ts',
        sha256: 'c02fe8adea672225ac43017baa84d1b0039a23e762d6b24487455890e11acc80',
      },
      {
        path: 'packages/pal-extract/src/resources/misc-guards.kimi-r1.test.ts',
        sha256: '229c6433140e78fcb7df5a9e8a4e576698ff7cae3909011316f19718db2d9790',
      },
      {
        path: 'scripts/coverage/run.mjs',
        sha256: '87c5e8049444e8d5b6195b5d01ced2061420f04ed9a572a7e8f80f9b67a29d45',
      },
      {
        path: 'scripts/coverage/config.mjs',
        sha256: '9845f41bf51e01b1ec809c7515305ec2534aff59b9e7c3c7557db1c68bdcca35',
      },
      {
        path: 'scripts/coverage/metrics.mjs',
        sha256: '5bc99f26d81e11816a73f9d5e673769ed0ff1b0a7883eda7c130db1e4466dd74',
      },
      {
        path: 'scripts/coverage/approved-test-retirements.mjs',
        sha256: 'b86ca4f3d13fc0b2b5c05d87781bba2652ad518f40eadf2b569170b5e71f9c3d',
      },
    ],
    packages: {
      'pal-extract': {
        before: {
          statements: {
            covered: 1350,
            total: 1782,
          },
          branches: {
            covered: 648,
            total: 761,
          },
          functions: {
            covered: 133,
            total: 190,
          },
          lines: {
            covered: 1186,
            total: 1567,
          },
        },
        after: {
          statements: {
            covered: 1341,
            total: 1785,
          },
          branches: {
            covered: 646,
            total: 766,
          },
          functions: {
            covered: 132,
            total: 191,
          },
          lines: {
            covered: 1177,
            total: 1568,
          },
        },
      },
    },
  },
  {
    id: 'quality94-102-unused-menu-api-removal-20261025',
    authority:
      'User explicitly approved unused old-menu API deletion and the corresponding test retirement; standing authority permits justified exact structural rebaselining. Only the three unchanged-active-body helpers are recounted from old/current per-file official data. No uncovered-count increase in those files. Driver, Save API and IDB gains are excluded from the adjustment and retained; all other packages/scope/threshold algorithms unchanged. One official collection, original rejection retained, no recollection.',
    evidence: 'docs/tasks/evidence/CODE-QUALITY-94/approved-closeout/review.json',
    baselineSha256: '3bc57dac8baa099e65b84b43becfc25c4edba186a21e6e97659bf70989873ff8',
    sources: [
      {
        path: 'packages/game/src/core/menu/item-select.ts',
        sha256: '869e931e9fa5b0ccde9655514920e146ad3b827aa4be23fbbf614f7d90a0591d',
      },
      {
        path: 'packages/game/src/core/menu/player-status.ts',
        sha256: '55f0108d2f4ddfa0a45f8f00a83fe25bdd87230a51a1bc0448f2f0b414a87d2a',
      },
      {
        path: 'packages/game/src/core/menu/primitives.ts',
        sha256: '16dcc14b8a072542614f6456b4649f086c07059d06dd3df993ff522cab81d6e1',
      },
      {
        path: 'packages/game/src/core/menu/__tests__/primitives.test.ts',
        sha256: 'f2a43473509d2a9fd6ea9bba334b027e6398f4c6fdb2ffd971944e00ff0031c3',
      },
      {
        path: 'packages/game/src/core/menu/primitives.boundaries.test.ts',
        sha256: '78bfaff615553f6dcb1d0e1645969958a64691ffb61a0135c99d762885a17a9f',
      },
      {
        path: 'packages/game/src/core/menu/primitives.glm-phase1-leaves.test.ts',
        sha256: '3deb623f2073ddf3b08aa8f459cf177f0bf9aec9a4c62f6cfe0e021944f4b0f9',
      },
      {
        path: 'packages/game/src/core/menu/item-select.glm-phase1-leaves.test.ts',
        sha256: '767dc6720228343197421a3e4e2a80237ca87a30fa3c8f1cff0fb77cf72276fa',
      },
      {
        path: 'packages/game/src/core/menu/__tests__/item-magic-select.test.ts',
        sha256: '8bdf986b89edbc5f7b74cd28ae1eccea91854ea00861d5037e736d92cbfcc702',
      },
      {
        path: 'packages/game/src/core/menu/player-status.test.ts',
        sha256: '5c731ad6ff6766895e26c2d4551fb75881b6d8a00c83f517299eb4b98840ec1c',
      },
      {
        path: 'packages/game/src/core/menu/menu-driver.ts',
        sha256: '81db674f145043b7a78aea5ac705baa8c975502cbce66bcf88908574acd596f5',
      },
      {
        path: 'packages/game/src/core/save/api.ts',
        sha256: '385f8df40e4e2b804dbb86ecd23e49c10f4a46f4f7e6f742b56bbed4cf5e7cd8',
      },
      {
        path: 'packages/game/src/core/save/indexed-db.ts',
        sha256: '87f3f66db9595314df1756609dd73f8f00d355b4f34c0c002ff6dbf849a3ebb1',
      },
      {
        path: 'packages/game/src/core/save/__tests__/slot-domain.test.ts',
        sha256: 'e4d6d2a47f71d236e62337a1cc029ebeb56db2639c82369cdf88eb238279ebd0',
      },
      {
        path: 'scripts/coverage/run.mjs',
        sha256: '8bc85e90639bf707d25d96c3ee36fe84d67eae39596c6aa83454b51c9a1bf684',
      },
      {
        path: 'scripts/coverage/config.mjs',
        sha256: '9845f41bf51e01b1ec809c7515305ec2534aff59b9e7c3c7557db1c68bdcca35',
      },
      {
        path: 'scripts/coverage/metrics.mjs',
        sha256: '5bc99f26d81e11816a73f9d5e673769ed0ff1b0a7883eda7c130db1e4466dd74',
      },
      {
        path: 'scripts/coverage/approved-test-retirements.mjs',
        sha256: 'f87270fb2290cb0f232a1fd402a6d0f4e859f8f2fba9e8f24404b520a9b16bf2',
      },
    ],
    packages: {
      game: {
        before: {
          statements: {
            covered: 15432,
            total: 17106,
          },
          branches: {
            covered: 9914,
            total: 12247,
          },
          functions: {
            covered: 1869,
            total: 2153,
          },
          lines: {
            covered: 13766,
            total: 15000,
          },
        },
        after: {
          statements: {
            covered: 15384,
            total: 17057,
          },
          branches: {
            covered: 9884,
            total: 12216,
          },
          functions: {
            covered: 1850,
            total: 2134,
          },
          lines: {
            covered: 13726,
            total: 14960,
          },
        },
      },
    },
  },
  {
    id: 'pre94-cli-stage-structural-recount-20261025',
    authority:
      'User standing authority: justified structural refactoring may update exact baseline; no dead-code restoration, weak tests or metric tolerance. Nine-file CLI stage split has whole-body reconstruction proofs, unchanged 39 real CLI contracts/child execution and byte-identical 809 output files. Parent V8 does not instrument CLI child processes. Only structural statement/function/line deltas rebased; events/slice behavioral gains and branch floor are preserved. One original official collection retained, no recollection.',
    evidence: 'docs/tasks/evidence/QUALITY-PRE94-RETROSPECTIVE-1/final-pre94-gates/recount.json',
    baselineSha256: '251bd24327f3fd792aaa706e49a8325dea990e4b50f1d4d78def03a48dc3394a',
    sources: [
      {
        path: 'packages/pal-extract/src/cli.ts',
        sha256: '1e467403d0bce8f169b0d4be83dd8dfdb02c22831ed2929374a711002eb54387',
      },
      {
        path: 'packages/pal-extract/src/io/read.ts',
        sha256: '2dcd57f6a51469b9ce5b50d50a817e0922295e3281ef895c8a03e66a42ce75e2',
      },
      {
        path: 'packages/pal-extract/src/resources/data-assets.ts',
        sha256: 'e1e1a9cee093d57bfbcf9080b920a75087a0388c0f3f77e5b53ea17e7feeb11d',
      },
      {
        path: 'packages/pal-extract/src/resources/animation-assets.ts',
        sha256: 'ba474bac4b6dc2dcb034f165a92d25186f2a29a6343bad835016ce04e58645b9',
      },
      {
        path: 'packages/pal-extract/src/resources/bitmap-assets.ts',
        sha256: 'd468feacaf206d7f053d1fec47d23579009678104206bfdcfcfdf0126a6f80d5',
      },
      {
        path: 'packages/pal-extract/src/resources/sprite-assets.ts',
        sha256: '1769334589117d87db9bf82e2c589a5f5c0897bbb7d090d390bb1f97a84e97af',
      },
      {
        path: 'packages/pal-extract/src/resources/sound-assets.ts',
        sha256: '38a20ddb87e56e7c4a47fe8aeb5253a8fb6f6a9b5c4e915da9d9c2a248b3fb0b',
      },
      {
        path: 'packages/pal-extract/src/resources/lookup-assets.ts',
        sha256: '02edaa5ba40a47fdf7a4590f5da4c4933ba9176ebd0eb9b3ce28130b8963ec28',
      },
      {
        path: 'packages/pal-extract/src/resources/world-assets.ts',
        sha256: '6618ee3e1129036411230c215e7cfffeb77ab99b00d5b189f1655e615d9d62c7',
      },
      {
        path: 'packages/pal-extract/src/cli-battle-assets.glm-q.test.ts',
        sha256: 'acf20e9fda9aa82c66b64734a04344a410ab22cc5b4622727ae7b46966123fdc',
      },
      {
        path: 'packages/pal-extract/src/cli-entrypoint-paths.test.ts',
        sha256: '77d75e081d309cde9a917308ac2407fa136690ce42e71b7bf015c9f4fdbf5519',
      },
      {
        path: 'packages/pal-extract/src/cli-error-exits.kimi-r1.test.ts',
        sha256: '586c8987a642a1212d3d690da8775d3df2851c2b736afa3db0a7757ad117b16f',
      },
      {
        path: 'packages/pal-extract/src/cli-font-lookup.glm-q.test.ts',
        sha256: '724102f0cc54b03400c287453ef2e3a60a04a946118a0ba636e95e0d30880a21',
      },
      {
        path: 'packages/pal-extract/src/cli-global-entries.glm-q.test.ts',
        sha256: 'f23e419c1849b7c25d4530332bbb071e2830e2431f215c6750da69ab8f4b6d89',
      },
      {
        path: 'packages/pal-extract/src/cli-isolated.glm-q.test.ts',
        sha256: '1b05cc32c9341086d46975558bfa1e145d81d3a0ee2a8dc26ca99e9cf664491c',
      },
      {
        path: 'packages/pal-extract/src/events/slice.ts',
        sha256: '5f1640541831116b78bf4fb1c701dd0f70d47b90981599b7bb6a6a5e747b3c8d',
      },
      {
        path: 'packages/pal-extract/vitest.config.ts',
        sha256: '34a27a3287b44e6986ecc51fa51b18511b677bfb9a13890447adf3bd673b2f64',
      },
      {
        path: 'scripts/coverage/config.mjs',
        sha256: '9845f41bf51e01b1ec809c7515305ec2534aff59b9e7c3c7557db1c68bdcca35',
      },
      {
        path: 'scripts/coverage/run.mjs',
        sha256: '8bc85e90639bf707d25d96c3ee36fe84d67eae39596c6aa83454b51c9a1bf684',
      },
      {
        path: 'scripts/coverage/approved-test-retirements.mjs',
        sha256: '1fba6c83a9867a411fc674ae304bf623bd9cee5ad91a893cee6fa4f2941fbb31',
      },
    ],
    packages: {
      'pal-extract': {
        before: {
          statements: {
            covered: 1361,
            total: 1741,
          },
          branches: {
            covered: 643,
            total: 758,
          },
          functions: {
            covered: 133,
            total: 161,
          },
          lines: {
            covered: 1199,
            total: 1540,
          },
        },
        after: {
          statements: {
            covered: 1343,
            total: 1775,
          },
          branches: {
            covered: 643,
            total: 758,
          },
          functions: {
            covered: 133,
            total: 190,
          },
          lines: {
            covered: 1181,
            total: 1562,
          },
        },
      },
    },
  },
  {
    id: 'pre94-number-shared-blit-recount-20261024',
    authority:
      'User standing authority permits exact baseline adjustment for justified refactoring. Only draw-number source coverage changes: shared existing blit replaces byte-equivalent private body; approved nonfinite guard offsets part of removed covered code. Source remains100% (statements37→32, branches11 unchanged, functions2→1, lines33→29). No tests retired; all13 existing identities retained and4 meaningful cases added. Only game statements/functions/lines rebased to measured counts; all other metrics/packages/scopes/rules unchanged. Full original policy rejection and same single official collection retained.',
    evidence: 'docs/tasks/evidence/QUALITY-PRE94-RETROSPECTIVE-1/3k-number-quality/review.json',
    baselineSha256: '1bcc9268a3d062cd2348ecd2191d1894650fe0d338f0828dd35ff0a538255f84',
    sources: [
      {
        path: 'packages/game/src/present/draw-number.ts',
        sha256: '148ad2df307b8b9aa316662d71440153762714fdc0027a5c3486e3f7af8e3684',
      },
      {
        path: 'packages/game/src/present/draw-number-slots.grok-r1.test.ts',
        sha256: '6cb8a530e70a1797a35e1795cffd70e78353ccd4f7119f8bc960ffaa5b37e28c',
      },
      {
        path: 'packages/game/src/present/draw-number-nonfinite.test.ts',
        sha256: 'd4169c259788e16a080762f332665a514c80a3ea6f0aff3f3f094478f6c78f7c',
      },
      {
        path: 'packages/game/src/present/draw-number.test.ts',
        sha256: '4251c96b758cb2eae081861eada535db545e695e636239cc408e0a795ec03e9e',
      },
      {
        path: 'packages/game/src/present/blit-indexed-sprite.ts',
        sha256: '28b22d87ba93cac1b09b8c2b909b65fed9ca075d3e079f7fab3a1919170f4c8f',
      },
      {
        path: 'scripts/coverage/config.mjs',
        sha256: '9845f41bf51e01b1ec809c7515305ec2534aff59b9e7c3c7557db1c68bdcca35',
      },
      {
        path: 'scripts/coverage/run.mjs',
        sha256: '8bc85e90639bf707d25d96c3ee36fe84d67eae39596c6aa83454b51c9a1bf684',
      },
    ],
    packages: {
      game: {
        before: {
          statements: {
            covered: 15272,
            total: 17039,
          },
          branches: {
            covered: 9880,
            total: 12220,
          },
          functions: {
            covered: 1829,
            total: 2127,
          },
          lines: {
            covered: 13618,
            total: 14940,
          },
        },
        after: {
          statements: {
            covered: 15267,
            total: 17034,
          },
          branches: {
            covered: 9880,
            total: 12220,
          },
          functions: {
            covered: 1828,
            total: 2126,
          },
          lines: {
            covered: 13614,
            total: 14936,
          },
        },
      },
    },
  },
  {
    id: 'pre94-battle-present-dedup-recount-20261023',
    authority:
      'Standing user authority permits exact baseline adjustment for justified refactoring and proven weak-test retirement. Two identical blits become one; unused idle helper and always-false target-arrow path removed. Six-person unsupported smoke and the incorrectly ignored showBattleMessage input no longer receive incidental branch credit. Remaining message lifecycle stays review. Exact old/new contracts, six-file coverage deltas, original rejection and single official collection retained. Only game branches/functions comparison rebased; statements/lines still ratchet from the old value. No rule, exclusion, tolerance or behavior change.',
    evidence:
      'docs/tasks/evidence/QUALITY-PRE94-RETROSPECTIVE-1/battle-present-quality/review.json',
    baselineSha256: '04adac41f64db1d1906942c601dc28e89768f3f50c2f02a56fd62f50906cb31d',
    sources: [
      {
        path: 'packages/game/src/present/battle/draw-battle-settlement.ts',
        sha256: '86e247937a178a7052b7c30ed18fe842ba063b97cfdd27602598de9c2290450e',
      },
      {
        path: 'packages/game/src/present/battle/draw-battle-sprites.ts',
        sha256: '3fc14745f59a500b8417db1dd0b7757d3279c54df778c91d0874942bbd295540',
      },
      {
        path: 'packages/game/src/present/battle/draw-battle-ui.ts',
        sha256: '96714e12d8a34a07bf440f39f559d8f74af894c95e526d00a6ba305dd6e4c37c',
      },
      {
        path: 'packages/game/src/present/battle/present-battle.ts',
        sha256: '75dc24f5a931a4a8642c289e53b8027be9f8da3af480049442c62954c8b6b3e8',
      },
      {
        path: 'packages/game/src/present/battle/blit-ui-frame.ts',
        sha256: '7635925cacad5e9642e34ec9b5e487daf4a67ac7ef8ec03e071ebad4f1b19103',
      },
      {
        path: 'packages/game/src/present/battle/__tests__/draw-battle-sprites.test.ts',
        sha256: '7cd301dd7793d46158b3ff2ce9795c685ce6df42e49d38b07a7f668a69b9dc2e',
      },
      {
        path: 'packages/game/src/present/battle/__tests__/draw-battle-ui.test.ts',
        sha256: '04ede6eb0d4e913868d4d1f1c211af2495d41cf0598633535af4cbb41d1457bd',
      },
      {
        path: 'packages/game/src/present/battle/__tests__/present-battle.test.ts',
        sha256: '1867a092d5873b149574fdafb4602b062845ee2487f706de1b2e69f08f258d0d',
      },
      {
        path: 'packages/game/src/present/battle/draw-battle-settlement.glm-phase1-leaves.test.ts',
        sha256: 'b321f904c77031a3cbbb4b9d5e205bfc3024a6b2e8abea256ad6620adf16b8ca',
      },
      {
        path: 'packages/game/src/present/battle/draw-battle-sprites.glm-phase1-leaves.test.ts',
        sha256: '2891953e04cfb5200dad7bafb2985fb63a39fb3dd750a70b62c390027810320e',
      },
      {
        path: 'packages/game/src/present/battle/draw-battle-ui.glm-phase1-leaves.test.ts',
        sha256: '6dcd3bc9ca16f22c9daae99bf853452bd641ad5ab9dfcde1c6c1b00debc1ef60',
      },
      {
        path: 'packages/game/src/present/battle/battle-settlement-pixels.grok-r1.test.ts',
        sha256: '58af32b51be9a025ea5f12607750cb6cbc7e1850a7782e0db2e3d63417616493',
      },
      {
        path: 'packages/game/src/present/battle/battle-sprite-pixels.grok-r1.test.ts',
        sha256: '5b63c47a79607ca9100299fbe534fb11657e9972b1423c0fa31fe9b7f494e126',
      },
      {
        path: 'packages/game/src/present/battle/battle-ui-pixels.grok-r1.test.ts',
        sha256: 'a82d686149c924abd845c4ee62f951f7e3e7166f7025cb997b1ddd67aa8136b9',
      },
      {
        path: 'packages/game/src/core/battle/battle-positions.ts',
        sha256: 'd068e5b70e39af41d57672c9ccb7d952184e76de8836865756f714657d3e372d',
      },
      {
        path: 'scripts/coverage/config.mjs',
        sha256: '9845f41bf51e01b1ec809c7515305ec2534aff59b9e7c3c7557db1c68bdcca35',
      },
      {
        path: 'scripts/coverage/run.mjs',
        sha256: '8bc85e90639bf707d25d96c3ee36fe84d67eae39596c6aa83454b51c9a1bf684',
      },
      {
        path: 'scripts/coverage/approved-test-retirements.mjs',
        sha256: '08dfbba7516defe64752ad5f3d30651e01364b527b6b3ed48e9e6d9e29530d03',
      },
    ],
    packages: {
      game: {
        before: {
          statements: {
            covered: 15288,
            total: 17074,
          },
          branches: {
            covered: 9904,
            total: 12274,
          },
          functions: {
            covered: 1835,
            total: 2135,
          },
          lines: {
            covered: 13628,
            total: 14962,
          },
        },
        after: {
          statements: {
            covered: 15288,
            total: 17074,
          },
          branches: {
            covered: 9891,
            total: 12264,
          },
          functions: {
            covered: 1832,
            total: 2132,
          },
          lines: {
            covered: 13628,
            total: 14962,
          },
        },
      },
    },
  },
  {
    id: 'pre94-follower-walking-guard-recount-20261023',
    authority:
      'User standing authority permits exact baseline adjustment for justified refactoring. Current3k removes a redundant walking test after the nonwalking branch returns; sole production collision callback does not mutate walking. Same16 retained tests before/current V8: covered statement -1, branches covered -1/total -2 (the unreachable nonwalking arm), functions/lines unchanged. No thresholds, tolerance, scope, or formulas changed.',
    evidence:
      'docs/tasks/evidence/QUALITY-PRE94-RETROSPECTIVE-1/present-primitives-quality/review.json',
    baselineSha256: '9d3d6ab2358d23faa7399097486f1b817706839a57edad8de18670575a3da890',
    sources: [
      {
        path: 'packages/game/src/present/follower-pos.ts',
        sha256: '1a55cf4137c888e12ba3660d9006367fcef8fb82cdff7e4c3ec2a8a0c0397ca6',
      },
      {
        path: 'packages/game/src/present/follower-pos.test.ts',
        sha256: '2c6989647938b42e379a0ffaee99baa64aec72b9544da42a44033c58dfb8576c',
      },
      {
        path: 'packages/game/src/present/follower-pos-axis.grok-r1.test.ts',
        sha256: '6d838ab74b66081af05cbda9c33641cbed9493d88113940c8698f9081177f7b7',
      },
      {
        path: 'packages/game/src/present/present.ts',
        sha256: 'a95de9032a6fbed6500ea11151b04a010f05ffb6d1ee2fd89dffc2bd2c31a2b5',
      },
    ],
    packages: {
      game: {
        before: {
          statements: { covered: 15289, total: 17075 },
          branches: { covered: 9905, total: 12276 },
          functions: { covered: 1835, total: 2135 },
          lines: { covered: 13628, total: 14962 },
        },
        after: {
          statements: { covered: 15288, total: 17074 },
          branches: { covered: 9904, total: 12274 },
          functions: { covered: 1835, total: 2135 },
          lines: { covered: 13628, total: 14962 },
        },
      },
    },
  },
  {
    id: 'pre94-time-format-private-default-recount-20261023',
    authority:
      'User standing authority permits exact baseline adjustment for justified refactoring without restoring dead code or weak tests. Current3j removes only unexported pad width default; all six callers pass one argument and fixed width2 is unchanged. Same14 unchanged strong tests before/current V8 prove only one covered default-arg branch removed (line2,37hits); all other branch locations/hits and statements/functions/lines unchanged. Pin complete old baseline and four source/test bytes. No tolerance, scope/comparator/timeout or behavior change.',
    evidence: 'docs/tasks/evidence/QUALITY-PRE94-RETROSPECTIVE-1/3j-tools-quality/review.json',
    baselineSha256: '4fdc2286c5338060524aaf6c160f08797cbbd681f23c0499318ead4027171187',
    sources: [
      {
        path: 'packages/game/src/tools/speedrun/time-format.ts',
        sha256: 'ba19622f9f2f969a58e5f88fb6ca5c32983931493915a769afb4f72553c32a92',
      },
      {
        path: 'packages/game/src/tools/speedrun/time-format.test.ts',
        sha256: '61046994eb6a6dd74a1fc16df10f6411aa470565fe30d94bbd34fbb174a9be75',
      },
      {
        path: 'packages/game/src/tools/speedrun/time-format.boundaries.test.ts',
        sha256: 'ce31751bf2f91e1707bea710ae157e7bd15094d802c3757f9c896c1f60d9051f',
      },
      {
        path: 'packages/game/src/tools/speedrun/time-format.glm-phase1-leaves.test.ts',
        sha256: '79411da90343bc7a2346df5e4743c3ab47146df823e15d160e9f20d7ecab5076',
      },
    ],
    packages: {
      game: {
        before: {
          statements: {
            covered: 15289,
            total: 17075,
          },
          branches: {
            covered: 9906,
            total: 12277,
          },
          functions: {
            covered: 1835,
            total: 2135,
          },
          lines: {
            covered: 13628,
            total: 14962,
          },
        },
        after: {
          statements: {
            covered: 15289,
            total: 17075,
          },
          branches: {
            covered: 9905,
            total: 12276,
          },
          functions: {
            covered: 1835,
            total: 2135,
          },
          lines: {
            covered: 13628,
            total: 14962,
          },
        },
      },
    },
  },
  {
    id: 'pre94-precache-private-formatter-recount-20261023',
    authority:
      'User standing authority permits exact baseline adjustment for justified refactoring; current3i scope includes reuse, test quality and concentrated final coverage. Consolidate two byte-for-byte same-input MiB formatter arrows into one private named formatter. Frozen same35 strong tests old/current V8 independently measure only covered counters removed:3statements/1function/1line, zero branch delta, all uncovered counters unchanged. TS normalized full-body proof checks the shared expression against both old arrows. Only these game counters rebased against this complete baseline; no tolerance, scope, comparator or project behavior changed.',
    evidence:
      'docs/tasks/evidence/QUALITY-PRE94-RETROSPECTIVE-1/3i-dialog-precache/quality-closeout/review.json',
    baselineSha256: '63e37d95e612ff31b62749f16c1673e27a242c893cfb13906dd7e10d6809e162',
    sources: [
      {
        path: 'packages/game/src/shell/precache-ui.ts',
        sha256: 'c4cd5d12f0bc2dbcc070f5ddcfbb98757353f238bf1b498b3bd15f3d4f87d614',
      },
      {
        path: 'packages/game/src/shell/precache-client.ts',
        sha256: 'abba42fb5f84f0c04f97f1ee589d5cb933ded67cef7e52c0a8a835d9a1930694',
      },
      {
        path: 'packages/game/src/shell/trademark-fallback.ts',
        sha256: 'ad6995cb2b1927d569400cb8f2ec391c6838713af4e611288d41d0fd307308ee',
      },
      {
        path: 'packages/game/src/shell/precache-ui.test.ts',
        sha256: '07fff6677212ba351c0e9cef53c3e93725627253151760e7824353bc9d2eb16d',
      },
      {
        path: 'packages/game/src/shell/precache-ui-host.grok-r1.test.ts',
        sha256: 'fa3bd28549ee88ca59711a90ca10270db7e296f330d4309c4ade63eef1dd013f',
      },
      {
        path: 'packages/game/src/shell/precache-client.test.ts',
        sha256: '28ce0d5003acf0b193eb544daae13f93ae6f76d20d1fa71e65b2dc861be0b2c1',
      },
      {
        path: 'packages/game/src/shell/precache-client.glm-phase1-leaves.test.ts',
        sha256: '67256f548bd47c406cfecaaedd1bcff9dec9ad005d5a3342ffeea5f1b717be5c',
      },
      {
        path: 'packages/game/src/shell/trademark-fallback.test.ts',
        sha256: '20ef23c546e899e2325d7720420a14697282b11c8b98e6bb8bbe919bba5ffe47',
      },
      {
        path: 'packages/game/src/shell/trademark-splash.grok-r1.test.ts',
        sha256: 'c5d2cfdce1a5b5d6372a1ee5249936be3e93beffd3b167f9579910ec010eb00b',
      },
      {
        path: 'packages/game/src/__tests__/precache-ui-host.ts',
        sha256: '4f2cc02f49b8d0885d33d8ca9581b64d5835918fafb6b0de8aebd97a64d87997',
      },
      {
        path: 'packages/game/src/__tests__/precache-client-host.ts',
        sha256: '973b3a485956111622f1b1bd9be058f1da52cb20ec17b0020ce855fb7e724694',
      },
      {
        path: 'scripts/coverage/approved-test-retirements.mjs',
        sha256: '70811672262ddf2d5541281666fa444497f389b81275c48e90e5bc683d3df63b',
      },
      {
        path: 'scripts/coverage/approved-test-retirements.test.mjs',
        sha256: 'e7a12869bd4940f733ebd5c51a09ee7295896c0500c4601377f454d17c80882e',
      },
    ],
    packages: {
      game: {
        before: {
          statements: {
            covered: 15290,
            total: 17078,
          },
          branches: {
            covered: 9904,
            total: 12277,
          },
          functions: {
            covered: 1835,
            total: 2136,
          },
          lines: {
            covered: 13627,
            total: 14963,
          },
        },
        after: {
          statements: {
            covered: 15287,
            total: 17075,
          },
          branches: {
            covered: 9904,
            total: 12277,
          },
          functions: {
            covered: 1834,
            total: 2135,
          },
          lines: {
            covered: 13626,
            total: 14962,
          },
        },
      },
    },
  },
  {
    id: 'pre94-ui-frame-index-main-sync-recount-20261022',
    authority:
      'User standing authority allows exact coverage recount for justified cleanup, without restoring dead code or weak tests. Approved UI original-index fix removes success-only packing, 1 function/2 statements/2 branches/1 line; all removed counters were covered. Existing three uncovered diagnostic lines are unchanged. Only game counters rebased by the measured single-source delta; all other baseline floors, scope, predicates and configuration unchanged. Latest main6a29 contains separate script fixes and a measured baseline; repeat only the same already measured loader structural delta against this exact full baseline. No other counter adjusted.',
    evidence: 'docs/tasks/evidence/QUALITY-PRE94-RETROSPECTIVE-1/3h/assets-quality/main-sync.json',
    baselineSha256: 'ac88089bea8aeeff7a7451b84a9215a5cd910a3b866357a11cae4855d43b2c6c',
    sources: [
      {
        path: 'packages/game/src/__tests__/grok-render-r1/legal-host.ts',
        sha256: '895cd55fee073b5f0a7a286af31bbeab2e41d4fc0829306d773c8681184c4bcc',
      },
      {
        path: 'packages/game/src/assets/load-all-assemble.grok-r1.test.ts',
        sha256: '1d21d4085cc12a016be2468928a8eb876fb5eb7ae337339463e0cf0eaee72228',
      },
      {
        path: 'packages/game/src/assets/load-all-recover.grok-r1.test.ts',
        sha256: 'bafbf8a7c6ca9b3197ea764cf112df7a94ca77f010527a264fc93fcd2059e059',
      },
      {
        path: 'packages/game/src/assets/load-all-ui-frame-identity.test.ts',
        sha256: '590c3f5a389f6267d547e8ab22644eabd435f2eeb47b3727d45b41a4203a9c87',
      },
      {
        path: 'packages/game/src/assets/loader.test.ts',
        sha256: '9bfb8abd59603935e60ce8ee2baa2e9510b18a336244dc788bf272e12c01b437',
      },
      {
        path: 'packages/game/src/assets/loader.ts',
        sha256: '9c3c3a333e5b04d25cd220e17d04863b0ff5c759e273d05c3b82af758756788f',
      },
      {
        path: 'packages/game/src/assets/rle-decode.ts',
        sha256: '28d312c4792b1cc6c7f2d4f156a764aab80e98f3228a47c567cc40a9a8d1603f',
      },
      {
        path: 'scripts/coverage/approved-test-retirements.mjs',
        sha256: 'd8c128d29f50d815840591e8d1d47256ac2add15f62fea8a8682accf6a8f7c25',
      },
      {
        path: 'scripts/coverage/approved-test-retirements.test.mjs',
        sha256: '528bd0caef8d403f5d518bac15a41aa58a8d5b19b504b4c68e034252b88232c3',
      },
    ],
    packages: {
      game: {
        before: {
          statements: {
            covered: 14813,
            total: 16569,
          },
          branches: {
            covered: 9601,
            total: 11920,
          },
          functions: {
            covered: 1762,
            total: 2056,
          },
          lines: {
            covered: 13211,
            total: 14526,
          },
        },
        after: {
          statements: {
            covered: 14811,
            total: 16567,
          },
          branches: {
            covered: 9599,
            total: 11918,
          },
          functions: {
            covered: 1761,
            total: 2055,
          },
          lines: {
            covered: 13210,
            total: 14525,
          },
        },
      },
    },
  },
  {
    id: 'pre94-ui-frame-index-assembly-recount-20261022',
    authority:
      'User standing authority allows exact coverage recount for justified cleanup, without restoring dead code or weak tests. Approved UI original-index fix removes success-only packing, 1 function/2 statements/2 branches/1 line; all removed counters were covered. Existing three uncovered diagnostic lines are unchanged. Only game counters rebased by the measured single-source delta; all other baseline floors, scope, predicates and configuration unchanged.',
    evidence:
      'docs/tasks/evidence/QUALITY-PRE94-RETROSPECTIVE-1/3h/assets-quality/fixture-refresh.json',
    baselineSha256: 'a2beab0a46435a9bd17c877f2e858a787295a1b621689a1d3502d967f07eda3f',
    sources: [
      {
        path: 'packages/game/src/__tests__/grok-render-r1/legal-host.ts',
        sha256: '895cd55fee073b5f0a7a286af31bbeab2e41d4fc0829306d773c8681184c4bcc',
      },
      {
        path: 'packages/game/src/assets/load-all-assemble.grok-r1.test.ts',
        sha256: '1d21d4085cc12a016be2468928a8eb876fb5eb7ae337339463e0cf0eaee72228',
      },
      {
        path: 'packages/game/src/assets/load-all-recover.grok-r1.test.ts',
        sha256: 'bafbf8a7c6ca9b3197ea764cf112df7a94ca77f010527a264fc93fcd2059e059',
      },
      {
        path: 'packages/game/src/assets/load-all-ui-frame-identity.test.ts',
        sha256: '590c3f5a389f6267d547e8ab22644eabd435f2eeb47b3727d45b41a4203a9c87',
      },
      {
        path: 'packages/game/src/assets/loader.test.ts',
        sha256: '9bfb8abd59603935e60ce8ee2baa2e9510b18a336244dc788bf272e12c01b437',
      },
      {
        path: 'packages/game/src/assets/loader.ts',
        sha256: '9c3c3a333e5b04d25cd220e17d04863b0ff5c759e273d05c3b82af758756788f',
      },
      {
        path: 'packages/game/src/assets/rle-decode.ts',
        sha256: '28d312c4792b1cc6c7f2d4f156a764aab80e98f3228a47c567cc40a9a8d1603f',
      },
      {
        path: 'scripts/coverage/approved-test-retirements.mjs',
        sha256: 'b5b3bbb04edb4bfd9b52fcd929b0f75fa6994ab2a26f1facd88b34392396607a',
      },
      {
        path: 'scripts/coverage/approved-test-retirements.test.mjs',
        sha256: 'ffd6288b09072d7317308829575ba77d94b43b1d5f503f437fa356346f59b425',
      },
    ],
    packages: {
      game: {
        before: {
          statements: {
            covered: 14785,
            total: 16542,
          },
          branches: {
            covered: 9576,
            total: 11892,
          },
          functions: {
            covered: 1756,
            total: 2050,
          },
          lines: {
            covered: 13184,
            total: 14498,
          },
        },
        after: {
          statements: {
            covered: 14783,
            total: 16540,
          },
          branches: {
            covered: 9574,
            total: 11890,
          },
          functions: {
            covered: 1755,
            total: 2049,
          },
          lines: {
            covered: 13183,
            total: 14497,
          },
        },
      },
    },
  },
  {
    id: 'pre94-basic-typed-fixture-recount-20261022',
    authority:
      '用户2026-10-20/21允许合理重构与测试质量整改的覆盖率下降精确调整baseline，禁止恢复死代码/堆弱测试。原7例用合法typed BattleState代替三字段强转；protect未定义回退与缺动画锚的即时数字分支不再被旧伪fixture偶然覆盖。仅game已覆盖branch9557→9555，其它旧指标下限保持；无规则/谓词/范围/超时变化。',
    evidence: 'docs/tasks/evidence/QUALITY-PRE94-RETROSPECTIVE-1/game-actions-mobile/recount.json',
    baselineSha256: '33dd8c7315460e96caca0632fe24080f656935e6f0a11f8944f8b9af21d5c97d',
    sources: [
      {
        path: 'packages/game/src/__tests__/glm-next-wave/H/harness.ts',
        sha256: '0c3b15371cda3f5a0e936c7c1e73dee516617f239dbc4e3c6a4c3ea3cd9640e0',
      },
      {
        path: 'packages/game/src/analytics/install-analytics.test.ts',
        sha256: '3780e1911f96d60f8ef75cd3cce40909cb116713b31b905a0fd4b321c93bd300',
      },
      {
        path: 'packages/game/src/core/battle/__tests__/actions.test.ts',
        sha256: '0bd0e53f63267b9212b34c7df6162413686eb4ecabee0c5f0b44fd880e5cb31a',
      },
      {
        path: 'packages/game/src/core/battle/__tests__/attack-mate.test.ts',
        sha256: '9c5df1343e7d51d4ddb0b87ce75cc78c93a208182fa6bca8c953fdef5d0f1c8d',
      },
      {
        path: 'packages/game/src/core/battle/actions/attack-mate.ts',
        sha256: '217f36879c652d015b3dc26302d6b67db7dcc3c380f8bfa030d4094999458591',
      },
      {
        path: 'packages/game/src/core/battle/actions/attack.ts',
        sha256: '30e61e9fcbf5578391effce111c98e9b73c2d4abeef2934e3441b84d27ae1374',
      },
      {
        path: 'packages/game/src/core/battle/actions/flee.ts',
        sha256: '9baeac60c72bfec5c04dfa6e7e534ff1f53c351965025cdbb1a4b544eb6bf463',
      },
      {
        path: 'packages/game/src/core/battle/battle-state.ts',
        sha256: '584fab309cc044973207f0ea4d44e3a48bff11c3b1d7ae0d0287a6c2d8774c86',
      },
      {
        path: 'packages/game/src/core/battle/battle-system.ts',
        sha256: '784961100c58233d34c7294615112bc19faf80efa49a58b44ceb23444cfc9874',
      },
      {
        path: 'packages/game/src/shell/avi-player.glm-next-wave.test.ts',
        sha256: '8b154915ffdcb01f7d0d31b761f85a621c4db4c11e4762686b9fb5b4866a08bf',
      },
      {
        path: 'packages/game/src/shell/avi-player.ts',
        sha256: 'dcb53dc1f6b4ce8f35208362be06f7edd806b3cd32f195b06bc8170f4e4e2834',
      },
      {
        path: 'packages/game/src/tools/display-scale.ts',
        sha256: '1485971b96faead4c8ef1acb3e1bdd5257a2c1755595d5f110db3a54e7c84df6',
      },
      {
        path: 'packages/game/src/tools/fps-overlay.ts',
        sha256: 'a6487b7d2b6ee2f5fe597d4fdfec11cd9c2ee9407f8fcfff580468b289c98020',
      },
    ],
    packages: {
      game: {
        before: {
          statements: {
            covered: 14755,
            total: 16514,
          },
          branches: {
            covered: 9557,
            total: 11869,
          },
          functions: {
            covered: 1749,
            total: 2044,
          },
          lines: {
            covered: 13160,
            total: 14476,
          },
        },
        after: {
          statements: {
            covered: 14755,
            total: 16514,
          },
          branches: {
            covered: 9555,
            total: 11869,
          },
          functions: {
            covered: 1749,
            total: 2044,
          },
          lines: {
            covered: 13160,
            total: 14476,
          },
        },
      },
    },
  },
  {
    id: 'pre94-extract-control-and-io-recount-20261022',
    authority:
      'User2026-10-20/21 authorizes exact baseline adjustment for reasonable refactor,never dead-code restoration or weak tests;2026-10-22 approves the two slice control fixes. Standing authorization permits file reorganization. This finite recount covers deduplicated BFS and unchanged moved IO/music bodies only; no rule/selection/threshold relaxation.',
    evidence: 'docs/tasks/evidence/QUALITY-PRE94-RETROSPECTIVE-1/cli-io-closeout/review.json',
    baselineSha256: '131f7ec3de15f966fcddb4f218b971861b2b1f95282a27245687ddb77c3ad692',
    sources: [
      {
        path: 'packages/pal-extract/README.md',
        sha256: 'ef3fc9f781bbe58504e5bce6b8736162f894ad254b82fce645bb708a5205b3b2',
      },
      {
        path: 'packages/pal-extract/audit-data-mkf.mjs',
        sha256: 'dc6d386620a54dc8f3036b754f0cc1173fa037a40c9f19e85936cd61f818afc5',
      },
      {
        path: 'packages/pal-extract/package.json',
        sha256: 'c267ca338e26c4a5e0a4b24bde218bf32f16adfcb1f122cb689b04d07f229f34',
      },
      {
        path: 'packages/pal-extract/scripts/extract-videos.ts',
        sha256: '0c149a276bca4fe592142ddfeef06c2268c1642e03dcf05883f5292cbbc22218',
      },
      {
        path: 'packages/pal-extract/scripts/find-scenes-without-setpartypos.mjs',
        sha256: 'da5d9bc73921f38a2fd5b525761379647a1241ff570021cd8a4dc8e6c11900d9',
      },
      {
        path: 'packages/pal-extract/scripts/grep-sdlpal-chunks.ts',
        sha256: '3539416fef83525ddc76c93562e7c29191038db52d3c1ecd0181156517b7061f',
      },
      {
        path: 'packages/pal-extract/src/__tests__/asset-manifest.boundaries.test.ts',
        sha256: '46866511c87751ad77f2d43763d04beb3947b69046877a1f9601342f811f6b86',
      },
      {
        path: 'packages/pal-extract/src/__tests__/asset-manifest.test.ts',
        sha256: '47e20b7d623e3549cd43271a321c349bb749684c6d88f4a7487474060bc11d00',
      },
      {
        path: 'packages/pal-extract/src/__tests__/cli-host.test.ts',
        sha256: '9095e62d4768e00a0ce374685e39f1e807c0ea674735c2be6941881f95ae4177',
      },
      {
        path: 'packages/pal-extract/src/__tests__/cli-host.ts',
        sha256: '6da3976c58acf663493472e23bddb6ad7eb9382d11c5257b9a3153445b23ea95',
      },
      {
        path: 'packages/pal-extract/src/__tests__/glm-foundation-fixtures.ts',
        sha256: 'dedcadf9aa816f9b64e01acb840d405dfae89f2eb1e407efd1cc1cd9d3a30ba8',
      },
      {
        path: 'packages/pal-extract/src/__tests__/glm-q/cli-global-entry-inputs.ts',
        sha256: '855cf2a0031725eb6af1f944c4ad7b7b67082031dd7bea038d6b0054fd915239',
      },
      {
        path: 'packages/pal-extract/src/__tests__/glm-q/cli-pipeline-inputs.ts',
        sha256: 'ef6393d93a79eba8ab3d1cdbc87e8ddcf2ce32887ee920fa99d8970936597dbd',
      },
      {
        path: 'packages/pal-extract/src/__tests__/glm-q/yj2-encoder.ts',
        sha256: '7fd2291608c9a2581adafb86a37e868c7f16640f693b89b0dcb97d76b83fa215',
      },
      {
        path: 'packages/pal-extract/src/__tests__/glm-runtime-resource/yj2-sprite-chunk-vector.ts',
        sha256: '6627be6794027e7f1071c8da0d6ffb0c2161851b820c7e9f8f506a495687faab',
      },
      {
        path: 'packages/pal-extract/src/__tests__/glm-tb04-fixtures.ts',
        sha256: 'aa81e2e672a88a28eaa24acf2e123f1b672f260f073499e14cfe2fa1a3173d2c',
      },
      {
        path: 'packages/pal-extract/src/__tests__/parser-diagnostics.ts',
        sha256: '81e4c3b53d339c6c95a34ca9cd257d7b2a4541dec9be5ea8f3213d0af45e8010',
      },
      {
        path: 'packages/pal-extract/src/audit-data-mkf.test.ts',
        sha256: '2ba45d0947f9dc087911131d9288a1feae0bac3ea19c6fecf972dd4225c19e15',
      },
      {
        path: 'packages/pal-extract/src/cli-battle-assets.glm-q.test.ts',
        sha256: '20bb5fa429fcdaa161d4b5a51a2b38a36fc819833e82fd08880ac67bea555de5',
      },
      {
        path: 'packages/pal-extract/src/cli-entrypoint-paths.test.ts',
        sha256: '77d75e081d309cde9a917308ac2407fa136690ce42e71b7bf015c9f4fdbf5519',
      },
      {
        path: 'packages/pal-extract/src/cli-error-exits.kimi-r1.test.ts',
        sha256: '4b00dec25c948419a6b35e0d278b5b4995e48473b040503999c2e6d2e9f638b7',
      },
      {
        path: 'packages/pal-extract/src/cli-font-lookup.glm-q.test.ts',
        sha256: 'ded6e69d721824c14c15d74ed51af4ff57b1900d5bfd13d31ff563a58d4b2c4b',
      },
      {
        path: 'packages/pal-extract/src/cli-global-entries.glm-q.test.ts',
        sha256: '845dd66a1ac2f2de8eaf84154b82e75e8c822d26dbd6bf0806e629dd169bd5a1',
      },
      {
        path: 'packages/pal-extract/src/cli-isolated.glm-q.test.ts',
        sha256: '42e74aab061c667d84ca37bd62f54480d84e1177c22b40edffeed0e709906c66',
      },
      {
        path: 'packages/pal-extract/src/cli.ts',
        sha256: '33e00dd6737c5feaa537736b54e1a82795ccc45503586418f5ee97dce79b78b2',
      },
      {
        path: 'packages/pal-extract/src/events/annotate.glm-runtime-resource.test.ts',
        sha256: 'cf18e63bd8be2d9ec4db111d0155bc12c1191975e17d3b1bdf22d500364285e7',
      },
      {
        path: 'packages/pal-extract/src/events/annotate.test.ts',
        sha256: '3b9e4ee25e88f59523ce87daa23ee6ac627fcdb1669b7a09557452fc3e89093d',
      },
      {
        path: 'packages/pal-extract/src/events/annotate.ts',
        sha256: 'ef31df8d85c291cabc2d1ad836bec706c4f70e8de9c6c20d15d1b098ac86e673',
      },
      {
        path: 'packages/pal-extract/src/events/disasm.boundaries.test.ts',
        sha256: '2513464e090d42e3ef7c1c2e23cbe4280909fa43c67c4e1be545da9b12c28698',
      },
      {
        path: 'packages/pal-extract/src/events/disasm.glm-runtime-resource.test.ts',
        sha256: 'd8f42c22376c31c7aef1a8e9f1849ffb119c5971927e47f6e80307cd9a9d9ce9',
      },
      {
        path: 'packages/pal-extract/src/events/disasm.kimi-r1.test.ts',
        sha256: 'a50f4d05fc2dae1e259d5e46b89ff7f4aea73bc0dbc740c0b952f00333294400',
      },
      {
        path: 'packages/pal-extract/src/events/disasm.test.ts',
        sha256: 'b1d13d7320a52098b2b5278de91f0755a4df08abc9066f71c554822dd7adc1f9',
      },
      {
        path: 'packages/pal-extract/src/events/disasm.ts',
        sha256: 'e9f628cd665d70f738f44cb0216a9dcf3f8f60a3c853da465b620f584414033b',
      },
      {
        path: 'packages/pal-extract/src/events/opcodes.test.ts',
        sha256: '8189eedb5cbe6a14a1f3e9817d1af79e904c9bcf1624bce3b12854392726770c',
      },
      {
        path: 'packages/pal-extract/src/events/opcodes.ts',
        sha256: 'cacf6a313be2ab3298fb74be07825c12d43c9b21505301a7c037102b28b1bee4',
      },
      {
        path: 'packages/pal-extract/src/events/recompile.boundaries.test.ts',
        sha256: '02766ba23acb6c203738d38ad5f2c7accf9eb52d33127967fe3160e70c01999c',
      },
      {
        path: 'packages/pal-extract/src/events/recompile.glm-runtime-resource.test.ts',
        sha256: '53c33d150aff71d0d2bb58b6e30fe00170d7d580ed762c3817d84082749b6500',
      },
      {
        path: 'packages/pal-extract/src/events/recompile.test.ts',
        sha256: 'fa5a24dacc0ac97130ff84eef80804538e739bb763b407b9203935b09f9a41e8',
      },
      {
        path: 'packages/pal-extract/src/events/recompile.ts',
        sha256: '70a5ac15d498c2a9316080ccfaa2333664b9a99e18e186ec8f524086e2fb209f',
      },
      {
        path: 'packages/pal-extract/src/events/roundtrip.kimi-r1.test.ts',
        sha256: 'ec1ba7fd79340e57f2e9792017a7531059a6545a5c3e286141a7a13dceb66c02',
      },
      {
        path: 'packages/pal-extract/src/events/roundtrip.test.ts',
        sha256: 'ee6cfbf035101be7a78b95c8fb09e2902a42f4e61f69d57fdd12c6ba7229daf2',
      },
      {
        path: 'packages/pal-extract/src/events/roundtrip.ts',
        sha256: '06e63ab104777ec60a1317d5f9170f9911ccae45d580ec170c337c951c660906',
      },
      {
        path: 'packages/pal-extract/src/events/script-entries.test.ts',
        sha256: '188724f87e35e1fa775346b7d678ec89607029015e8f6a374ba745d59199b869',
      },
      {
        path: 'packages/pal-extract/src/events/script-entries.ts',
        sha256: '33879340659cd516df13adc41b8f1eca627c88f52eae931f7dc6e2e186ee2c04',
      },
      {
        path: 'packages/pal-extract/src/events/slice.boundaries.test.ts',
        sha256: 'cd6589766f62c3236080b3df551895b405f236b0b2daca590efc2a44b64a1021',
      },
      {
        path: 'packages/pal-extract/src/events/slice.glm-runtime-resource.test.ts',
        sha256: 'b5e9d9216141d620da39d60c2c94df873185169d0e3c5b3e8a748db55f116d04',
      },
      {
        path: 'packages/pal-extract/src/events/slice.kimi-r1.test.ts',
        sha256: '638bd917be66aec18addc6ec5baa8e7b4cf4397bf551daaead6f53a337b2acd8',
      },
      {
        path: 'packages/pal-extract/src/events/slice.test.ts',
        sha256: '7d5ce4302ff885a2e41cafd0cab5dd0d198d0615e0a1ff3b14e47df6d1816eb8',
      },
      {
        path: 'packages/pal-extract/src/events/slice.ts',
        sha256: '249ef69f1cb4e9e5ed79adbc740c32cd8dd0b7c5cafaf71d6adb79bf43c60e2a',
      },
      {
        path: 'packages/pal-extract/src/font/__tests__/bdf-to-json.boundaries.test.ts',
        sha256: '05b54e3d21e5c097451ffb2dc9c39c27969a250f50785d8dd75fc74ced2230d8',
      },
      {
        path: 'packages/pal-extract/src/font/__tests__/bdf-to-json.test.ts',
        sha256: '1795ab0f4412d0a6b44ab35fce8512263301ca1d584bf925cccc0018be8ffc90',
      },
      {
        path: 'packages/pal-extract/src/font/bdf-to-json.glm-runtime-resource.test.ts',
        sha256: '8b2b58de7b41cdb5f0b2671a16bf469fade4b721e8872118d6de3337247db707',
      },
      {
        path: 'packages/pal-extract/src/font/bdf-to-json.ts',
        sha256: '4d57203361b505557c165398d580404579c61964014e2b99aac935307d85aa50',
      },
      {
        path: 'packages/pal-extract/src/io/mkf.test.ts',
        sha256: '7da6a589a75cac60a352cc156da790c70505235d7be335ddc01d461090dfebb0',
      },
      {
        path: 'packages/pal-extract/src/io/mkf.ts',
        sha256: 'ca53d95c262a6fe6d7b31fe0ec149804e4e759875803b3cf63c8f7c713cb0fd3',
      },
      {
        path: 'packages/pal-extract/src/io/msg.boundaries.test.ts',
        sha256: 'fcdce8e656c2fb289e79a5f0181043885304111de80e0d36d3eb18bc5e41721f',
      },
      {
        path: 'packages/pal-extract/src/io/msg.test.ts',
        sha256: '564ffa152841040b412826e238291103fa69756e6cef236557776cfeb24d4816',
      },
      {
        path: 'packages/pal-extract/src/io/msg.ts',
        sha256: '1aeede31eec0e5807ca450c7614d3b9719a2e3c1e8ac5940f8a2dd3a3f092006',
      },
      {
        path: 'packages/pal-extract/src/io/rle.test.ts',
        sha256: '73dcec2dd9260c0449e58b57e904a42a053629c6aa5ee11001d4fd88148222c0',
      },
      {
        path: 'packages/pal-extract/src/io/rle.ts',
        sha256: '181195581652f4d2985681490e80a4ec9b7f371280fb71aef320a930aa0726bb',
      },
      {
        path: 'packages/pal-extract/src/io/sss.boundaries.test.ts',
        sha256: '617dd83725bacfe92ca0af771cb3fb61b5b41ff1e801d46c0b22bef28da11eff',
      },
      {
        path: 'packages/pal-extract/src/io/sss.test.ts',
        sha256: '34207e32602a42b6d2390e7a11e9cf78e44341555f2e3db9376008383fac254f',
      },
      {
        path: 'packages/pal-extract/src/io/sss.ts',
        sha256: 'a1f950905bdeb18baef4086203a4e3590c2b43a71150c7d0a0dca2898842a518',
      },
      {
        path: 'packages/pal-extract/src/io/word.boundaries.test.ts',
        sha256: '2f169f1fe001832e42d3483ea6be2dffb07a22cefe5a23ecc8cdd0759f0f8e0b',
      },
      {
        path: 'packages/pal-extract/src/io/word.test.ts',
        sha256: '451ffeb0872156a1ff2660ba039d087642f08efdc596cddf1f38f073e986a760',
      },
      {
        path: 'packages/pal-extract/src/io/word.ts',
        sha256: 'dbcd851a23f10829f2f04ef7fd7ec427c0362ea3d0796714a7186da9f35323a6',
      },
      {
        path: 'packages/pal-extract/src/io/write.ts',
        sha256: '664539a20d5a23f296dcaeb08e54d32cba0a4789fc5fc8feb56b7de0bffbda77',
      },
      {
        path: 'packages/pal-extract/src/io/yj2.test.ts',
        sha256: '597ec5e65d42105a76e23c1cae4abca602a4143b5843b9355834feafd1c978dd',
      },
      {
        path: 'packages/pal-extract/src/io/yj2.ts',
        sha256: 'b01a32ad4f2a313c52accc8ebecc67e550994fa61c802c031d91a7ad31f126c0',
      },
      {
        path: 'packages/pal-extract/src/output-boundary.test.ts',
        sha256: '367ed813ba41b1797c0c4928d42745aa64f36384fb7c66e53aab26f582f11ea7',
      },
      {
        path: 'packages/pal-extract/src/output-boundary.ts',
        sha256: '2b7f92f1d5713dd9d1753c14917dca80582add06f304712be857d1cc4e6a0bdd',
      },
      {
        path: 'packages/pal-extract/src/resources/asset-manifest.glm-runtime-resource.test.ts',
        sha256: 'bfdd1a65bfc5ce183c9801495793b3d040c8b3b1a06d96779a50d01e7ac0f51a',
      },
      {
        path: 'packages/pal-extract/src/resources/asset-manifest.ts',
        sha256: '6946220262cdd9f490e5469c26e209554e5e87eb8188fb2d144f46d23b801a4b',
      },
      {
        path: 'packages/pal-extract/src/resources/battle-sprite.test.ts',
        sha256: '9489e0a90ab292172d0edac4c6eaa22bc56b15b70b5086931656bcfc9c690422',
      },
      {
        path: 'packages/pal-extract/src/resources/battle-sprite.ts',
        sha256: '17027e7427166a332690e9618a3e454e12d1e412963edbc87403ce17bfe8bb68',
      },
      {
        path: 'packages/pal-extract/src/resources/enemy-pos.boundaries.test.ts',
        sha256: 'd8dc28e53680629b4408cb2f2b1429eb45dddb09cd88d7acf792dcfdf1e781d9',
      },
      {
        path: 'packages/pal-extract/src/resources/enemy-pos.ts',
        sha256: '2fe29a2a1c485929009f6cffec7ad75a75ac695721e0929418f33edd30910505',
      },
      {
        path: 'packages/pal-extract/src/resources/map.test.ts',
        sha256: '53a65a217b5befb52e01db818722cd3dff57f4720a1de1066204bd3df54e3585',
      },
      {
        path: 'packages/pal-extract/src/resources/map.ts',
        sha256: '5695f47064b4c2d83d1cbd7f624450feda2b98fe335a6170d6147e5338d4e678',
      },
      {
        path: 'packages/pal-extract/src/resources/misc-guards.kimi-r1.test.ts',
        sha256: 'cf730e725e7131806402f962e5f390a2d21bbb828ae510e330bfeb97754ea1f4',
      },
      {
        path: 'packages/pal-extract/src/resources/music.ts',
        sha256: 'dd488c3e3d1485de41f15d8a9fc95866a2c294d34a9fb8d9e0436b649de65926',
      },
      {
        path: 'packages/pal-extract/src/resources/palette.boundaries.test.ts',
        sha256: '86724be02c3415531d8ce0d8b502df7c4b1b67b73db3fbc6ce061fae1fc152bf',
      },
      {
        path: 'packages/pal-extract/src/resources/palette.glm-runtime-resource.test.ts',
        sha256: 'c13ab1fa32032954f6cf97ca9c866f83ce6402a7ea87ad7036347a173dc3b84b',
      },
      {
        path: 'packages/pal-extract/src/resources/palette.test.ts',
        sha256: 'ad2650b6b0e28a3498b02f91288061caf114a6a43e0ebb9efd8c2525fa2dcdc8',
      },
      {
        path: 'packages/pal-extract/src/resources/palette.ts',
        sha256: 'ad806bc60aa51e5dd61bbb8c9fe50c2c20ae66feed9fa89944393714d3272ba9',
      },
      {
        path: 'packages/pal-extract/src/resources/parsers/__tests__/battle-fields.boundaries.test.ts',
        sha256: 'a6f7262bf137ed4958e3e39727b1636f236408c33a0d65deaa64e4976132935b',
      },
      {
        path: 'packages/pal-extract/src/resources/parsers/__tests__/data-misc.boundaries.test.ts',
        sha256: '7fbc1f8639c9190f32b886cf261115a0125c156fa6d11cdb5fa709662f6684b3',
      },
      {
        path: 'packages/pal-extract/src/resources/parsers/__tests__/data-misc.test.ts',
        sha256: '3f13dc170743e59be27cd006bb5bac11b84e0058b480f536ed93435373dc32d0',
      },
      {
        path: 'packages/pal-extract/src/resources/parsers/__tests__/enemies.boundaries.test.ts',
        sha256: '60f468590d88560dfd77d04c472cf2f620ae3fcb59b9457b41269f31b832784d',
      },
      {
        path: 'packages/pal-extract/src/resources/parsers/__tests__/enemy-teams.boundaries.test.ts',
        sha256: 'b20e652c9d85ff27a6e5a64f97a56c18f88dcd09fe3bce7cbf8ddefbc48f19ea',
      },
      {
        path: 'packages/pal-extract/src/resources/parsers/__tests__/indexed-frame-digest.ts',
        sha256: 'ccdb9eeb55af7027c94087451e27286bfb90a969730addcef0d9b39433284850',
      },
      {
        path: 'packages/pal-extract/src/resources/parsers/__tests__/items.boundaries.test.ts',
        sha256: '91cadfd35e0f7c206089503aca0d3da7db4d96179bb8ec41d4fb30f8f308209f',
      },
      {
        path: 'packages/pal-extract/src/resources/parsers/__tests__/misc-mkf.test.ts',
        sha256: '6a4f30672f726cc9ec5b3d4066953762051b2562fa074edb984cbc09e74acdb2',
      },
      {
        path: 'packages/pal-extract/src/resources/parsers/__tests__/player-roles.boundaries.test.ts',
        sha256: '7c0719614bf246e4d43ff5b5ccd0222a008551b1bf465bef56c5f554550bdff3',
      },
      {
        path: 'packages/pal-extract/src/resources/parsers/__tests__/player-roles.event-boundaries-1.test.ts',
        sha256: '8892d438a8c88ea2c9f544f2aef90b90283d1934c9618c7d2bbb88d1120d015f',
      },
      {
        path: 'packages/pal-extract/src/resources/parsers/__tests__/rix.test.ts',
        sha256: 'def06f201d8c5c0b622c8a59b3bd3f6998e637b23b77abcd4008e00a09beee75',
      },
      {
        path: 'packages/pal-extract/src/resources/parsers/__tests__/sounds.test.ts',
        sha256: '0945a301f7e9996069d9dad0259580cdc8a494598f0e0d4abff6e3f0c3615105',
      },
      {
        path: 'packages/pal-extract/src/resources/parsers/__tests__/spells.boundaries.test.ts',
        sha256: '1ef19189f922b888a40debfd56d951df272bdcaa92e9f1f015dc12e419949280',
      },
      {
        path: 'packages/pal-extract/src/resources/parsers/__tests__/stores.boundaries.test.ts',
        sha256: 'c6a79ba5737d556536715fb93e3f28aa2e7b8810083da5767561c93e4aa5d762',
      },
      {
        path: 'packages/pal-extract/src/resources/parsers/_utils.ts',
        sha256: '958dea6b7bec38ca3ae2a467b2d372c28263bedcf2b8a6f92d28f72fee9b3215',
      },
      {
        path: 'packages/pal-extract/src/resources/parsers/ball.glm-runtime-resource.test.ts',
        sha256: '1047364fe2958538103ab65aa398c695bd627d4f36fb1dffe8b4636d20aaef83',
      },
      {
        path: 'packages/pal-extract/src/resources/parsers/ball.ts',
        sha256: '8a8f6de4be9ccaa69e6a50ad1adea06b1b9f20f6503fed8e2f358d0927f09688',
      },
      {
        path: 'packages/pal-extract/src/resources/parsers/battle-fields.glm-runtime-resource.test.ts',
        sha256: '2698d991fea5c3c24349c18356b78a65f7ecbb2410482777e4e141307ce4110c',
      },
      {
        path: 'packages/pal-extract/src/resources/parsers/battle-fields.ts',
        sha256: 'df5ed939b9761da191590e48fe9dd4c1b334c211b4a523cdc4b18df22a9848a2',
      },
      {
        path: 'packages/pal-extract/src/resources/parsers/data-misc.ts',
        sha256: 'be0f30fa87b04813a7f3e8247ceecceb104d6575df573feb6fdc2970f5e6e74c',
      },
      {
        path: 'packages/pal-extract/src/resources/parsers/enemies.ts',
        sha256: '12c0fba0960792c066859a832120c894483d3cdec3d29e0e250db4277573f9b6',
      },
      {
        path: 'packages/pal-extract/src/resources/parsers/enemy-teams.glm-runtime-resource.test.ts',
        sha256: '5ac390a1b612c97ce6d199abd86a172079ac5505643dab330a58292caa1c1c8a',
      },
      {
        path: 'packages/pal-extract/src/resources/parsers/enemy-teams.ts',
        sha256: 'eb8369584d1ea80317fca82764ef9c0a88f653b9bcf6d8808b5cb92e41c8f5b0',
      },
      {
        path: 'packages/pal-extract/src/resources/parsers/fire.glm-runtime-resource.test.ts',
        sha256: '53ad57980bdb47bf3a90832cb87b052bbdd4a3d8eecd6c83e9ad67754335cc15',
      },
      {
        path: 'packages/pal-extract/src/resources/parsers/fire.ts',
        sha256: '0cfc135544de7ae6e1a2571fdb643333eac35833649e17a4e1b57a167849ac76',
      },
      {
        path: 'packages/pal-extract/src/resources/parsers/items.glm-runtime-resource.test.ts',
        sha256: '2eb46bfcb73055f3302707ab791eb41659959249bb3c137f6c71c07ca2f0ef1b',
      },
      {
        path: 'packages/pal-extract/src/resources/parsers/items.ts',
        sha256: 'ce10629b77c6ca18c32e755e1b9f7dfd57287558da7eed0e27528fbac52ba7dc',
      },
      {
        path: 'packages/pal-extract/src/resources/parsers/player-roles.ts',
        sha256: 'faddc5642418cfcf1eb639850bc71fbdde2a8784190263fa022d2af42d03da4d',
      },
      {
        path: 'packages/pal-extract/src/resources/parsers/rgm.glm-runtime-resource.test.ts',
        sha256: '326f352769f56e742ed76d449814ab6a4ede96fc9b43db24f73be54a40aa7d8c',
      },
      {
        path: 'packages/pal-extract/src/resources/parsers/rgm.ts',
        sha256: '92883a8e074005d2b9e25ff9ae3bc31e68619ff165dde4fed2c5a08c3e876b65',
      },
      {
        path: 'packages/pal-extract/src/resources/parsers/rix.ts',
        sha256: '769745e4f7e176fa5ef24d7120d0d6aa8e4651718420ae77a135604edf09e91e',
      },
      {
        path: 'packages/pal-extract/src/resources/parsers/rng-frames.test.ts',
        sha256: '6bc9aab5f5e7d10fac8fe428df6c87dd0611e86d49930142941dda1fbfc09617',
      },
      {
        path: 'packages/pal-extract/src/resources/parsers/rng-frames.ts',
        sha256: '9a4b1431e8a8d683795b9b5ca1b28e6bc0f22a408cc0cf02c4663ae431f99094',
      },
      {
        path: 'packages/pal-extract/src/resources/parsers/sounds.ts',
        sha256: '8e46e879621a448028ce3ed3cbd7a4aca5da85659191ea446b395f5d9e1dce64',
      },
      {
        path: 'packages/pal-extract/src/resources/parsers/spells.ts',
        sha256: '3bf94340d337fb9fee0ca019ce3a9a66f52cf42d671b748e9dfd68868ed4815d',
      },
      {
        path: 'packages/pal-extract/src/resources/parsers/stores.glm-runtime-resource.test.ts',
        sha256: 'bda5f984c13ca2c8e42b29154ff656ff053b93a4bcef6835892476d9b00dbb3e',
      },
      {
        path: 'packages/pal-extract/src/resources/parsers/stores.ts',
        sha256: 'ac63cfe2cee9ba7ab01d6dd055fb93a78bf0b8a6d61648ac98be0d118d6fc0f4',
      },
      {
        path: 'packages/pal-extract/src/resources/scene.glm-runtime-resource.test.ts',
        sha256: 'd64535347174d2c2ec6f872ba3a6165286c6426eb9065cd35109e4846dfc75b2',
      },
      {
        path: 'packages/pal-extract/src/resources/scene.test.ts',
        sha256: 'fe38963013805973a8bb7500a0270f164ee3f5573fce1fdadf80a3a152f130fe',
      },
      {
        path: 'packages/pal-extract/src/resources/scene.ts',
        sha256: '59dd66f60f240ebb9bf0ac8141d4c595d6e6e58dcd50fc0e1a66515adbcf1e61',
      },
      {
        path: 'packages/pal-extract/src/resources/sprite.boundaries.test.ts',
        sha256: 'a1fb4b2867d8e5c9474b7a9c3c90552091afacc13dd600fa83f9ef26976c2846',
      },
      {
        path: 'packages/pal-extract/src/resources/sprite.glm-runtime-resource.test.ts',
        sha256: '01041e1c52c81ba451f889a80c5a1de9d8ca16059afe55f7a1f2f59ca543fd9d',
      },
      {
        path: 'packages/pal-extract/src/resources/sprite.test.ts',
        sha256: '214717da50e69860e28775f14ec84a701579e515a4914b0154c1de45a7df623c',
      },
      {
        path: 'packages/pal-extract/src/resources/sprite.ts',
        sha256: '5ed13fc9c404449f1543fe85474d97a418397b5fb98a5e71af928855e614e96e',
      },
      {
        path: 'packages/pal-extract/src/resources/tables.test.ts',
        sha256: '1d223df93228b3bd45a4058ce61bd57ad4ee6999b17fa5f4c201353590d78403',
      },
      {
        path: 'packages/pal-extract/src/resources/tables.ts',
        sha256: '74df97a4874d86525378189cc4f59d118e8d5a002caa3f852212c50c8a409ccd',
      },
      {
        path: 'packages/pal-extract/src/utils/gbk.test.ts',
        sha256: '6efac88e323fdeaf028e282874efaf3b8a437665b511d658fa0dbd162f7a0dfe',
      },
      {
        path: 'packages/pal-extract/src/utils/gbk.ts',
        sha256: 'cf74eb8e8b37ab04e8746a9c42391c699f85af9cc02b8e4f1b08b7d7c9ea1a8b',
      },
      {
        path: 'packages/pal-extract/tsconfig.json',
        sha256: 'c495913f16faed5087b5f04fdf57ea15147633743e2c2b0f4352383a2453ac1b',
      },
      {
        path: 'packages/shared/src/__tests__/glm-foundation-fixtures.ts',
        sha256: '6444bc2f80029d5bd827699e2cac29e916fc278858447bf13d6492ac47a181d3',
      },
      {
        path: 'packages/shared/src/__tests__/public-contracts.ts',
        sha256: '9feeacc7e78e6e9a12c47e03779b489426a34c0028e280953fe3c7c243c7f6a4',
      },
      {
        path: 'packages/shared/src/__tests__/yj2-rescale.json',
        sha256: 'af83186c6135ab84e29ed27b7ecab8b126db33ab96122e119850bd1707bd29e1',
      },
      {
        path: 'packages/shared/src/events.ts',
        sha256: 'fbe669229da412574ec13a811b077918d97ab3399da5a3adfdcb10c91b5c7d0f',
      },
      {
        path: 'packages/shared/src/index.test.ts',
        sha256: 'fc92b682b1037bd56eb6e11004013abe4290052ee933a8ecee931f660d4d5ef5',
      },
      {
        path: 'packages/shared/src/index.ts',
        sha256: 'aa5e78f8a222de107f814d11cd9dc52239cc23135fe9c794db754f28b868d99d',
      },
      {
        path: 'packages/shared/src/input.ts',
        sha256: 'f986d4ca00d2661f76e10ae4974e40c2421734773094bcccdc4f104b9f8109c3',
      },
      {
        path: 'packages/shared/src/mkf.boundaries.test.ts',
        sha256: '9e2c09bd6f12e02955091a10afbc2411ec3248c10df8d17bcaf4237dff1b57be',
      },
      {
        path: 'packages/shared/src/mkf.ts',
        sha256: '7d4504527745800dee8ef1675269c6385ff028896d322f4fb66fde378bfc42cc',
      },
      {
        path: 'packages/shared/src/pal-authored-map-names.ts',
        sha256: '69d57d63ed58dda873776b48878f05f3578e80d3be667e521131065a3293547a',
      },
      {
        path: 'packages/shared/src/pal-map-names.test.ts',
        sha256: '3a381f468e7107b93efb25592e6a499d5d62cc0e40fe368701b992dcbe1741fc',
      },
      {
        path: 'packages/shared/src/resources.ts',
        sha256: 'daf404181b9244c98dfb859c7bb5c3befde2fdb1d16027a9318b5f98fff0d1ed',
      },
      {
        path: 'packages/shared/src/rle-encode.boundaries.test.ts',
        sha256: 'fc93e0f04f5be79be3c2c15ab83dfc62311d817ef571a9dc3054800dcd7558e3',
      },
      {
        path: 'packages/shared/src/rle-encode.glm-runtime-resource.test.ts',
        sha256: '2a2bb0336aa3b579462c74832971bb113c7d7b302cecc5c731c8974256d4418e',
      },
      {
        path: 'packages/shared/src/rle-encode.test.ts',
        sha256: '604eacd989af1111a252f5415700ca070017d60186b8b049955256034deaefe6',
      },
      {
        path: 'packages/shared/src/rle-encode.ts',
        sha256: '047b96879d4889a99f745525f894c6ebcc3714a65bca73c2e609912e0162ba36',
      },
      {
        path: 'packages/shared/src/rle.boundaries.test.ts',
        sha256: '1620ef98dd15a38b908badb32af8d5209e7d070b8f3b69c304d4090d039d800b',
      },
      {
        path: 'packages/shared/src/rle.glm-o.test.ts',
        sha256: 'b4ff29b83abd05b88307f3cad9eeed7957cc4508cda2f753c60925b20a97ddfc',
      },
      {
        path: 'packages/shared/src/rle.glm-runtime-resource.test.ts',
        sha256: 'cc41e134f9ff96fdceedc7419bde3a6e95e63efb2a18a6410918ed4ab1727f3b',
      },
      {
        path: 'packages/shared/src/rle.test.ts',
        sha256: '3f43d8a28da5e41c4b239c6b556bf9b6bae0bfaf4560add747f9ce9a31105e67',
      },
      {
        path: 'packages/shared/src/rle.ts',
        sha256: '91c3091ae09e8e577373a7679328e5a1ceba95e78b8f66736b366ff4f162744e',
      },
      {
        path: 'packages/shared/src/rng.boundaries.test.ts',
        sha256: '941aa095d350a5b093e37b4de2ea082d92a74b7ec3f3c0e27bd3385153c3649b',
      },
      {
        path: 'packages/shared/src/rng.test.ts',
        sha256: '5d7a5003aca652fd319118df5a73d85f101b2239f8ead7d15c192254c139101a',
      },
      {
        path: 'packages/shared/src/rng.ts',
        sha256: 'b8824d4d228febdb1f0e1994d3bc92c3b0c6892e20d93020e90b5e8c20db961e',
      },
      {
        path: 'packages/shared/src/tables.ts',
        sha256: 'efc0ed3c6cd2b50e002f783a738be1306bde0b727d3f3701a2aee18b55279828',
      },
      {
        path: 'packages/shared/src/yj2.boundaries.test.ts',
        sha256: '44b74b006f31d689b3720c8bc792b94b492034231fa19227b39dc23994ad1c52',
      },
      {
        path: 'packages/shared/src/yj2.ts',
        sha256: 'd26cfe8fc7680330de5f167f30d9b970e74e68dc6a3ddebbc58daa46a7acd0b4',
      },
      {
        path: 'pnpm-lock.yaml',
        sha256: '3e9c669950c68c0f996a7007fdd198270a079630e277b1e6de575ec1d738da65',
      },
      {
        path: 'scripts/coverage/config.mjs',
        sha256: '9845f41bf51e01b1ec809c7515305ec2534aff59b9e7c3c7557db1c68bdcca35',
      },
      {
        path: 'scripts/coverage/inventory.mjs',
        sha256: '8a709dbd233b4108d1f624f8b74e3b5b225db0e7553dea31c2dd4bf36cf1b6a2',
      },
      {
        path: 'scripts/coverage/metrics.mjs',
        sha256: '5bc99f26d81e11816a73f9d5e673769ed0ff1b0a7883eda7c130db1e4466dd74',
      },
      {
        path: 'scripts/coverage/run.mjs',
        sha256: '8bc85e90639bf707d25d96c3ee36fe84d67eae39596c6aa83454b51c9a1bf684',
      },
    ],
    packages: {
      'pal-extract': {
        before: {
          statements: {
            covered: 1120,
            total: 1542,
          },
          branches: {
            covered: 503,
            total: 597,
          },
          functions: {
            covered: 115,
            total: 143,
          },
          lines: {
            covered: 979,
            total: 1364,
          },
        },
        after: {
          statements: {
            covered: 1089,
            total: 1512,
          },
          branches: {
            covered: 482,
            total: 576,
          },
          functions: {
            covered: 116,
            total: 145,
          },
          lines: {
            covered: 955,
            total: 1341,
          },
        },
      },
    },
  },
  // Exact four covered temporary-copy declarations removed from SSS parsing.
  {
    id: 'pre94-sss-raw-copy-20261021',
    authority:
      'User permits exact baseline adjustment after reasonable refactor;four covered temporary copy/view declarations removed,not tests or live behavior. User2026-10-21 requires multiple cards per expensive gate window;native first failure retained and final gates deferred to that window.',
    evidence: 'docs/tasks/evidence/QUALITY-PRE94-RETROSPECTIVE-1/3b/closeout/evidence.json',
    baselineSha256: 'aa096be5d236d60f9f673eb850f3ed296021fceda212e28ab810b6a38562c898',
    sources: [
      {
        path: 'packages/pal-extract/src/io/sss.ts',
        sha256: 'a1f950905bdeb18baef4086203a4e3590c2b43a71150c7d0a0dca2898842a518',
      },
      {
        path: 'packages/pal-extract/src/io/sss.boundaries.test.ts',
        sha256: '617dd83725bacfe92ca0af771cb3fb61b5b41ff1e801d46c0b22bef28da11eff',
      },
      {
        path: 'packages/pal-extract/src/io/sss.test.ts',
        sha256: '34207e32602a42b6d2390e7a11e9cf78e44341555f2e3db9376008383fac254f',
      },
      {
        path: 'packages/pal-extract/src/__tests__/glm-tb04-fixtures.ts',
        sha256: 'aa81e2e672a88a28eaa24acf2e123f1b672f260f073499e14cfe2fa1a3173d2c',
      },
      {
        path: 'packages/shared/src/mkf.ts',
        sha256: '7d4504527745800dee8ef1675269c6385ff028896d322f4fb66fde378bfc42cc',
      },
      {
        path: 'scripts/coverage/config.mjs',
        sha256: '9845f41bf51e01b1ec809c7515305ec2534aff59b9e7c3c7557db1c68bdcca35',
      },
    ],
    packages: {
      'pal-extract': {
        before: {
          statements: {
            covered: 1082,
            total: 1546,
          },
          branches: {
            covered: 473,
            total: 597,
          },
          functions: {
            covered: 114,
            total: 142,
          },
          lines: {
            covered: 957,
            total: 1368,
          },
        },
        after: {
          statements: {
            covered: 1078,
            total: 1542,
          },
          branches: {
            covered: 473,
            total: 597,
          },
          functions: {
            covered: 114,
            total: 142,
          },
          lines: {
            covered: 953,
            total: 1364,
          },
        },
      },
    },
  },
  // Approved legacy OGG deletion and current-direction ownership; exact measured snapshot.
  {
    id: 'pre94-input-ogg-retirement-20261021',
    authority:
      'User2026-10-21 explicitly approves unused OGG retirement and SDLPal direction fix; standing2026-10-20 authorization permits exact measured baseline adjustment after reasonable cleanup,never weak tests/dead code restoration.',
    evidence: 'docs/tasks/evidence/QUALITY-PRE94-RETROSPECTIVE-1/input-audio-closeout.json',
    baselineSha256: 'b85f8a6a5e4dc684f220c704103a6d83f54b968a074a7a89111614ecfa2cbdae',
    sources: [
      {
        path: 'packages/game/src/core/scene-system.ts',
        sha256: '861d2e43437970d01a59a4507f8165e954057c343c35739b51ec226e812a1cdf',
      },
      {
        path: 'packages/game/src/shell/audio-midi.test.ts',
        sha256: '7f202281beb0e1c7222b41895aa646737620daa83664ae2568b810520fc6ee17',
      },
      {
        path: 'packages/game/src/shell/audio-midi.ts',
        sha256: '505aacc33f806af3fcbf522b4342a891bbf3ea591d9e1eef52000ca89199baf4',
      },
      {
        path: 'packages/game/src/shell/audio-volume.ts',
        sha256: '2cf70c4cf469c3b337341f999018bfa5f82ab3b21c9a2d95a3794c1c3dc17778',
      },
      {
        path: 'packages/game/src/shell/audio.glm-phase1-leaves.test.ts',
        sha256: '8745b7ef54dd4ed3593d043c87c4a5e6e7694fbde4ac80030fb271f98cb1f6f8',
      },
      {
        path: 'packages/game/src/shell/audio.test.ts',
        sha256: '080bf74a0a111219093299908f93728d44c8735dbfbf3c3bb1f6ce86a56f1475',
      },
      {
        path: 'packages/game/src/shell/audio.ts',
        sha256: '7feba4baae97b20fd367c097f8c6aed2d5a62ced1d2f5ed17c993a7b92bb6f52',
      },
      {
        path: 'packages/game/src/shell/avi-player.ts',
        sha256: '495d3f4c95180244a3f4edbfadb23154604f4c33eeeb1ba12e7db31ed847c5e4',
      },
      {
        path: 'packages/game/src/shell/bootstrap.ts',
        sha256: '67f008abc2d6013744ce84049556cf987c1c76aff605bc912377f166445c9c8a',
      },
      {
        path: 'packages/game/src/shell/input.test.ts',
        sha256: '6b2629e4f965c32476a799255fea0c54c8303c87a9728a7a599c38cdcbbd4c4d',
      },
      {
        path: 'packages/game/src/shell/input.ts',
        sha256: '1798b523ecbb3594a8144697844531d955acb23e0b701f7474d66630f15a0704',
      },
      {
        path: 'packages/game/src/shell/main-loop.ts',
        sha256: '01842b519dd9bc8bee3a221c962d2c9cdec043f7c912f848efd2ef3e1c559847',
      },
      {
        path: 'packages/game/src/shell/music-source.ts',
        sha256: '5ec5f2a68a4214cda4ba75b585d704ef8a32deb5fa26e01b97ac7c9028cfff4e',
      },
      {
        path: 'scripts/coverage/config.mjs',
        sha256: '9845f41bf51e01b1ec809c7515305ec2534aff59b9e7c3c7557db1c68bdcca35',
      },
    ],
    packages: {
      game: {
        before: {
          statements: {
            covered: 14307,
            total: 16042,
          },
          branches: {
            covered: 9333,
            total: 11622,
          },
          functions: {
            covered: 1672,
            total: 1961,
          },
          lines: {
            covered: 12758,
            total: 14059,
          },
        },
        after: {
          statements: {
            covered: 14286,
            total: 16019,
          },
          branches: {
            covered: 9331,
            total: 11618,
          },
          functions: {
            covered: 1668,
            total: 1956,
          },
          lines: {
            covered: 12738,
            total: 14038,
          },
        },
      },
    },
  },
  // Exact covered guard-line retirement; old baseline +9 pinned module inputs only.
  {
    id: 'pre94-shell-dead-dump-20261021',
    authority:
      'User2026-10-20 permits exact baseline adjustment after reasonable refactor; this removes one private unreachable dump branch,not tests or live behavior.',
    evidence: 'docs/tasks/evidence/QUALITY-PRE94-RETROSPECTIVE-1/shell-lifecycle-local.json',
    baselineSha256: '800d61d3cefe3b3795ef3ccaf5d6146d02698fbb493b691feaa19531948c0f18',
    sources: [
      {
        path: 'packages/game/src/shell/__tests__/audio-element-fixture.ts',
        sha256: '15ad51f2efbeed5325590f3d110ea35683bdc779b855e68107ed814f106cfdc8',
      },
      {
        path: 'packages/game/src/shell/audio-midi.ts',
        sha256: 'acff05c05fe6ac204f8c5d050fba2768da0c8254da8488795605bca3c5a47322',
      },
      {
        path: 'packages/game/src/shell/audio.glm-phase1-leaves.test.ts',
        sha256: '80758a5d5799b736eda79c98b1fab76d0b6720653381aea650e85d4726f4f1b7',
      },
      {
        path: 'packages/game/src/shell/audio.test.ts',
        sha256: 'ec1b6053b13e148ab4560f4995b5c22d115f8d0de62d4736f4e3926699c5159d',
      },
      {
        path: 'packages/game/src/shell/audio.ts',
        sha256: 'bef9ea3289e8c76e3694151346a3784983bae153c4446a21bea3a2fdae578d2e',
      },
      {
        path: 'packages/game/src/shell/avi-player.glm-next-wave.test.ts',
        sha256: '4b874a206b4b33aeb97b8656ce57cfb5d7f7472974cea9de6b460421895bef2d',
      },
      {
        path: 'packages/game/src/shell/avi-player.ts',
        sha256: '848064b0d0c20f39930754af0686af38f3a1cf032011289cf7f57fad3a553216',
      },
      {
        path: 'packages/game/src/shell/main-loop.ts',
        sha256: '01842b519dd9bc8bee3a221c962d2c9cdec043f7c912f848efd2ef3e1c559847',
      },
      {
        path: 'packages/game/src/shell/rng-player.ts',
        sha256: '726d13f8e6293bb3f50ef42637f3a45e54f20f7d66bb7a9c056c78d3b15c6f04',
      },
    ],
    packages: {
      game: {
        before: {
          statements: {
            covered: 14308,
            total: 16044,
          },
          branches: {
            covered: 9334,
            total: 11626,
          },
          functions: {
            covered: 1672,
            total: 1961,
          },
          lines: {
            covered: 12759,
            total: 14060,
          },
        },
        after: {
          statements: {
            covered: 14307,
            total: 16042,
          },
          branches: {
            covered: 9333,
            total: 11622,
          },
          functions: {
            covered: 1672,
            total: 1961,
          },
          lines: {
            covered: 12758,
            total: 14059,
          },
        },
      },
    },
  },
  // Finite user-authorized glyph-shadow/count sharing; exact baseline +19inputs.
  {
    id: 'pre94-present-glyph-shadow-20261021',
    authority:
      '用户2026-10-20：合理重构造成覆盖率下降可精确调整baseline；本项仅font同体字形阴影共享及confirm委托既有色规则，不恢复死代码或堆弱测试。',
    evidence: 'docs/tasks/evidence/QUALITY-PRE94-RETROSPECTIVE-1/present-leaves-recount.json',
    baselineSha256: '6a101c82be5991859d874e283d38d19b37a5ec9e1a8ad16a23918033210425ca',
    sources: [
      {
        path: 'packages/game/src/present/draw-sprite-clip.grok-r1.test.ts',
        sha256: '72e2e06ce3b72b4877c9b24cfe064699a880efe1d95394f7d3e30f53ea0d006d',
      },
      {
        path: 'packages/game/src/present/draw-sprite.test.ts',
        sha256: '7b362e551d29920b87d3739da0d0d377429f65019f945c380f7336887977f364',
      },
      {
        path: 'packages/game/src/present/draw-sprite.ts',
        sha256: 'bd2fbc1abb0527267b032298e779ac5946089745fd83159181dd0af84f8ffcef',
      },
      {
        path: 'packages/game/src/present/follower-render-gap.grok-r1.test.ts',
        sha256: '546e86fa49e027289554d79297578a163b177358774b1e65253a247f00a326cc',
      },
      {
        path: 'packages/game/src/present/follower-render.test.ts',
        sha256: '4b7e687c809ce88817f668231a9881012b3fcad0cdb6dfd0485e7e854a315d75',
      },
      {
        path: 'packages/game/src/present/follower-render.ts',
        sha256: 'fe1bc4db16a6e3732cadaecc8247028c12209974ab8d03f4aa4432af7ce00e29',
      },
      {
        path: 'packages/game/src/present/font-width.grok-r1.test.ts',
        sha256: '1b5024cd2d448c38a619cb8a545a3c92d51851185b7b1b7fcaf54a819cb616f3',
      },
      {
        path: 'packages/game/src/present/font.glm-phase1-leaves.test.ts',
        sha256: '5d96d0ae5501f96c5a7075ce996c3ac2a3b586f52641cf9198eb00c73174c693',
      },
      {
        path: 'packages/game/src/present/font.test.ts',
        sha256: 'd502acc90f477b56a28eef745e17e4f219514ffacb9bbcf96d39992d3219cc6f',
      },
      {
        path: 'packages/game/src/present/font.ts',
        sha256: '0af092f60efef7dd1f39c82f4c492512dbf957092f0d20b13da27b5518fd7fe4',
      },
      {
        path: 'packages/game/src/present/menu/box-shadow-pixels.grok-r1.test.ts',
        sha256: '4adaf21e23bfd2d6da685430c237e7f1549377001d5fef2ea23145829650fee6',
      },
      {
        path: 'packages/game/src/present/menu/draw-box.glm-phase1-leaves.test.ts',
        sha256: '2ddaa6efbaf2016f40191c7c8cf49f77191ad62c187c76a2ac25aaa5e54c4295',
      },
      {
        path: 'packages/game/src/present/menu/draw-box.test.ts',
        sha256: 'a5fa29d9b440cebec03a20be4014696c47c3c14c3034d37e06dcb876cc1fe173',
      },
      {
        path: 'packages/game/src/present/menu/draw-box.ts',
        sha256: '2ab2d6e4aafcaa9848cab7e74ccfef8ac0669678a4f4fe58c7577ac89bafb4b4',
      },
      {
        path: 'packages/game/src/present/menu/draw-confirm.glm-phase1-leaves.test.ts',
        sha256: '4f6eae08db3ab3cecddcba64a72ae62e4a51f62963954d01ce3ad74836d7b9d2',
      },
      {
        path: 'packages/game/src/present/menu/draw-confirm.ts',
        sha256: '3488c60aac789360d5c9c49c78bb00a47120213f8b02bbb7342a3279d3a45b2d',
      },
      {
        path: 'packages/game/src/present/menu/opening-confirm-pixels.grok-r1.test.ts',
        sha256: '1fc84cda595debed5b09e20db9d24a79edd1c44b1bbf030717e9f2cedea02abf',
      },
      {
        path: 'scripts/coverage/approved-test-retirements.mjs',
        sha256: 'ce02d41304b559b03c9c15c93e574ca48daeaf1352dac8cc3e71710b9ddaa84c',
      },
      {
        path: 'scripts/coverage/approved-test-retirements.test.mjs',
        sha256: '6fcc0dc1cfc9407be68f3a32c9f31ba919de6762441ba777affb9967a09498df',
      },
    ],
    packages: {
      game: {
        before: {
          statements: {
            covered: 14315,
            total: 16051,
          },
          branches: {
            covered: 9336,
            total: 11628,
          },
          functions: {
            covered: 1672,
            total: 1961,
          },
          lines: {
            covered: 12766,
            total: 14067,
          },
        },
        after: {
          statements: {
            covered: 14308,
            total: 16044,
          },
          branches: {
            covered: 9334,
            total: 11626,
          },
          functions: {
            covered: 1672,
            total: 1961,
          },
          lines: {
            covered: 12759,
            total: 14060,
          },
        },
      },
    },
  },
  // User-authorized finite structural recount; only the exact baseline and17source/test bytes.
  {
    id: 'pre94-renderer-shared-primitives-20261021',
    authority:
      '用户2026-10-20：合理重构造成覆盖率下降可精确调整baseline，不恢复死代码或堆弱测试；本项仅同体opaque/颜色共享与测试专用包装退役。',
    evidence: 'docs/tasks/evidence/QUALITY-PRE94-RETROSPECTIVE-1/renderer-recount.json',
    baselineSha256: 'd7817bb742c761a31bd029a88fbd1d6edf1405fbd6cbde10bcec3bcc24b2bbdf',
    sources: [
      {
        path: 'packages/game/src/core/menu/inventory-menu.ts',
        sha256: '4ed0e50d54faf012079cf9d6d2ee01357698d07f9e3ba5d8f324b84e3bf28f2b',
      },
      {
        path: 'packages/game/src/core/menu/menu-colors.ts',
        sha256: '43be7381df1880e54fba0430e9f5a18ae27dfeadb9156d99c60be740d4a18a6b',
      },
      {
        path: 'packages/game/src/present/__tests__/grok-present/p04-shop.test.ts',
        sha256: '0899e5c48cc0c4bc634522bec7d8819a01c495657b527ef74e11f2c34c251ef2',
      },
      {
        path: 'packages/game/src/present/blit-indexed-sprite.ts',
        sha256: '28b22d87ba93cac1b09b8c2b909b65fed9ca075d3e079f7fab3a1919170f4c8f',
      },
      {
        path: 'packages/game/src/present/draw-tilemap-pixels.grok-r1.test.ts',
        sha256: '77d84c6b6a974bcb50631dcd3d59e18e3153d901016d5e0ea868fdac9bc82487',
      },
      {
        path: 'packages/game/src/present/draw-tilemap.test.ts',
        sha256: '6d05455949e1f87ce1208236cd4fd1e1e98a8a27772246ba022cfc4a8813c794',
      },
      {
        path: 'packages/game/src/present/draw-tilemap.ts',
        sha256: '8ad57e0042e6d6797303bb863f8696312ea72e813da94e04d4a1829470272b1e',
      },
      {
        path: 'packages/game/src/present/menu/draw-equip.ts',
        sha256: 'a9283b6cc0b09e47352eb945f2c801af65dbb57dbdce2e203c745cb128e42d51',
      },
      {
        path: 'packages/game/src/present/menu/draw-inventory.ts',
        sha256: '4621e385b2cc67a8b9f7aaa29af8b095d4de87f38ff149a7cfbdb81d5d37e5b4',
      },
      {
        path: 'packages/game/src/present/menu/draw-menu.test.ts',
        sha256: '6fa7aaf7e88c7df5110d9962c014365a566ce89f582b674bb5583853910d57f9',
      },
      {
        path: 'packages/game/src/present/menu/draw-menu.ts',
        sha256: 'c19da1b18b398bf807cdac556450b89cae52ed678cf5ce144432c44a8965a0e3',
      },
      {
        path: 'packages/game/src/present/menu/draw-opening-menu.glm-phase1-leaves.test.ts',
        sha256: '315d86f360b02b3f62ae7debc1f5f0f649715b7c8596888a6778a4b39c52c2a7',
      },
      {
        path: 'packages/game/src/present/menu/draw-opening-menu.test.ts',
        sha256: 'e95f8638f167900a8600086c126d1a770d04624793459cc37bbd69795e27dd36',
      },
      {
        path: 'packages/game/src/present/menu/draw-opening-menu.ts',
        sha256: '28265833b5bfdf3a79354022de5e05637b0ab59ce8b9bfdf13b5cd82e3418549',
      },
      {
        path: 'packages/game/src/present/menu/draw-shop.glm-phase1-leaves.test.ts',
        sha256: '6d8a21ba658297d226af7274718fffaead3e871d34b848f7fdea4cb9f23089f2',
      },
      {
        path: 'packages/game/src/present/menu/draw-shop.ts',
        sha256: '820163557b1a99147dcf05d18618eb92964b9d1f93569c731dfc02e5f0bb2cf8',
      },
      {
        path: 'packages/game/src/present/menu/shop-preview-pixels.grok-r1.test.ts',
        sha256: 'e89506fc4ecabbd79ed878342cbc9f74ce37dcd4d5ea32a9c88be24eb1f7cf90',
      },
    ],
    packages: {
      game: {
        before: {
          statements: {
            covered: 14349,
            total: 16085,
          },
          branches: {
            covered: 9338,
            total: 11632,
          },
          functions: {
            covered: 1679,
            total: 1968,
          },
          lines: {
            covered: 12795,
            total: 14096,
          },
        },
        after: {
          statements: {
            covered: 14315,
            total: 16051,
          },
          branches: {
            covered: 9336,
            total: 11628,
          },
          functions: {
            covered: 1672,
            total: 1961,
          },
          lines: {
            covered: 12766,
            total: 14067,
          },
        },
      },
    },
  },
  {
    id: 'pre94-menu-valid-dialog-fixture-20261020',
    authority:
      '用户授权合理代码/测试质量整改造成覆盖率变化可精确调整baseline，不恢复死代码或堆弱测试。Codex冻结旧测试全包复现原floor，LCOV仅旧非法对话夹具引起的越界/旧fallback计数减少。',
    evidence: 'docs/tasks/evidence/QUALITY-PRE94-RETROSPECTIVE-1/menu-gate-diagnostics.json',
    baselineSha256: 'eb186a03856b7d7b4788dc3de8750b119ef816054149063c91cc451e570971b9',
    sources: [
      {
        path: 'packages/game/src/core/event-system.glm-event-control-flow.test.ts',
        sha256: 'e78448b39b02a39b29c1f83d4140a0692c0b7f566a85dd94d0f3be8667e9bb6d',
      },
      {
        path: 'packages/game/src/core/event-system.glm-event-k06.test.ts',
        sha256: '3149fd807f9b2360cb14890b6ff4cfbdc97630c2ff98c7dfd1f353b50b3f1618',
      },
      {
        path: 'packages/game/src/core/event-system.glm-event-state-opcodes.test.ts',
        sha256: '0326438d65bb1e1b799c90f6ff860930c9edd8aecb99ca675768129777c12371',
      },
      {
        path: 'packages/game/src/core/event-system.ts',
        sha256: '4bdfc8e1fa9347d6bcb3531dbd74a01e700ce517b77fe76ddedcafc3d55e04dc',
      },
      {
        path: 'packages/game/src/core/menu/__tests__/inventory-menu.test.ts',
        sha256: 'f00b0aa6ef3451448e6e53c11c14b814323c9d6e44e81af69c186c1829d38bbb',
      },
      {
        path: 'packages/game/src/core/menu/__tests__/item-magic-select.test.ts',
        sha256: 'ea9a22b9f58621ad3ac06ed0cd2a394292e1f29dbd086127daef819970ca89d6',
      },
      {
        path: 'packages/game/src/core/menu/__tests__/magic-cost-fixture.ts',
        sha256: '7fd3bf1ac0c7203c62dc66d316c6da092d2e0dce2a51e1468e76aedef82dd109',
      },
      {
        path: 'packages/game/src/core/menu/equip-menu.ts',
        sha256: '4772de391847ad8f1adc86029a4f6479b2874d97d09cd9bcdc418733642289f1',
      },
      {
        path: 'packages/game/src/core/menu/in-game-magic-menu.boundaries.test.ts',
        sha256: 'be6d3c92e120609fa7f78413d9acc2560e2a20f2d1935de27ff703d72954e219',
      },
      {
        path: 'packages/game/src/core/menu/in-game-magic-menu.glm-phase1-leaves.test.ts',
        sha256: '927a9fc1ee6696b4d632a7932b04847c72dd74d13df6788274b61a4b44da2abe',
      },
      {
        path: 'packages/game/src/core/menu/in-game-magic-menu.test.ts',
        sha256: '2448a923a06960f0461c4a0c3a65edbba38e0f40b063268dd819be7cf9492188',
      },
      {
        path: 'packages/game/src/core/menu/in-game-magic-menu.ts',
        sha256: '33ef8d4a1e71537533ebb38b799642f903b23c6f50ba53ae7ae30059d61ab14f',
      },
      {
        path: 'packages/game/src/core/menu/in-game-menu.boundaries.test.ts',
        sha256: 'af352cee89772ea59adf77c0b127250d837f9e84faf6751435a60bd313f1497e',
      },
      {
        path: 'packages/game/src/core/menu/in-game-menu.glm-phase1-leaves.test.ts',
        sha256: '3b2cfe9179561746f790cb72a67cfa33762b19c8d2565c5ee26d14ae20eb5a55',
      },
      {
        path: 'packages/game/src/core/menu/in-game-menu.ts',
        sha256: '0252edd4a38dff6612decf42ef4d61d36fa689c0aa5471ab41b36be3115bc480',
      },
      {
        path: 'packages/game/src/core/menu/inventory-action-menu.ts',
        sha256: 'f809ecede6a78cb803df3b23615fd7eaa2b910d76b9b16e756d2ed26064831fd',
      },
      {
        path: 'packages/game/src/core/menu/magic-select.boundaries.test.ts',
        sha256: '01c9290e0f87266e70e33bc91336ba96031d0a73275ca064b13358d99fea7484',
      },
      {
        path: 'packages/game/src/core/menu/magic-select.glm-phase1-leaves.test.ts',
        sha256: '7426d25723fe5e8b006ffcd1d04c900e8cc0bb51da80c86bb07865f3b3c9521d',
      },
      {
        path: 'packages/game/src/core/menu/magic-select.ts',
        sha256: '60898f2b0a25d9aabf965cb247d2f7d00defad9f3450967259ea7ace0efe6fbb',
      },
      {
        path: 'packages/game/src/core/menu/menu-mode.ts',
        sha256: 'bb7a60e8d2f1660b96502b0361f996e84dca32ecadbb24326bab8e78af4d3d94',
      },
      {
        path: 'packages/game/src/core/menu/menu-stack.ts',
        sha256: '7f18301a0ada526074c619586001fb40c3e28e52ea3377eef099d276a6e55c46',
      },
      {
        path: 'packages/game/src/core/menu/shop-menu.test.ts',
        sha256: '3a05fc9e29925a77e57e0ef21f11a166505f1e5f2406f6bcaae055312d4e073c',
      },
      {
        path: 'packages/game/src/core/mode.test.ts',
        sha256: '47a5301a3250c4c8e231605b967f5e09e929fa36a95575652ee5f5f20feec62f',
      },
      {
        path: 'packages/game/src/core/mode.ts',
        sha256: '4025164dd238bc88588cef534255dca71d22c187dadde80f4b39756e5a974328',
      },
      {
        path: 'packages/game/src/core/scene-system.test.ts',
        sha256: 'f96ec2fe2c09eed0bbf5cbb8300dbcf5f224fa0315876f7ea359c1bfce534eb2',
      },
      {
        path: 'packages/game/src/present/dialog-box.ts',
        sha256: 'd326e5b04d37a4c92a31166307e551dab6c5d61dfbf790ad61b9494e8d993eec',
      },
      {
        path: 'packages/game/src/shell/avi-player.glm-next-wave.test.ts',
        sha256: 'e281ff32cbba090e93c2d1cf28376c7700d9c0812096ed6c7265d7a30a2935a5',
      },
      {
        path: 'packages/game/src/shell/avi-player.test.ts',
        sha256: '3e7e858605aa0828ac442a31d145ab9864aec8d7bc01651653dacd82297c46f5',
      },
      {
        path: 'packages/game/src/shell/rng-window.grok-r1.test.ts',
        sha256: '36a751339800f6efa684ea351916e2c39b1b3c7825edb73bf1585efdff527dbd',
      },
      {
        path: 'packages/game/vitest.config.ts',
        sha256: 'eebb89f531c5ae56b8b3e2b0971605f22d4739feba33f8008b5178fff0897d43',
      },
      {
        path: 'scripts/coverage/approved-test-retirements.mjs',
        sha256: '7968e44488786d6c7f30c383082b4a8830803f1423820c834601b18818cc21f0',
      },
      {
        path: 'scripts/coverage/config.mjs',
        sha256: '9845f41bf51e01b1ec809c7515305ec2534aff59b9e7c3c7557db1c68bdcca35',
      },
    ],
    packages: {
      game: {
        before: {
          statements: {
            covered: 14359,
            total: 16083,
          },
          branches: {
            covered: 9336,
            total: 11634,
          },
          functions: {
            covered: 1677,
            total: 1966,
          },
          lines: {
            covered: 12807,
            total: 14097,
          },
        },
        after: {
          statements: {
            covered: 14346,
            total: 16083,
          },
          branches: {
            covered: 9333,
            total: 11634,
          },
          functions: {
            covered: 1677,
            total: 1966,
          },
          lines: {
            covered: 12795,
            total: 14097,
          },
        },
      },
    },
  },
  // Current five-card exact recount. Reviewed source/test delta and native old floor retained.
  {
    id: 'pre94-five-card-game-recount-20261020',
    authority:
      '用户已授权合理结构/测试质量整改造成比例变化可调整baseline，不恢复死代码或堆弱测试；2026-10-20明确完成53/79/80/81/90必要返工。Codex按原件/合同映射裁定本次精确game计数。',
    evidence: 'docs/tasks/evidence/QUALITY-PRE94-RETROSPECTIVE-1/five-cards/review.json',
    baselineSha256: 'b8adadb70945ecb0be91f83f1b70c5a00c3a488d286c808aecfde75e4ac4477d',
    sources: [
      {
        path: 'packages/game/src/core/battle/actions/item-poison-boundary.test.ts',
        sha256: 'd7cee8005fa0fce17cad4aecb38e23d2b2e5d705f1b94a44796c108633cb1755',
      },
      {
        path: 'packages/game/src/core/battle/battle-opcodes.ts',
        sha256: 'b50112e57b47b92cf629560d43e4fc44886958afde9886730100de5599797b86',
      },
      {
        path: 'packages/game/src/core/battle/battle-system.ts',
        sha256: 'a3fed8fc2206af344a9eef7836bfa9ac3e3dd5f9187e92e2cb84d760518dccb5',
      },
      {
        path: 'packages/game/src/core/inspect/battle-inspect.test.ts',
        sha256: '4ea35bf6d7faad7c189760cbdaacadf34ba542503785ada3f9728a7df4134842',
      },
      {
        path: 'packages/game/src/core/menu/magic-script.glm-next-wave.test.ts',
        sha256: '70b257f07528c82723c1aab2bc3491e1aeaf0181bf9fddb282a386382473c059',
      },
      {
        path: 'packages/game/src/core/menu/magic-script.test.ts',
        sha256: 'e9128ddd85480e1230c2bde6b7eb809d1a28116d4b67266451a0d9afe1a4d796',
      },
      {
        path: 'packages/game/src/core/menu/magic-script.ts',
        sha256: '7607a00b0f4eb06a11ab1292795e7957c975c1a8e9135117349bf77caeec3979',
      },
      {
        path: 'packages/game/src/core/player-poison-state.ts',
        sha256: '98a08d77f9a738a7f5945278624e87033569f927914d6ddbd0e3194d980a5ad8',
      },
      {
        path: 'packages/game/src/dev/dev-panel-party-lifecycle.test.ts',
        sha256: '16344f4a175edd588d998ce20be1a4e2307930f421b819593650809e997e59dd',
      },
      {
        path: 'packages/game/src/dev/dev-panel-picker-lifecycle.test.ts',
        sha256: 'f09432cb5f7e93ddd4f9b79f9897fb45fb892fc998887ec68539eaf7b334330f',
      },
      {
        path: 'packages/game/src/dev/dev-panel.glm-next-wave.test.ts',
        sha256: 'ba9b3b17067c32305fc1f1dec50e7fc26bb6f2011da56a6171c9987f020f9c9f',
      },
      {
        path: 'packages/game/src/dev/dev-panel.test.ts',
        sha256: 'ad7cdc33e52173e681b22511f5f838258436ab4002b5b492ed8c485f83b2dd91',
      },
      {
        path: 'packages/game/src/dev/dev-panel.ts',
        sha256: 'd23f4cceda7b457573c00f64f4ca8c19ce96874e7323cabebc67ac127eaf91e0',
      },
      {
        path: 'packages/game/src/present/menu/draw-player-status.glm-phase1-leaves.test.ts',
        sha256: '2b62e7610e11be7bf435540e728d7d42ff95f546ff7f18dfa5bc952a14a8cc01',
      },
      {
        path: 'packages/game/src/present/menu/draw-player-status.test.ts',
        sha256: 'ef5974c4d5c5953832b43f5e8d32b452d07779509480f4993d819b4883d84211',
      },
      {
        path: 'packages/game/src/present/menu/status-vitals-pixels.grok-r1.test.ts',
        sha256: 'ce687bd8e9979db67da774d18de118250ef7be44519844bb4e39baee6428bd6c',
      },
      {
        path: 'scripts/coverage/config.mjs',
        sha256: '9845f41bf51e01b1ec809c7515305ec2534aff59b9e7c3c7557db1c68bdcca35',
      },
      {
        path: 'scripts/coverage/approved-test-retirements.mjs',
        sha256: 'be7ccf13711c763c909061bc37ee7d5bf2938e93d94f24bd6a0b8a4661fdd2c3',
      },
      {
        path: 'packages/game/vitest.config.ts',
        sha256: 'eebb89f531c5ae56b8b3e2b0971605f22d4739feba33f8008b5178fff0897d43',
      },
      {
        path: 'data/raw/SSS.MKF',
        sha256: 'ce448a90c9797648eea315fe589b2bd434139ffc423bf0a5954dae6f4c8b4756',
      },
      {
        path: 'data/extracted/events/all.json',
        sha256: '3f54bc1aba2eb82653f71d7384260f6de4e3e5e1977ee48ffdbb31a27c409c8d',
      },
      {
        path: 'data/extracted/data/object-poisons.json',
        sha256: '9a16d16817405b7a2a368bc6f36e48935a78c7d10e95ed715dcf2fff231f6722',
      },
      {
        path: 'data/extracted/data/spells.json',
        sha256: 'dd31c1e269018b37ae9b07bad7294c685b491a83c4ae4ff2bab975834a1945bd',
      },
    ],
    packages: {
      game: {
        before: {
          statements: {
            covered: 14365,
            total: 16090,
          },
          branches: {
            covered: 9355,
            total: 11643,
          },
          functions: {
            covered: 1677,
            total: 1966,
          },
          lines: {
            covered: 12813,
            total: 14103,
          },
        },
        after: {
          statements: {
            covered: 14359,
            total: 16083,
          },
          branches: {
            covered: 9336,
            total: 11634,
          },
          functions: {
            covered: 1677,
            total: 1966,
          },
          lines: {
            covered: 12807,
            total: 14097,
          },
        },
      },
    },
  },
  {
    id: 'glm-foundation-branch-20261020',
    authority:
      '用户2026-10-20：合理重构造成的覆盖率下降可以调整baseline；不得恢复死代码或堆弱测试。',
    evidence: 'docs/tasks/evidence/QUALITY-PRE94-RETROSPECTIVE-1/glm-foundation/gate-closeout.json',
    baselineSha256: '4e15beba8673f80876ab03238e59f7912ac90da80041e952047fe7d2c0f26a30',
    sources: [
      {
        path: 'packages/pal-extract/src/io/word.ts',
        sha256: 'dbcd851a23f10829f2f04ef7fd7ec427c0362ea3d0796714a7186da9f35323a6',
      },
      {
        path: 'packages/pal-extract/scripts/extract-videos.ts',
        sha256: '0c149a276bca4fe592142ddfeef06c2268c1642e03dcf05883f5292cbbc22218',
      },
      {
        path: 'packages/reforge/src/audio/bgm.ts',
        sha256: '23de6a662e77b50d58dfbf99c89f24159419b86996da038201cfcff15a784e35',
      },
    ],
    packages: {
      'pal-extract': {
        before: {
          statements: {
            covered: 1085,
            total: 1548,
          },
          branches: {
            covered: 475,
            total: 599,
          },
          functions: {
            covered: 113,
            total: 141,
          },
          lines: {
            covered: 959,
            total: 1369,
          },
        },
        after: {
          statements: {
            covered: 1082,
            total: 1546,
          },
          branches: {
            covered: 473,
            total: 597,
          },
          functions: {
            covered: 114,
            total: 142,
          },
          lines: {
            covered: 957,
            total: 1368,
          },
        },
      },
      reforge: {
        before: {
          statements: {
            covered: 16999,
            total: 18885,
          },
          branches: {
            covered: 10807,
            total: 13097,
          },
          functions: {
            covered: 2767,
            total: 3073,
          },
          lines: {
            covered: 15208,
            total: 16477,
          },
        },
        after: {
          statements: {
            covered: 16992,
            total: 18878,
          },
          branches: {
            covered: 10805,
            total: 13095,
          },
          functions: {
            covered: 2767,
            total: 3073,
          },
          lines: {
            covered: 15202,
            total: 16471,
          },
        },
      },
    },
  },
  {
    id: 'glm-foundation-protected-main-20261020',
    authority:
      '用户2026-10-20：合理重构造成的覆盖率下降可以调整baseline；不得恢复死代码或堆弱测试。',
    evidence: 'docs/tasks/evidence/QUALITY-PRE94-RETROSPECTIVE-1/glm-foundation/gate-closeout.json',
    baselineSha256: 'b96ee9b9c20766e5c45150a425118e69a7fc43b6cc90581874c01c69c67328eb',
    sources: [
      {
        path: 'packages/reforge/src/audio/bgm.ts',
        sha256: '23de6a662e77b50d58dfbf99c89f24159419b86996da038201cfcff15a784e35',
      },
    ],
    packages: {
      reforge: {
        before: {
          statements: {
            covered: 16999,
            total: 18885,
          },
          branches: {
            covered: 10807,
            total: 13097,
          },
          functions: {
            covered: 2767,
            total: 3073,
          },
          lines: {
            covered: 15208,
            total: 16477,
          },
        },
        after: {
          statements: {
            covered: 16992,
            total: 18878,
          },
          branches: {
            covered: 10805,
            total: 13095,
          },
          functions: {
            covered: 2767,
            total: 3073,
          },
          lines: {
            covered: 15202,
            total: 16471,
          },
        },
      },
    },
  },
  {
    id: 'editor-author-command-forms-20261201',
    authority:
      'User permits an exact recount after a justified refactor. The native protected and candidate reports attribute the added branch denominator to typed actor condition fields, the no-clone loop traversal and typed selection. The case map identifies the discarded placeholder, missing-loader, and legacy-only assertions and their real successors. Recount only the measured Editor branch floor; the other metrics, packages, sources and test-scope rules remain strict.',
    evidence: 'docs/tasks/evidence/QUALITY-EDITOR-CHARACTER-COMMAND-FORMS-1.tar.gz',
    baselineSha256: '7048df98fbabce8be778f6a79f57b9f37909afdb081c5c609e041c6b7d13a100',
    sources: [
      {
        path: 'packages/editor/src/core/author-command-edit.ts',
        sha256: 'df5052dcfcd98467b788978a3536fbb3c1f28c9ca938254cc0e64a32c73ae561',
      },
      {
        path: 'packages/editor/src/core/item-references.ts',
        sha256: 'cc94c1fc195a684526e328b8d02e077daac4bc2097fd999377eb10ec526994bb',
      },
      {
        path: 'packages/editor/src/ui/ActorMode.tsx',
        sha256: '02ed0e1809d28a66888bf54ed8e48955451dad3647a9a14c039b2eebd7603743',
      },
      {
        path: 'packages/editor/src/ui/ScriptEditor.tsx',
        sha256: 'cd1c5056b7b13053e02ff48be3dff1f9982f64153b1c31ca4a45ac9825ba7c48',
      },
      {
        path: 'packages/editor/src/ui/SpriteFrames.tsx',
        sha256: 'a1e3d4d85bfbe16cfa8bcc79cd8236d53025c20b987e4bac0ce2590da5693a25',
      },
      {
        path: 'packages/editor/src/ui/actor-condition-command-fields.tsx',
        sha256: 'dbadf39b915c8afbc8e0c30f0aca65b4ae03a205959081adac524aa40c7bf3f9',
      },
      {
        path: 'packages/editor/src/ui/command-form-actor.tsx',
        sha256: '958a3fbd0457ec122b71465bac490cd377f9ba0bf69ae91ad006bb3507ff69f5',
      },
      {
        path: 'packages/editor/src/ui/command-form-control.tsx',
        sha256: '02d8d8dee83ae24d508f4205d25764f475c937538644b5394de7bc3f0403ee98',
      },
      {
        path: 'packages/editor/src/ui/command-form-controls.tsx',
        sha256: '4c5eea09d35e8a9156a92587cf0f470a011905bcf9422935a2f8e2a7e148b63b',
      },
      {
        path: 'packages/editor/src/ui/command-form-dialogue.tsx',
        sha256: '7494132e520dc14a4bb6999aeae7ab577406aad03b704e85e7a4b3ba3434bb74',
      },
      {
        path: 'packages/editor/src/ui/command-form-world.tsx',
        sha256: '32de8792978e8616b620b83c292c24cc0dc5001623e57c1c7b50dca148260159',
      },
      {
        path: 'packages/editor/src/ui/design-system/text-inputs.tsx',
        sha256: 'aa055a23393b35b472560d4d828c2f31958f185045a79019eef01ea398ad3cc7',
      },
    ],
    packages: {
      editor: {
        before: {
          statements: {
            covered: 31214,
            total: 34399,
          },
          branches: {
            covered: 25139,
            total: 29992,
          },
          functions: {
            covered: 7969,
            total: 8810,
          },
          lines: {
            covered: 27976,
            total: 30062,
          },
        },
        after: {
          statements: {
            covered: 31214,
            total: 34399,
          },
          branches: {
            covered: 25144,
            total: 30013,
          },
          functions: {
            covered: 7969,
            total: 8810,
          },
          lines: {
            covered: 27976,
            total: 30062,
          },
        },
      },
    },
  },
  {
    id: 'editor-project-lifecycle-and-script-ownership-20261202',
    authority:
      'User permits an exact recount after a justified refactor. Evidence compares the separate script reference and history owners, entry and save validation, and the real React startup now measured by fast coverage. Recount only those seven measured source deltas for Editor statements, functions and lines. Branch and other package floors stay strict. Scene asset navigation retains its own regression.',
    evidence: 'docs/tasks/evidence/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.tar.gz',
    baselineSha256: '62865211b525aa2445a18145549a383d9d084cc8c0af92b1f5b9b8d030916a4a',
    sources: [
      {
        path: 'packages/editor/src/core/project-diagnostics.ts',
        sha256: '1bafb28876a061b54c62dda8706dd01f5ae8c8905f771a874c58027f09224688',
      },
      {
        path: 'packages/editor/src/core/project-entry-validation.ts',
        sha256: 'd9ecf1b4de2055ebd7833aadfbfcaa1a56529e66d7546d9e37d331d122c82cfa',
      },
      {
        path: 'packages/editor/src/core/project-save-validation.ts',
        sha256: '83c0a1f33c1e5efbb1cd0001fbef168466487804ce25c565971a4b0009ddceb5',
      },
      {
        path: 'packages/editor/src/core/script-editor-references.ts',
        sha256: 'd8b9bc61ca5df37687845d9861a1e52b23f431a62874e47da1e4b760e3ff4882',
      },
      {
        path: 'packages/editor/src/core/script-editor-state.ts',
        sha256: '6995e8126536edb5172c425818090826e0576125e37f07e3e1ffc01185c165af',
      },
      {
        path: 'packages/editor/src/core/script-editor.ts',
        sha256: '374455c9d7caceebb6fb8ead4b6440e250645d73893bd11ab6b408d5d263f37e',
      },
      {
        path: 'packages/editor/src/main.tsx',
        sha256: '2746e163254e73bd7e1454e90b7156fe1e296bc531367ca1e0fb4d8b34cadadd',
      },
    ],
    packages: {
      editor: {
        before: {
          statements: {
            covered: 31216,
            total: 34331,
          },
          branches: {
            covered: 25098,
            total: 29823,
          },
          functions: {
            covered: 7967,
            total: 8772,
          },
          lines: {
            covered: 27976,
            total: 29993,
          },
        },
        after: {
          statements: {
            covered: 31100,
            total: 34243,
          },
          branches: {
            covered: 25098,
            total: 29823,
          },
          functions: {
            covered: 7950,
            total: 8764,
          },
          lines: {
            covered: 27866,
            total: 29913,
          },
        },
      },
    },
  },
]

const digest = (bytes) => createHash('sha256').update(bytes).digest('hex')

/** Rebase only an exact approved snapshot; ordinary ratcheting remains strict. */
export async function adjustApprovedBaseline(
  baseline,
  readSource,
  approvals = approvedAdjustments,
) {
  const approval = approvals.find(
    (entry) => entry.baselineSha256 === digest(JSON.stringify(baseline)),
  )
  if (!approval) return { baseline, applied: [] }
  for (const source of approval.sources) {
    if (digest(await readSource(source.path)) !== source.sha256)
      throw new Error(`覆盖率结构调整源码已变化，拒绝沿用授权: ${source.path}`)
  }
  const adjusted = structuredClone(baseline)
  for (const [id, change] of Object.entries(approval.packages)) {
    if (
      JSON.stringify(normalizeMetrics(baseline.packages[id]?.metrics)) !==
      JSON.stringify(normalizeMetrics(change.before))
    )
      throw new Error(`覆盖率结构调整旧计数不匹配: ${id}`)
    adjusted.packages[id].metrics = normalizeMetrics(change.after)
  }
  adjusted.total = aggregateMetrics(Object.values(adjusted.packages).map((item) => item.metrics))
  return { baseline: adjusted, applied: [approval.id] }
}
