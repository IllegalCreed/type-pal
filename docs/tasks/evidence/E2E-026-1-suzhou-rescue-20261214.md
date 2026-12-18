# 折返营救林月如与入苏州 · 双端实跑回执

Status: recorded
Owner: Codex
Last reviewed: 2026-12-14
Template: evidence-receipt-v1 / 1.0.0

## 证据身份

[026 任务卡](../cards/E2E-026-1-suzhou-rescue.md)的原始输入、正式验证、独立录制、脚本预览和成片复核。所有本地路径相对仓库根目录。报告绑定各自双端日志、逐帧记录和存档。

## 来源与输入

025 修正版经作者验收通过。Game 读该版终档。Reforge 用当前内容单端连续重建 024 和 025，核原生读档和初遇战后交接。复核 025 的七个旧入口时沿用当时的现场，未用新版后台循环相位覆盖旧预设。

## 断言与业务 oracle

原盘指令和触发范围确定呼救、交谈、营救、战后演出和入城边界。按原生提交逐步对照输入，按实绘核对白、光标、动作、镜头与淡变。22 队战斗按起点装备、属性、随机数与实际行动逐击验算。路人推挤、隐身末步与触发区重叠另有原件。入城停点同时核两端实际人物绘制矩形、镜头和截图，队伍矩形外 61,888 个原始像素逐个相等。

## 结果

双端独立验证与录制复算均无待裁定差异。每端主线 372 步、场景 44 页、战中 4 页。另开会话试走的一步与重叠范围的诊断不计入主片。起步时逍遥在 Game 的逻辑方向朝上，在 Reforge 朝下，首幅实绘均朝下。两端都按 025 的读档队形出发，逍遥接下来两步均画为朝左，第三步起灵儿的脚点和朝向也相同。四份原件逐帧加核这三个落点，12 个单帧错向反例全部拒绝，复算回执与出片时逐字节相同。

下方 `entries` 按零基下标定位 Reforge 首次调用、预设及 Game 对应原始记录。`actorOrders` 为同一访场已观测的角色记录序号。

