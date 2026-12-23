# 西厢房半人蛇妖与后山结伴 · 双端实跑回执

Status: recorded
Owner: Codex
Last reviewed: 2026-12-22
Template: evidence-receipt-v1 / 1.0.0

## 证据身份

[031 任务卡](../cards/E2E-031-1-suzhou-serpent.md)从 [030](E2E-030-1-suzhou-alarm-20261222.md) 冬梅报妖后前厅还权开始，至后山月如带队、逍遥跟随，二人可以行动。作者已验收 030。031 单列技术复核与观感验收。以下短路径相对仓库内的 `build/e2e/suzhou-031-20261222/`。

## 来源与输入

- 从 s034 [114,44] 朝下，经花园、西厢房及破墙后的房间进入后山。四段输入各 26、63、21、99 步，共 209 步。核固定按键、原生收键、每个移动提交与场景边界。由剧情接管的位移单列。终档独立读回后向左试走一格，分屏止于试走之前。
- Game 沿用已验收的 030 终档。原 030、029 两份 Reforge 输入分别因 s035、s037 的实际依赖变化被拒，见 `final-plan.json`。025–028 保留原件与暂停脚本，只重建 029、030。前驱的 16 项文件变化见 `turn-deltas.json`，其中四条新增正文只在 s037 使用，剔除这四行可逐字节核回原词典。没有修改旧档。重建后更新换键执行器，核两份前驱原始报告和新旧执行文件摘要，仍复算连续步、画面与读回。直接送审新录制须符合当前完整依赖。见 `source-check.log`。
- 没有采用旧录制的对白时间作为剧情判据。两端各自在原速录制中等到本页实际打完、可读时间达标且达到输入计划时间才发送确认。

## 断言与业务 oracle

- L_8766 起核鱼、三名侍女、月如转身、初次入队和进屋前后队形。前厅林忠在 030 还权后仍在自动离场，Game 终档记录第 10 步，重建的 Reforge 终档记录第 11 步。按原盘每步横 6、纵 3 像素及各自终档算续行位置与姿态，核遮挡和入画时机。
- 走到 s036 [77,6]，L_8852 原生进入第 25 队、战场 24。核六列像素的七次切换。L_41060 起核下栏逍遥、上栏月如同时保留下栏、清栏后蛇妖的三页。只确认三次。核 45 号音效一次、敌人脚点纵坐标 110、横坐标从 100 到 −95、离屏停留及自动旁白。没有玩家出招、速胜或奖励。Game 按 terminated 回到 L_8853，Reforge 按 enemyFled 继续。
- L_8857 起核破墙房首帧无残字、战斗曲停止、灯光渐变、冬梅讲述、众人转身及逍遥独行。四个带全角空格的姓名行按原文作正文，不额外生成说话人。核退场时对白随画面渐隐及后山首亮。L_9201 至 L_9276 后核 s039 [81,33] 朝上，夜色、82 号曲、队首月如、逍遥跟随、灵儿离队。读回核队伍首帧、落脚及再次站定。

## 结果

正式验证核 Game 1,302 帧、Reforge 4,406 帧。每端 42 页场景对白、3 页战斗对白和 89 个画面锚点，锚点落在 87 帧。按实跑记录，半人蛇妖离场横移分别用 384.1 和 380.9 毫秒。逍遥的体力与真气沿用各端 029 升级结果，Game 为 223、163，Reforge 为 222、167。本场双方都不扣血、不耗真气，经验和 2,196 文不变。

验证和录像分别做反例。Game 的 30 个场景、13 个对白和 15 个战斗与存档反例均被拒绝。Reforge 对应为 33、12、15。包含冻结鱼、错步、侍女早退、镜头落后、旧对白残留、双光标、头像错误、战斗转场次序、旁白错误等待、漏确认及多确认、错误结算和跟队足迹。按端撤销改动后复算原值。见 `g8`、`r9`、`gc1`、`rc1` 开头的 `.actors-controls`、`.gap-controls` 和 `.negative`。

原探针在解码后把一帧时间往后挪 65 毫秒，Reforge 录像中会让时间倒序，并把 115.6 毫秒缩成 50.6 毫秒，仍在目标 100 毫秒的原容差内。保留这次未命中的 `rc1.script-controls`。改从原始记录另核倒序在解码时被拒。在对白检查中分别删除整个空白段、把空白段缩短至 20 毫秒，四份原件均按对应原因拒绝。

独立录制核 Game 2,411 帧、Reforge 11,317 帧。两组比较均无待核差异和来源漂移。原速分屏解码 22,705 帧，时长 189.208 秒，左画面和左声道为 Game，右侧为 Reforge。未变速或移动中间剧情以逐页强制对齐。

每侧 45 个对白区间及 115 项成片检查均通过。双方均使用原声，声道与源录音零采样偏移，相关系数超过 0.996。第 47 号战斗曲在破墙房首帧前停止，房内无背景曲，后山开始播放第 82 号曲。三个近黑区间分别对应进入花园、进西厢房和去后山。两端载入时全黑停留长短有别，核淡出、淡入、首亮镜头与人物。破墙房首绘分别在 42.849、42.836 秒，月如点灯后向左迈步分别在 45.944、46.002 秒，位置均为 [1100,694]、左向第 4 帧。见 `gc1.film`、`rc1.film` 与 `media-check.json`。

Reforge 全套 5,467 项、编辑器引用检查 9 项、E2E 及脚本治理工具 1,143 项通过。类型、静态及作者工程检查通过。存档队形增加可选字段，保留旧档无此字段时的恢复路径。快速存档与菜单存档核完整跟随足迹。

## 编辑器与脚本进度

新增 9 个初态、11 个步骤的默认绑定。28 个样本含 10 个旧入口，均在编辑器实播、重置、切回和重开。核 295 行本景与 23 行跨房记录。侍女 e599 两次截图的 864 个差异像素均在左右分栏线，按边缘半像素混色、内侧源色和同布置 e598 两图复核。两项单通道反例均被拒绝。

031 核 12 个入口，6 条自动脚本从实际游标续行，只记已走区间。两处纯传送核首亮，4 个未激活入口未执行正文。编辑器按日景检视，s036 入场与 e602 的预设看不到同行月如，两项初态只记已保存。真实夜色、月如跟队与中途姿态查双端实绘。030 按作者确认追加 17 项验收。031 仍待作者观感验收。

临时排演及被拒原件经逐文件解压核对后移除 204 项，保留归档与恢复记录两份，净减 382,405,764 字节。按 `cleanup.json` 的恢复命令在空目录展开。验证、录像、前驱及正式编辑器原件仍在原路径。

