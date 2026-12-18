# 苏州城外初遇林月如 · 双端实跑回执

Status: recorded
Owner: Codex
Last reviewed: 2026-12-14
Template: evidence-receipt-v1 / 1.0.0

## 证据身份

[025 任务卡](../cards/E2E-025-1-suzhou-encounter.md)的验证、原速录制、预览和分屏回执。以下路径以仓库根目录为起点，本地原件以文件 SHA-256 核对身份。

## 来源与输入

Game 取第一章苏州终档。Reforge 取当前脚本连续重建的 024 交接。先走到鞭打现场，按实绘逐页确认，以御剑术和炎咒打完四回合。读回后单独走一步。预览现场按首次命令定位，024 和 025 分开记。

## 断言与业务 oracle

原盘指令、台词和交接世界确定场景、钱物、触发和战斗的预期。实绘与合成逐帧核角色，另核受击时机、对话位置和清除、返场和同步离场。每端按自己的实际存档核属性和物品，再比较本场的变化。成片按左右画面和声道分别解码。

## 结果

两轮复算均无待裁定差异。七个步骤的初始状态经编辑器保存和重开验证。下方 `entries` 的下标从 0 开始，`actorOrders` 指向同一场景的原生角色记录。

```json
{
  "fragment": "025",
  "scope": "苏州码头出发至初战胜利、长贵银花离场、林月如被绑并恢复操控。",
  "status": "review",
  "authorAcceptance": "pending",
  "executedAt": "2026-12-14T07:30:05.775Z",
  "baseRevision": "ea9de10785226b54165b9e7eeeec2fbc382a172e",
  "changedSources": {
    "packages/reforge/src/deferred-trigger.test.ts": "3aae4bc7a2e28244bd718ce0c0cf0bb5ccf803f820e5c1bd6f59e7a949ecf54b",
    "packages/reforge/src/deferred-trigger.ts": "7a9d48d10dce9c8486e56bdfedbb809bcfc7745eb988fa2d812727f373529667",
    "packages/reforge/src/main.ts": "4bf2205f6f13b741c7121eb063071d28b04939261a3fecdc76d2dc483fd11866",
    "projects/pal/content/scenes/s021.json": "be08c4cf91999cb668c56a81ba9aa79beb7c0341612f3f961fde0cbad14a9409",
    "projects/pal/editor/script-preview.json": "619c2cce13fd95d2ae7c9fc87fad88e3359ba0e57c38bd94ce786a35b02c8c13",
    "scripts/e2e/continuous-story-replay-engine.mjs": "7a95b67ca148fd8bb0fe5c130aa6cf44a71bdb967a344535d1be342c9b81b542",
    "scripts/e2e/inn-ambush-battle.mjs": "87ec4bb17131a277d918b3976d865cbfd6a7a8dbd39fffbf2b37f518ba3e0b3a",
    "scripts/e2e/inn-ambush-compare.mjs": "e3980a70702203172007dc25510521b67dae4e1e637a91fec5014b0047d3c8f2",
    "scripts/e2e/inn-ambush-split.mjs": "b8677de344f6aa18ef026b937f3be539ac912befe5dea746ef886dcbda3da384",
    "scripts/e2e/opening-causal-instrumentation.mjs": "a63dd3bbcc8d99590f2b7ce00077b720b2a2b6de77da1733b130785fdfa378ed",
    "scripts/e2e/story-actor-draws.mjs": "5621923cae48b1df8315f594d26c751d6d6b2cf2d7692741b0baa36e3b496466",
    "scripts/e2e/story-actor-draws.test.mjs": "6872d219ff41ae2dcc5c16dd332b3342905bc721b17cce28dbdbbba61a3efaf6",
    "scripts/e2e/story-battle-split.mjs": "63a231d5b7b3ffbaa1922ec537878804eac95acc70a83365362c175db8979a18",
    "scripts/e2e/story-comparison-registry.mjs": "be68ae09acaa0dc5682f7f363a9f7f41867b75214bf99f9ffbb8bf71f87106a6",
    "scripts/e2e/suzhou-encounter-compare.mjs": "2fccae46e39effddc09016fbad54e5bb6d7e0c725f0626946d354999cbcfa678",
    "scripts/e2e/suzhou-encounter-route.mjs": "d4ddc6740d11146c6b8ba50f593c15c88dff6e3f662b71d8894c689e4aa0b0de",
    "scripts/e2e/suzhou-encounter-split.mjs": "61f43c75e5112ef3333cfcadfd1f5bcd8a1b5e9849cc3e08b555c425b1acb665",
    "scripts/e2e/suzhou-encounter.config.mts": "1b166d7a36f7df033279610e27d93b6692b2f4f8f086aa257d153b362aadd182",
    "scripts/e2e/suzhou-encounter.mjs": "af45810a6af4e439f15d594c52a558be5d26d4e2118cc9449081ff207298515e"
  },
  "prior": [
    {
      "engine": "game",
      "report": {
        "path": "build/e2e/chapter-one-001-024-recording-20261213/game-024.readback.json",
        "sha256": "db9a5b7e6be41d908d8ff54bf7b6f30e3326004e68d1c3a5ddb36e6556559c67",
        "bytes": 1809
      },
      "saveSha256": "3bc5a3819343d7418fb94b7b21674c2c1b195eb7222d625aea2b0d004efe9f1d",
      "stats": [
        [
          4,
          193,
          129,
          47,
          33,
          40,
          35,
          38
        ],
        [
          5,
          240,
          240,
          20,
          64,
          28,
          55,
          18
        ]
      ],
      "finished": [
        [
          5,
          206,
          146,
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
      "hive": []
    },
    {
      "engine": "reforge",
      "report": {
        "path": "build/e2e/continuous-reforge-2026-12-14T06-57-18-412Z/continuous-report.json",
        "sha256": "8134b8f7c9bfa523a21f8515e031216a9e92af0ac6d0b34adaa924cb5d65a93e",
        "bytes": 1023354
      },
      "saveSha256": "3b08c2c46173661fa02ce808b75473a81b1e7cd0c91dd15234b61f7b866693bc",
      "stats": [
        [
          4,
          193,
          130,
          48,
          33,
          40,
          35,
          38
        ],
        [
          5,
          240,
          240,
          20,
          64,
          28,
          55,
          18
        ]
      ],
      "finished": [
        [
          5,
          206,
          147,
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
      "hive": [
        {
          "itemId": "115",
          "count": 1
        }
      ]
    }
  ],
  "statsColumns": [
    "level",
    "maxHP",
    "maxMP",
    "attack",
    "magic",
    "defense",
    "speed",
    "luck"
  ],
  "inputs": {
    "up": 16,
    "left": 26,
    "trigger": [
      95,
      36
    ],
    "turns": 4,
    "actions": 13,
    "skills": [
      345,
      327
    ],
    "return": [
      93,
      35
    ],
    "fresh": [
      93,
      36
    ]
  },
  "verify": [
    {
      "engine": "game",
      "report": {
        "path": "build/e2e/game-025-suzhou-encounter-2026-12-14T06-58-45-434Z/report.json",
        "sha256": "1f089354cc2177c2f289ca415ef128106200d4dcc5e5777f66315b766ea6958b",
        "bytes": 267574
      },
      "frames": 1822,
      "steps": [
        42,
        1
      ],
      "pages": [
        26,
        5
      ],
      "witnesses": 59,
      "pairs": [
        "01",
        "00",
        "10",
        "20",
        "21",
        "01"
      ],
      "firstReturn": 1679,
      "turns": [
        1736,
        1760,
        1761,
        1766,
        1789,
        1801
      ],
      "hidden": [
        1782,
        1782
      ]
    },
    {
      "engine": "reforge",
      "report": {
        "path": "build/e2e/reforge-025-suzhou-encounter-2026-12-14T07-21-48-450Z/report.json",
        "sha256": "6da116c771ea534895e2bf12718423c3d523e3d9988f7ba4a1321af91eedd475",
        "bytes": 254310
      },
      "frames": 3360,
      "steps": [
        42,
        1
      ],
      "pages": [
        26,
        5
      ],
      "witnesses": 59,
      "pairs": [
        "00",
        "10",
        "20",
        "21",
        "01",
        "00"
      ],
      "firstReturn": 2710,
      "turns": [
        2963,
        3066,
        3072,
        3093,
        3224,
        3276
      ],
      "hidden": [
        3196,
        3196
      ],
      "entryClear": {
        "command": 8434,
        "request": 8435,
        "close": 8436
      }
    }
  ],
  "capture": [
    {
      "engine": "game",
      "report": {
        "path": "build/e2e/game-025-suzhou-encounter-capture-2026-12-14T07-01-32-171Z/report.json",
        "sha256": "c45a9d2e74297ed4185904e7a32f66dcbee8a9e6999ee3e966a45c33b6fd0731",
        "bytes": 311480
      },
      "frames": 2621,
      "steps": [
        42,
        1
      ],
      "pages": [
        26,
        5
      ],
      "witnesses": 59,
      "pairs": [
        "01",
        "00",
        "10",
        "20",
        "21",
        "01"
      ],
      "firstReturn": 2197,
      "turns": [
        2387,
        2467,
        2468,
        2483,
        2516,
        2553
      ],
      "hidden": [
        2499,
        2499
      ]
    },
    {
      "engine": "reforge",
      "report": {
        "path": "build/e2e/reforge-025-suzhou-encounter-capture-2026-12-14T07-23-22-557Z/report.json",
        "sha256": "fc864e633c239cf10b2ca31267a104276222a7f874b8a9042f4b6b1aa1f5c51d",
        "bytes": 308754
      },
      "frames": 7842,
      "steps": [
        42,
        1
      ],
      "pages": [
        26,
        5
      ],
      "witnesses": 59,
      "pairs": [
        "00",
        "10",
        "20",
        "21",
        "01",
        "00",
        "10"
      ],
      "firstReturn": 5248,
      "turns": [
        6439,
        6924,
        6930,
        7021,
        7219,
        7435
      ],
      "hidden": [
        7124,
        7124
      ],
      "entryClear": {
        "command": 16257,
        "request": 16258,
        "close": 16259
      }
    }
  ],
  "comparisons": [
    {
      "path": "build/e2e/025-suzhou-encounter-20261213/formal.json",
      "sha256": "7abe8d7e625146768446ad5da7aa7ffcbc92349d2ac68aa6795e36a64c09a68a",
      "bytes": 297485
    },
    {
      "path": "build/e2e/025-suzhou-encounter-20261213/recorded.json",
      "sha256": "03b40f33d36e1c106b2ab8ab912f59c1ebfd1405a86ea83e035ef524b4632577",
      "bytes": 297655
    }
  ],
  "battle": {
    "rng": 72,
    "effects": 230,
    "boss": 90,
    "players": 84,
    "sounds": 27
  },
  "entries": [
    {
      "entry": {
        "sceneId": "s021",
        "channel": "onEnter",
        "schemeId": "from-yuhang-ferry",
        "stageId": "initial"
      },
      "source": "024",
      "visit": 5,
      "runId": 2301,
      "firstOrder": 47340,
      "path": [
        "initial",
        "entry",
        "prepare",
        0
      ],
      "preview": "e2e024-s021-from-yuhang-ferry",
      "observed": "苏州首次进场，准备阶段先用透明角色帧，方老板朝右。核此次入场指令、预设和还权后由船主接手的时序。",
      "actorOrders": {
        "party": 47292,
        "e395": 47272,
        "e397": 47274,
        "e400": 47277,
        "e405": 47282,
        "e406": 47283
      }
    },
    {
      "entry": {
        "sceneId": "s021",
        "entityId": "e395",
        "channel": "auto",
        "schemeId": "default",
        "stageId": "initial"
      },
      "source": "024",
      "visit": 5,
      "runId": 2305,
      "firstOrder": 47758,
      "path": [
        "initial",
        0
      ],
      "preview": "e2e025-s021-e395-auto",
      "observed": "挥鞭、受击循环由自动方案持有，025 读档后续跑。换人后该实体隐藏。",
      "actorOrders": {
        "party": 47741,
        "e395": 47379,
        "e397": 47274,
        "e400": 47386,
        "e405": 47393,
        "e406": 47395
      }
    },
    {
      "entry": {
        "sceneId": "s021",
        "entityId": "e405",
        "channel": "auto",
        "schemeId": "default",
        "stageId": "routine"
      },
      "source": "024",
      "visit": 5,
      "runId": 2308,
      "firstOrder": 47759,
      "path": [
        "routine",
        0
      ],
      "preview": "ch1-preview-024-e406",
      "observed": "只核停泊后首个微移及被离岸方案替换。未完整执行停泊循环。",
      "actorOrders": {
        "party": 47741,
        "e395": 47379,
        "e397": 47274,
        "e400": 47386,
        "e405": 47393,
        "e406": 47395
      }
    },
    {
      "entry": {
        "sceneId": "s021",
        "entityId": "e406",
        "channel": "auto",
        "schemeId": "default",
        "stageId": "routine"
      },
      "source": "024",
      "visit": 5,
      "runId": 2311,
      "firstOrder": 47762,
      "path": [
        "routine",
        0
      ],
      "preview": "ch1-preview-024-e406",
      "observed": "方老板送客后转身并切换船只方案，随后持续离岸。",
      "actorOrders": {
        "party": 47741,
        "e395": 47379,
        "e397": 47274,
        "e400": 47386,
        "e405": 47393,
        "e406": 47395
      }
    },
    {
      "entry": {
        "sceneId": "s021",
        "entityId": "e405",
        "channel": "auto",
        "schemeId": "legacy-001",
        "stageId": "routine"
      },
      "source": "024",
      "visit": 5,
      "runId": 2314,
      "firstOrder": 48056,
      "path": [
        "routine",
        0
      ],
      "preview": "e2e025-s021-e405-auto",
      "observed": "按首次命令前的方老板已移一步、船身已微移的状态起播，核至退出视口。",
      "actorOrders": {
        "party": 48050,
        "e395": 48034,
        "e397": 47274,
        "e400": 47386,
        "e405": 48014,
        "e406": 48049
      }
    },
    {
      "entry": {
        "sceneId": "s021",
        "entityId": "e395",
        "channel": "trigger",
        "schemeId": "default",
        "stageId": "initial"
      },
      "source": "025",
      "visit": 4,
      "runId": 11,
      "firstOrder": 2716,
      "path": [
        "initial",
        0
      ],
      "preview": "e2e025-s021-e395-trigger",
      "observed": "沿路接近后触发，原地改换实体并交接。自动脚本的挥鞭相位取正式验证的当次实绘。",
      "actorOrders": {
        "party": 2714,
        "e395": 2605,
        "e397": 68,
        "e400": 2477,
        "e405": 2694,
        "e406": 2695
      }
    },
    {
      "entry": {
        "sceneId": "s021",
        "entityId": "e397",
        "channel": "trigger",
        "schemeId": "default",
        "stageId": "initial"
      },
      "source": "025",
      "visit": 4,
      "runId": 14,
      "firstOrder": 3311,
      "path": [
        "initial",
        0
      ],
      "preview": "e2e025-s021-e397-trigger",
      "observed": "替身朝向队伍后交涉。实打至胜利，前景按顺序安排转身、同步离场与还权。",
      "actorOrders": {
        "party": 3293,
        "e395": 3221,
        "e397": 3316,
        "e400": 2858,
        "e405": 3302,
        "e406": 3303
      }
    }
  ],
  "editor": {
    "report": {
      "path": "build/e2e/025-editor-saved-2026-12-14T07-25-11-107Z/report.json",
      "sha256": "7d6690bdb6045b1ce1497eb1f2aa5e4f0adf10d5cb1585b178cc9c6718d2a793",
      "bytes": 17336
    },
    "saved": {
      "sha256": "cbb7afb7949f7c2ed6f62cce9120d6f3d10ad001e15f0ecc1e752746f8950c4d",
      "byteLength": 474928,
      "changedFrom": "苏州城外 · 林月如挥鞭 校验副本",
      "restored": "苏州城外 · 林月如挥鞭"
    },
    "reopened": "cbb7afb7949f7c2ed6f62cce9120d6f3d10ad001e15f0ecc1e752746f8950c4d",
    "inputs": {
      "path": "build/e2e/025-suzhou-encounter-20261213/editor-cases.json",
      "sha256": "803822364c43433d1e2f4309263341ce002c1404117f7f6b20dab5d584c89ced",
      "bytes": 2373
    },
    "driver": {
      "path": "build/e2e/025-editor-save.mjs",
      "sha256": "8345a44e1ec21a601d19f936a1877e4f0ed1dd0bb4377ddc6f3d7ce4ce3aa361",
      "bytes": 16288
    },
    "runs": 7,
    "navigation": 14,
    "shots": 22
  },
  "controls": {
    "originalTouch": [
      {
        "path": "build/e2e/game-025-suzhou-encounter-2026-12-13T08-50-42-138Z/025-rejected-battle.json",
        "sha256": "3a856118caf7c40688a2a412e9de2aa82a9aad41e79e96a565b92c93b47e1a5f",
        "bytes": 417126
      },
      {
        "path": "build/e2e/reforge-025-suzhou-encounter-2026-12-13T08-49-06-714Z/025-rejected-battle.json",
        "sha256": "eb4bbcd90ec599d4effe72fb6ae0d526eb1ebd19de2e46249ca75b187d3cb8f8",
        "bytes": 4800
      }
    ],
    "oldBattle": {
      "path": "build/e2e/025-suzhou-encounter-20261213/pre-reforge.png",
      "sha256": "c54d4c6d89e9d0554074de9dbeefacee0069fe6b9c6bc1367c56c737c1fc3817",
      "bytes": 252864
    },
    "oldMotion": {
      "path": "build/e2e/025-suzhou-encounter-20261213/check2.json",
      "sha256": "59476b8c35ed47f5613768526eaaf184f6cf37070763c2d1639a32685bc9ede6",
      "bytes": 289980
    },
    "mutations": {
      "path": "build/e2e/025-suzhou-encounter-20261213/negative.mjs.json",
      "sha256": "8f01223751bc23b24ba21257ef5d8fb2dd7e21ad745a7526e482600e099d8ce1",
      "bytes": 1774
    },
    "driver": {
      "path": "build/e2e/025-suzhou-encounter-20261213/negative.mjs",
      "sha256": "93964ef8d102bec7231f88a43d5ee68773557b6330572b8f0a923d7e922fc0ae",
      "bytes": 2040
    },
    "rejected": 32
  },
  "split": {
    "receipt": {
      "path": "build/e2e/025-suzhou-encounter-20261213/025-suzhou-encounter-receipt.json",
      "sha256": "1a4ee1542c0e16b0d2aad83d8b9c7eb37310a614aa7e078b7c1e7f8715fc9ff2",
      "bytes": 393436
    },
    "video": {
      "path": "build/e2e/025-suzhou-encounter-20261213/025-suzhou-encounter.mp4",
      "sha256": "a161b00f16fc6f8c3a24334562c082229d8c690e51aa7425ba95031a751fda93",
      "bytes": 30594765
    },
    "duration": 131.24430000019072,
    "channels": {
      "left": "game",
      "right": "reforge"
    },
    "speed": 1,
    "bindings": [
      78,
      78
    ]
  }
}
```

## 限制与复核

复算入口、引擎固有队形差异、声音校验修正和分支范围见任务卡。此回执覆盖胜利路线，作者观感待验。单端重建用于提供本段的起点。旧章节验收和旧预览上下文各自保留。
