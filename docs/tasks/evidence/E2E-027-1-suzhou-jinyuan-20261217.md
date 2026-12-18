# 苏州赌坊解围与刘晋元告辞 · 双端实跑回执

Status: recorded
Owner: Codex
Last reviewed: 2026-12-17
Template: evidence-receipt-v1 / 1.0.0

## 证据身份

[027 任务卡](../cards/E2E-027-1-suzhou-jinyuan.md)的双端验证、独立录制、预览和分屏复核。路径相对仓库根目录。两次比较的报告分别绑定原生事件、实际绘制、战斗、终档及新会话读回。

## 来源与输入

Game 读 026 正式城门终档。Reforge 运行时摘要包含全部场景。客房送别脚本修改期间的一次 025 终档读回被拒。冻结后用原 024 档再次验证，原生恢复仍因自动脚本摘要不符被拒。两次均未继续使用，见 `turn/open-change.log` 和 `turn/rejected-024.log`。仅在 Reforge 连续重建至 024，再接 025、026，重新核对前驱与恢复。两端均从 `s022 [95,67]` 朝上开始。

## 差异与反控

初次同局面核对时，Game 跨区仍在脚点 `[864,1088]`，Reforge 到了 `[1408,304]`，正式走格停止。另行绕路的诊断在赌坊发现首句显示在下方，客房首镜头仍为 `[848,712]`，酒杯反复切帧。修正坐标后的第一轮验证仍在第 172 帧黑屏，街上人物提前转身。这几次记录均未用作验收。下方 `cuts.json` 区分最初同局面、诊断、首次复跑和最终四份原件。

双向穿街另查了三次越界共 281 次绘制。回放实测数据时逐一改动人物姿势、镜头、对白、黑场、战斗、奖励和还权再复原。另在隔离环境注入两名路人的旧节拍与重复举杯，九项断言均能拦截。城门口小孩 e408 的起步按原存档区分等待未结束和已进入第一步。逐一核对剩余时间、指令注册、提交和画外选帧。对调游标等 10 项反控均被拦截。完整 Reforge 回归通过 8,863 项。

另一次独立录制中，e408 在 `L_36081` 前只隔一拍。计时器在 4472.4 毫秒到期，世界时钟累加值却是 `99.99999999999955`，下一步在同拍注册。旧验证及录制分别检出 1 次和 7 次边界错误，录制中两次与该角色等待到期重合。用原始时间差重放，修正后的移动时钟按时提交。真实的 99.9 毫秒仍不走步。保留 024 原生交接，重跑受影响的 Reforge 025 至 027，验证和录像复算均未再漏拍。见 `clock/replay.json`。

首版分屏里，Game 速胜直接切入战后，未退出选招，导致奖励框下残留指令和状态栏。修正共用速胜工具，按原生提交行动时的规则收起界面。用菜单出现前同场底图复核速胜至退场的每一张原生提交，按 64×40 亮度样本逐点核指令区与两位队员状态区。结算阴影覆盖箭头，箭头只在敌人消失阶段核对。旧验证第 288 帧和旧录像第 341 帧均被拒收，两条 Reforge 旧轨均通过这项检查。见 `menu-regression.json`。本轮验证、录制均另做四种仅一帧残留的反控。

原版指令 `L_6942` 的角色号为 510，Game 只在奇数拍迈步。旧验证从第 21179 拍启用，隔两拍起步，刘晋元在“不必送了”期间仍朝右。旧录像从第 21456 拍启用，下一拍起步。刘晋元说话时朝上，正对逍遥。旧 Reforge 总是到关页才回身。以相对站位和这份实际走法为依据，固定先回头再说话。Game 用原生确认键选择这条分支。Reforge 用前景时间线在第 2500 毫秒朝右，第 2600 毫秒朝上并开口。比较器还核了对白整页的姿态。只延迟回身、保留动作顺序的反例也会失败。见 `turn-regression.json` 和 `cast-audit.json`。

工作台的隐藏实体透视层可显示半透明旧座次。暂停开关透视，差异仅限两名已隐藏实体的素材遮罩。实际游戏另核这两人均未入画。见 `turn/preview/ghost-audit.json`。

重建前驱时，025 林月如 `e397` 的朝向刷新和首条禁用触发指令交换了顺序。首条指令时分别读到左、右两种逻辑朝向。两次触发前最后一张实绘均朝左第 3 帧，触发后第一张均朝右第 9 帧。预设取后者，原始顺序与画面分开核对。

赌坊菜单的逍遥数值来自本端城门终档。码头时 Game、Reforge 的体力与真气上限分别为 193／129 和 190／131。025 均加 13／17，026 均加 0／2，所以开战分别为 206／148 和 203／150。灵儿两端均为 251／253。按各自原件查入场数值和终档，024 至 027 的八项属性增量逐项相同。另核本次重建的 017 随机升级及 018、022 固定增量，详见 `stats/check.json`。同时改动开战快照与准备记录中的体力或真气，也会被前驱核对拦截。

## 断言与业务 oracle

按原盘坐标和事件核三次换区、赌坊接触及战后返场。原盘 `L_6766` 进入 23 队，三人均无战中脚本。实绘首次指令菜单后速胜，核三次死亡音效、退场和原生结算。逐拍核城内人物、座次、酒杯、灵儿睡姿和送别路径。按实绘核文字、说话人、位置、清屏、渐隐所带页面和转场首亮。按读档时的步态与实际站立拍验行走，保留各自相位。

## 结果

两端各走 91 步，核对 12 页文字，含过夜旁白。赌坊触发时，编辑器沿用实测的左行帧 4。最终四份原件均落在脚点 `[992,816]`。验证和录制中，Game 均为左行帧 5，Reforge 均为左行帧 4。按站立空拍和真实步序分别核实，其余初态字段相同。队伍沿用[既有绘制约定](../archive/done/E2E-CONTINUOUS-001-006.md)，两端脚点相同，Game 和 Reforge 分别在原点下 4、7 像素绘制。三敌退场后两人各获 62 经验，共得 113 文。终档核 39 项实体状态和 5 个触发选择，另开会话向左试走一步。两轮退役前驱各归档 54 份原件，逐文件核验后移除重复载体，原路径和恢复命令在 `first/archive.json`、`turn/archive.json`。下方 `entries` 为首调，`transfers` 为纯传送，`resumes` 为恢复自动行为。下标从零起。