```json
{
  "directory": "/Users/zhangxu/.codex/worktrees/e2e-011-016-closeout/type-pal/build/e2e/suzhou-031-20261222",
  "revision": "21f6e96ebd1ccd39fd093a80ea32f5cf3980ebe8",
  "predecessors": [
    {
      "path": "build/e2e/game-030-suzhou-alarm-2026-12-22T01-32-22-746Z/report.json",
      "sha256": "2efdcda8d3425e8e396681486bfb0edf3613e821ca74a01f04b07cc2f0bd7d5c"
    },
    {
      "path": "build/e2e/reforge-030-suzhou-alarm-2026-12-22T05-17-44-510Z/report.json",
      "sha256": "7311cc81953eb9e4eb728e7e0acf7d21fa166c2f1b3cb9d4c3090269a1b994bc"
    }
  ],
  "verify": [
    {
      "path": "build/e2e/suzhou-031-20261222/verify.json",
      "sha256": "0547a97770a1d26f9b97119fae5fa70eb4f67b06d4b4a2a08d6ac9a3e74badbd"
    },
    {
      "engine": "game",
      "report": {
        "path": "build/e2e/game-031-suzhou-serpent-2026-12-22T05-33-34-018Z/report.json",
        "sha256": "2f2e0643773ea2083d027ed0e752e15d4ac437219c74e7b38d3aca61078ad1f4"
      },
      "frames": 1302
    },
    {
      "engine": "reforge",
      "report": {
        "path": "build/e2e/reforge-031-suzhou-serpent-2026-12-22T05-26-44-860Z/report.json",
        "sha256": "b38fb2aec02f88a54a3a5983232d3599a8a7a410413ea715157b7580586f8f21"
      },
      "frames": 4406
    }
  ],
  "capture": [
    {
      "path": "build/e2e/suzhou-031-20261222/cap1-verdict.json",
      "sha256": "1aeaaa6c2c8f03108763c94a91f010703fb1519bb0d74c8869d123cb5c7ae59b"
    },
    {
      "engine": "game",
      "report": {
        "path": "build/e2e/game-031-suzhou-serpent-capture-2026-12-22T05-49-25-245Z/report.json",
        "sha256": "d2b6c3d525440e236a8b68726934be887d50be7bed817dd680af5fe6065b937f"
      },
      "frames": 2411
    },
    {
      "engine": "reforge",
      "report": {
        "path": "build/e2e/reforge-031-suzhou-serpent-capture-2026-12-22T05-53-04-268Z/report.json",
        "sha256": "915239f46e5a5cba219906d59dd2f4b2de0c601ecf421ad469bc9881cd622966"
      },
      "frames": 11317
    }
  ],
  "published": [
    {
      "path": "build/e2e/suzhou-031-20261222/031-suzhou-serpent.mp4",
      "sha256": "e0799e2fc5f3b9ae83a3155f758160e89ce0239a3f6065f01c0a6d9387c42904"
    },
    {
      "path": "build/e2e/suzhou-031-20261222/split.json",
      "sha256": "9b669cd9aeb6052f8c3d89a11a99b9e2723d572a66095d596befe21e1551d3dc"
    },
    {
      "path": "build/e2e/suzhou-031-20261222/media-check.json",
      "sha256": "b328ddce30864061c0a32fc89be859fd95f8830b180281b0360fbf851d0b3999"
    }
  ],
  "preview": {
    "reset": "e599 初次截图与重置图的左右分栏线各有一列混色差异。核 864 个边缘像素的半像素叠色公式、内侧重复源像素和同一布置 e598 两张截图。两项单色通道反例均拒绝，场景内容一致。",
    "scope": "031 实际首令核 12 个入口和 6 条续行。新增九个初始状态、十一个步骤的默认绑定。七次沿用旧步骤的调用手选后恢复原绑定。四个隐藏门控未运行正文。两处纯传送核首亮，无独立预设。",
    "limits": "编辑器按日景核实体，实际昼夜、镜头、跟队和自动脚本游标另查双端实绘与原存档。s036 入场和 e602 预设能还原领队和场景实体，当前编辑器不显示同行月如，初态只记已保存。六条续行按实际游标留证，手选预览从步骤开头播放。e633 首令处迈脚与交谈落地分记，预览无手势锁定。",
    "editor": {
      "report": {
        "path": "build/e2e/suzhou-031-20261222/preview/031-serpent-editor-saved-2026-12-22T05-38-32-972Z/report.json",
        "sha256": "01f2fc1c4e4695b49bad9f6d3fef594658150d9725fa78d8554d62a551e73cee",
        "byteLength": 1199128
      },
      "inputs": {
        "path": "build/e2e/suzhou-031-20261222/preview/editor-cases.json",
        "sha256": "8f18e275d817abb4b7adfb3ecf3774c7cc8b426d37defda886cb696f3a7e150e",
        "byteLength": 15465
      },
      "source": {
        "path": "projects/pal/editor/script-preview.json",
        "sha256": "da766a87f87272a1a41076d542c26fb60c8ae5d901ea9ff17d8b9a4b2a6c9ca9",
        "byteLength": 887655
      },
      "saved": "0724fb7281b181901399f7b89a3d189aaa38f6e6bde01af724ad33de9ceb0008",
      "reopened": "0724fb7281b181901399f7b89a3d189aaa38f6e6bde01af724ad33de9ceb0008",
      "steps": 28,
      "navigation": 56,
      "projections": 229,
      "remoteProjections": 30,
      "paired": 311,
      "inspected": 295,
      "remoteRows": 23,
      "shots": 84,
      "focus": 58,
      "spriteChecks": 106,
      "blits": 237,
      "hidden": 144,
      "playedSprites": 11,
      "occluded": 21,
      "controls": 20,
      "priorAxes": 123,
      "rechecked": 10,
      "details": [
        {
          "path": "build/e2e/suzhou-031-20261222/preview/calls.json",
          "sha256": "69d328a8e52cc1af0cbd6e389f09c597fcd4f571394707bf4edd7bc10748ba47"
        },
        {
          "path": "build/e2e/suzhou-031-20261222/preview/formal-validation.json",
          "sha256": "b5405a2e49a75b1774fa13ce489d738e8726e83a2f31eee489f460a09db59088"
        },
        {
          "path": "build/e2e/suzhou-031-20261222/preview/formal-prior.json",
          "sha256": "ea5a6c509b4eb8ed6b5e7965516f07a820bd88c428929128c7f07f0cde18a77b"
        },
        {
          "path": "build/e2e/suzhou-031-20261222/preview/formal-entries.json",
          "sha256": "091baea3ead5eb04ff0c565160b0d2246b1cb184fac2cdcb4b19e0b6a4fdb391"
        },
        {
          "path": "build/e2e/suzhou-031-20261222/preview/editor-audit.json",
          "sha256": "3868849de57f78f23698e29f925b48c9d117ef58640fcb395745d444896d6bea"
        },
        {
          "path": "build/e2e/suzhou-031-20261222/preview/editor-sprites.json",
          "sha256": "c578489936122fa21016e269e5944d495a636669d35e4b64f81784cdc79d4733"
        },
        {
          "path": "build/e2e/suzhou-031-20261222/preview/editor-live.json",
          "sha256": "fc8e9c3f61042c299d8e4888a9f0dab995492787b6570968ff4b86ce8ce72cd7"
        },
        {
          "path": "build/e2e/suzhou-031-20261222/preview/impact.json",
          "sha256": "fc03ab4bc0d924e014459d57eef284a45287114b1c56088bff3dbb5ee40050f3"
        },
        {
          "path": "build/e2e/suzhou-031-20261222/preview/portrait.json",
          "sha256": "e6069eec7ed4d5c6c3ce0b8cef614fa1600412862ad4351aad6a313835ba08e2"
        },
        {
          "path": "build/e2e/suzhou-031-20261222/preview/garden.json",
          "sha256": "eaaf6a06bf88ad1aa1c6075288761ef1d4f31f598d7a541ccbc0e48f3c391d0d"
        },
        {
          "path": "build/e2e/suzhou-031-20261222/preview/timing.json",
          "sha256": "bb0b38bb16f9e74ab9ae9e6b27127700f4ed7b817591ef953a616a471e7e6202"
        },
        {
          "path": "build/e2e/suzhou-031-20261222/preview/fresh.json",
          "sha256": "3308b424d9630ac19a83d4c1f253c71221351b329bd802f51597666d058f6097"
        },
        {
          "path": "build/e2e/suzhou-031-20261222/preview/turns.json",
          "sha256": "e86eed51e9e1ca14aed37455dc3b9ec62cc9da626cd7e3b22f92dd4d66e65224"
        },
        {
          "path": "build/e2e/suzhou-031-20261222/preview/producers.json",
          "sha256": "de307f28a84800020addc6e214622eab4cdc34ebf4809b84313eacf16c55eb2f"
        }
      ]
    },
    "previous": {
      "predecessor": [
        {
          "path": "build/e2e/game-030-suzhou-alarm-2026-12-22T01-32-22-746Z/report.json",
          "sha256": "2efdcda8d3425e8e396681486bfb0edf3613e821ca74a01f04b07cc2f0bd7d5c"
        },
        {
          "path": "build/e2e/reforge-030-suzhou-alarm-2026-12-22T05-17-44-510Z/report.json",
          "sha256": "7311cc81953eb9e4eb728e7e0acf7d21fa166c2f1b3cb9d4c3090269a1b994bc"
        }
      ],
      "source": {
        "path": "docs/tasks/evidence/E2E-030-1-suzhou-alarm-20261222.md",
        "sha256": "94b4f21d94d6d476b315a99c36d03bad61258f16a6c048a218ec847724594b12"
      },
      "accepted": 17,
      "scope": "030 四个未激活花园角色已改，复验受影响的十个旧入口。重算 030 双端原验证及录像的鱼和侍女巡游。025 至 030 各读回步骤未指定新站姿，复算 33 份原读回的 348 帧，判定一致。按原按键、提交坐标与世界时钟复核 35 份报告的 188 段共 5813 步，5625 对连续步含 287 次转向，均相邻一拍。仅指定的 029 和 030 重建前驱可在嵌套核验中复用旧执行器，另 33 份未放开摘要校验。028 至 030 旧原件未使用新增头像 24、90。重查 029 双端验证与录像的前厅、东厢时钟。029 三份擂台战原件均为胜利，不触发敌逃连续移动。四行新增正文仅 s037 使用。",
      "oldPending": {
        "locale": 39,
        "faces": 22
      }
    },
    "entries": [
      {
        "entry": {
          "sceneId": "s035",
          "channel": "onEnter",
          "schemeId": "default",
          "stageId": "initial"
        },
        "visit": 5,
        "runId": 15,
        "firstOrder": 4108,
        "path": [
          "initial",
          "entry",
          "prepare",
          0
        ],
        "game": {
          "label": "L_36203",
          "order": 1924,
          "visit": 4,
          "runId": 9
        },
        "preview": "e2e031-s035-alarm",
        "selection": "manual",
        "sample": "031-s035-v5-onEnter-initial",
        "inspected": 18,
        "player": [
          [
            96,
            1,
            0
          ],
          "left"
        ],
        "observed": "首令前逍遥在 [96,1] 朝左。月如和三名奔跑者已出现，池鱼承接前次游程。",
        "preserved": "e2e030-s035-garden-east"
      },
      {
        "entry": {
          "sceneId": "s035",
          "entityId": "e597",
          "channel": "auto",
          "schemeId": "default",
          "stageId": "initial"
        },
        "visit": 5,
        "runId": 42,
        "firstOrder": 4306,
        "path": [
          "initial",
          0
        ],
        "game": {
          "label": "L_9077",
          "order": 2102,
          "visit": 4,
          "runId": 17
        },
        "preview": "e2e031-s035-alarm",
        "selection": "default",
        "sample": "031-s035-v5-e597-initial",
        "inspected": 18,
        "player": [
          [
            96,
            1,
            0
          ],
          "left"
        ],
        "actor": [
          [
            89,
            9,
            0
          ],
          "down",
          2
        ],
        "observed": "从 [89,9] 朝下起步，按转角行至 [99,2] 朝右退场。",
        "end": [
          [
            99,
            2,
            0
          ],
          "right",
          0
        ]
      },
      {
        "entry": {
          "sceneId": "s035",
          "entityId": "e598",
          "channel": "auto",
          "schemeId": "default",
          "stageId": "initial"
        },
        "visit": 5,
        "runId": 44,
        "firstOrder": 4309,
        "path": [
          "initial",
          0
        ],
        "game": {
          "label": "L_9082",
          "order": 2107,
          "visit": 4,
          "runId": 18
        },
        "preview": "e2e031-s035-alarm",
        "selection": "default",
        "sample": "031-s035-v5-e598-initial",
        "inspected": 18,
        "player": [
          [
            96,
            1,
            0
          ],
          "left"
        ],
        "actor": [
          [
            93,
            3,
            0
          ],
          "right",
          2
        ],
        "observed": "从 [93,3] 朝右起步，向上转弯后至 [99,2] 朝右退场。",
        "end": [
          [
            99,
            2,
            0
          ],
          "right",
          0
        ]
      },
      {
        "entry": {
          "sceneId": "s035",
          "entityId": "e599",
          "channel": "auto",
          "schemeId": "default",
          "stageId": "initial"
        },
        "visit": 5,
        "runId": 46,
        "firstOrder": 4312,
        "path": [
          "initial",
          0
        ],
        "game": {
          "label": "L_9086",
          "order": 2112,
          "visit": 4,
          "runId": 19
        },
        "preview": "e2e031-s035-alarm",
        "selection": "default",
        "sample": "031-s035-v5-e599-initial",
        "inspected": 18,
        "player": [
          [
            96,
            1,
            0
          ],
          "left"
        ],
        "actor": [
          [
            92,
            -4,
            0
          ],
          "down",
          2
        ],
        "observed": "从 [92,-4] 朝下起步，行至 [99,0] 朝右退场。",
        "end": [
          [
            99,
            0,
            0
          ],
          "right",
          0
        ]
      },
      {
        "entry": {
          "sceneId": "s035",
          "entityId": "e596",
          "channel": "trigger",
          "schemeId": "default",
          "stageId": "initial"
        },
        "visit": 5,
        "runId": 48,
        "firstOrder": 9081,
        "path": [
          "initial",
          0
        ],
        "game": {
          "label": "L_8766",
          "order": 5663,
          "visit": 4,
          "runId": 20
        },
        "preview": "e2e031-s035-escort",
        "selection": "default",
        "sample": "031-s035-v5-e596-initial",
        "inspected": 18,
        "player": [
          [
            69,
            23,
            0
          ],
          "down"
        ],
        "actor": [
          [
            69,
            25,
            0
          ],
          "down",
          2
        ],
        "observed": "起初朝下，触发后朝上对话。核七页文字、两人移动、月如转为跟队成员并入西厢。",
        "stop": {
          "at": 9108,
          "lift": 1,
          "held": 9198,
          "stand": 0
        }
      },
      {
        "entry": {
          "sceneId": "s036",
          "channel": "onEnter",
          "schemeId": "legacy-001",
          "stageId": "initial"
        },
        "visit": 6,
        "runId": 56,
        "firstOrder": 13298,
        "path": [
          "initial",
          0
        ],
        "game": {
          "label": "L_36203",
          "order": 6459,
          "visit": 6,
          "runId": 22
        },
        "preview": "e2e031-s036-dark",
        "selection": "default",
        "sample": "031-s036-v6-onEnter-initial",
        "inspected": 11,
        "player": [
          [
            65,
            -3,
            0
          ],
          "down"
        ],
        "observed": "两人入场时月如在逍遥后方，蛇妖在原位。核夜色与镜头。"
      },
      {
        "entry": {
          "sceneId": "s036",
          "entityId": "e602",
          "channel": "trigger",
          "schemeId": "default",
          "stageId": "initial"
        },
        "visit": 6,
        "runId": 59,
        "firstOrder": 13896,
        "path": [
          "initial",
          0
        ],
        "game": {
          "label": "L_8840",
          "order": 7140,
          "visit": 6,
          "runId": 23
        },
        "preview": "e2e031-s036-serpent",
        "selection": "default",
        "sample": "031-s036-v6-e602-initial",
        "inspected": 41,
        "player": [
          [
            77,
            6,
            0
          ],
          "down"
        ],
        "actor": [
          [
            77,
            10,
            0
          ],
          "down",
          2
        ],
        "observed": "逍遥 [77,6] 朝下迈步，蛇妖 [77,10]。核前厅与花园退场、战内三页对白、蛇妖自行逃离和破墙后进房。",
        "crossScene": [
          "s034",
          "s035"
        ]
      },
      {
        "entry": {
          "sceneId": "s037",
          "channel": "onEnter",
          "schemeId": "legacy-002",
          "stageId": "initial"
        },
        "visit": 7,
        "runId": 62,
        "firstOrder": 14763,
        "path": [
          "initial",
          "entry",
          "prepare",
          0
        ],
        "game": {
          "label": "L_8857",
          "order": 7553,
          "visit": 8,
          "runId": 25
        },
        "preview": "e2e031-s037-breach",
        "selection": "default",
        "sample": "031-s037-v7-onEnter-initial",
        "inspected": 9,
        "player": [
          [
            65,
            -3,
            0
          ],
          "down"
        ],
        "observed": "预设记录首令传送前坐标。初亮逍遥在 [76,10]，月如在 [78,8]。核点灯、传话、林天南和随从入场、转向及逍遥退场。"
      },
      {
        "entry": {
          "sceneId": "s037",
          "entityId": "e613",
          "channel": "auto",
          "schemeId": "legacy-001",
          "stageId": "initial"
        },
        "visit": 7,
        "runId": 66,
        "firstOrder": 15240,
        "path": [
          "initial",
          0
        ],
        "game": {
          "label": "L_35650",
          "order": 7894,
          "visit": 8,
          "runId": 30
        },
        "preview": "e2e031-s037-lamp",
        "selection": "default",
        "sample": "031-s037-v7-e613-initial",
        "inspected": 9,
        "player": [
          [
            76,
            10,
            0
          ],
          "down"
        ],
        "actor": [
          [
            78,
            8,
            0
          ],
          "down",
          1
        ],
        "observed": "灯位 [78,8]，月如在 [78,9]，调用时保持点灯动作帧。"
      },
      {
        "entry": {
          "sceneId": "s039",
          "channel": "onEnter",
          "schemeId": "default",
          "stageId": "initial"
        },
        "visit": 8,
        "runId": 70,
        "firstOrder": 29345,
        "path": [
          "initial",
          "entry",
          "prepare",
          0
        ],
        "game": {
          "label": "L_9410",
          "order": 15196,
          "visit": 10,
          "runId": 34
        },
        "preview": "e2e031-s039-hill",
        "selection": "default",
        "sample": "031-s039-v8-onEnter-initial",
        "inspected": 3,
        "player": [
          [
            112,
            11,
            0
          ],
          "down"
        ],
        "observed": "揭幕前定位 [112,11]，首亮为夜景，月如在 [80,31] 朝左。"
      },
      {
        "entry": {
          "sceneId": "s039",
          "entityId": "e634",
          "channel": "auto",
          "schemeId": "default",
          "stageId": "initial"
        },
        "visit": 8,
        "runId": 74,
        "firstOrder": 29500,
        "path": [
          "initial",
          0
        ],
        "game": {
          "label": "L_38724",
          "order": 15334,
          "visit": 10,
          "runId": 35
        },
        "preview": "e2e031-s039-hill",
        "selection": "default",
        "sample": "031-s039-v8-e634-initial",
        "inspected": 3,
        "player": [
          [
            112,
            11,
            0
          ],
          "down"
        ],
        "actor": [
          [
            0,
            0,
            0
          ],
          "down",
          1
        ],
        "observed": "无角色图。核鸣声、等待与分支结构，实际声音序列分别核对。"
      },
      {
        "entry": {
          "sceneId": "s039",
          "entityId": "e633",
          "channel": "trigger",
          "schemeId": "default",
          "stageId": "initial"
        },
        "visit": 8,
        "runId": 76,
        "firstOrder": 32185,
        "path": [
          "initial",
          0
        ],
        "game": {
          "label": "L_9201",
          "order": 17265,
          "visit": 10,
          "runId": 36
        },
        "preview": "e2e031-s039-together",
        "selection": "default",
        "sample": "031-s039-v8-e633-initial",
        "inspected": 3,
        "player": [
          [
            81,
            33,
            0
          ],
          "up"
        ],
        "actor": [
          [
            80,
            31,
            0
          ],
          "left",
          2
        ],
        "observed": "月如原朝左，触发后朝下。核十五页对白和转身，月如领队在 [81,33]，逍遥跟在 [81,35]。",
        "stop": {
          "at": 32189,
          "lift": 8,
          "held": 32223,
          "stand": 6
        }
      }
    ],
    "resumes": [
      {
        "entry": {
          "sceneId": "s034",
          "entityId": "e575",
          "channel": "auto",
          "schemeId": "legacy-001",
          "stageId": "initial"
        },
        "visit": 4,
        "runId": 5,
        "firstOrder": 166,
        "path": [
          "initial",
          2
        ],
        "game": {
          "label": "L_9028",
          "order": 175,
          "visit": 2,
          "runId": 1
        },
        "preview": "e2e031-s034-hall",
        "selection": "manual",
        "sample": "031-s034-v4-e575-initial",
        "inspected": 12,
        "player": [
          [
            114,
            44,
            0
          ],
          "down"
        ],
        "actor": [
          [
            108.875,
            50,
            0
          ],
          "left",
          2
        ],
        "observed": "接续离厅动作，核入园前实际走过的部分。",
        "preserved": "e2e030-s034-gather",
        "resume": [
          {
            "index": 2
          }
        ],
        "action": "moveEntity",
        "actionOrder": 166,
        "ends": [
          [
            [
              97.625,
              50,
              0
            ],
            "left",
            2
          ],
          [
            [
              96.5,
              50,
              0
            ],
            "left",
            2
          ]
        ]
      },
      {
        "entry": {
          "sceneId": "s034",
          "entityId": "e577",
          "channel": "auto",
          "schemeId": "legacy-001",
          "stageId": "initial"
        },
        "visit": 4,
        "runId": 7,
        "firstOrder": 169,
        "path": [
          "initial",
          0
        ],
        "game": {
          "label": "L_35634",
          "order": 181,
          "visit": 2,
          "runId": 3
        },
        "preview": "e2e031-s034-hall",
        "selection": "manual",
        "sample": "031-s034-v4-e577-initial",
        "inspected": 12,
        "player": [
          [
            114,
            44,
            0
          ],
          "down"
        ],
        "actor": [
          [
            116,
            40,
            0
          ],
          "down",
          2
        ],
        "observed": "沿用前厅实际朝向和待机循环。",
        "preserved": "e2e030-s034-hall",
        "resume": [
          {
            "index": 0,
            "control": {
              "kind": "loop",
              "phase": "body"
            }
          },
          {
            "index": 1
          }
        ],
        "action": "wait",
        "actionOrder": 171,
        "ends": [
          [
            [
              116,
              40,
              0
            ],
            "down",
            2
          ],
          [
            [
              116,
              40,
              0
            ],
            "down",
            2
          ]
        ]
      },
      {
        "entry": {
          "sceneId": "s034",
          "entityId": "e578",
          "channel": "auto",
          "schemeId": "legacy-001",
          "stageId": "initial"
        },
        "visit": 4,
        "runId": 9,
        "firstOrder": 170,
        "path": [
          "initial",
          0
        ],
        "game": {
          "label": "L_35634",
          "order": 186,
          "visit": 2,
          "runId": 4
        },
        "preview": "e2e031-s034-hall",
        "selection": "manual",
        "sample": "031-s034-v4-e578-initial",
        "inspected": 12,
        "player": [
          [
            114,
            44,
            0
          ],
          "down"
        ],
        "actor": [
          [
            115,
            40,
            0
          ],
          "down",
          2
        ],
        "observed": "沿用前厅实际朝向和待机循环。",
        "preserved": "e2e030-s034-hall",
        "resume": [
          {
            "index": 0,
            "control": {
              "kind": "loop",
              "phase": "body"
            }
          },
          {
            "index": 1
          }
        ],
        "action": "wait",
        "actionOrder": 174,
        "ends": [
          [
            [
              115,
              40,
              0
            ],
            "down",
            2
          ],
          [
            [
              115,
              40,
              0
            ],
            "down",
            2
          ]
        ]
      },
      {
        "entry": {
          "sceneId": "s035",
          "entityId": "e583",
          "channel": "auto",
          "schemeId": "default",
          "stageId": "patrol"
        },
        "visit": 5,
        "runId": 28,
        "firstOrder": 4299,
        "path": [
          "patrol",
          0
        ],
        "game": {
          "label": "L_35752",
          "order": 2073,
          "visit": 4,
          "runId": 10
        },
        "preview": "e2e031-s035-alarm",
        "selection": "manual",
        "sample": "031-s035-v5-e583-patrol",
        "inspected": 18,
        "player": [
          [
            96,
            1,
            0
          ],
          "left"
        ],
        "actor": [
          [
            84,
            2.5,
            0
          ],
          "down",
          1
        ],
        "observed": "核原终档位置、待执行游标和本次入园游程。",
        "preserved": "e2e030-s035-garden-east",
        "resume": [
          {
            "index": 0,
            "control": {
              "kind": "loop",
              "phase": "body"
            }
          },
          {
            "index": 3
          }
        ],
        "action": "stepEntity",
        "actionOrder": 4319,
        "ends": [
          [
            [
              84,
              3,
              0
            ],
            "down",
            1
          ],
          [
            [
              82,
              1.5,
              0
            ],
            "up",
            1
          ]
        ]
      },
      {
        "entry": {
          "sceneId": "s035",
          "entityId": "e584",
          "channel": "auto",
          "schemeId": "default",
          "stageId": "patrol"
        },
        "visit": 5,
        "runId": 30,
        "firstOrder": 4300,
        "path": [
          "patrol",
          0
        ],
        "game": {
          "label": "L_35802",
          "order": 2079,
          "visit": 4,
          "runId": 11
        },
        "preview": "e2e031-s035-alarm",
        "selection": "manual",
        "sample": "031-s035-v5-e584-patrol",
        "inspected": 18,
        "player": [
          [
            96,
            1,
            0
          ],
          "left"
        ],
        "actor": [
          [
            86.75,
            0,
            0
          ],
          "right",
          1
        ],
        "observed": "核原终档位置、待执行游标和本次入园游程。",
        "preserved": "e2e030-s035-garden-east",
        "resume": [
          {
            "index": 0,
            "control": {
              "kind": "loop",
              "phase": "body"
            }
          },
          {
            "index": 8
          }
        ],
        "action": "stepEntity",
        "actionOrder": 4321,
        "ends": [
          [
            [
              85,
              -1,
              0
            ],
            "left",
            1
          ],
          [
            [
              85,
              -0.5,
              0
            ],
            "down",
            1
          ]
        ]
      },
      {
        "entry": {
          "sceneId": "s035",
          "entityId": "e585",
          "channel": "auto",
          "schemeId": "default",
          "stageId": "patrol"
        },
        "visit": 5,
        "runId": 32,
        "firstOrder": 4301,
        "path": [
          "patrol",
          0
        ],
        "game": {
          "label": "L_35842",
          "order": 2085,
          "visit": 4,
          "runId": 12
        },
        "preview": "e2e031-s035-alarm",
        "selection": "manual",
        "sample": "031-s035-v5-e585-patrol",
        "inspected": 18,
        "player": [
          [
            96,
            1,
            0
          ],
          "left"
        ],
        "actor": [
          [
            84,
            0.5,
            0
          ],
          "up",
          1
        ],
        "observed": "核原终档位置、待执行游标和本次入园游程。",
        "preserved": "e2e030-s035-garden-east",
        "resume": [
          {
            "index": 0,
            "control": {
              "kind": "loop",
              "phase": "body"
            }
          },
          {
            "index": 12,
            "control": {
              "kind": "loop",
              "phase": "body"
            }
          },
          {
            "index": 0
          }
        ],
        "action": "animEntity",
        "actionOrder": 4324,
        "ends": [
          [
            [
              82,
              0,
              0
            ],
            "left",
            1
          ],
          [
            [
              81,
              2,
              0
            ],
            "left",
            1
          ]
        ]
      }
    ],
    "transfers": [
      {
        "entry": {
          "sceneId": "s034",
          "entityId": "e571",
          "channel": "trigger",
          "schemeId": "default",
          "stageId": "initial"
        },
        "visit": 4,
        "runId": 11,
        "firstOrder": 3683,
        "tick": 34,
        "startOrder": 3682,
        "path": [
          "initial",
          0
        ],
        "first": "loadScene",
        "game": {
          "label": "L_7637",
          "order": 1837,
          "visit": 2,
          "runId": 8
        },
        "to": "s035",
        "departure": [
          93,
          49,
          0
        ],
        "arrival": {
          "scene": "s035",
          "game": 75,
          "reforge": 226,
          "point": [
            [
              1360,
              664
            ],
            "night",
            [
              [
                "party",
                2,
                [
                  1520,
                  776
                ],
                "left",
                3
              ]
            ]
          ]
        }
      },
      {
        "entry": {
          "sceneId": "s035",
          "entityId": "e589",
          "channel": "trigger",
          "schemeId": "default",
          "stageId": "initial"
        },
        "visit": 5,
        "runId": 51,
        "firstOrder": 12824,
        "tick": 158,
        "startOrder": 12823,
        "path": [
          "initial",
          0
        ],
        "first": "loadScene",
        "game": {
          "label": "L_7673",
          "order": 6372,
          "visit": 4,
          "runId": 21
        },
        "to": "s036",
        "departure": [
          69,
          39,
          0
        ],
        "arrival": {
          "scene": "s036",
          "game": 285,
          "reforge": 984,
          "point": [
            [
              928,
              384
            ],
            "night",
            [
              [
                "party-member-1",
                245,
                [
                  1104,
                  488
                ],
                "down",
                0
              ],
              [
                "party",
                2,
                [
                  1088,
                  496
                ],
                "down",
                0
              ]
            ]
          ]
        }
      }
    ],
    "prior": [
      {
        "entry": {
          "sceneId": "s032",
          "entityId": "e547",
          "channel": "auto",
          "schemeId": "default",
          "stageId": "initial"
        },
        "context": "028:v7:r81:o19052",
        "axes": [
          "review"
        ]
      },
      {
        "entry": {
          "sceneId": "s032",
          "entityId": "e552",
          "channel": "auto",
          "schemeId": "default",
          "stageId": "initial"
        },
        "context": "028:v7:r84:o19053",
        "axes": [
          "review",
          "optimization"
        ]
      },
      {
        "entry": {
          "sceneId": "s032",
          "entityId": "e553",
          "channel": "auto",
          "schemeId": "default",
          "stageId": "initial"
        },
        "context": "028:v7:r87:o19054",
        "axes": [
          "review",
          "optimization"
        ]
      },
      {
        "entry": {
          "sceneId": "s032",
          "entityId": "e554",
          "channel": "auto",
          "schemeId": "default",
          "stageId": "initial"
        },
        "context": "028:v7:r90:o19055",
        "axes": [
          "review",
          "optimization"
        ]
      },
      {
        "entry": {
          "sceneId": "s032",
          "entityId": "e555",
          "channel": "auto",
          "schemeId": "default",
          "stageId": "initial"
        },
        "context": "028:v7:r93:o19056",
        "axes": [
          "review",
          "optimization"
        ]
      },
      {
        "entry": {
          "sceneId": "s032",
          "entityId": "e556",
          "channel": "auto",
          "schemeId": "default",
          "stageId": "initial"
        },
        "context": "028:v7:r96:o19057",
        "axes": [
          "review",
          "optimization"
        ]
      },
      {
        "entry": {
          "sceneId": "s032",
          "entityId": "e557",
          "channel": "auto",
          "schemeId": "default",
          "stageId": "initial"
        },
        "context": "028:v7:r99:o19058",
        "axes": [
          "review",
          "optimization"
        ]
      },
      {
        "entry": {
          "sceneId": "s032",
          "entityId": "e558",
          "channel": "auto",
          "schemeId": "default",
          "stageId": "initial"
        },
        "context": "028:v7:r102:o19059",
        "axes": [
          "review",
          "optimization"
        ]
      },
      {
        "entry": {
          "sceneId": "s032",
          "entityId": "e560",
          "channel": "auto",
          "schemeId": "default",
          "stageId": "initial"
        },
        "context": "028:v7:r105:o19060",
        "axes": [
          "review",
          "optimization"
        ]
      },
      {
        "entry": {
          "sceneId": "s032",
          "entityId": "e561",
          "channel": "auto",
          "schemeId": "default",
          "stageId": "initial"
        },
        "context": "028:v7:r108:o19061",
        "axes": [
          "review",
          "optimization"
        ]
      },
      {
        "entry": {
          "sceneId": "s032",
          "entityId": "e562",
          "channel": "auto",
          "schemeId": "default",
          "stageId": "initial"
        },
        "context": "028:v7:r111:o19062",
        "axes": [
          "review",
          "optimization"
        ]
      },
      {
        "entry": {
          "sceneId": "s032",
          "entityId": "e563",
          "channel": "auto",
          "schemeId": "default",
          "stageId": "initial"
        },
        "context": "028:v7:r114:o19063",
        "axes": [
          "review",
          "optimization"
        ]
      },
      {
        "entry": {
          "sceneId": "s032",
          "entityId": "e564",
          "channel": "auto",
          "schemeId": "default",
          "stageId": "initial"
        },
        "context": "028:v7:r117:o19064",
        "axes": [
          "review",
          "optimization"
        ]
      },
      {
        "entry": {
          "sceneId": "s032",
          "entityId": "e565",
          "channel": "auto",
          "schemeId": "default",
          "stageId": "initial"
        },
        "context": "028:v7:r120:o19065",
        "axes": [
          "review",
          "optimization"
        ]
      },
      {
        "entry": {
          "sceneId": "s032",
          "entityId": "e567",
          "channel": "auto",
          "schemeId": "default",
          "stageId": "initial"
        },
        "context": "028:v7:r123:o19066",
        "axes": [
          "review",
          "optimization"
        ]
      },
      {
        "entry": {
          "sceneId": "s032",
          "entityId": "e568",
          "channel": "auto",
          "schemeId": "default",
          "stageId": "initial"
        },
        "context": "028:v7:r126:o19067",
        "axes": [
          "review",
          "optimization"
        ]
      },
      {
        "entry": {
          "sceneId": "s032",
          "channel": "onEnter",
          "schemeId": "default",
          "stageId": "initial"
        },
        "context": "028:v7:r128:o19088",
        "axes": [
          "review",
          "optimization"
        ]
      },
      {
        "entry": {
          "sceneId": "s023",
          "entityId": "e423",
          "channel": "trigger",
          "schemeId": "default",
          "stageId": "initial"
        },
        "context": "028:v6:r75:o18445",
        "axes": [
          "review",
          "optimization"
        ]
      },
      {
        "entry": {
          "sceneId": "s032",
          "entityId": "e550",
          "channel": "trigger",
          "schemeId": "default",
          "stageId": "initial"
        },
        "context": "029:v4:r50:o991",
        "axes": [
          "review",
          "optimization"
        ]
      },
      {
        "entry": {
          "sceneId": "s034",
          "channel": "onEnter",
          "schemeId": "default",
          "stageId": "initial"
        },
        "context": "029:v5:r55:o104896",
        "axes": [
          "review",
          "optimization"
        ]
      },
      {
        "entry": {
          "sceneId": "s038",
          "channel": "onEnter",
          "schemeId": "default",
          "stageId": "initial"
        },
        "context": "029:v6:r59:o132645",
        "axes": [
          "review",
          "optimization"
        ]
      },
      {
        "entry": {
          "sceneId": "s038",
          "entityId": "e624",
          "channel": "auto",
          "schemeId": "leave-room",
          "stageId": "initial"
        },
        "context": "029:v6:r63:o137797",
        "axes": [
          "review",
          "optimization"
        ]
      },
      {
        "entry": {
          "sceneId": "s032",
          "entityId": "e547",
          "channel": "auto",
          "schemeId": "default",
          "stageId": "initial"
        },
        "context": "029:v4:r18:o230",
        "axes": [
          "review"
        ]
      },
      {
        "entry": {
          "sceneId": "s032",
          "entityId": "e552",
          "channel": "auto",
          "schemeId": "default",
          "stageId": "initial"
        },
        "context": "029:v4:r20:o231",
        "axes": [
          "review"
        ]
      },
      {
        "entry": {
          "sceneId": "s032",
          "entityId": "e553",
          "channel": "auto",
          "schemeId": "default",
          "stageId": "initial"
        },
        "context": "029:v4:r22:o232",
        "axes": [
          "review"
        ]
      },
      {
        "entry": {
          "sceneId": "s032",
          "entityId": "e554",
          "channel": "auto",
          "schemeId": "default",
          "stageId": "initial"
        },
        "context": "029:v4:r24:o233",
        "axes": [
          "review"
        ]
      },
      {
        "entry": {
          "sceneId": "s032",
          "entityId": "e555",
          "channel": "auto",
          "schemeId": "default",
          "stageId": "initial"
        },
        "context": "029:v4:r26:o234",
        "axes": [
          "review"
        ]
      },
      {
        "entry": {
          "sceneId": "s032",
          "entityId": "e556",
          "channel": "auto",
          "schemeId": "default",
          "stageId": "initial"
        },
        "context": "029:v4:r28:o235",
        "axes": [
          "review"
        ]
      },
      {
        "entry": {
          "sceneId": "s032",
          "entityId": "e557",
          "channel": "auto",
          "schemeId": "default",
          "stageId": "initial"
        },
        "context": "029:v4:r30:o236",
        "axes": [
          "review"
        ]
      },
      {
        "entry": {
          "sceneId": "s032",
          "entityId": "e558",
          "channel": "auto",
          "schemeId": "default",
          "stageId": "initial"
        },
        "context": "029:v4:r32:o237",
        "axes": [
          "review"
        ]
      },
      {
        "entry": {
          "sceneId": "s032",
          "entityId": "e560",
          "channel": "auto",
          "schemeId": "default",
          "stageId": "initial"
        },
        "context": "029:v4:r34:o238",
        "axes": [
          "review"
        ]
      },
      {
        "entry": {
          "sceneId": "s032",
          "entityId": "e561",
          "channel": "auto",
          "schemeId": "default",
          "stageId": "initial"
        },
        "context": "029:v4:r36:o239",
        "axes": [
          "review"
        ]
      },
      {
        "entry": {
          "sceneId": "s032",
          "entityId": "e562",
          "channel": "auto",
          "schemeId": "default",
          "stageId": "initial"
        },
        "context": "029:v4:r38:o240",
        "axes": [
          "review"
        ]
      },
      {
        "entry": {
          "sceneId": "s032",
          "entityId": "e563",
          "channel": "auto",
          "schemeId": "default",
          "stageId": "initial"
        },
        "context": "029:v4:r40:o241",
        "axes": [
          "review"
        ]
      },
      {
        "entry": {
          "sceneId": "s032",
          "entityId": "e564",
          "channel": "auto",
          "schemeId": "default",
          "stageId": "initial"
        },
        "context": "029:v4:r42:o242",
        "axes": [
          "review"
        ]
      },
      {
        "entry": {
          "sceneId": "s032",
          "entityId": "e565",
          "channel": "auto",
          "schemeId": "default",
          "stageId": "initial"
        },
        "context": "029:v4:r44:o243",
        "axes": [
          "review"
        ]
      },
      {
        "entry": {
          "sceneId": "s032",
          "entityId": "e567",
          "channel": "auto",
          "schemeId": "default",
          "stageId": "initial"
        },
        "context": "029:v4:r46:o244",
        "axes": [
          "review"
        ]
      },
      {
        "entry": {
          "sceneId": "s032",
          "entityId": "e568",
          "channel": "auto",
          "schemeId": "default",
          "stageId": "initial"
        },
        "context": "029:v4:r48:o245",
        "axes": [
          "review"
        ]
      },
      {
        "entry": {
          "sceneId": "s035",
          "channel": "onEnter",
          "schemeId": "default",
          "stageId": "initial"
        },
        "context": "030:v5:r6:o1796",
        "axes": [
          "review",
          "optimization",
          "initialState"
        ],
        "accepted": true,
        "sample": "s035-v5-onEnter-initial",
        "preview": "e2e030-s035-garden-east",
        "sourceChange": "s035"
      },
      {
        "entry": {
          "sceneId": "s035",
          "entityId": "e583",
          "channel": "auto",
          "schemeId": "default",
          "stageId": "patrol"
        },
        "context": "030:v5:r10:o1996",
        "axes": [
          "review",
          "optimization",
          "initialState"
        ],
        "accepted": true,
        "sample": "s035-v5-e583-patrol",
        "preview": "e2e030-s035-garden-east",
        "sourceChange": "s035"
      },
      {
        "entry": {
          "sceneId": "s035",
          "entityId": "e584",
          "channel": "auto",
          "schemeId": "default",
          "stageId": "patrol"
        },
        "context": "030:v5:r13:o1997",
        "axes": [
          "review",
          "optimization",
          "initialState"
        ],
        "accepted": true,
        "sample": "s035-v5-e584-patrol",
        "preview": "e2e030-s035-garden-east",
        "sourceChange": "s035"
      },
      {
        "entry": {
          "sceneId": "s035",
          "entityId": "e585",
          "channel": "auto",
          "schemeId": "default",
          "stageId": "patrol"
        },
        "context": "030:v5:r16:o1998",
        "axes": [
          "review",
          "optimization",
          "initialState"
        ],
        "accepted": true,
        "sample": "s035-v5-e585-patrol",
        "preview": "e2e030-s035-garden-east",
        "sourceChange": "s035"
      },
      {
        "entry": {
          "sceneId": "s035",
          "entityId": "e591",
          "channel": "auto",
          "schemeId": "default",
          "stageId": "initial"
        },
        "context": "030:v5:r19:o1999",
        "axes": [
          "review",
          "optimization",
          "initialState"
        ],
        "accepted": true,
        "sample": "s035-v5-e591-initial",
        "preview": "e2e030-s035-garden-east",
        "sourceChange": "s035"
      },
      {
        "entry": {
          "sceneId": "s036",
          "channel": "onEnter",
          "schemeId": "default",
          "stageId": "initial"
        },
        "context": "030:v6:r43:o7341",
        "axes": [
          "review",
          "optimization"
        ],
        "accepted": true
      },
      {
        "entry": {
          "sceneId": "s036",
          "entityId": "e604",
          "channel": "auto",
          "schemeId": "default",
          "stageId": "initial"
        },
        "context": "030:v6:r47:o7518",
        "axes": [
          "review",
          "optimization"
        ],
        "accepted": true
      },
      {
        "entry": {
          "sceneId": "s036",
          "entityId": "e605",
          "channel": "auto",
          "schemeId": "default",
          "stageId": "initial"
        },
        "context": "030:v6:r50:o7519",
        "axes": [
          "review",
          "optimization"
        ],
        "accepted": true
      },
      {
        "entry": {
          "sceneId": "s036",
          "entityId": "e606",
          "channel": "auto",
          "schemeId": "default",
          "stageId": "initial"
        },
        "context": "030:v6:r53:o7520",
        "axes": [
          "review",
          "optimization"
        ],
        "accepted": true
      },
      {
        "entry": {
          "sceneId": "s036",
          "entityId": "e601",
          "channel": "trigger",
          "schemeId": "default",
          "stageId": "initial"
        },
        "context": "030:v6:r55:o9610",
        "axes": [
          "review",
          "optimization"
        ],
        "accepted": true
      },
      {
        "entry": {
          "sceneId": "s035",
          "channel": "onEnter",
          "schemeId": "default",
          "stageId": "initial"
        },
        "context": "030:v7:r62:o16040",
        "axes": [
          "review",
          "optimization",
          "initialState"
        ],
        "accepted": true,
        "sample": "s035-v7-onEnter-initial",
        "preview": "e2e030-s035-garden-west",
        "sourceChange": "s035"
      },
      {
        "entry": {
          "sceneId": "s035",
          "entityId": "e592",
          "channel": "auto",
          "schemeId": "default",
          "stageId": "initial"
        },
        "context": "030:v7:r83:o16247",
        "axes": [
          "review",
          "optimization",
          "initialState"
        ],
        "sample": "s035-v7-e592-initial",
        "preview": "e2e030-s035-garden-west",
        "sourceChange": "s035"
      },
      {
        "entry": {
          "sceneId": "s035",
          "entityId": "e593",
          "channel": "auto",
          "schemeId": "default",
          "stageId": "initial"
        },
        "context": "030:v7:r85:o16248",
        "axes": [
          "review",
          "optimization",
          "initialState"
        ],
        "sample": "s035-v7-e593-initial",
        "preview": "e2e030-s035-garden-west",
        "sourceChange": "s035"
      },
      {
        "entry": {
          "sceneId": "s035",
          "entityId": "e590",
          "channel": "trigger",
          "schemeId": "default",
          "stageId": "initial"
        },
        "context": "030:v7:r95:o22677",
        "axes": [
          "review",
          "optimization",
          "initialState"
        ],
        "accepted": true,
        "sample": "s035-v7-e590-initial",
        "preview": "e2e030-s035-flowers",
        "sourceChange": "s035"
      },
      {
        "entry": {
          "sceneId": "s035",
          "entityId": "e594",
          "channel": "trigger",
          "schemeId": "default",
          "stageId": "initial"
        },
        "context": "030:v7:r98:o34387",
        "axes": [
          "review",
          "optimization",
          "initialState"
        ],
        "accepted": true,
        "sample": "s035-v7-e594-initial",
        "preview": "e2e030-s035-message",
        "sourceChange": "s035"
      },
      {
        "entry": {
          "sceneId": "s034",
          "channel": "onEnter",
          "schemeId": "default",
          "stageId": "legacy-002"
        },
        "context": "030:v8:r105:o35708",
        "axes": [
          "review",
          "optimization"
        ],
        "accepted": true
      },
      {
        "entry": {
          "sceneId": "s034",
          "entityId": "e577",
          "channel": "auto",
          "schemeId": "legacy-001",
          "stageId": "initial"
        },
        "context": "030:v8:r109:o36028",
        "axes": [
          "review",
          "optimization"
        ]
      },
      {
        "entry": {
          "sceneId": "s034",
          "entityId": "e578",
          "channel": "auto",
          "schemeId": "legacy-001",
          "stageId": "initial"
        },
        "context": "030:v8:r112:o36029",
        "axes": [
          "review",
          "optimization"
        ]
      },
      {
        "entry": {
          "sceneId": "s034",
          "entityId": "e573",
          "channel": "trigger",
          "schemeId": "legacy-001",
          "stageId": "initial"
        },
        "context": "030:v8:r114:o38508",
        "axes": [
          "review",
          "optimization"
        ],
        "accepted": true
      },
      {
        "entry": {
          "sceneId": "s034",
          "entityId": "e575",
          "channel": "auto",
          "schemeId": "legacy-001",
          "stageId": "initial"
        },
        "context": "030:v8:r120:o49732",
        "axes": [
          "review",
          "optimization"
        ],
        "accepted": true
      },
      {
        "entry": {
          "sceneId": "s034",
          "entityId": "e581",
          "channel": "auto",
          "schemeId": "stand-aside",
          "stageId": "initial"
        },
        "context": "030:v8:r123:o49755",
        "axes": [
          "review",
          "optimization"
        ],
        "accepted": true
      },
      {
        "entry": {
          "sceneId": "s038",
          "entityId": "e621",
          "channel": "trigger",
          "schemeId": "default",
          "stageId": "initial"
        },
        "context": "030:v4:r2:o1449",
        "axes": [
          "review",
          "optimization"
        ]
      },
      {
        "entry": {
          "sceneId": "s035",
          "entityId": "e589",
          "channel": "trigger",
          "schemeId": "default",
          "stageId": "initial"
        },
        "context": "030:v5:r39:o7113",
        "axes": [
          "review",
          "optimization"
        ],
        "sourceChange": "s035"
      },
      {
        "entry": {
          "sceneId": "s036",
          "entityId": "e600",
          "channel": "trigger",
          "schemeId": "default",
          "stageId": "initial"
        },
        "context": "030:v6:r58:o15841",
        "axes": [
          "review",
          "optimization"
        ]
      },
      {
        "entry": {
          "sceneId": "s035",
          "entityId": "e582",
          "channel": "trigger",
          "schemeId": "default",
          "stageId": "initial"
        },
        "context": "030:v7:r101:o35459",
        "axes": [
          "review",
          "optimization"
        ],
        "sourceChange": "s035"
      },
      {
        "entry": {
          "sceneId": "s035",
          "entityId": "e583",
          "channel": "auto",
          "schemeId": "default",
          "stageId": "patrol"
        },
        "context": "030:v7:r75:o16243",
        "axes": [
          "review"
        ],
        "sourceChange": "s035"
      },
      {
        "entry": {
          "sceneId": "s035",
          "entityId": "e584",
          "channel": "auto",
          "schemeId": "default",
          "stageId": "patrol"
        },
        "context": "030:v7:r77:o16244",
        "axes": [
          "review"
        ],
        "sourceChange": "s035"
      },
      {
        "entry": {
          "sceneId": "s035",
          "entityId": "e585",
          "channel": "auto",
          "schemeId": "default",
          "stageId": "patrol"
        },
        "context": "030:v7:r79:o16245",
        "axes": [
          "review"
        ],
        "sourceChange": "s035"
      },
      {
        "entry": {
          "sceneId": "s035",
          "entityId": "e591",
          "channel": "auto",
          "schemeId": "default",
          "stageId": "initial"
        },
        "context": "030:v7:r81:o16246",
        "axes": [
          "review"
        ],
        "sourceChange": "s035"
      }
    ],
    "gated": [
      {
        "entity": "e591",
        "visit": 5,
        "runId": 34,
        "order": 4302,
        "gates": [
          4315,
          13015
        ]
      },
      {
        "entity": "e592",
        "visit": 5,
        "runId": 36,
        "order": 4303,
        "gates": [
          4316,
          13017
        ]
      },
      {
        "entity": "e593",
        "visit": 5,
        "runId": 38,
        "order": 4304,
        "gates": [
          4317,
          13019
        ]
      },
      {
        "entity": "e595",
        "visit": 5,
        "runId": 40,
        "order": 4305,
        "gates": [
          4318,
          13021
        ]
      }
    ],
    "source": [
      {
        "trace": {
          "path": "build/e2e/game-031-suzhou-serpent-2026-12-22T05-33-34-018Z/031-trace.json",
          "sha256": "19194eb0d5e287996b1de13b7e7d03da3ea3c286bf4c330d59a1b7a502a13ddc"
        },
        "report": {
          "path": "build/e2e/game-031-suzhou-serpent-2026-12-22T05-33-34-018Z/report.json",
          "sha256": "2f2e0643773ea2083d027ed0e752e15d4ac437219c74e7b38d3aca61078ad1f4"
        },
        "presentation": {
          "path": "build/e2e/game-031-suzhou-serpent-2026-12-22T05-33-34-018Z/031-presentation.json",
          "sha256": "8b65651d625641f33dc79c69f9e96228451514e5760e25a8fd9e5f277da69051"
        }
      },
      {
        "trace": {
          "path": "build/e2e/reforge-031-suzhou-serpent-2026-12-22T05-26-44-860Z/031-trace.json",
          "sha256": "3797a828b53438ad9d738ee3f8ad3db7d1175754a2513b74b637c715105ec21f"
        },
        "report": {
          "path": "build/e2e/reforge-031-suzhou-serpent-2026-12-22T05-26-44-860Z/report.json",
          "sha256": "b38fb2aec02f88a54a3a5983232d3599a8a7a410413ea715157b7580586f8f21"
        },
        "presentation": {
          "path": "build/e2e/reforge-031-suzhou-serpent-2026-12-22T05-26-44-860Z/031-presentation.json",
          "sha256": "d82ea581683cdade3ca66c8952611be49782e8e95b4108a962a229382456dd42"
        }
      }
    ]
  },
  "checks": [
    [
      "cleanup.json",
      "4f6317d86d9c882bbe26b8dbda6e9c762c9a0b9ff52bfc1f58b04353ed9997f6"
    ],
    [
      "029-first-audit.log",
      "4c9c502d6b972bd99e1c0d58e1ee4f3cc2b54d9a20cf495a3979ed1a96f47005"
    ],
    [
      "source-check.log",
      "a2db9a5596d88471d39eb688cb90fd5664644b9a9cf934ee5e0a04722a42edab"
    ],
    [
      "final-plan.json",
      "f392a396b639f1a2979f15e39c4f80a21596167ce0fc0e06c1fb9f3c32293c05"
    ],
    [
      "turn-deltas.json",
      "4e46f23620ea4a7101856a408fc69e261b624211651823e6972b02dc856f9975"
    ],
    [
      "preview/turns.json",
      "e86eed51e9e1ca14aed37455dc3b9ec62cc9da626cd7e3b22f92dd4d66e65224"
    ],
    [
      "preview/receipt-part.json",
      "6bcf597a9ee15cace9ac603c05cfe6e3986c9e06204f7f19d317f6605f048294"
    ],
    [
      "editor-ref.log",
      "0e294b1d1c7afdb10fbcaf67753da89801192fbd7aba2330ac641c1c886e32e3"
    ],
    [
      "tools.log",
      "77b639fb2274efe8db0948ba76f26ae6706a122315d5de61b3947d8ea34ba7b5"
    ],
    [
      "g8.negative",
      "e4ca9b8d768fad34b41df35517e8028a73f1e015181fef8b5f7646169ec3f7e6"
    ],
    [
      "g8.actors-controls",
      "af5b4883a81e0a2628db1037bc8dc35a6f65f0205c76205efcc41684f0aa9966"
    ],
    [
      "g8.gap-controls",
      "8e3d7352136550dc691e8b4c37bd9a7e7532967e8abc7556629eea0e59c108dd"
    ],
    [
      "r9.negative",
      "a76f661676bf64ce1fed159d28b465c3649087996d8890ec2c725895b7758919"
    ],
    [
      "r9.actors-controls",
      "f24783945d4ae9b1da5cd7a9ba0b2435f0cf19f4dedbaec6b1900ec8e814d811"
    ],
    [
      "r9.gap-controls",
      "e752621e71996b50ca22c35e362fd0cfb42b7b4f1ee24e65481f8c5825836224"
    ],
    [
      "gc1.negative",
      "57d484aec0641a19fb0bfbd9c4639be5adb3ae745e734e247fcf3080d002678c"
    ],
    [
      "gc1.actors-controls",
      "efa7821dfa867e1af75bde3338aad576066fc5b12fffa18dbe7a0ccfbfe4c9d0"
    ],
    [
      "gc1.gap-controls",
      "51fa696156ce56a3c65fd6609f58af4050f8c123ad27c964f03bf94497940516"
    ],
    [
      "rc1.negative",
      "41f8517e2fa5f57f57a734a13b9a5c295d84d0ba765a193ccb285537beea8df4"
    ],
    [
      "rc1.actors-controls",
      "9ea5c606c400b3f330fbab3fef2cb8184cc8b5be7ebd5b9e28c8d150f5c18f93"
    ],
    [
      "rc1.gap-controls",
      "1f1769203399315c9996448fba30df20df0a1b7ff7ae652835b88d20138b870d"
    ],
    [
      "gc1.film",
      "77ee0781b6732696d94f13ebfc07cce9ea7b706345aad5c0dc2e0844f636d094"
    ],
    [
      "rc1.film",
      "1d02528e0aa206a1593aba36a988760a1b9f1fcefc2e176c6ae5def9ae68b80c"
    ],
    [
      "gc1.cadence",
      "813cd74166fcc6e1ccdf8470b9835c1a526a8755a14ca5eb80eb216dd41c8edb"
    ],
    [
      "rc1.cadence",
      "6f6da2d05a544d44e128f8a0514acd359ab53db2e8b834d523974607e12fab52"
    ],
    [
      "rc1.script-controls",
      "fc93660723fb478564bb2cf422a0ba3cc9d834033fa2ce58b2f73e8d15fe0bd2"
    ],
    [
      "script/gap-controls.mjs",
      "3d008f40223dbb78a9cb6d61d507d4b59c83c181a2a9182f8c508a499874e86e"
    ],
    [
      "rf-tests.log",
      "9cb59056ba26d84af3b68107f3baf9643793e7b17b2d8206d288992ef69d843f"
    ],
    [
      "types.log",
      "8b771f627be420f30a05a643456d9c35e0c0a8cb6caeff0731d2231dd7bb2d9d"
    ],
    [
      "lint.log",
      "fae680a7219214a841e201fc75d9820c1ceb841faeb98bfed259dcb88fa115a4"
    ],
    [
      "content.log",
      "6103eb36e9a26f2047e705aae2a69fd8009f08ed856dd055759d30ef54236836"
    ],
    [
      "actors/guest/game-good.check",
      "dadc3f11f9fa4c79b9c56d9889b6c25c4441a955643de0284895bc22db3e0e27"
    ],
    [
      "actors/guest/reforge-good.check",
      "aad382a56419cf5c3ce841124abff58b57e921bff698fd003f7da32cf3fdc124"
    ],
    [
      "actors/guest/game-capture.check",
      "abc1dec477aa4ada1892443364fef0ba8facdf48f34d1a97b70b539b75177fb8"
    ],
    [
      "actors/guest/reforge-capture.check",
      "22e8d7aae27ac1840f891b515a30b3a2767f283f687981803cd05eed5ae98e45"
    ],
    [
      "actors/guest/t4.check",
      "ef1378f32ab73a16042f85280f82ab2c0cf15ad93309dcd0ff7d0f5d7874d9c5"
    ]
  ]
}
```