```json
{
  "fragment": "026",
  "scope": "主线听到两次呼救并两次折返，打退歹徒后接中剑、施咒与醒来，进苏州城恢复操控即止。",
  "status": "review",
  "authorAcceptance": "pending",
  "baseRevision": "ea9de10785226b54165b9e7eeeec2fbc382a172e",
  "executedAt": "2026-12-14T13:48:43.836Z",
  "sources": {
    "projects/pal/content/scenes/s021.json": "ce1d528042fffc33e6a6dd2e0016b59c3c7a3f511145808f978fd437d308828d",
    "projects/pal/content/scenes/s022.json": "3ff4241dfd0674750c40d76265d79c61df5c9e7d29db0c9778f62bb75a74f88c",
    "projects/pal/content/enemies.json": "d5864c38105c96cbc0b52277a0717d2b2583682345b2b1cf93eab7edb71acd29",
    "projects/pal/editor/script-preview.json": "e31eba812c03294bcd7402ef5da6a282fb5d044a8f5860ca6ef3b0948f55820b",
    "packages/reforge/src/deferred-trigger.ts": "e3ef8b57a50c031aeee765999d23cdb80d1b17ec54c0cc3c541268cf86034bad",
    "packages/reforge/src/main.ts": "b4d0b2d3a75eddd510fefe6fa5b1cc63986549a2b906a44e4867d143d09f0a72",
    "packages/reforge/src/world-scene-presentation.ts": "72596f5ff86604b1566ec6348a901d3cbc2bc075e85869caa001c6f6bb653b2a",
    "packages/game/src/core/event-system.ts": "83cc19321386246941c391a1e3299f66b29a8709e5551d1465ac89eeafa61503",
    "packages/game/src/core/party-frame.ts": "8f915e290bc1b9abdcce5b82171ce1992abc585b1ad817c3f68d3cfe47dee646",
    "packages/game/src/present/present.ts": "79712a97670be1d575e4645044a748de153944008e9737aa1b0a4cd02dcc607c",
    "scripts/e2e/suzhou-battle-contract.mjs": "4e8facdcaa16df2501128eafd0f7102f635d230a6c6919d34d6b1dd75fe82c9f",
    "scripts/e2e/suzhou-encounter-compare.mjs": "3be00b44eae26c24b75cbca250535371836586bc514137b9ff381a394326f021",
    "scripts/e2e/suzhou-encounter-route.mjs": "d4ddc6740d11146c6b8ba50f593c15c88dff6e3f662b71d8894c689e4aa0b0de",
    "scripts/e2e/suzhou-encounter-split.mjs": "61f43c75e5112ef3333cfcadfd1f5bcd8a1b5e9849cc3e08b555c425b1acb665",
    "scripts/e2e/suzhou-encounter.mjs": "d8abcd32a375a7f7c346bb8f203364f1678f88320cfce33e188dc85e8e43dc3d",
    "scripts/e2e/suzhou-recording.mjs": "d796c1b958591f50fbc9cc502cfbc1f0c82693e02c9400853a9da7345555bdea",
    "scripts/e2e/suzhou-rescue-battle.mjs": "928e488e9dce2fc9043b0c9c61d353d66f25e65a7371df5d500abb41657faec0",
    "scripts/e2e/suzhou-rescue-compare.mjs": "09d8f39a9dcb7ddab4c1b158ef798a2aa0f93369d5fd961e60d7e7ad979cb196",
    "scripts/e2e/suzhou-rescue-dialogue.mjs": "568f0b2173ff0d26e6ec4a55a6322ab5f1e2fd5b66aeb9d5795088e9098c5e8e",
    "scripts/e2e/suzhou-rescue-draws.mjs": "c451ba8f297815754c1641dbe9004bebc89324b3c48a7048e40ba51fb0f6b656",
    "scripts/e2e/suzhou-rescue-hits.mjs": "31d82dfacea6aaf6607939e2c12dffc56d3db3f7886d60f87644c13bdc0f7a63",
    "scripts/e2e/suzhou-rescue-route.mjs": "cb00a292f802fa37ee7d474caabe3ce5dc0986fcd4377a376148eb0df599bb87",
    "scripts/e2e/suzhou-rescue-split.mjs": "528a8d1b224096a400eaef3a35fe25ffcc3d3231465bd2805173c2778f65358f",
    "scripts/e2e/suzhou-rescue-walk.mjs": "cf88841dab45df26fecf3817a31ad25905f9080c9f5ce3bfac09b737e484d899",
    "scripts/e2e/suzhou-rescue.mjs": "51134e36af619952715cf7462fda00a2a4f6b51afb8eb0f3b1610a8d048017f1",
    "scripts/e2e/suzhou-story.mjs": "d17f144df06515318ec4d87e137a43c94acc2e1c229ffafcc387ad653a9a8ed1",
    "scripts/e2e/story-actor-draws.mjs": "5621923cae48b1df8315f594d26c751d6d6b2cf2d7692741b0baa36e3b496466",
    "scripts/e2e/story-battle-split.mjs": "63a231d5b7b3ffbaa1922ec537878804eac95acc70a83365362c175db8979a18",
    "scripts/e2e/decode-gray-frames.mjs": "abd9301a671431ac65d8b005b5be01b6ec2fbf744427d275f3491afd704346a4",
    "scripts/e2e/scene-handoff.mjs": "c135eae4f738663aaba75df1112b73b312697768451bbeabf4957fe86edcf0f2",
    "scripts/e2e/world-dialogue-pixels.mjs": "96af94efad4ad0dfd727f439b208740d7d78b9a48026479803f1ee9fde643a4c"
  },
  "predecessors": [
    {
      "path": "build/e2e/game-025-suzhou-encounter-2026-12-14T11-51-39-057Z/report.json",
      "sha256": "79e754dd8c1bf6a57c607e2707b95f84b3876b07d09047a28f5c04c1b837f5d9"
    },
    {
      "path": "build/e2e/reforge-025-suzhou-encounter-2026-12-14T13-37-48-993Z/report.json",
      "sha256": "fe06fe99aedd937dfebacc182d5c65a95fd2b1a9139962dc94a8503848cb5675"
    }
  ],
  "reforgeDock": {
    "path": "build/e2e/continuous-reforge-2026-12-14T13-12-47-918Z/continuous-report.json",
    "sha256": "85eb7563dbe6375d1bef69bc64ac290e39c976a0bf117eb54d0f466c6280c931"
  },
  "statsColumns": [
    "level",
    "maxHP",
    "maxMP",
    "attack",
    "magicAttack",
    "defense",
    "speed",
    "luck"
  ],
  "verify": [
    {
      "engine": "game",
      "report": {
        "path": "build/e2e/game-026-suzhou-rescue-2026-12-14T13-13-32-952Z/report.json",
        "sha256": "9390c5d48245a49897c5c691718c204232722073f0b9201a1e611812d6e4d3c3"
      },
      "checkpoint": {
        "path": "build/e2e/game-026-suzhou-rescue-2026-12-14T13-13-32-952Z/026.end.save.json",
        "sha256": "f33be3f2032c0be4a93082d1fd75fa316d3eb61416b6da64285828d0c309ab2a"
      },
      "frames": 3497,
      "steps": [
        77,
        72,
        74,
        67,
        82,
        1
      ],
      "pages": [
        44,
        4
      ],
      "actions": 23,
      "events": {
        "rng": 95,
        "effects": 346,
        "boss": 188,
        "fighters": 256,
        "sounds": 42,
        "requested": 46
      },
      "leader": [
        5,
        206,
        146,
        52,
        41,
        43,
        37,
        40
      ],
      "terminal": [
        5,
        206,
        148,
        52,
        41,
        43,
        37,
        40
      ],
      "hpMpDelta": [
        [
          -146,
          -50
        ],
        [
          -99,
          -48
        ]
      ]
    },
    {
      "engine": "reforge",
      "report": {
        "path": "build/e2e/reforge-026-suzhou-rescue-2026-12-14T13-39-08-649Z/report.json",
        "sha256": "df10522db31f8f614db7848f773d8ff8fb9deae10a148538a86e093e83f54ecf"
      },
      "checkpoint": {
        "path": "build/e2e/reforge-026-suzhou-rescue-2026-12-14T13-39-08-649Z/026.end.save.json",
        "sha256": "bedbbaa492f9bdb6c979302446975aeaa075da7d6ed676d037272c8e15f1167e"
      },
      "frames": 7734,
      "steps": [
        77,
        72,
        74,
        67,
        82,
        1
      ],
      "pages": [
        44,
        4
      ],
      "actions": 23,
      "events": {
        "rng": 95,
        "effects": 346,
        "boss": 188,
        "fighters": 256,
        "sounds": 42,
        "requested": 46
      },
      "leader": [
        5,
        209,
        147,
        52,
        41,
        43,
        37,
        40
      ],
      "terminal": [
        5,
        209,
        149,
        52,
        41,
        43,
        37,
        40
      ],
      "hpMpDelta": [
        [
          -146,
          -50
        ],
        [
          -99,
          -48
        ]
      ]
    }
  ],
  "capture": [
    {
      "engine": "game",
      "report": {
        "path": "build/e2e/game-026-suzhou-rescue-capture-2026-12-14T13-16-09-071Z/report.json",
        "sha256": "d53969d691148f41de233f6e3dcceafcc13267726d9e0ec71dc7b07ffd5f0241"
      },
      "checkpoint": {
        "path": "build/e2e/game-026-suzhou-rescue-capture-2026-12-14T13-16-09-071Z/026.end.save.json",
        "sha256": "944525a8c8535994a8f1b27e4875f656d0777e4f926cb8bad3189aac8f072fc4"
      },
      "frames": 4445,
      "steps": [
        77,
        72,
        74,
        67,
        82,
        1
      ],
      "pages": [
        44,
        4
      ],
      "actions": 23,
      "events": {
        "rng": 95,
        "effects": 346,
        "boss": 188,
        "fighters": 256,
        "sounds": 42,
        "requested": 46
      },
      "leader": [
        5,
        206,
        146,
        52,
        41,
        43,
        37,
        40
      ],
      "terminal": [
        5,
        206,
        148,
        52,
        41,
        43,
        37,
        40
      ],
      "hpMpDelta": [
        [
          -146,
          -50
        ],
        [
          -99,
          -48
        ]
      ]
    },
    {
      "engine": "reforge",
      "report": {
        "path": "build/e2e/reforge-026-suzhou-rescue-capture-2026-12-14T13-48-43-836Z/report.json",
        "sha256": "ba79882c0df44aa900d04f031dba3f71562304ad0310451bf3d493959d68348b"
      },
      "checkpoint": {
        "path": "build/e2e/reforge-026-suzhou-rescue-capture-2026-12-14T13-48-43-836Z/026.end.save.json",
        "sha256": "7a99c9d96b512cbc4a25527cb506b03bc2b3d026f439930b165910e224b2e234"
      },
      "frames": 13597,
      "steps": [
        77,
        72,
        74,
        67,
        82,
        1
      ],
      "pages": [
        44,
        4
      ],
      "actions": 23,
      "events": {
        "rng": 95,
        "effects": 346,
        "boss": 188,
        "fighters": 256,
        "sounds": 42,
        "requested": 46
      },
      "leader": [
        5,
        209,
        147,
        52,
        41,
        43,
        37,
        40
      ],
      "terminal": [
        5,
        209,
        149,
        52,
        41,
        43,
        37,
        40
      ],
      "hpMpDelta": [
        [
          -146,
          -50
        ],
        [
          -99,
          -48
        ]
      ]
    }
  ],
  "comparisons": [
    {
      "path": "build/e2e/026-suzhou-rescue-20261214/formal.json",
      "sha256": "cfb2da89cefe442395b88c40e2dd80374a97b2aa7849bf7e39ff95af728a8ef1"
    },
    {
      "path": "build/e2e/026-suzhou-rescue-20261214/recorded.json",
      "sha256": "48257c9594e486a8c882539b0588a87f9bfebf7b8f9d54869628170636cd44e1"
    }
  ],
  "entries": [
    {
      "entry": {
        "sceneId": "s021",
        "entityId": "e404",
        "channel": "trigger",
        "schemeId": "default",
        "stageId": "initial"
      },
      "visit": 4,
      "runId": 5,
      "firstOrder": 2318,
      "path": [
        "initial",
        0
      ],
      "first": "selectEntityBehavior",
      "preview": "e2e026-s021-cry",
      "actorOrders": {
        "party": 2265,
        "e394": 65,
        "e395": 131,
        "e396": 67,
        "e397": 132,
        "e398": 69,
        "e399": 70,
        "e400": 133,
        "e401": 134,
        "e402": 135,
        "e403": 164,
        "e404": 109,
        "e405": 115,
        "e406": 137
      },
      "game": {
        "label": "L_5844",
        "visit": 2,
        "runId": 6,
        "order": 2933
      }
    },
    {
      "entry": {
        "sceneId": "s021",
        "entityId": "e403",
        "channel": "trigger",
        "schemeId": "legacy-001",
        "stageId": "initial"
      },
      "visit": 4,
      "runId": 8,
      "firstOrder": 5977,
      "path": [
        "initial",
        0
      ],
      "first": "dialog",
      "preview": "e2e026-s021-ask",
      "actorOrders": {
        "party": 5958,
        "e394": 65,
        "e395": 131,
        "e396": 67,
        "e397": 132,
        "e398": 69,
        "e399": 70,
        "e400": 133,
        "e401": 134,
        "e402": 135,
        "e403": 2323,
        "e404": 4058,
        "e405": 115,
        "e406": 137
      },
      "game": {
        "label": "L_5818",
        "visit": 2,
        "runId": 7,
        "order": 5612
      }
    },
    {
      "entry": {
        "sceneId": "s021",
        "entityId": "e404",
        "channel": "trigger",
        "schemeId": "legacy-001",
        "stageId": "initial"
      },
      "visit": 4,
      "runId": 11,
      "firstOrder": 8808,
      "path": [
        "initial",
        0
      ],
      "first": "selectEntityBehavior",
      "preview": "e2e026-s021-cry",
      "actorOrders": {
        "party": 8755,
        "e394": 65,
        "e395": 131,
        "e396": 67,
        "e397": 132,
        "e398": 69,
        "e399": 70,
        "e400": 133,
        "e401": 134,
        "e402": 135,
        "e403": 6813,
        "e404": 6807,
        "e405": 115,
        "e406": 137
      },
      "game": {
        "label": "L_5894",
        "visit": 2,
        "runId": 8,
        "order": 7889
      }
    },
    {
      "entry": {
        "sceneId": "s021",
        "entityId": "e403",
        "channel": "trigger",
        "schemeId": "legacy-002",
        "stageId": "initial"
      },
      "visit": 4,
      "runId": 14,
      "firstOrder": 12352,
      "path": [
        "initial",
        0
      ],
      "first": "dialog",
      "preview": "e2e026-s021-rescue",
      "actorOrders": {
        "party": 12350,
        "e394": 65,
        "e395": 131,
        "e396": 67,
        "e397": 132,
        "e398": 69,
        "e399": 70,
        "e400": 133,
        "e401": 134,
        "e402": 135,
        "e403": 8832,
        "e404": 10590,
        "e405": 115,
        "e406": 137
      },
      "game": {
        "label": "L_5948",
        "visit": 2,
        "runId": 9,
        "order": 10398
      }
    },
    {
      "entry": {
        "sceneId": "s021",
        "entityId": "e396",
        "channel": "trigger",
        "schemeId": "default",
        "stageId": "initial"
      },
      "visit": 4,
      "runId": 17,
      "firstOrder": 18625,
      "path": [
        "initial",
        0
      ],
      "first": "clearDialog",
      "preview": "e2e026-s021-wound",
      "actorOrders": {
        "party": 18598,
        "e394": 65,
        "e395": 131,
        "e396": 18464,
        "e397": 132,
        "e398": 69,
        "e399": 17828,
        "e400": 133,
        "e401": 134,
        "e402": 135,
        "e403": 18574,
        "e404": 12394,
        "e405": 115,
        "e406": 137
      },
      "game": {
        "label": "L_5981",
        "visit": 2,
        "runId": 11,
        "order": 16714
      }
    },
    {
      "entry": {
        "sceneId": "s022",
        "entityId": "e408",
        "channel": "auto",
        "schemeId": "default",
        "stageId": "initial"
      },
      "visit": 5,
      "runId": 28,
      "firstOrder": 30665,
      "path": [
        "initial",
        0
      ],
      "first": "loop",
      "preview": "e2e026-s022-gate",
      "actorOrders": {
        "party": 30653,
        "e407": 30534,
        "e408": 30654,
        "e409": 30655,
        "e410": 30656,
        "e411": 30657,
        "e412": 29963,
        "e413": 29964,
        "e414": 29965,
        "e415": 29966,
        "e416": 30007,
        "e417": 30658,
        "e418": 30659,
        "e419": 30660,
        "e420": 30661,
        "e421": 30662,
        "e422": 30663
      },
      "game": {
        "label": "L_36058",
        "visit": 4,
        "runId": 16,
        "order": 24606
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
      "visit": 5,
      "runId": 31,
      "firstOrder": 30666,
      "path": [
        "initial",
        0
      ],
      "first": "loop",
      "preview": "e2e026-s022-gate",
      "actorOrders": {
        "party": 30653,
        "e407": 30534,
        "e408": 30654,
        "e409": 30655,
        "e410": 30656,
        "e411": 30657,
        "e412": 29963,
        "e413": 29964,
        "e414": 29965,
        "e415": 29966,
        "e416": 30007,
        "e417": 30658,
        "e418": 30659,
        "e419": 30660,
        "e420": 30661,
        "e421": 30662,
        "e422": 30663
      },
      "game": {
        "label": "L_36132",
        "visit": 4,
        "runId": 17,
        "order": 24612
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
      "visit": 5,
      "runId": 34,
      "firstOrder": 30667,
      "path": [
        "initial",
        0
      ],
      "first": "loop",
      "preview": "e2e026-s022-gate",
      "actorOrders": {
        "party": 30653,
        "e407": 30534,
        "e408": 30654,
        "e409": 30655,
        "e410": 30656,
        "e411": 30657,
        "e412": 29963,
        "e413": 29964,
        "e414": 29965,
        "e415": 29966,
        "e416": 30007,
        "e417": 30658,
        "e418": 30659,
        "e419": 30660,
        "e420": 30661,
        "e421": 30662,
        "e422": 30663
      },
      "game": {
        "label": "L_7266",
        "visit": 4,
        "runId": 18,
        "order": 24617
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
      "visit": 5,
      "runId": 37,
      "firstOrder": 30668,
      "path": [
        "initial",
        0
      ],
      "first": "loop",
      "preview": "e2e026-s022-gate",
      "actorOrders": {
        "party": 30653,
        "e407": 30534,
        "e408": 30654,
        "e409": 30655,
        "e410": 30656,
        "e411": 30657,
        "e412": 29963,
        "e413": 29964,
        "e414": 29965,
        "e415": 29966,
        "e416": 30007,
        "e417": 30658,
        "e418": 30659,
        "e419": 30660,
        "e420": 30661,
        "e421": 30662,
        "e422": 30663
      },
      "game": {
        "label": "L_7283",
        "visit": 4,
        "runId": 19,
        "order": 24621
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
      "visit": 5,
      "runId": 40,
      "firstOrder": 30669,
      "path": [
        "initial",
        0
      ],
      "first": "loop",
      "preview": "e2e026-s022-gate",
      "actorOrders": {
        "party": 30653,
        "e407": 30534,
        "e408": 30654,
        "e409": 30655,
        "e410": 30656,
        "e411": 30657,
        "e412": 29963,
        "e413": 29964,
        "e414": 29965,
        "e415": 29966,
        "e416": 30007,
        "e417": 30658,
        "e418": 30659,
        "e419": 30660,
        "e420": 30661,
        "e421": 30662,
        "e422": 30663
      },
      "game": {
        "label": "L_35636",
        "visit": 4,
        "runId": 22,
        "order": 24641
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
      "visit": 5,
      "runId": 43,
      "firstOrder": 30670,
      "path": [
        "initial",
        0
      ],
      "first": "loop",
      "preview": "e2e026-s022-gate",
      "actorOrders": {
        "party": 30653,
        "e407": 30534,
        "e408": 30654,
        "e409": 30655,
        "e410": 30656,
        "e411": 30657,
        "e412": 29963,
        "e413": 29964,
        "e414": 29965,
        "e415": 29966,
        "e416": 30007,
        "e417": 30658,
        "e418": 30659,
        "e419": 30660,
        "e420": 30661,
        "e421": 30662,
        "e422": 30663
      },
      "game": {
        "label": "L_35636",
        "visit": 4,
        "runId": 23,
        "order": 24646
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
      "visit": 5,
      "runId": 46,
      "firstOrder": 30671,
      "path": [
        "initial",
        0
      ],
      "first": "loop",
      "preview": "e2e026-s022-gate",
      "actorOrders": {
        "party": 30653,
        "e407": 30534,
        "e408": 30654,
        "e409": 30655,
        "e410": 30656,
        "e411": 30657,
        "e412": 29963,
        "e413": 29964,
        "e414": 29965,
        "e415": 29966,
        "e416": 30007,
        "e417": 30658,
        "e418": 30659,
        "e419": 30660,
        "e420": 30661,
        "e421": 30662,
        "e422": 30663
      },
      "game": {
        "label": "L_35636",
        "visit": 4,
        "runId": 24,
        "order": 24651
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
      "visit": 5,
      "runId": 49,
      "firstOrder": 30672,
      "path": [
        "initial",
        0
      ],
      "first": "loop",
      "preview": "e2e026-s022-gate",
      "actorOrders": {
        "party": 30653,
        "e407": 30534,
        "e408": 30654,
        "e409": 30655,
        "e410": 30656,
        "e411": 30657,
        "e412": 29963,
        "e413": 29964,
        "e414": 29965,
        "e415": 29966,
        "e416": 30007,
        "e417": 30658,
        "e418": 30659,
        "e419": 30660,
        "e420": 30661,
        "e421": 30662,
        "e422": 30663
      },
      "game": {
        "label": "L_35630",
        "visit": 4,
        "runId": 25,
        "order": 24656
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
      "visit": 5,
      "runId": 52,
      "firstOrder": 30673,
      "path": [
        "initial",
        0
      ],
      "first": "loop",
      "preview": "e2e026-s022-gate",
      "actorOrders": {
        "party": 30653,
        "e407": 30534,
        "e408": 30654,
        "e409": 30655,
        "e410": 30656,
        "e411": 30657,
        "e412": 29963,
        "e413": 29964,
        "e414": 29965,
        "e415": 29966,
        "e416": 30007,
        "e417": 30658,
        "e418": 30659,
        "e419": 30660,
        "e420": 30661,
        "e421": 30662,
        "e422": 30663
      },
      "game": {
        "label": "L_35633",
        "visit": 4,
        "runId": 26,
        "order": 24661
      }
    },
    {
      "entry": {
        "sceneId": "s022",
        "channel": "onEnter",
        "schemeId": "default",
        "stageId": "initial"
      },
      "visit": 5,
      "runId": 54,
      "firstOrder": 30693,
      "path": [
        "initial",
        0
      ],
      "first": "playMusic",
      "preview": "e2e026-s022-gate",
      "actorOrders": {
        "party": 30653,
        "e407": 30534,
        "e408": 30654,
        "e409": 30655,
        "e410": 30656,
        "e411": 30657,
        "e412": 29963,
        "e413": 29964,
        "e414": 29965,
        "e415": 29966,
        "e416": 30007,
        "e417": 30658,
        "e418": 30659,
        "e419": 30660,
        "e420": 30661,
        "e421": 30662,
        "e422": 30663
      },
      "game": {
        "label": "L_6956",
        "visit": 4,
        "runId": 14,
        "order": 24454
      }
    }
  ],
  "editor": {
    "initials": 15,
    "projections": 225,
    "reopenOrSwitch": 30,
    "shots": 45,
    "inspected": 136,
    "inputs": {
      "path": "build/e2e/026-suzhou-rescue-20261214/preview-candidate/formal-cases.json",
      "sha256": "28aeb792d70c5131d2090e4d216603a3f422611147690516aaabfb9f37eeede7"
    },
    "report": {
      "path": "build/e2e/026-suzhou-rescue-20261214/preview-candidate/026-editor-saved-2026-12-14T13-42-13-999Z/report.json",
      "sha256": "6a7795f803dc4e7864fdc097b3e71a99e23801238b3859a89be12299e7d1455c"
    },
    "details": [
      {
        "path": "build/e2e/026-suzhou-rescue-20261214/preview-candidate/formal-validation.json",
        "sha256": "7c26c689c54f8d21a2567c48a97da07d3fbd2dc3d5cbfe7ace808cd3302918c8"
      },
      {
        "path": "build/e2e/026-suzhou-rescue-20261214/preview-candidate/formal-entries.json",
        "sha256": "3625ce0f8688281c9b9a3ec58ab7551cd6d421d9d35c4b0bbc61089c518620af"
      },
      {
        "path": "build/e2e/026-suzhou-rescue-20261214/preview-candidate/formal-negative.json",
        "sha256": "67233c99aec60a0f8c16b4176dd21f4d06b6261ff2df4397dd75353ef0400a36"
      },
      {
        "path": "build/e2e/026-suzhou-rescue-20261214/preview-candidate/editor-audit.json",
        "sha256": "a08deed3b638353586a98de667bb88ac00702b2d3036b7dede7ac4e07079ca89"
      },
      {
        "path": "build/e2e/026-suzhou-rescue-20261214/preview-candidate/guard025.json",
        "sha256": "b756f2722284054e86b6d038988661c97894ebf324d9e8b543c78afeb7362e33"
      },
      {
        "path": "build/e2e/026-suzhou-rescue-20261214/preview-candidate/recheck-025-calls.json",
        "sha256": "383d339bc308ddd8c347fbdab976ee7a50eec685ce816a2e4b648248df13e7b9"
      },
      {
        "path": "build/e2e/026-suzhou-rescue-20261214/preview-candidate/phase-audit.json",
        "sha256": "d3603b423597e051ac8ddc2b2e8ca6a36989fd96446710d6e0061a91e2fb3072"
      },
      {
        "path": "build/e2e/026-suzhou-rescue-20261214/preview-candidate/landing-audit.json",
        "sha256": "0591ebb1a971372b2f4764e9c38af8cd236fba422ba9aee55d1585b0f66c1672"
      },
      {
        "path": "build/e2e/026-suzhou-rescue-20261214/preview-candidate/paired-audit.json",
        "sha256": "0258dfb9939575529e540b976fac9bead34cd2eed0f8d192681dc2d801f48fda"
      }
    ]
  },
  "controls": [
    {
      "path": "build/e2e/026-suzhou-rescue-20261214/formation/controls.json",
      "sha256": "46e2bfefe1e6cbd164d2289e3dc6a48567416d6e10174214c1aff6146c13c3ce"
    },
    {
      "path": "build/e2e/026-suzhou-rescue-20261214/repaint/test.json",
      "sha256": "9e0ea0f38dc43ded08bfd95eb9866addf2fb87c4e97a502514495beee5342fbb"
    },
    {
      "path": "build/e2e/026-suzhou-rescue-20261214/repaint/recorded.json",
      "sha256": "c87f5802d3bf7be733a4214556b16651d528f664164d6391350b74bd2ad44468"
    },
    {
      "path": "build/e2e/026-suzhou-rescue-20261214/dropped-effect/evidence.json",
      "sha256": "c8d4b15c775653795a8be2f37111462e1fa468ac2ec8b579cf8502b1fe116301"
    },
    {
      "path": "build/e2e/026-suzhou-rescue-20261214/dropped-effect/rechecked.log",
      "sha256": "0b19bd6684858832e7ba00737323dad839b9cf7b5b4ee636f2bde0da53dd47ad"
    },
    {
      "path": "build/e2e/026-suzhou-rescue-20261214/decoder/test.log",
      "sha256": "a30f101c63c2c83f0a1e2dc8d4beea1538759207172fd8252d29064ee60c8d09"
    },
    {
      "path": "build/e2e/026-suzhou-rescue-20261214/final-probe.json",
      "sha256": "1ecf6c002c31178d476aa12a23f4b3589871cf6fb83933c739130399c84b68a0"
    },
    {
      "path": "build/e2e/026-suzhou-rescue-20261214/formal-city.json",
      "sha256": "884464c5278908839ef0078a0c1b8d591662ca7b772eda511c5ceb50847c2bcc"
    },
    {
      "path": "build/e2e/026-suzhou-rescue-20261214/recorded-city.json",
      "sha256": "080917b3c0a439a9d7710dfab51665cc2e7eae5fd6a80b343ddb6f55d98b1ef0"
    },
    {
      "path": "build/e2e/026-suzhou-rescue-20261214/passive-control.json",
      "sha256": "1a7633bf2421ec2c3649f23534ccf71beb68a709608986bd682a4eb92d9cdc47"
    },
    {
      "path": "build/e2e/026-suzhou-rescue-20261214/hidden-control.json",
      "sha256": "e917e0a320a50c6c2c34b85d2eb962ca4b1943794fd104b0c353ceddb302e92d"
    },
    {
      "path": "build/e2e/026-suzhou-rescue-20261214/overlap-game.json",
      "sha256": "642db18c0354d9858e3ba8d09d39e16b4260dd3dea19768d3574cb70a94c92a4"
    },
    {
      "path": "build/e2e/026-suzhou-rescue-20261214/overlap-reforge.json",
      "sha256": "91967a8d08e974ff440e9552e8ccb254e23f32fcd25f964443e0f39fb454b202"
    },
    {
      "path": "build/e2e/026-suzhou-rescue-20261214/script-candidate/check-overlap-9033.mjs",
      "sha256": "6a899d0058b234a56c31b6ef51b7f21ecaf675667282d72092c59b867a3fb417"
    },
    {
      "path": "build/e2e/026-suzhou-rescue-20261214/route-candidate/hidden-terminal/counter-evidence.json",
      "sha256": "a2900374d923ce0f2be5a0bf1345c46204f62a42fb0738591d50cdc21caec1b5"
    },
    {
      "path": "build/e2e/026-suzhou-rescue-20261214/game-verify-neg.json",
      "sha256": "8935d305b8d553aa4869ff2b0a4df558383cb461ac4118b5bb8487e668275663"
    },
    {
      "path": "build/e2e/026-suzhou-rescue-20261214/game-capture-neg.json",
      "sha256": "90b0da186f0647963af29b83022c54dea03e4ef16d2ecf19f1b3f59977d1de95"
    },
    {
      "path": "build/e2e/026-suzhou-rescue-20261214/reforge-verify-neg.json",
      "sha256": "b642395bfbf38280e16d4e93746b4886d9a845981ebfe9328fcf0a42681cef42"
    },
    {
      "path": "build/e2e/026-suzhou-rescue-20261214/reforge-capture-neg.json",
      "sha256": "f93d2896c56714897aeb46e695d1d892e4dbc05ec65d2026e337aafb6aed2e17"
    },
    {
      "path": "build/e2e/026-suzhou-rescue-20261214/archive.json",
      "sha256": "630960926531b4ee3cacd6cef80b81993c30d5747615fd98983e543c73bbb53d"
    }
  ],
  "split": {
    "file": {
      "path": "build/e2e/026-suzhou-rescue-20261214/026-suzhou-rescue.mp4",
      "sha256": "05c9d21bcf5c5c83c9a10e3f5e0d4227aa229f8c6a704d5edd4b166ee9ca3a18"
    },
    "receipt": {
      "path": "build/e2e/026-suzhou-rescue-20261214/026-receipt.json",
      "sha256": "413d0d84d327d2f68a341b8ba5d34be4dc3da8bf7a718527edc890f7626e8db8"
    },
    "duration": 227.308333,
    "speed": 1,
    "channels": {
      "left": "game",
      "right": "reforge"
    },
    "decoded": [
      {
        "engine": "game",
        "spans": 48,
        "checks": 206,
        "audio": {
          "id": "original-audio-channel",
          "shift": 0,
          "coefficient": 0.9975538669732602,
          "sampleRate": 8000,
          "status": "passed"
        }
      },
      {
        "engine": "reforge",
        "spans": 48,
        "checks": 206,
        "audio": {
          "id": "original-audio-channel",
          "shift": 0,
          "coefficient": 0.9731319527485993,
          "sampleRate": 8000,
          "status": "passed"
        }
      }
    ]
  }
}
```

## 限制与复核

作者尚未验收 026。城内仅核入口和初态，九个后台入口不代表循环已走完。纯传送 e394 没有另造预设。地上拾剑、失败线和城内探索均在本回执范围外。