```json
{
  "fragment": "027",
  "scope": "由苏州城门穿街入客栈，在赌坊为刘晋元解围。过夜后送行，李逍遥还权且刘晋元出画时止。",
  "status": "review",
  "authorAcceptance": "pending",
  "baseRevision": "d0b6e340a50a0bf03a8259781b601f3b2cbf6168",
  "executedAt": "2026-12-17T05:33:01.391Z",
  "sources": {
    "projects/pal/content/scenes/s022.json": "2b8b12572f3ff3e55d7de5e8011891fce29acfb4e7e1843501c36311a7802029",
    "projects/pal/content/scenes/s023.json": "4db0a9fb58dfc46061e6e12cdff3f16b76fb793c61bd5727146b81de8adf077e",
    "projects/pal/content/scenes/s025.json": "4ebdec4d13a20bf50317cfdaf7ec08c64dd6c116be3a89a1b5d84bb7cc205c93",
    "projects/pal/content/scenes/s026.json": "74cd811e9d7a6a72995af82502b223b23724f1f69f8bdbcfa49a5a4114e838e1",
    "projects/pal/content/scenes/s028.json": "c38decc683a6e177fc32450c07049860445f0e3cf4bd77199e7989958a9ba291",
    "packages/reforge/src/main.ts": "406e693222a46b45e9ada2074ae1d94edcbf773eb9eb641e3220a4c78f2b81b1",
    "packages/reforge/src/world-motion-runtime.ts": "71efb8b20a62604726a7404c705c08167a8e3220ab0c014ad62247a2265cc52e",
    "packages/reforge/src/world-motion-runtime.test.ts": "ed77fc8d538d5e19f7409a792db238ace87f12155f6e47e9141804c4d01d44ba",
    "packages/reforge/src/pal-unified-steps-content.test.ts": "ca8aed8e24bbee67aa6b883e005ea8ecbb6b905c381146929fc99cd59eeb3f23",
    "packages/reforge/src/pal-gov3-content-world-recovery.test.ts": "9bb6c81282c4b309f798e9f69d3490a77cf8491d73d517305283ad4012d7253f",
    "projects/pal/editor/script-preview.json": "6da0c9917e410d9ab2e31b6c3e2b95e7738d0bfeba66fd52ef5f1ea4c0553860",
    "data/extracted/events/all.json": "37b55883397bc19664d213a94cb3bb4591b64c07d8c10919392d2a4928b0a885",
    "projects/pal/content/enemies.json": "d5864c38105c96cbc0b52277a0717d2b2583682345b2b1cf93eab7edb71acd29",
    "projects/pal/content/enemy-teams.json": "84817dfe160b42d63d57f0bae043b3d21407a97ad5a139b8aacade12092a19cb",
    "projects/pal/content/locale.json": "235b3036741822acb4c367302bccccd163845755b4fcaed20ec74fc8b75653e0",
    "scripts/e2e/suzhou-jinyuan-battle.mjs": "291c506f629cd36a4386609ae4965e8d6251abf565d8dfe4b6ad233178b246b7",
    "scripts/e2e/suzhou-jinyuan-compare.mjs": "1e6247c71b49f32e5a8af81c3a0222901444cd09eb4b2eabf73a74ed61e5a80d",
    "scripts/e2e/suzhou-jinyuan-dialogue.mjs": "4942fc9598860f4c0645a59b37728c6600a24378b38734e31933540851521014",
    "scripts/e2e/suzhou-jinyuan-draws.mjs": "93fa32c370db06c3656b94edf863726e254a00419868444e748832f8688bf872",
    "scripts/e2e/suzhou-jinyuan-farewell.mjs": "cfbd882099a3f00c954616061f4a55e50635ee23080d9cefd6393fefdbac3f60",
    "scripts/e2e/suzhou-jinyuan-route.mjs": "0d828c5ca3cf81c1482f651a073a0fb0e10ed86e5d9bd86773257e31d82bdc3e",
    "scripts/e2e/suzhou-jinyuan-split.mjs": "4948789005068d653b0a54dff744288f6eff7cd8dc6d53c7d81babdef57580c3",
    "scripts/e2e/suzhou-jinyuan-state.mjs": "0723c6880419aa78010294be123147cabeff832c5c6c95facfcfed5a63e74334",
    "scripts/e2e/suzhou-jinyuan-street.mjs": "10b52aca844398add7de7b6a7b4b1223f84628c8d68113bef6b540c1b978df4c",
    "scripts/e2e/suzhou-jinyuan-walk.mjs": "402080c1f3374489c30edf86d6aa5b107f8026c1770f991e7d343df1ac4f16c3",
    "scripts/e2e/suzhou-jinyuan.config.mts": "4b8b7a84cb6078166914ceb68cbef8b760b7450b4cf1fcf076607f1534814425",
    "scripts/e2e/suzhou-jinyuan.mjs": "ecdcd67a2df6b692025e7e8e2fb312294e2666103e3afb0117d49079375eb3b5",
    "scripts/e2e/story-actor-draws.mjs": "5621923cae48b1df8315f594d26c751d6d6b2cf2d7692741b0baa36e3b496466",
    "scripts/e2e/story-battle-split.mjs": "63a231d5b7b3ffbaa1922ec537878804eac95acc70a83365362c175db8979a18",
    "scripts/e2e/story-comparison-registry.mjs": "aeaf9675323ed22a56355c9ca5165702e320e9dbd93d48085b5cb44328c1de36",
    "scripts/e2e/inn-rescue-battle.mjs": "de2f1b570690aed902672e4519c7b49eba3b5506c813a25ec337a6fef3a3f74c",
    "scripts/e2e/suzhou-fixed-walk.mjs": "07c3aac6880f9e35158f4b87a775305c2fed914ec758d0e3fb8611c3d157735f",
    "scripts/e2e/suzhou-rescue-compare.mjs": "30719efc2d24ca34df13a1b54036febf8a2e1d6fbe8670ecea707d9192c70cab",
    "scripts/e2e/suzhou-rescue-walk.mjs": "8837a981ff0123eb889770e8788205ccf7d91bbfe4c2e79517281b251e6e4d90",
    "scripts/e2e/suzhou-story.mjs": "b12d982412add4de9341bd2663d38d030c82caa935ed5a238163656b4b677b24",
    "scripts/e2e/suzhou-recording.mjs": "d8706070bb8de6a66c00d8577a0c8e995db96372ab53f2f72883aae3898bb9ef",
    "scripts/e2e/suzhou-battle-contract.mjs": "4e8facdcaa16df2501128eafd0f7102f635d230a6c6919d34d6b1dd75fe82c9f",
    "scripts/e2e/scene-handoff.mjs": "c135eae4f738663aaba75df1112b73b312697768451bbeabf4957fe86edcf0f2",
    "scripts/e2e/story-motion-contract.mjs": "2220cda6819c1a96b660c327134c2fe7a8e1fb01c5d7b0675ea5a18e9fe282ed",
    "scripts/e2e/hall-motion-cadence.mjs": "9cba29ee46f78a2cf1f2212d3d2175ea27cc88c137afc37421efb42769f12e5c",
    "scripts/e2e/runtime-wait-history.mjs": "e1a4e94b9deef57855bf8264c02a3ccb7bc36848be0771881e849314074e9461",
    "scripts/e2e/world-cadence.mjs": "b018c3ec08bbd82ccaf073d3384e6f009d06974a3c4b2f1731505bff1bd3bd94",
    "scripts/e2e/world-paint-clock.mjs": "5691d60967feab8e9aa579ae152081173ee77c3a073b122986a75efd2cac75d8",
    "scripts/e2e/motion-cadence.test.mjs": "5a22623f0d3ed0bab15950e686afe67f6eba81851debaf15bccac46ae6ab013a"
  },
  "predecessors": [
    {
      "path": "build/e2e/game-026-suzhou-rescue-2026-12-14T13-13-32-952Z/report.json",
      "sha256": "9390c5d48245a49897c5c691718c204232722073f0b9201a1e611812d6e4d3c3"
    },
    {
      "path": "build/e2e/reforge-026-suzhou-rescue-2026-12-17T05-27-19-809Z/report.json",
      "sha256": "843b972b95d8c597ae7987bc29ae889b3ccec06a7fe647dfc0bceb6535cb9628"
    }
  ],
  "reforgeDock": {
    "path": "build/e2e/continuous-reforge-2026-12-17T05-01-49-855Z/continuous-report.json",
    "sha256": "a5c9d534eae0fa12df15e7deffbdb309f3a5e3179a0e44a14530d59b3fca18df"
  },
  "reforgeEncounter": {
    "path": "build/e2e/reforge-025-suzhou-encounter-2026-12-17T05-26-14-425Z/report.json",
    "sha256": "67ddeeaff8a0df2dbfb0a05dfba9676da18001ac84ae8326540afe9589ebca8d"
  },
  "verify": [
    {
      "engine": "game",
      "report": {
        "path": "build/e2e/game-027-suzhou-jinyuan-2026-12-17T05-00-16-932Z/report.json",
        "sha256": "a9eb54d21984eaa2b2f31be0c6cf8c5d1a2df271f08bc505484ce142ed5fb981"
      },
      "checkpoint": {
        "path": "build/e2e/game-027-suzhou-jinyuan-2026-12-17T05-00-16-932Z/027.end.save.json",
        "sha256": "21f7a5d573736a4212a448c5241696a9ccec10483a3835a4256ebb58ec0660c3"
      },
      "frames": 748,
      "steps": [
        26,
        35,
        29,
        1,
        1
      ],
      "pages": 12,
      "fades": 5,
      "battle": {
        "partyStats": [
          [
            5,
            206,
            148,
            52,
            41,
            43,
            37,
            40
          ],
          [
            6,
            251,
            253,
            25,
            69,
            30,
            57,
            20
          ]
        ],
        "selectionCleared": {
          "base": 280,
          "first": 282,
          "reward": 353,
          "last": 357
        },
        "gains": [
          62,
          62
        ],
        "cash": 113,
        "deathSounds": [
          189,
          187,
          242
        ],
        "fade": [
          {
            "slot": 0,
            "frames": 1,
            "clock": 0
          },
          {
            "slot": 1,
            "frames": 1,
            "clock": 0
          },
          {
            "slot": 2,
            "frames": 1,
            "clock": 0
          }
        ]
      },
      "exit": {
        "control": 742,
        "terminal": 747,
        "afterControlMs": 497.2000002861023
      },
      "state": {
        "entityStates": 39,
        "triggers": 5
      },
      "negative": {
        "path": "build/e2e/027-suzhou-jinyuan-20261217/game-verify-neg.json",
        "sha256": "a03f20d3e27f0342e91ca93e87ede64911a8b6d48caf04246201de043801813e"
      }
    },
    {
      "engine": "reforge",
      "report": {
        "path": "build/e2e/reforge-027-suzhou-jinyuan-2026-12-17T05-30-04-389Z/report.json",
        "sha256": "6c59d985a05913491be5d2e838c9863b1089aed2f987f7470e73f9449e04cec0"
      },
      "checkpoint": {
        "path": "build/e2e/reforge-027-suzhou-jinyuan-2026-12-17T05-30-04-389Z/027.end.save.json",
        "sha256": "d11213f974a660b0bff89d12a509c97ddc4d21031c280f54917a6a6b6376ea57"
      },
      "frames": 1796,
      "steps": [
        26,
        35,
        29,
        1,
        1
      ],
      "pages": 12,
      "fades": 5,
      "battle": {
        "partyStats": [
          [
            5,
            203,
            150,
            53,
            41,
            43,
            37,
            40
          ],
          [
            6,
            251,
            253,
            25,
            69,
            30,
            57,
            20
          ]
        ],
        "selectionCleared": {
          "base": 883,
          "first": 885,
          "reward": 969,
          "last": 971
        },
        "gains": [
          62,
          62
        ],
        "cash": 113,
        "deathSounds": [
          189,
          187,
          242
        ],
        "fade": [
          {
            "slot": 0,
            "frames": 70,
            "clock": 1149.6999998092651
          },
          {
            "slot": 1,
            "frames": 70,
            "clock": 1149.6999998092651
          },
          {
            "slot": 2,
            "frames": 70,
            "clock": 1149.5999999046326
          }
        ]
      },
      "exit": {
        "control": 1795,
        "terminal": 1797,
        "afterControlMs": 33
      },
      "state": {
        "entityStates": 39,
        "triggers": 5
      },
      "negative": {
        "path": "build/e2e/027-suzhou-jinyuan-20261217/reforge-verify-neg.json",
        "sha256": "9b4d8b3aedfe81dea28022a349bb2363a11f7dd325fea4d7c457a12b088df928"
      }
    }
  ],
  "capture": [
    {
      "engine": "game",
      "report": {
        "path": "build/e2e/game-027-suzhou-jinyuan-capture-2026-12-17T05-31-42-656Z/report.json",
        "sha256": "14b74b2b64af9e071defe7ee92c5666c3aa55b208b2321217f0b615fbd53202a"
      },
      "checkpoint": {
        "path": "build/e2e/game-027-suzhou-jinyuan-capture-2026-12-17T05-31-42-656Z/027.end.save.json",
        "sha256": "d92fd3bc6efbd80788e928014efbe95e22887d98955a6232ae4097722a4bd281"
      },
      "frames": 1057,
      "steps": [
        26,
        35,
        29,
        1,
        1
      ],
      "pages": 12,
      "fades": 5,
      "battle": {
        "partyStats": [
          [
            5,
            206,
            148,
            52,
            41,
            43,
            37,
            40
          ],
          [
            6,
            251,
            253,
            25,
            69,
            30,
            57,
            20
          ]
        ],
        "selectionCleared": {
          "base": 330,
          "first": 346,
          "reward": 417,
          "last": 452
        },
        "gains": [
          62,
          62
        ],
        "cash": 113,
        "deathSounds": [
          189,
          187,
          242
        ],
        "fade": [
          {
            "slot": 0,
            "frames": 1,
            "clock": 0
          },
          {
            "slot": 1,
            "frames": 1,
            "clock": 0
          },
          {
            "slot": 2,
            "frames": 1,
            "clock": 0
          }
        ]
      },
      "exit": {
        "control": 1052,
        "terminal": 1056,
        "afterControlMs": 400.59999990463257
      },
      "state": {
        "entityStates": 39,
        "triggers": 5
      },
      "negative": {
        "path": "build/e2e/027-suzhou-jinyuan-20261217/game-capture-neg.json",
        "sha256": "52594ab6e8a63a48d383e76d3b2a011b4beb212dc72446079ae28521820a09c7"
      }
    },
    {
      "engine": "reforge",
      "report": {
        "path": "build/e2e/reforge-027-suzhou-jinyuan-capture-2026-12-17T05-33-01-391Z/report.json",
        "sha256": "69665d150f8b8ebf709030daf5cf9541c5b967797e13d030bccef3b80d9a3ead"
      },
      "checkpoint": {
        "path": "build/e2e/reforge-027-suzhou-jinyuan-capture-2026-12-17T05-33-01-391Z/027.end.save.json",
        "sha256": "8a72d3d3df8932428e00639d1b1b0d3269e9f369e5d0f14a777c06b9297a9379"
      },
      "frames": 3602,
      "steps": [
        26,
        35,
        29,
        1,
        1
      ],
      "pages": 12,
      "fades": 5,
      "battle": {
        "partyStats": [
          [
            5,
            203,
            150,
            53,
            41,
            43,
            37,
            40
          ],
          [
            6,
            251,
            253,
            25,
            69,
            30,
            57,
            20
          ]
        ],
        "selectionCleared": {
          "base": 1192,
          "first": 1222,
          "reward": 1306,
          "last": 1390
        },
        "gains": [
          62,
          62
        ],
        "cash": 113,
        "deathSounds": [
          189,
          187,
          242
        ],
        "fade": [
          {
            "slot": 0,
            "frames": 70,
            "clock": 1148.1999998092651
          },
          {
            "slot": 1,
            "frames": 70,
            "clock": 1148.2000002861023
          },
          {
            "slot": 2,
            "frames": 70,
            "clock": 1148.3000001907349
          }
        ]
      },
      "exit": {
        "control": 3605,
        "terminal": 3605,
        "afterControlMs": 0
      },
      "state": {
        "entityStates": 39,
        "triggers": 5
      },
      "negative": {
        "path": "build/e2e/027-suzhou-jinyuan-20261217/reforge-capture-neg.json",
        "sha256": "39f094510583c287f3320629cdf67ff0fefede5547af6f980e16c77596434de1"
      }
    }
  ],
  "comparisons": [
    {
      "path": "build/e2e/027-suzhou-jinyuan-20261217/formal.json",
      "sha256": "bffd8852d9e230a1a6cdaa9a2fbefaa407f2af52a4a1feaa89b3858cb2a6654d"
    },
    {
      "path": "build/e2e/027-suzhou-jinyuan-20261217/recorded.json",
      "sha256": "af360a9f2c85fda03ab861968b65902857ca158bc59a21659c76aaa8b1b48248"
    }
  ],
  "controls": [
    {
      "path": "build/e2e/027-suzhou-jinyuan-20261217/stats/check.mjs",
      "sha256": "0f6bc7caedfb5e18bd0cf67b12d7206b3f29818d044135bd9f6ac4665a887d19"
    },
    {
      "path": "build/e2e/027-suzhou-jinyuan-20261217/stats/check.json",
      "sha256": "3a9fb46dd754f812a6b999d37c926fa74ef543b58defb8da190b16cee9894cd3"
    },
    {
      "path": "build/e2e/027-suzhou-jinyuan-20261217/turn-regression.mjs",
      "sha256": "26129dbb3bd5dd6b5080fd7d0a64d6d1b2a76aaeb986ac2fb099d733ddbf1c83"
    },
    {
      "path": "build/e2e/027-suzhou-jinyuan-20261217/turn-regression.json",
      "sha256": "0b232ab349880a10c9508aab765afce197ba9d4a2a8b24d6c5390d959282520d"
    },
    {
      "path": "build/e2e/027-suzhou-jinyuan-20261217/turn/s026.json",
      "sha256": "5c32a59780c866827d658f1aaa12267592e74ec430bd7efcf3465e3c6f839a2a"
    },
    {
      "path": "build/e2e/027-suzhou-jinyuan-20261217/turn/open-change.log",
      "sha256": "3a39a13677a5ef07c95373ff5e9131cf911c98a40c689eb2cf1aca4c905cf84a"
    },
    {
      "path": "build/e2e/027-suzhou-jinyuan-20261217/turn/rejected-024.log",
      "sha256": "71d839d9b5300d8601139ad409e29682dbb8486fea8043dd5ee665d6078c6aa6"
    },
    {
      "path": "build/e2e/027-suzhou-jinyuan-20261217/turn/archive.json",
      "sha256": "ed15ab15d194d0bb28c95edce8a2aaac1084d1e23d5ff21f6800e6d0302f816f"
    },
    {
      "path": "build/e2e/027-suzhou-jinyuan-20261217/turn/content.log",
      "sha256": "6103eb36e9a26f2047e705aae2a69fd8009f08ed856dd055759d30ef54236836"
    },
    {
      "path": "build/e2e/027-suzhou-jinyuan-20261217/turn/editor-reference.log",
      "sha256": "ea6c9acfc8725741c234f2b238dd2c882ac639dc6f5f67133f39e9f7c9bde662"
    },
    {
      "path": "build/e2e/027-suzhou-jinyuan-20261217/turn/affected.log",
      "sha256": "40433ebcc0e3a6e56c6074a8976ec4582614a7c03069cadb0193a47481052480"
    },
    {
      "path": "build/e2e/027-suzhou-jinyuan-20261217/turn/affected-fixed.log",
      "sha256": "dbd23de5afb96ffb8d7b9db99d0cfa90eeca20ceb8d3e07787343fde85195f4d"
    },
    {
      "path": "build/e2e/027-suzhou-jinyuan-20261217/turn/type.log",
      "sha256": "528a77428864c4c516aed900172e48c538582b5522e6a739c3bd32ed3c04dba1"
    },
    {
      "path": "build/e2e/027-suzhou-jinyuan-20261217/turn/mutation-late.log",
      "sha256": "11cb9d4c87aa889804f574dd7886c1aa22ec1f62c82ed5b9af7c5705b703fbd9"
    },
    {
      "path": "build/e2e/027-suzhou-jinyuan-20261217/turn/reforge.log",
      "sha256": "e9bd0b62dd2bcf40b29b6bfc427f5b6ad7d92e5da6725ee27641acf3887d4e8f"
    },
    {
      "path": "build/e2e/027-suzhou-jinyuan-20261217/turn/preview/ghost-audit.json",
      "sha256": "5b5f79c7281bc77a19affd433a5cbf8b1f5a27d1bfc22de666f1771c9ecec4cc"
    },
    {
      "path": "build/e2e/027-suzhou-jinyuan-20261217/turn/editor-final.log",
      "sha256": "cda6f60c38ce31e5ea69f8460f9beee186d673c80b90bbd7bc4a320df9a52a6f"
    },
    {
      "path": "build/e2e/027-suzhou-jinyuan-20261217/turn/e2e-tools.log",
      "sha256": "f2a8752c3cb76fb101d90629602a77daf5a5f7ac593a898335a936d6c59b85d1"
    },
    {
      "path": "build/e2e/027-suzhou-jinyuan-20261217/turn/lint.log",
      "sha256": "e004b1628ef39fb3aac34f0d5d5d56b5c9a7b57f646eee94ec542e5e7c395de4"
    },
    {
      "path": "build/e2e/027-suzhou-jinyuan-20261217/menu-regression.mjs",
      "sha256": "aa0393b57c2d5bb9203611a4355542301da6219c4acdc308ebe7be8774aec0b4"
    },
    {
      "path": "build/e2e/027-suzhou-jinyuan-20261217/menu-regression.json",
      "sha256": "6a6e29f1e2382da34d65baff8198cb386c2b7ef2ef643c382305e34f092c040d"
    },
    {
      "path": "build/e2e/027-suzhou-jinyuan-20261217/negative.mjs",
      "sha256": "fa9d883c2ff5a0d680ad4cfed953e8b89bbe62b29507b3eb905a923233c7b16e"
    },
    {
      "path": "build/e2e/027-suzhou-jinyuan-20261217/counter.mjs",
      "sha256": "2a4283d506eba6b6091c88e862e7b94f1f854029d09a3999ec8801080512e624"
    },
    {
      "path": "build/e2e/027-suzhou-jinyuan-20261217/cast-audit.json",
      "sha256": "da80d4fd530566044648f9a7ab3d7a5e478f9d335a1331fd109e0a1bdac79f63"
    },
    {
      "path": "build/e2e/027-suzhou-jinyuan-20261217/resume-counter.mjs",
      "sha256": "6d266589c02b6c5bbdf9426db4df71876641b27f4b7c303c4ba9d1324af7dfe4"
    },
    {
      "path": "build/e2e/027-suzhou-jinyuan-20261217/resume-counter.json",
      "sha256": "6742974aa6f22536ce651cc4bb12fba4a379af70794d0cf8d2bac5b6bdf9f0ae"
    },
    {
      "path": "build/e2e/027-suzhou-jinyuan-20261217/draws-candidate/reader.mjs",
      "sha256": "9a6ac679a4f6619f1426b13d2c8899e9fb64183ab84e6d6fe40442700dad4656"
    },
    {
      "path": "build/e2e/027-suzhou-jinyuan-20261217/final-probe.json",
      "sha256": "aac8cec3e7f5ba69f8297d08cd2b2be67dfa84f79b74a36f184601e79d4d99cb"
    },
    {
      "path": "build/e2e/027-suzhou-jinyuan-20261217/cuts.mjs",
      "sha256": "07a3dc1cb048f458df7142bb21b15133a4935fd47dbc7c368800eb98e3a4711c"
    },
    {
      "path": "build/e2e/027-suzhou-jinyuan-20261217/cuts.json",
      "sha256": "91ed1e99d5da13450f7b319bd0bd3b51afe7c057a6d2c54bc467929d560165a1"
    },
    {
      "path": "build/e2e/027-suzhou-jinyuan-20261217/first/archive.json",
      "sha256": "22359e204638ca81458c4f5e70aa3af1e41615b5707ec6674af307eb925feff2"
    },
    {
      "path": "build/e2e/027-suzhou-jinyuan-20261217/roundtrip.mjs",
      "sha256": "edff5593c2c5a00f5085e4dfa448578ab6778b919ee569d8ae92b2855193b22e"
    },
    {
      "path": "build/e2e/027-suzhou-jinyuan-20261217/roundtrip.log",
      "sha256": "07f5c6241690014b818f03d0d727fd0406c22e780461db06f5815d48244415b7"
    },
    {
      "path": "build/e2e/027-suzhou-jinyuan-20261217/street.mjs",
      "sha256": "3ce5b68d8720e75744751f494b0e7d46d602f9e40df96a14a702370ff61bd106"
    },
    {
      "path": "build/e2e/027-suzhou-jinyuan-20261217/street.log",
      "sha256": "4f943f59260e828397840850014ece4853878b11258273a863e36c733213a0cd"
    },
    {
      "path": "build/e2e/027-suzhou-jinyuan-20261217/reforge-clock.log",
      "sha256": "91ea8f5618e1401926536223b7ab1bf091653526539b55274767337d035e71fe"
    },
    {
      "path": "build/e2e/027-suzhou-jinyuan-20261217/clock/before.ts",
      "sha256": "94293b1ef848e92b92fa22b194f476fe5ec9b0bde3972c0d773ecc006cf7493f"
    },
    {
      "path": "build/e2e/027-suzhou-jinyuan-20261217/clock/real-before.log",
      "sha256": "28ef6236165a348cf0ff8f75459421e46c7114337e41fe070e3abb1720257b7a"
    },
    {
      "path": "build/e2e/027-suzhou-jinyuan-20261217/clock/real-after.log",
      "sha256": "70512e3497aed8fdbbf4848c41060d4ffccc7bee7e0e3be3dd11309039ad6807"
    },
    {
      "path": "build/e2e/027-suzhou-jinyuan-20261217/clock/cadence-test.log",
      "sha256": "55237ab49f299adb7eb08d9f9cbc069ca3ee63bafd415925ee677597250f7537"
    },
    {
      "path": "build/e2e/027-suzhou-jinyuan-20261217/clock/replay.mjs",
      "sha256": "16c5e5811afe9aa5e3b230dd02396d6e9c51d5c4532595bb1126787c5c0751c0"
    },
    {
      "path": "build/e2e/027-suzhou-jinyuan-20261217/clock/replay.json",
      "sha256": "81a4b6f70b1fb77650db4c62ac21f1f5bc7188e824d0f81bb9c06fa558689851"
    },
    {
      "path": "build/e2e/027-suzhou-jinyuan-20261217/mutation.config.mts",
      "sha256": "428fc2c8a5b951d01e2415616bde57eef199c2cf77f8e7e445cfd12125de9088"
    },
    {
      "path": "build/e2e/027-suzhou-jinyuan-20261217/mutation.log",
      "sha256": "e2de47beaf66ff7e09cc4aea235c1adfb1c9c3616d5411e08f2420a7e1f79be5"
    },
    {
      "path": "build/e2e/027-suzhou-jinyuan-20261217/s023-early.json",
      "sha256": "6bb68a739b793d59809d2bf6cbe8598f62c7fd9507a277a8397580b38db84823"
    },
    {
      "path": "build/e2e/027-suzhou-jinyuan-20261217/s025-early.json",
      "sha256": "70507dde1a757943384c41c0bbc310e39653808866935a9f5ca5348f692b04ca"
    }
  ],
  "split": {
    "file": {
      "path": "build/e2e/027-suzhou-jinyuan-20261217/027-suzhou-jinyuan.mp4",
      "sha256": "f964b56fd39f95419c2380d73165d272b251bbe0cff69de2d37bdd80d314c708"
    },
    "receipt": {
      "path": "build/e2e/027-suzhou-jinyuan-20261217/027-receipt.json",
      "sha256": "8f342ba2bf3707287ba591f512fd2ae09e63160b00d2078a6fcf0d8a5b33388e"
    },
    "duration": 60.54820000028611,
    "speed": 1,
    "channels": {
      "left": "game",
      "right": "reforge"
    },
    "decoded": [
      {
        "engine": "game",
        "spans": 12,
        "checks": 85,
        "audio": {
          "id": "original-audio-channel",
          "shift": 0,
          "coefficient": 0.9988857915444445,
          "sampleRate": 8000,
          "status": "passed"
        }
      },
      {
        "engine": "reforge",
        "spans": 12,
        "checks": 85,
        "audio": {
          "id": "original-audio-channel",
          "shift": 0,
          "coefficient": 0.9817187160289416,
          "sampleRate": 8000,
          "status": "passed"
        }
      }
    ]
  },
  "entries": [
    {
      "entry": {
        "sceneId": "s023",
        "entityId": "e425",
        "channel": "auto",
        "schemeId": "default",
        "stageId": "initial"
      },
      "visit": 5,
      "runId": 33,
      "firstOrder": 5214,
      "path": [
        "initial",
        0
      ],
      "first": "loop",
      "preview": "e2e027-s023-street",
      "actorOrders": {
        "party": 5178,
        "e423": 5105,
        "e424": 5106,
        "e425": 5179,
        "e426": 5180,
        "e427": 5181,
        "e428": 5110,
        "e429": 5182,
        "e430": 5183,
        "e431": 5113,
        "e432": 5184,
        "e433": 5185,
        "e434": 5186,
        "e435": 5187,
        "e436": 5188,
        "e437": 5119,
        "e439": 5120,
        "e440": 5189,
        "e441": 5190,
        "e442": 5123,
        "e443": 5124,
        "e444": 5125,
        "e445": 5126,
        "e446": 5127,
        "e447": 5128,
        "e448": 5129,
        "e449": 5130,
        "e450": 5131,
        "e451": 5132,
        "e452": 5133,
        "e453": 5134,
        "e454": 5135,
        "e455": 5136,
        "e456": 5137,
        "e457": 5138,
        "e458": 5139,
        "e459": 5140,
        "e460": 5191,
        "e438": 5142
      },
      "game": {
        "label": "L_7012",
        "order": 2619,
        "runId": 14,
        "visit": 4
      },
      "observed": "核首调初态和本段实际执行，未把完整循环计入覆盖。"
    },
    {
      "entry": {
        "sceneId": "s023",
        "entityId": "e426",
        "channel": "auto",
        "schemeId": "default",
        "stageId": "initial"
      },
      "visit": 5,
      "runId": 36,
      "firstOrder": 5215,
      "path": [
        "initial",
        0
      ],
      "first": "loop",
      "preview": "e2e027-s023-street",
      "actorOrders": {
        "party": 5178,
        "e423": 5105,
        "e424": 5106,
        "e425": 5179,
        "e426": 5180,
        "e427": 5181,
        "e428": 5110,
        "e429": 5182,
        "e430": 5183,
        "e431": 5113,
        "e432": 5184,
        "e433": 5185,
        "e434": 5186,
        "e435": 5187,
        "e436": 5188,
        "e437": 5119,
        "e439": 5120,
        "e440": 5189,
        "e441": 5190,
        "e442": 5123,
        "e443": 5124,
        "e444": 5125,
        "e445": 5126,
        "e446": 5127,
        "e447": 5128,
        "e448": 5129,
        "e449": 5130,
        "e450": 5131,
        "e451": 5132,
        "e452": 5133,
        "e453": 5134,
        "e454": 5135,
        "e455": 5136,
        "e456": 5137,
        "e457": 5138,
        "e458": 5139,
        "e459": 5140,
        "e460": 5191,
        "e438": 5142
      },
      "game": {
        "label": "L_35639",
        "order": 2625,
        "runId": 15,
        "visit": 4
      },
      "observed": "核首调初态和本段实际执行，未把完整循环计入覆盖。"
    },
    {
      "entry": {
        "sceneId": "s023",
        "entityId": "e427",
        "channel": "auto",
        "schemeId": "default",
        "stageId": "initial"
      },
      "visit": 5,
      "runId": 39,
      "firstOrder": 5216,
      "path": [
        "initial",
        0
      ],
      "first": "loop",
      "preview": "e2e027-s023-street",
      "actorOrders": {
        "party": 5178,
        "e423": 5105,
        "e424": 5106,
        "e425": 5179,
        "e426": 5180,
        "e427": 5181,
        "e428": 5110,
        "e429": 5182,
        "e430": 5183,
        "e431": 5113,
        "e432": 5184,
        "e433": 5185,
        "e434": 5186,
        "e435": 5187,
        "e436": 5188,
        "e437": 5119,
        "e439": 5120,
        "e440": 5189,
        "e441": 5190,
        "e442": 5123,
        "e443": 5124,
        "e444": 5125,
        "e445": 5126,
        "e446": 5127,
        "e447": 5128,
        "e448": 5129,
        "e449": 5130,
        "e450": 5131,
        "e451": 5132,
        "e452": 5133,
        "e453": 5134,
        "e454": 5135,
        "e455": 5136,
        "e456": 5137,
        "e457": 5138,
        "e458": 5139,
        "e459": 5140,
        "e460": 5191,
        "e438": 5142
      },
      "game": {
        "label": "L_36124",
        "order": 2631,
        "runId": 16,
        "visit": 4
      },
      "observed": "核首调初态和本段实际执行，未把完整循环计入覆盖。"
    },
    {
      "entry": {
        "sceneId": "s023",
        "entityId": "e429",
        "channel": "auto",
        "schemeId": "default",
        "stageId": "initial"
      },
      "visit": 5,
      "runId": 42,
      "firstOrder": 5217,
      "path": [
        "initial",
        0
      ],
      "first": "loop",
      "preview": "e2e027-s023-street",
      "actorOrders": {
        "party": 5178,
        "e423": 5105,
        "e424": 5106,
        "e425": 5179,
        "e426": 5180,
        "e427": 5181,
        "e428": 5110,
        "e429": 5182,
        "e430": 5183,
        "e431": 5113,
        "e432": 5184,
        "e433": 5185,
        "e434": 5186,
        "e435": 5187,
        "e436": 5188,
        "e437": 5119,
        "e439": 5120,
        "e440": 5189,
        "e441": 5190,
        "e442": 5123,
        "e443": 5124,
        "e444": 5125,
        "e445": 5126,
        "e446": 5127,
        "e447": 5128,
        "e448": 5129,
        "e449": 5130,
        "e450": 5131,
        "e451": 5132,
        "e452": 5133,
        "e453": 5134,
        "e454": 5135,
        "e455": 5136,
        "e456": 5137,
        "e457": 5138,
        "e458": 5139,
        "e459": 5140,
        "e460": 5191,
        "e438": 5142
      },
      "game": {
        "label": "L_7245",
        "order": 2637,
        "runId": 17,
        "visit": 4
      },
      "observed": "核首调初态和本段实际执行，未把完整循环计入覆盖。"
    },
    {
      "entry": {
        "sceneId": "s023",
        "entityId": "e432",
        "channel": "auto",
        "schemeId": "default",
        "stageId": "initial"
      },
      "visit": 5,
      "runId": 48,
      "firstOrder": 5219,
      "path": [
        "initial",
        0
      ],
      "first": "loop",
      "preview": "e2e027-s023-street",
      "actorOrders": {
        "party": 5178,
        "e423": 5105,
        "e424": 5106,
        "e425": 5179,
        "e426": 5180,
        "e427": 5181,
        "e428": 5110,
        "e429": 5182,
        "e430": 5183,
        "e431": 5113,
        "e432": 5184,
        "e433": 5185,
        "e434": 5186,
        "e435": 5187,
        "e436": 5188,
        "e437": 5119,
        "e439": 5120,
        "e440": 5189,
        "e441": 5190,
        "e442": 5123,
        "e443": 5124,
        "e444": 5125,
        "e445": 5126,
        "e446": 5127,
        "e447": 5128,
        "e448": 5129,
        "e449": 5130,
        "e450": 5131,
        "e451": 5132,
        "e452": 5133,
        "e453": 5134,
        "e454": 5135,
        "e455": 5136,
        "e456": 5137,
        "e457": 5138,
        "e458": 5139,
        "e459": 5140,
        "e460": 5191,
        "e438": 5142
      },
      "game": {
        "label": "L_35633",
        "order": 2644,
        "runId": 19,
        "visit": 4
      },
      "observed": "核首调初态和本段实际执行，未把完整循环计入覆盖。"
    },
    {
      "entry": {
        "sceneId": "s023",
        "entityId": "e433",
        "channel": "auto",
        "schemeId": "default",
        "stageId": "initial"
      },
      "visit": 5,
      "runId": 51,
      "firstOrder": 5220,
      "path": [
        "initial",
        0
      ],
      "first": "loop",
      "preview": "e2e027-s023-street",
      "actorOrders": {
        "party": 5178,
        "e423": 5105,
        "e424": 5106,
        "e425": 5179,
        "e426": 5180,
        "e427": 5181,
        "e428": 5110,
        "e429": 5182,
        "e430": 5183,
        "e431": 5113,
        "e432": 5184,
        "e433": 5185,
        "e434": 5186,
        "e435": 5187,
        "e436": 5188,
        "e437": 5119,
        "e439": 5120,
        "e440": 5189,
        "e441": 5190,
        "e442": 5123,
        "e443": 5124,
        "e444": 5125,
        "e445": 5126,
        "e446": 5127,
        "e447": 5128,
        "e448": 5129,
        "e449": 5130,
        "e450": 5131,
        "e451": 5132,
        "e452": 5133,
        "e453": 5134,
        "e454": 5135,
        "e455": 5136,
        "e456": 5137,
        "e457": 5138,
        "e458": 5139,
        "e459": 5140,
        "e460": 5191,
        "e438": 5142
      },
      "game": {
        "label": "L_35630",
        "order": 2649,
        "runId": 20,
        "visit": 4
      },
      "observed": "核首调初态和本段实际执行，未把完整循环计入覆盖。"
    },
    {
      "entry": {
        "sceneId": "s023",
        "entityId": "e434",
        "channel": "auto",
        "schemeId": "default",
        "stageId": "initial"
      },
      "visit": 5,
      "runId": 54,
      "firstOrder": 5221,
      "path": [
        "initial",
        0
      ],
      "first": "loop",
      "preview": "e2e027-s023-street",
      "actorOrders": {
        "party": 5178,
        "e423": 5105,
        "e424": 5106,
        "e425": 5179,
        "e426": 5180,
        "e427": 5181,
        "e428": 5110,
        "e429": 5182,
        "e430": 5183,
        "e431": 5113,
        "e432": 5184,
        "e433": 5185,
        "e434": 5186,
        "e435": 5187,
        "e436": 5188,
        "e437": 5119,
        "e439": 5120,
        "e440": 5189,
        "e441": 5190,
        "e442": 5123,
        "e443": 5124,
        "e444": 5125,
        "e445": 5126,
        "e446": 5127,
        "e447": 5128,
        "e448": 5129,
        "e449": 5130,
        "e450": 5131,
        "e451": 5132,
        "e452": 5133,
        "e453": 5134,
        "e454": 5135,
        "e455": 5136,
        "e456": 5137,
        "e457": 5138,
        "e458": 5139,
        "e459": 5140,
        "e460": 5191,
        "e438": 5142
      },
      "game": {
        "label": "L_36124",
        "order": 2655,
        "runId": 21,
        "visit": 4
      },
      "observed": "核首调初态和本段实际执行，未把完整循环计入覆盖。"
    },
    {
      "entry": {
        "sceneId": "s023",
        "entityId": "e435",
        "channel": "auto",
        "schemeId": "default",
        "stageId": "initial"
      },
      "visit": 5,
      "runId": 57,
      "firstOrder": 5222,
      "path": [
        "initial",
        0
      ],
      "first": "loop",
      "preview": "e2e027-s023-street",
      "actorOrders": {
        "party": 5178,
        "e423": 5105,
        "e424": 5106,
        "e425": 5179,
        "e426": 5180,
        "e427": 5181,
        "e428": 5110,
        "e429": 5182,
        "e430": 5183,
        "e431": 5113,
        "e432": 5184,
        "e433": 5185,
        "e434": 5186,
        "e435": 5187,
        "e436": 5188,
        "e437": 5119,
        "e439": 5120,
        "e440": 5189,
        "e441": 5190,
        "e442": 5123,
        "e443": 5124,
        "e444": 5125,
        "e445": 5126,
        "e446": 5127,
        "e447": 5128,
        "e448": 5129,
        "e449": 5130,
        "e450": 5131,
        "e451": 5132,
        "e452": 5133,
        "e453": 5134,
        "e454": 5135,
        "e455": 5136,
        "e456": 5137,
        "e457": 5138,
        "e458": 5139,
        "e459": 5140,
        "e460": 5191,
        "e438": 5142
      },
      "game": {
        "label": "L_35633",
        "order": 2660,
        "runId": 22,
        "visit": 4
      },
      "observed": "核首调初态和本段实际执行，未把完整循环计入覆盖。"
    },
    {
      "entry": {
        "sceneId": "s023",
        "entityId": "e436",
        "channel": "auto",
        "schemeId": "default",
        "stageId": "initial"
      },
      "visit": 5,
      "runId": 60,
      "firstOrder": 5223,
      "path": [
        "initial",
        0
      ],
      "first": "loop",
      "preview": "e2e027-s023-street",
      "actorOrders": {
        "party": 5178,
        "e423": 5105,
        "e424": 5106,
        "e425": 5179,
        "e426": 5180,
        "e427": 5181,
        "e428": 5110,
        "e429": 5182,
        "e430": 5183,
        "e431": 5113,
        "e432": 5184,
        "e433": 5185,
        "e434": 5186,
        "e435": 5187,
        "e436": 5188,
        "e437": 5119,
        "e439": 5120,
        "e440": 5189,
        "e441": 5190,
        "e442": 5123,
        "e443": 5124,
        "e444": 5125,
        "e445": 5126,
        "e446": 5127,
        "e447": 5128,
        "e448": 5129,
        "e449": 5130,
        "e450": 5131,
        "e451": 5132,
        "e452": 5133,
        "e453": 5134,
        "e454": 5135,
        "e455": 5136,
        "e456": 5137,
        "e457": 5138,
        "e458": 5139,
        "e459": 5140,
        "e460": 5191,
        "e438": 5142
      },
      "game": {
        "label": "L_35639",
        "order": 2665,
        "runId": 23,
        "visit": 4
      },
      "observed": "核首调初态和本段实际执行，未把完整循环计入覆盖。"
    },
    {
      "entry": {
        "sceneId": "s023",
        "entityId": "e440",
        "channel": "auto",
        "schemeId": "default",
        "stageId": "initial"
      },
      "visit": 5,
      "runId": 63,
      "firstOrder": 5224,
      "path": [
        "initial",
        0
      ],
      "first": "loop",
      "preview": "e2e027-s023-street",
      "actorOrders": {
        "party": 5178,
        "e423": 5105,
        "e424": 5106,
        "e425": 5179,
        "e426": 5180,
        "e427": 5181,
        "e428": 5110,
        "e429": 5182,
        "e430": 5183,
        "e431": 5113,
        "e432": 5184,
        "e433": 5185,
        "e434": 5186,
        "e435": 5187,
        "e436": 5188,
        "e437": 5119,
        "e439": 5120,
        "e440": 5189,
        "e441": 5190,
        "e442": 5123,
        "e443": 5124,
        "e444": 5125,
        "e445": 5126,
        "e446": 5127,
        "e447": 5128,
        "e448": 5129,
        "e449": 5130,
        "e450": 5131,
        "e451": 5132,
        "e452": 5133,
        "e453": 5134,
        "e454": 5135,
        "e455": 5136,
        "e456": 5137,
        "e457": 5138,
        "e458": 5139,
        "e459": 5140,
        "e460": 5191,
        "e438": 5142
      },
      "game": {
        "label": "L_35630",
        "order": 2673,
        "runId": 24,
        "visit": 4
      },
      "observed": "核首调初态和本段实际执行，未把完整循环计入覆盖。"
    },
    {
      "entry": {
        "sceneId": "s023",
        "entityId": "e441",
        "channel": "auto",
        "schemeId": "default",
        "stageId": "initial"
      },
      "visit": 5,
      "runId": 66,
      "firstOrder": 5225,
      "path": [
        "initial",
        0
      ],
      "first": "loop",
      "preview": "e2e027-s023-street",
      "actorOrders": {
        "party": 5178,
        "e423": 5105,
        "e424": 5106,
        "e425": 5179,
        "e426": 5180,
        "e427": 5181,
        "e428": 5110,
        "e429": 5182,
        "e430": 5183,
        "e431": 5113,
        "e432": 5184,
        "e433": 5185,
        "e434": 5186,
        "e435": 5187,
        "e436": 5188,
        "e437": 5119,
        "e439": 5120,
        "e440": 5189,
        "e441": 5190,
        "e442": 5123,
        "e443": 5124,
        "e444": 5125,
        "e445": 5126,
        "e446": 5127,
        "e447": 5128,
        "e448": 5129,
        "e449": 5130,
        "e450": 5131,
        "e451": 5132,
        "e452": 5133,
        "e453": 5134,
        "e454": 5135,
        "e455": 5136,
        "e456": 5137,
        "e457": 5138,
        "e458": 5139,
        "e459": 5140,
        "e460": 5191,
        "e438": 5142
      },
      "game": {
        "label": "L_35636",
        "order": 2679,
        "runId": 25,
        "visit": 4
      },
      "observed": "核首调初态和本段实际执行，未把完整循环计入覆盖。"
    },
    {
      "entry": {
        "sceneId": "s023",
        "entityId": "e460",
        "channel": "auto",
        "schemeId": "default",
        "stageId": "initial"
      },
      "visit": 5,
      "runId": 69,
      "firstOrder": 5226,
      "path": [
        "initial",
        0
      ],
      "first": "setEntityFrame",
      "preview": "e2e027-s023-street",
      "actorOrders": {
        "party": 5178,
        "e423": 5105,
        "e424": 5106,
        "e425": 5179,
        "e426": 5180,
        "e427": 5181,
        "e428": 5110,
        "e429": 5182,
        "e430": 5183,
        "e431": 5113,
        "e432": 5184,
        "e433": 5185,
        "e434": 5186,
        "e435": 5187,
        "e436": 5188,
        "e437": 5119,
        "e439": 5120,
        "e440": 5189,
        "e441": 5190,
        "e442": 5123,
        "e443": 5124,
        "e444": 5125,
        "e445": 5126,
        "e446": 5127,
        "e447": 5128,
        "e448": 5129,
        "e449": 5130,
        "e450": 5131,
        "e451": 5132,
        "e452": 5133,
        "e453": 5134,
        "e454": 5135,
        "e455": 5136,
        "e456": 5137,
        "e457": 5138,
        "e458": 5139,
        "e459": 5140,
        "e460": 5191,
        "e438": 5142
      },
      "game": {
        "label": "L_36477",
        "order": 2703,
        "runId": 26,
        "visit": 4
      },
      "observed": "核首调初态和本段实际执行，未把完整循环计入覆盖。"
    },
    {
      "entry": {
        "sceneId": "s025",
        "entityId": "e480",
        "channel": "auto",
        "schemeId": "default",
        "stageId": "initial"
      },
      "visit": 6,
      "runId": 77,
      "firstOrder": 10401,
      "path": [
        "initial",
        0
      ],
      "first": "loop",
      "preview": "e2e027-s025-lobby",
      "actorOrders": {
        "party": 10396,
        "e478": 10090,
        "e479": 10091,
        "e480": 10397,
        "e481": 10173,
        "e482": 10398,
        "e483": 10177,
        "e484": 10179,
        "e485": 10182,
        "e486": 10184,
        "e487": 10187,
        "e488": 10190,
        "e489": 10193,
        "e490": 10196,
        "e491": 10399,
        "e492": 10104,
        "e493": 10105,
        "e494": 10106,
        "e495": 10107,
        "e496": 10108,
        "e497": 10109,
        "e498": 10110,
        "e499": 10111
      },
      "game": {
        "label": "L_7101",
        "order": 6778,
        "runId": 28,
        "visit": 6
      },
      "observed": "核首调初态和本段实际执行，未把完整循环计入覆盖。"
    },
    {
      "entry": {
        "sceneId": "s025",
        "entityId": "e482",
        "channel": "auto",
        "schemeId": "default",
        "stageId": "initial"
      },
      "visit": 6,
      "runId": 80,
      "firstOrder": 10402,
      "path": [
        "initial",
        0
      ],
      "first": "loop",
      "preview": "e2e027-s025-lobby",
      "actorOrders": {
        "party": 10396,
        "e478": 10090,
        "e479": 10091,
        "e480": 10397,
        "e481": 10173,
        "e482": 10398,
        "e483": 10177,
        "e484": 10179,
        "e485": 10182,
        "e486": 10184,
        "e487": 10187,
        "e488": 10190,
        "e489": 10193,
        "e490": 10196,
        "e491": 10399,
        "e492": 10104,
        "e493": 10105,
        "e494": 10106,
        "e495": 10107,
        "e496": 10108,
        "e497": 10109,
        "e498": 10110,
        "e499": 10111
      },
      "game": {
        "label": "L_35709",
        "order": 6784,
        "runId": 29,
        "visit": 6
      },
      "observed": "核首调初态和本段实际执行，未把完整循环计入覆盖。"
    },
    {
      "entry": {
        "sceneId": "s025",
        "entityId": "e491",
        "channel": "auto",
        "schemeId": "default",
        "stageId": "initial"
      },
      "visit": 6,
      "runId": 83,
      "firstOrder": 10403,
      "path": [
        "initial",
        0
      ],
      "first": "loop",
      "preview": "e2e027-s025-lobby",
      "actorOrders": {
        "party": 10396,
        "e478": 10090,
        "e479": 10091,
        "e480": 10397,
        "e481": 10173,
        "e482": 10398,
        "e483": 10177,
        "e484": 10179,
        "e485": 10182,
        "e486": 10184,
        "e487": 10187,
        "e488": 10190,
        "e489": 10193,
        "e490": 10196,
        "e491": 10399,
        "e492": 10104,
        "e493": 10105,
        "e494": 10106,
        "e495": 10107,
        "e496": 10108,
        "e497": 10109,
        "e498": 10110,
        "e499": 10111
      },
      "game": {
        "label": "L_35639",
        "order": 6797,
        "runId": 30,
        "visit": 6
      },
      "observed": "核首调初态和本段实际执行，未把完整循环计入覆盖。"
    },
    {
      "entry": {
        "sceneId": "s028",
        "entityId": "e524",
        "channel": "auto",
        "schemeId": "default",
        "stageId": "initial"
      },
      "visit": 7,
      "runId": 91,
      "firstOrder": 12295,
      "path": [
        "initial",
        0
      ],
      "first": "loop",
      "preview": "e2e027-s028-door",
      "actorOrders": {
        "party": 12291,
        "e523": 12043,
        "e524": 12292,
        "e525": 12293,
        "e526": 12083,
        "e527": 12086,
        "e528": 12089,
        "e529": 12092,
        "e530": 12095,
        "e531": 12098,
        "e532": 12101,
        "e533": 12104
      },
      "game": {
        "label": "L_7329",
        "order": 8546,
        "runId": 32,
        "visit": 8
      },
      "observed": "核首调初态和本段实际执行，未把完整循环计入覆盖。"
    },
    {
      "entry": {
        "sceneId": "s028",
        "entityId": "e525",
        "channel": "auto",
        "schemeId": "default",
        "stageId": "initial"
      },
      "visit": 7,
      "runId": 94,
      "firstOrder": 12296,
      "path": [
        "initial",
        0
      ],
      "first": "loop",
      "preview": "e2e027-s028-door",
      "actorOrders": {
        "party": 12291,
        "e523": 12043,
        "e524": 12292,
        "e525": 12293,
        "e526": 12083,
        "e527": 12086,
        "e528": 12089,
        "e529": 12092,
        "e530": 12095,
        "e531": 12098,
        "e532": 12101,
        "e533": 12104
      },
      "game": {
        "label": "L_35633",
        "order": 8551,
        "runId": 33,
        "visit": 8
      },
      "observed": "核首调初态和本段实际执行，未把完整循环计入覆盖。"
    },
    {
      "entry": {
        "sceneId": "s028",
        "entityId": "e524",
        "channel": "trigger",
        "schemeId": "default",
        "stageId": "initial"
      },
      "visit": 7,
      "runId": 96,
      "firstOrder": 12348,
      "path": [
        "initial",
        0
      ],
      "first": "stopMusic",
      "preview": "e2e027-s028-intervene",
      "actorOrders": {
        "party": 12346,
        "e523": 12043,
        "e524": 12319,
        "e525": 12320,
        "e526": 12083,
        "e527": 12086,
        "e528": 12089,
        "e529": 12092,
        "e530": 12095,
        "e531": 12098,
        "e532": 12101,
        "e533": 12104
      },
      "partyStep": {
        "offset": 1,
        "frame": 4,
        "order": 12373,
        "renderId": 748,
        "move": 12346,
        "projection": 12349,
        "tick": 112,
        "stride": {
          "route": [
            {
              "scene": "s022",
              "initial": 0,
              "idle": 2,
              "phase": 0,
              "steps": 26,
              "order": 698,
              "tick": 3
            },
            {
              "scene": "s023",
              "initial": 2,
              "idle": 1,
              "phase": 0,
              "steps": 35,
              "order": 5586,
              "tick": 32
            },
            {
              "scene": "s025",
              "initial": 3,
              "idle": 0,
              "phase": 3,
              "steps": 29,
              "order": 10462,
              "tick": 75
            },
            {
              "scene": "s028",
              "initial": 0,
              "idle": 0,
              "phase": 0,
              "steps": 1,
              "order": 12346,
              "tick": 112
            }
          ],
          "phase": 1,
          "offset": 1
        }
      },
      "sampleStep": {
        "offset": 1,
        "frame": 4,
        "order": 12465,
        "renderId": 750,
        "move": 12438,
        "projection": 12441,
        "tick": 112,
        "stride": {
          "route": [
            {
              "scene": "s022",
              "initial": 0,
              "idle": 2,
              "phase": 0,
              "steps": 26,
              "order": 711,
              "tick": 3
            },
            {
              "scene": "s023",
              "initial": 2,
              "idle": 1,
              "phase": 0,
              "steps": 35,
              "order": 5586,
              "tick": 32
            },
            {
              "scene": "s025",
              "initial": 3,
              "idle": 0,
              "phase": 3,
              "steps": 29,
              "order": 10535,
              "tick": 75
            },
            {
              "scene": "s028",
              "initial": 0,
              "idle": 0,
              "phase": 0,
              "steps": 1,
              "order": 12438,
              "tick": 112
            }
          ],
          "phase": 1,
          "offset": 1
        },
        "note": "自由走动按四场实际空拍和移动提交分别推导首绘。编辑器保存左行帧 4，Game 为左行帧 5，Reforge 为左行帧 4。",
        "source": "editor-reuse.json#stride"
      },
      "game": {
        "label": "L_6756",
        "order": 8585,
        "runId": 34,
        "visit": 8
      },
      "observed": "喝止恶徒，获胜后与书生到客栈房间"
    },
    {
      "entry": {
        "sceneId": "s026",
        "channel": "onEnter",
        "schemeId": "legacy-001",
        "stageId": "initial"
      },
      "visit": 8,
      "runId": 100,
      "firstOrder": 13646,
      "path": [
        "initial",
        "entry",
        "prepare",
        0
      ],
      "first": "setEntityState",
      "preview": "e2e027-s026-room",
      "actorOrders": {
        "party": 13640,
        "e500": 13612,
        "e501": 13613,
        "e502": 13614,
        "e503": 13615,
        "e505": 13616,
        "e506": 13617,
        "e507": 13618,
        "e508": 13619,
        "e509": 13620,
        "e510": 13621,
        "e511": 13622,
        "e504": 13623
      },
      "game": {
        "label": "L_6781",
        "order": 9244,
        "runId": 36,
        "visit": 10
      },
      "observed": "席间相识，灵儿醉眠，翌晨逍遥送客"
    },
    {
      "entry": {
        "sceneId": "s026",
        "entityId": "e510",
        "channel": "auto",
        "schemeId": "default",
        "stageId": "initial"
      },
      "visit": 8,
      "runId": 108,
      "firstOrder": 17615,
      "path": [
        "initial",
        0
      ],
      "first": "loop",
      "preview": "e2e027-s026-morning",
      "actorOrders": {
        "party": 17602,
        "e500": 13612,
        "e501": 13613,
        "e502": 13614,
        "e503": 13687,
        "e505": 15064,
        "e506": 15750,
        "e507": 15067,
        "e508": 13619,
        "e509": 17566,
        "e510": 13696,
        "e511": 13699,
        "e504": 13660
      },
      "game": {
        "label": "L_35630",
        "order": 9303,
        "runId": 38,
        "visit": 10
      },
      "observed": "核首调初态和本段实际执行，未把完整循环计入覆盖。"
    }
  ],
  "transfers": [
    {
      "entry": {
        "sceneId": "s022",
        "entityId": "e414",
        "channel": "trigger",
        "schemeId": "default",
        "stageId": "initial"
      },
      "visit": 4,
      "runId": 29,
      "firstOrder": 5036,
      "path": [
        "initial",
        0
      ],
      "game": {
        "label": "L_5624",
        "order": 2538,
        "runId": 13,
        "visit": 2
      },
      "at": [
        95,
        41
      ],
      "target": "s023",
      "position": [
        95,
        41
      ],
      "gameLanding": 2564,
      "reforgeLanding": 5178
    },
    {
      "entry": {
        "sceneId": "s023",
        "entityId": "e453",
        "channel": "trigger",
        "schemeId": "default",
        "stageId": "initial"
      },
      "visit": 5,
      "runId": 71,
      "firstOrder": 9841,
      "path": [
        "initial",
        0
      ],
      "game": {
        "label": "L_6420",
        "order": 6518,
        "runId": 27,
        "visit": 4
      },
      "at": [
        85,
        16
      ],
      "target": "s025",
      "position": [
        81,
        21
      ],
      "gameLanding": 6599,
      "reforgeLanding": 10396
    },
    {
      "entry": {
        "sceneId": "s025",
        "entityId": "e493",
        "channel": "trigger",
        "schemeId": "default",
        "stageId": "initial"
      },
      "visit": 6,
      "runId": 85,
      "firstOrder": 11830,
      "path": [
        "initial",
        0
      ],
      "game": {
        "label": "L_6523",
        "order": 8322,
        "runId": 31,
        "visit": 6
      },
      "at": [
        59,
        28
      ],
      "target": "s028",
      "position": [
        83,
        20
      ],
      "gameLanding": 8392,
      "reforgeLanding": 12291
    }
  ],
  "resumes": [
    {
      "entry": {
        "sceneId": "s022",
        "entityId": "e408",
        "channel": "auto",
        "schemeId": "default",
        "stageId": "initial"
      },
      "visit": 4,
      "runId": 11,
      "firstOrder": 177,
      "path": [
        "initial",
        0,
        "body",
        1
      ],
      "firstAction": "wait",
      "actionOrder": 186,
      "game": {
        "label": "L_36058",
        "visit": 2,
        "runId": 2,
        "order": 182,
        "actorOrder": 14,
        "position": [
          99,
          56
        ],
        "facing": "right",
        "state": 2,
        "frame": 0
      },
      "actor": {
        "order": 144,
        "position": [
          99,
          56,
          0
        ],
        "facing": "right",
        "frame": 1
      }
    },
    {
      "entry": {
        "sceneId": "s022",
        "entityId": "e409",
        "channel": "auto",
        "schemeId": "default",
        "stageId": "initial"
      },
      "visit": 4,
      "runId": 13,
      "firstOrder": 178,
      "path": [
        "initial",
        0,
        "body",
        1,
        "body",
        0
      ],
      "firstAction": "wait",
      "actionOrder": 211,
      "game": {
        "label": "L_36132",
        "visit": 2,
        "runId": 3,
        "order": 188,
        "actorOrder": 15,
        "position": [
          105,
          58
        ],
        "facing": "down",
        "state": 2,
        "frame": 0
      },
      "actor": {
        "order": 75,
        "position": [
          105,
          58,
          0
        ],
        "facing": "down",
        "frame": 0
      }
    },
    {
      "entry": {
        "sceneId": "s022",
        "entityId": "e410",
        "channel": "auto",
        "schemeId": "default",
        "stageId": "initial"
      },
      "visit": 4,
      "runId": 15,
      "firstOrder": 179,
      "path": [
        "initial",
        0,
        "body",
        0
      ],
      "firstAction": "moveEntity",
      "actionOrder": 190,
      "game": {
        "label": "L_7266",
        "visit": 2,
        "runId": 4,
        "order": 193,
        "actorOrder": 16,
        "position": [
          141,
          57
        ],
        "facing": "down",
        "state": 2,
        "frame": 0
      },
      "actor": {
        "order": 145,
        "position": [
          141,
          57.25,
          0
        ],
        "facing": "down",
        "frame": 1
      }
    },
    {
      "entry": {
        "sceneId": "s022",
        "entityId": "e411",
        "channel": "auto",
        "schemeId": "default",
        "stageId": "initial"
      },
      "visit": 4,
      "runId": 17,
      "firstOrder": 180,
      "path": [
        "initial",
        0,
        "body",
        0
      ],
      "firstAction": "moveEntity",
      "actionOrder": 193,
      "game": {
        "label": "L_7283",
        "visit": 2,
        "runId": 5,
        "order": 198,
        "actorOrder": 17,
        "position": [
          110,
          56
        ],
        "facing": "down",
        "state": 2,
        "frame": 0
      },
      "actor": {
        "order": 146,
        "position": [
          110,
          56.25,
          0
        ],
        "facing": "down",
        "frame": 1
      }
    },
    {
      "entry": {
        "sceneId": "s022",
        "entityId": "e418",
        "channel": "auto",
        "schemeId": "default",
        "stageId": "initial"
      },
      "visit": 4,
      "runId": 19,
      "firstOrder": 181,
      "path": [
        "initial",
        0,
        "body",
        3
      ],
      "firstAction": "wait",
      "actionOrder": 196,
      "game": {
        "label": "L_35636",
        "visit": 2,
        "runId": 8,
        "order": 217,
        "actorOrder": 24,
        "position": [
          83,
          54
        ],
        "facing": "left",
        "state": 2,
        "frame": 0
      },
      "actor": {
        "order": 147,
        "position": [
          83,
          54,
          0
        ],
        "facing": "left",
        "frame": 0
      }
    },
    {
      "entry": {
        "sceneId": "s022",
        "entityId": "e419",
        "channel": "auto",
        "schemeId": "default",
        "stageId": "initial"
      },
      "visit": 4,
      "runId": 21,
      "firstOrder": 182,
      "path": [
        "initial",
        0,
        "body",
        3
      ],
      "firstAction": "wait",
      "actionOrder": 199,
      "game": {
        "label": "L_35636",
        "visit": 2,
        "runId": 9,
        "order": 222,
        "actorOrder": 25,
        "position": [
          82,
          55
        ],
        "facing": "left",
        "state": 2,
        "frame": 0
      },
      "actor": {
        "order": 148,
        "position": [
          82,
          55,
          0
        ],
        "facing": "left",
        "frame": 0
      }
    },
    {
      "entry": {
        "sceneId": "s022",
        "entityId": "e420",
        "channel": "auto",
        "schemeId": "default",
        "stageId": "initial"
      },
      "visit": 4,
      "runId": 23,
      "firstOrder": 183,
      "path": [
        "initial",
        0,
        "body",
        3
      ],
      "firstAction": "wait",
      "actionOrder": 202,
      "game": {
        "label": "L_35636",
        "visit": 2,
        "runId": 10,
        "order": 227,
        "actorOrder": 26,
        "position": [
          83,
          57
        ],
        "facing": "left",
        "state": 2,
        "frame": 0
      },
      "actor": {
        "order": 149,
        "position": [
          83,
          57,
          0
        ],
        "facing": "left",
        "frame": 0
      }
    },
    {
      "entry": {
        "sceneId": "s022",
        "entityId": "e421",
        "channel": "auto",
        "schemeId": "default",
        "stageId": "initial"
      },
      "visit": 4,
      "runId": 25,
      "firstOrder": 184,
      "path": [
        "initial",
        0,
        "body",
        3
      ],
      "firstAction": "wait",
      "actionOrder": 205,
      "game": {
        "label": "L_35630",
        "visit": 2,
        "runId": 11,
        "order": 232,
        "actorOrder": 27,
        "position": [
          81,
          60
        ],
        "facing": "up",
        "state": 2,
        "frame": 0
      },
      "actor": {
        "order": 150,
        "position": [
          81,
          60,
          0
        ],
        "facing": "up",
        "frame": 0
      }
    },
    {
      "entry": {
        "sceneId": "s022",
        "entityId": "e422",
        "channel": "auto",
        "schemeId": "default",
        "stageId": "initial"
      },
      "visit": 4,
      "runId": 27,
      "firstOrder": 185,
      "path": [
        "initial",
        0,
        "body",
        3
      ],
      "firstAction": "wait",
      "actionOrder": 208,
      "game": {
        "label": "L_35633",
        "visit": 2,
        "runId": 12,
        "order": 237,
        "actorOrder": 28,
        "position": [
          81,
          50
        ],
        "facing": "down",
        "state": 2,
        "frame": 0
      },
      "actor": {
        "order": 151,
        "position": [
          81,
          50,
          0
        ],
        "facing": "down",
        "frame": 0
      }
    }
  ],
  "editor": {
    "initials": 20,
    "reopenOrSwitch": 40,
    "shots": 60,
    "focusShots": 17,
    "inspected": 173,
    "projections": 579,
    "matchedGameRuns": 38,
    "firstDraws": 8,
    "pairedActors": 599,
    "rankedSpriteFrames": 50,
    "activeReports": [
      {
        "kind": "retained",
        "report": {
          "path": "build/e2e/027-suzhou-jinyuan-20261217/preview-candidate/027-editor-saved-2026-12-17T04-23-32-436Z/report.json",
          "sha256": "7a333c6cab571f5906e18a37fa0db45413ac1d51946de596f571b2f792470c78",
          "byteLength": 132591
        },
        "inputs": {
          "path": "build/e2e/027-suzhou-jinyuan-20261217/preview-candidate/editor-cases.json",
          "sha256": "845e29f36f8b05f9fa740a31e123fd6ae0bdad7b14125d5cf0d89d89d8048fd9",
          "byteLength": 12304
        },
        "driver": {
          "path": "build/e2e/027-suzhou-jinyuan-20261217/preview-candidate/editor-save.mjs",
          "sha256": "b618e4ab8b9dbb4767d1297e8fa13f53da9753ad61d07f4c04d155157bfcb4fc",
          "byteLength": 21394
        },
        "count": 20,
        "keys": [
          "s023-e425-auto-default-initial",
          "s023-e426-auto-default-initial",
          "s023-e427-auto-default-initial",
          "s023-e429-auto-default-initial",
          "s023-e432-auto-default-initial",
          "s023-e433-auto-default-initial",
          "s023-e434-auto-default-initial",
          "s023-e435-auto-default-initial",
          "s023-e436-auto-default-initial",
          "s023-e440-auto-default-initial",
          "s023-e441-auto-default-initial",
          "s023-e460-auto-default-initial",
          "s025-e480-auto-default-initial",
          "s025-e482-auto-default-initial",
          "s025-e491-auto-default-initial",
          "s028-e524-auto-default-initial",
          "s028-e525-auto-default-initial",
          "s028-e524-trigger-default-initial",
          "s022-e408-auto-default-initial",
          "s022-e409-auto-default-initial"
        ],
        "spriteCount": 40,
        "frames": 77
      },
      {
        "kind": "refreshed",
        "report": {
          "path": "build/e2e/027-suzhou-jinyuan-20261217/turn/preview/027-editor-saved-2026-12-17T05-03-48-669Z/report.json",
          "sha256": "e27cece3ce19b4829aaaf56c8c9d5d183768c90c2e9ffbefd484726077e985c6",
          "byteLength": 12325
        },
        "inputs": {
          "path": "build/e2e/027-suzhou-jinyuan-20261217/turn/preview/editor-cases.json",
          "sha256": "64c13bb7b29d02b41a86a94b1b5c7a726769c020300fa28f27a36877e0fd76db",
          "byteLength": 984
        },
        "driver": {
          "path": "build/e2e/027-suzhou-jinyuan-20261217/turn/preview/027-editor-saved-2026-12-17T05-03-48-669Z/driver.source",
          "sha256": "52071eb5a25e17771caa6822b5207fdd342ad48c0085d3c1c5061a846f4fd822",
          "byteLength": 22180
        },
        "count": 2,
        "keys": [
          "s026--onEnter-legacy-001-initial",
          "s026-e510-auto-default-initial"
        ],
        "spriteCount": 10,
        "frames": 8
      }
    ],
    "turn": {
      "command": 17090,
      "page": 17158,
      "draws": 15,
      "editor": {
        "speaker": "刘晋元",
        "text": "李兄，不必送了．．",
        "execution": "当前第 108 条指令",
        "during": {
          "path": "build/e2e/027-suzhou-jinyuan-20261217/turn/preview/027-editor-saved-2026-12-17T05-03-48-669Z/s026--onEnter-legacy-001-initial-farewell.png",
          "sha256": "16d263ea30b27eff4619e03df2bfd6c511a84445baac6b21926244fdb97b9fa3",
          "byteLength": 33872
        },
        "done": {
          "path": "build/e2e/027-suzhou-jinyuan-20261217/turn/preview/027-editor-saved-2026-12-17T05-03-48-669Z/s026--onEnter-legacy-001-initial-returned.png",
          "sha256": "cd364f66e6253d78cc78f2015558bdca1a1b609facd950c966f312cd6fc4d569",
          "byteLength": 15050
        }
      },
      "ghost": {
        "path": "build/e2e/027-suzhou-jinyuan-20261217/turn/preview/ghost-audit.json",
        "sha256": "5b5f79c7281bc77a19affd433a5cbf8b1f5a27d1bfc22de666f1771c9ecec4cc"
      },
      "note": "本轮仅重做客房进场和离去后的 e510 自动入口。旧报告中两条客房记录已排除。额外跟到告辞对白，暂停核对透视层开关，另查回到编排起点。"
    },
    "reviewedPhases": 69,
    "priorUI": {
      "initials": 2,
      "reopenOrSwitch": 4,
      "shots": 6,
      "focusShots": 2,
      "inspected": 18
    },
    "priorCalls": 22,
    "priorActors": 338,
    "priorAffectedAxes": 59,
    "priorPhaseDeltas": 5,
    "inputs": {
      "path": "build/e2e/027-suzhou-jinyuan-20261217/turn/preview/effective-cases.json",
      "sha256": "845e29f36f8b05f9fa740a31e123fd6ae0bdad7b14125d5cf0d89d89d8048fd9"
    },
    "report": {
      "path": "build/e2e/027-suzhou-jinyuan-20261217/turn/preview/027-editor-saved-2026-12-17T05-03-48-669Z/report.json",
      "sha256": "e27cece3ce19b4829aaaf56c8c9d5d183768c90c2e9ffbefd484726077e985c6"
    },
    "details": [
      {
        "path": "build/e2e/027-suzhou-jinyuan-20261217/turn/preview/formal-entries.json",
        "sha256": "4511abff3b8b245501ca4995f88d3111aeab3923e512be54b412cc95c321c41f"
      },
      {
        "path": "build/e2e/027-suzhou-jinyuan-20261217/turn/preview/both.json",
        "sha256": "dfc17c4eb4099fecb05a9afbe9e0b00297e6f24b6b06205d18fe357405f1632c"
      },
      {
        "path": "build/e2e/027-suzhou-jinyuan-20261217/turn/preview/ui-set.json",
        "sha256": "4a2b138d512fa2f3dba004eb874795c7ee6d7ac74a6d33d2ad9aa9bbe4c39e08"
      },
      {
        "path": "build/e2e/027-suzhou-jinyuan-20261217/turn/preview/ghost-audit.json",
        "sha256": "5b5f79c7281bc77a19affd433a5cbf8b1f5a27d1bfc22de666f1771c9ecec4cc"
      },
      {
        "path": "build/e2e/027-suzhou-jinyuan-20261217/turn/preview/phase.json",
        "sha256": "a9a13df9a0d96637e8c719a0198486bd22823f9654229cf45f59165e96aa7035"
      },
      {
        "path": "build/e2e/027-suzhou-jinyuan-20261217/turn/preview/formal-validation.json",
        "sha256": "17a1defa455e361145537f036486f2e66f1bfc5d84509a0e29090116cf27ad88"
      },
      {
        "path": "build/e2e/027-suzhou-jinyuan-20261217/turn/preview/formal-negative.json",
        "sha256": "d1ca8d015e4abc604285e938064cc05c181a0881e5faae0413d271ba544f7d0e"
      },
      {
        "path": "build/e2e/027-suzhou-jinyuan-20261217/turn/preview/formal-resumes.json",
        "sha256": "429785447d455ed9eda12dcf193af4c8858e05929a3607989093f0087d72b2d2"
      },
      {
        "path": "build/e2e/027-suzhou-jinyuan-20261217/turn/preview/editor-audit.json",
        "sha256": "58ad5d77a1b4363477a6974579cc5fade667f67cf52fb47ed2691ffa03fd4c4f"
      },
      {
        "path": "build/e2e/027-suzhou-jinyuan-20261217/turn/preview/editor-sprites.json",
        "sha256": "0a1ffeaa42b0819a9aa78bbea94a03e23ca4b2f47ecc723adc2e4c445fcb6823"
      },
      {
        "path": "build/e2e/027-suzhou-jinyuan-20261217/turn/preview/editor-reuse.json",
        "sha256": "145f63500ab74820a9faa2bdcd88a8e1c180148799c5d756ce288933a104aaa5"
      },
      {
        "path": "build/e2e/027-suzhou-jinyuan-20261217/turn/preview/prior-guard.json",
        "sha256": "3e20d3c984a966d1313ea7b483508c2345d8888d6b3bf84b6255caf07811bda0"
      },
      {
        "path": "build/e2e/027-suzhou-jinyuan-20261217/turn/preview/prior-formal.json",
        "sha256": "3ae7d2f80ce7b5142fcc00468eda3ad21acac34a4e2b1ddc1abb5f50ac9e12e6"
      },
      {
        "path": "build/e2e/027-suzhou-jinyuan-20261217/preview-candidate/027-editor-saved-2026-12-17T04-23-32-436Z/report.json",
        "sha256": "7a333c6cab571f5906e18a37fa0db45413ac1d51946de596f571b2f792470c78",
        "byteLength": 132591
      },
      {
        "path": "build/e2e/027-suzhou-jinyuan-20261217/preview-candidate/editor-cases.json",
        "sha256": "845e29f36f8b05f9fa740a31e123fd6ae0bdad7b14125d5cf0d89d89d8048fd9",
        "byteLength": 12304
      },
      {
        "path": "build/e2e/027-suzhou-jinyuan-20261217/preview-candidate/editor-audit.json",
        "sha256": "2a2721c50c37b1ea872c88b797c803ac8006bd6230e34fbcfc7bc108461e3d7f"
      },
      {
        "path": "build/e2e/027-suzhou-jinyuan-20261217/preview-candidate/editor-sprites.json",
        "sha256": "9337ce8337a21f61a7dff92a849ebaeea2cee0b5e9b274103435b3354289e9ad"
      },
      {
        "path": "build/e2e/027-suzhou-jinyuan-20261217/turn/preview/027-editor-saved-2026-12-17T05-03-48-669Z/report.json",
        "sha256": "e27cece3ce19b4829aaaf56c8c9d5d183768c90c2e9ffbefd484726077e985c6",
        "byteLength": 12325
      },
      {
        "path": "build/e2e/027-suzhou-jinyuan-20261217/turn/preview/editor-cases.json",
        "sha256": "64c13bb7b29d02b41a86a94b1b5c7a726769c020300fa28f27a36877e0fd76db",
        "byteLength": 984
      },
      {
        "path": "build/e2e/027-suzhou-jinyuan-20261217/turn/preview/game.json",
        "sha256": "ef9d53e6097ac4f41162f60689676fff191deb0a14448b7be205eb6fd94b1971"
      },
      {
        "path": "build/e2e/027-suzhou-jinyuan-20261217/clock/preview/manifest.json",
        "sha256": "1f1ab1af30b1fe625b659dd854aeda8234e19d61d71830831c13b71c8aac773a"
      },
      {
        "path": "build/e2e/027-suzhou-jinyuan-20261217/menu/preview/manifest.json",
        "sha256": "d6be79ae1fdb029c2438f6d4ca014cfeea4ef4fa82d630cdf3924c3e4b32b395"
      },
      {
        "path": "build/e2e/027-suzhou-jinyuan-20261217/preview-candidate/editor-reuse.json",
        "sha256": "5244d0f09e934140f0cae2dab11afa069732a33d5e2049e5d7dce86b84b415d1"
      },
      {
        "path": "build/e2e/027-suzhou-jinyuan-20261217/turn/preview/naming-details.json",
        "sha256": "408bcca585f016aca1a19cc141d381b6da4a3909e38fc76771e9eccb648ef86a"
      }
    ],
    "reopened": "86c2bb0bb10de2232b8dd6490f7ce6d49ae27ffdfd4a77f978db522e78f703a5",
    "negative": 9
  },
  "naming": {
    "s022": "e414 取 L_5624 和实际同图落点。九项自动行为沿用 026 名称。",
    "s023": "e425/426/427/429/432/433/434/435/436/440/441 取各自 trigger.default 的 spk 与 dlg.2211、2289、2313、2256、2232、2273、2246、2244、2253、2178、2180。e427 已命名，沿用。e453 取 loadScene s025。e460 核 sprite.pal.374 及触发中的犬吠 sound.pal.054。",
    "s025": "e480/482/491 取各自 trigger.default 的 spk 和 dlg.2315、2342、2382。sprite.pal.410/072 分别是托盘和饮酒，e482 与同桌共用正文，未指定发言人。e493 取 loadScene s028。",
    "s028": "e524 取 sprite.pal.234 的围殴及书生倒地画面，dlg.2464–2470，team-23，转 s026 的 onEnter。e525 取 trigger.default 中 spk.赌场老板 与 dlg.2393。",
    "s026": "s026.onEnter.legacy-001、dlg.2472–2493、e507 触发正文、e510 的 dlg.2584，及 sprite.pal.057、235、236、237、239 的画面。e504 是无精灵且无脚本的 zone，只在酒桌旁随酒席显现。",
    "notRun": "正式路线未走 s023/e459/trigger/default/initial 反向传送。仅在独立往返诊断中由客栈街区回到城门，不计正式首调。e430 隐藏等待，无实动。用来确认身份的街边问话与房客对话均未触发。"
  }
}
```

## 限制与复核

本段止于次晨客房。未触发叫醒灵儿、离店或失败线，未把本段观测到的路人动作计为完整随机循环。Game 在刘晋元走完最后几步前还权，Reforge 的前景送别结束后还权。各自的还权帧、停帧和间隔见 `exit`。战后奖励框保留各自排版。Game 固定框位，Reforge 按内容宽度居中。核奖励、时机及遮挡，未要求两套排版逐像素相同。027 观感待作者验收。