## 限制与复核

- 只走本段必经分支。回厅复谈、离开后山及隐龙窟另验。逐帧核各自实绘、运行态、轨迹与原盘，跨端按动作、语句和转场比对。两端刷新率、巡游和鸟鸣触发时机各自独立，分屏同秒可能相差数帧。
- 029 的两处房间按实际刷新时钟核动作，另查每帧提交、像素延迟及等待首次到期，仍以 50 毫秒为上限。原始读回耗时 354 毫秒的拒绝见 `029-first-audit.log`。两房的旧双端验证与录像以及重建原件复核见 `actors/guest/*.check`。
- 后山换键曾跨一拍。执行器按已提交位置提前派发有序的松键与下一次按键，保留原生事件和逐拍核验。迟到的回复不得重复换向。仍拒收机器繁忙时出现的停步或多走。只采用通过全程检查的独立运行。历史逐步复核见 `preview/turns.json`。


在同一工作区以原件复算。两份验证输入由各端路径文件定位，独立录像另存。

```sh
F=build/e2e/suzhou-031-20261222
node --experimental-strip-types scripts/e2e/recompare-recording.mjs 031 "$(cat "$F/game-good")" "$(cat "$F/reforge-good")" "$F/review-verify.json"
node --experimental-strip-types scripts/e2e/recompare-recording.mjs 031 "$(cat "$F/game-capture")" "$(cat "$F/reforge-capture")" "$F/review-capture.json"
```
