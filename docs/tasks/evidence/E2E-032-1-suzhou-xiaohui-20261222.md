# 张老头托付与进入隐龙窟 · 双端实跑回执

Status: recorded
Owner: Codex
Last reviewed: 2026-12-22
Template: evidence-receipt-v1 / 1.0.0

## 证据身份

[032 任务卡](../cards/E2E-032-1-suzhou-xiaohui.md)沿用作者已验收的 [031](E2E-031-1-suzhou-serpent-20261222.md) 后山终档。张家三次交谈并入主线，终点为隐龙窟内首次还权。以下本地文件均在 `build/e2e/suzhou-032-20261222/`。本页记录技术复核，观感验收单列在卡面。

## 来源与输入

- Game、Reforge 分别载入各自的 031 正式验证终档。原件由上段双端裁定固定。Reforge 本轮只改动此前未到的 s042、s043、s044，核对 144 个自动续点的归属、步骤、调用栈和余时。切换程序摘要后继续原有动作，无须重打前段。见 `final-plan.json` 及本轮验证的实际读档记录。
- 从 s039 [81,33] 朝上出发，经 e632 至洞外，e688 到张家。依次走 82、42、6 步，面对张老头。两次主动交谈只在还权后发键。向下 8 步经 e697 回洞外，绕至下方再走向西边洞口，共 163 步。第一次排演两端均在 [106,65] 被 e691 拦住；正式路径完整保留追击、地形和触碰，未触发战斗。
- 共 301 步、18 次对白相关按键，其中 16 次确认、2 次主动交谈。Game 用空格，Reforge 用回车。片尾存档后另开会话读回，向左走一步到 [173,60] 并等两人站定。试走不写回交接档。

## 断言与业务 oracle

- 张老头 e696 在 L_9277、L_9293、L_9313 依次交谈 3、4、1 页。原盘正文写“晓慧”。首遇将触发方式改为两格内主动交谈。保留 L_9307 的连续发言，核另四次清屏留白。洞口 e687 八页对白中，L_9151 叠加上下对话，七次清屏按原盘逐拍核对。每页核姓名与正文、说话人、头像、位置、打字、光标、保留与清除，核对两个转身点和实际按键。
- 逐幅检查离场与初亮的队形、脚步、镜头、遮挡、昼夜、音乐及在场精灵。进屋为日，出屋为夜。洞口山壁完全挡住月如，按提交的精灵帧和上层瓦片检查转身。换景后首亮应是逍遥带头、月如跟随，音乐 82 换 78。入洞页动画 e715–722 起于第 0 帧，实景可见 e715、e716、e719，另核三类图元的 100 毫秒边界和回绕。其余场景沿用原相位。
- 鸟鸣 e634、e695 都源于 L_38724。复查两个独立游标、第二次到洞外的剩余等待、请求和实际播放。按原生计时核每次随机应答，仍在播放的同一音效不会重叠起播。e689–694 逐拍按追击距离、速度、方向和位置复算。零轴平局按 Game 的随机分支与 Reforge 的确定方向分别核算。角色左右脚由起始步相、静止拍和每个移动拍推导。
- 交接存档相同剧情事实分别落到原生字段。Game 保留 e696 模式 2、续点 9313 与 e687 续点 9176。Reforge 保留两格交互、`legacy-003` 与 `after-checkpoint`。核两人顺序、跟随足迹、灵儿离队、钱数 2196、背包和角色数值。验证只到入洞，未把后续见晓慧、与小玉交谈或回访算作实测。

## 结果

正式验证取 g5、r5，两端分别核 762、2,704 幅。另录 gc2、rc3，分别核 1,138、5,237 幅。每份原件均核 16 页、38 个画面锚点。两次比较均通过，无未裁定差异或来源漂移。重新从原始日志生成的验证裁定与原件逐字节一致。以这四份原件和下列摘要为准，保留早期取证的身份与被拒原因。

- 排演中 Reforge 曾在入洞亮屏后才换领队，洞内环境动画又比首帧提前一拍。将落点、队序、昼夜、音乐落在亮屏前，按 L_35627 校正八条环境动画起点。恢复张老头与洞口的清屏节拍，以及 e695 与后山共用的鸟鸣序列。修正比较器对鸟鸣续点的程序摘要和快照归属检查，见 `actors/wait-before.log` 与 `actors/wait-after.log`。
- g4 和 gc1 的存档事件、rc1 和 rc2 的录像终点曾沿用上个对白场景 s042。比较器现同时核实场景、坐标、控制权以及存档或录像终点。四份旧错标均拒绝，见 `stale.log`、`script/label-guards.log`。
- rc1、rc2 清屏到渐暗分别为 159.3、160.0 毫秒，超出原有 100 毫秒上下严格小于 50 毫秒的容差。计时器实际等待 100 毫秒，随后加载资源耗时 63.5、60.4 毫秒。前景对白的直线切场路径现可提前读取目标场景画面资源，正式切场仍需加载成功。复验和录像分别为 141.9、108.5 毫秒，录像加载耗时降至 13.2 毫秒。保留预读失败和选择分支反例。另一个符合静态条件的 s158 至 s161 未做剧情实跑。
- 两组原件各自做反例。每份 Game 拒绝 22 个场景与声音反例、18 个对白反例、12 个行走与存档反例。每份 Reforge 对应为 25、19、12。包括精灵丢失、同脚连走、山壁遮挡、错误姓名和标点、双光标、黑底对白、未清屏、重复初遇、丢失末次提醒、提前发奖等。撤销改动后恢复原结果。

分屏原速 88.175 秒，1280 × 400，解码 10,581 帧。左右画面及声道依次为 Game 和 Reforge。逐侧校核 16 个对白区间和 51 项画面与声道检查。与原声对应的最佳偏移均为 0 个采样，相关系数分别为 0.99584 和 0.98678。四段近黑画面均对应转场，另抽看 24 个时点。两端加载时长与刷新相位有别，保留原始时间轴。

Reforge 全套 5,480 项、编辑器工程引用 9 项、相关 E2E 和脚本治理工具 174 项通过。全仓类型检查、静态检查和作者工程检查通过。内容快照先因八处动画相位修正失败，保留原有基线，逐项核定变化后复验。正式预设落盘后再验作者工程。

## 编辑器与脚本进度

新建 7 个状态和 15 个默认绑定，纯传送只核入口、目标与首亮。21 例含 031 的 3 个受影响入口，保存、切换重开、重置共核 42 次。正式核验中洞口首句月如的原始帧从 4 变成 5，仅改预设 1 字节，再实开洞口与张老头末段两例复核 4 次。每端核 8 页洞口遮挡，验证与录像共 32 次。共比对 297 对状态并拒绝 24 项反例。编辑器只显示领队，跟随、昼夜、实际续点和镜头由双端实绘补核。离屏待机只确认启动与首令。

复算 030、031 原验证与录像的 56 段行走、1,972 步，另核 028 至 032 共 26 份报告的终点适用项。沿用 031 已验收结论。以本回执下列入口为索引回写[脚本进度](../../testing/e2e/cross-stage/script-progress.md)，032 观感等待作者确认。预览派生草稿与临时截图删 16 份，留 1 份身份记录 `preview/discard.log`，净减 2,994,120 字节。

临时排演及被拒原件经逐文件解压核对后移除 120 项，保留归档与恢复记录两份，净减 231,127,553 字节。按 `cleanup.json` 的恢复命令在空目录展开。验证、录像、前驱及正式编辑器原件仍在原路径。

```json
{
  "directory": "build/e2e/suzhou-032-20261222",
  "revision": "21f6e96ebd1ccd39fd093a80ea32f5cf3980ebe8",
  "predecessors": [
    {
      "path": "build/e2e/game-031-suzhou-serpent-2026-12-22T05-33-34-018Z/report.json",
      "sha256": "2f2e0643773ea2083d027ed0e752e15d4ac437219c74e7b38d3aca61078ad1f4"
    },
    {
      "path": "build/e2e/reforge-031-suzhou-serpent-2026-12-22T05-26-44-860Z/report.json",
      "sha256": "b38fb2aec02f88a54a3a5983232d3599a8a7a410413ea715157b7580586f8f21"
    }
  ],
  "verify": [
    {
      "path": "build/e2e/suzhou-032-20261222/verify.json",
      "sha256": "78c4e681b22c0f443633c73a54246c555664093e1595daec104ae40ce186b7c3"
    },
    {
      "engine": "game",
      "report": {
        "path": "build/e2e/game-032-suzhou-xiaohui-2026-12-22T07-22-06-483Z/report.json",
        "sha256": "d1fe5ee74e4f3adc9b533f62be7ec2f279c6211e7dcc7ba5bbae0f3c09a362a6"
      },
      "frames": 762
    },
    {
      "engine": "reforge",
      "report": {
        "path": "build/e2e/reforge-032-suzhou-xiaohui-2026-12-22T07-22-06-530Z/report.json",
        "sha256": "4965d385b57b6e78127378647b3e356fb6c4c5ce844fad9336af4e4e84fe95a7"
      },
      "frames": 2704
    }
  ],
  "capture": [
    {
      "path": "build/e2e/suzhou-032-20261222/cap3-verdict.json",
      "sha256": "1d8f41e85267d78d9e4caf21154df1066647bb604270f4e29f9b261c7ec81d47"
    },
    {
      "engine": "game",
      "report": {
        "path": "build/e2e/game-032-suzhou-xiaohui-capture-2026-12-22T07-25-33-514Z/report.json",
        "sha256": "9ad276a62befb978164e9d12c11d2a449cdfab516166d4dbdc4a718ea6f06155"
      },
      "frames": 1138
    },
    {
      "engine": "reforge",
      "report": {
        "path": "build/e2e/reforge-032-suzhou-xiaohui-capture-2026-12-22T07-23-36-665Z/report.json",
        "sha256": "81692f8d8eb4baf4a7c84c04089f6b7a12375b17e45d3917256d4c6d0917ca45"
      },
      "frames": 5237
    }
  ],
  "published": [
    {
      "path": "build/e2e/suzhou-032-20261222/032-suzhou-xiaohui.mp4",
      "sha256": "b72dcb41b5eea71b4eb1a74d2d80677b1317975dbbc0962794c7d3ed1b0bb786"
    },
    {
      "path": "build/e2e/suzhou-032-20261222/split.json",
      "sha256": "0b557df6aa0072e9bbf5b4664d8ddfa7f012fefe772b0beeaf4b03deeaad9102"
    },
    {
      "path": "build/e2e/suzhou-032-20261222/media-check.json",
      "sha256": "81cd92206f54b98c7e20cec9cb1b06e23b0a9a6f1b5fa67401cd27679161bd60"
    }
  ],
  "preview": {
    "scope": "032 实际入口 16 个，另 2 次自动续行，3 个纯传送核出发点、目标和首亮，不建状态。7 个新状态对应 15 个默认绑定。后山续行、返程进场和返程鸟鸣手选，切回后恢复原绑定。复验 031 后山三例。按实际脚本状态检查 16 页，张老头按 3、4、1 页分三次，洞口 8 页。",
    "reset": "从登记前的工程副本装载候选，保存前在界面改回正式名称。切换步骤、重开、播放、重置后复验。正式实跑洞口首步从 4 变 5，仅改该库 1 字节。重新打开工程，用洞口及张老头末段两例切换，重验保存、逐页播放和重置。余 19 例布局及全部调用地址逐项相同，保留原 UI 证据。",
    "limits": "预览只呈现领队和场景实体，无跟队精灵。初态记已保存，跟队、队序、昼夜、镜头和续行另核双端实绘。两处续行预览从步骤头播放。七个离屏待机仅核启动及首令。入洞后的探索及遇敌另验。",
    "occlusion": "洞口首句山壁盖住月如，按双端验证与录像四份原始提交，逐页复算地图覆盖层及精灵像素，共 32 次。首句和后七页均全遮，逍遥始终可见。实测编辑器每页领队原图、落点及遮挡，异帧反例均拒绝。离屏 e689 全遮、e691 只露出 11 像素并全部命中。洞口还原月如第一句 491/491、后续 545/545 像素，逍遥第一句被遮 5 像素、后续各遮 6 像素。e716、e718 素材帧 0 至 15 同图，按初始帧号、底图字节和非同图反例分开核验。",
    "editor": {
      "report": {
        "path": "build/e2e/suzhou-032-20261222/preview/032-xiaohui-editor-saved-2026-12-22T07-06-11-755Z/report.json",
        "sha256": "e08f3bfbd99c7fc100f95ba571676ecdeda980e9bc697855ac98a51091255781",
        "byteLength": 3707044
      },
      "inputs": {
        "path": "build/e2e/suzhou-032-20261222/preview/pre/candidate-cases.json",
        "sha256": "49a35037e261ec6a531dafaed9e32ce296d5df0fc256dbb35454ad1ddeb98cb2",
        "byteLength": 11161
      },
      "source": {
        "path": "projects/pal/editor/script-preview.json",
        "sha256": "3c95b1e796187cdd8973f20f84d528171ba1298f8cba95aeab8d2ff4982d012d"
      },
      "base": {
        "path": "projects/pal/editor/script-preview.json",
        "sha256": "da766a87f87272a1a41076d542c26fb60c8ae5d901ea9ff17d8b9a4b2a6c9ca9",
        "byteLength": 887655
      },
      "firstSaved": "b875ceb981655e8db156c07eb87888eaf295d08f4b4d91f9ecb88c2b7e507fe2",
      "secondReport": {
        "path": "build/e2e/suzhou-032-20261222/preview/032-xiaohui-editor-saved-2026-12-22T07-33-48-782Z/report.json",
        "sha256": "f095398988e93b08ce14effe0b0949d094077c6380cdb9c357523b1390219f0b",
        "byteLength": 385882
      },
      "secondInputs": {
        "path": "build/e2e/suzhou-032-20261222/preview/delta/rechecked.json",
        "sha256": "1fd4cc84344644394a7ffc031a74c96eefc9ce2cabceb3ed1119fcdbd47de314",
        "byteLength": 717
      },
      "secondDriver": {
        "path": "build/e2e/suzhou-032-20261222/preview/032-xiaohui-editor-saved-2026-12-22T07-33-48-782Z/driver.source",
        "sha256": "6a8f0132ca948b3a9446c42d5e3302a76c57c155be425bd1b169d7c30bc180de",
        "byteLength": 33933
      },
      "saved": "5c20bfb646573e07e18286fe5a25589888f437099347f4e34d4cbeffbdf633a9",
      "reopened": "5c20bfb646573e07e18286fe5a25589888f437099347f4e34d4cbeffbdf633a9",
      "secondRuns": 2,
      "secondNavigation": 4,
      "steps": 21,
      "navigation": 42,
      "projections": 261,
      "remoteProjections": 0,
      "paired": 297,
      "inspected": 206,
      "remoteRows": 0,
      "shots": 63,
      "dialogueShots": 12,
      "focus": 46,
      "spriteChecks": 73,
      "blits": 272,
      "hidden": 1,
      "playedSprites": 26,
      "occluded": 3,
      "repeated": 2,
      "controls": 24,
      "priorAxes": 147,
      "rechecked": 3,
      "details": [
        {
          "path": "build/e2e/suzhou-032-20261222/preview/calls.json",
          "sha256": "5f9d82b273b17f31fbcc0a7abdd5a8a80104dd7b19dcb50a530e26eed761a90f"
        },
        {
          "path": "build/e2e/suzhou-032-20261222/preview/formal-validation.json",
          "sha256": "112fa15ba42819e3d0d853095b0433ac763f0cfdd8fc7c39b2b2673a7851f486"
        },
        {
          "path": "build/e2e/suzhou-032-20261222/preview/formal-prior.json",
          "sha256": "84ac09779161cf253c12965f28b93f2384748f5551bc633824b8bb690ec7208a"
        },
        {
          "path": "build/e2e/suzhou-032-20261222/preview/formal-entries.json",
          "sha256": "42658077a16134db80f4ff866a70b822a4d96acd5b809b26984d4ad7b63f327e"
        },
        {
          "path": "build/e2e/suzhou-032-20261222/preview/pre/candidate-editor-audit.json",
          "sha256": "d90b497a7ac6383e56959a92446d3c57af68ca30bea4beb79ae759d9cb0df124"
        },
        {
          "path": "build/e2e/suzhou-032-20261222/preview/pre/candidate-editor-sprites.json",
          "sha256": "6678ecfef5063b4441fad2abd461a1bcfb4a5b8cfa50fa3d9b5742a7df09076a"
        },
        {
          "path": "build/e2e/suzhou-032-20261222/preview/pre/candidate-presets.json",
          "sha256": "4fea3006b5b796f095b6e352aa34b0198dbd4fcdab1d5df48c858f40f2449ba3"
        },
        {
          "path": "build/e2e/suzhou-032-20261222/preview/delta/editor-audit.json",
          "sha256": "0c238d5547cabb688ed53d2441b40f8672eb18f6f7e8241d5d86da159ee5ab14"
        },
        {
          "path": "build/e2e/suzhou-032-20261222/preview/delta/editor-live.json",
          "sha256": "b1fa08a4e8fa26c028fef5077283c2c9906ffc06d562ca3f64a29ae138dda8ea"
        },
        {
          "path": "build/e2e/suzhou-032-20261222/preview/delta/editor-sprites.json",
          "sha256": "c62f89968903a9ade6262e443b95935cc6c2a9a8caa6b534350d331dd668a49f"
        },
        {
          "path": "build/e2e/suzhou-032-20261222/preview/delta/rechecked.json",
          "sha256": "1fd4cc84344644394a7ffc031a74c96eefc9ce2cabceb3ed1119fcdbd47de314"
        },
        {
          "path": "build/e2e/suzhou-032-20261222/preview/masks.json",
          "sha256": "24bd63bffd1f1fb00ac58892dd19f2a4d944b2892a056df9d79ae6dd3b26d810"
        },
        {
          "path": "build/e2e/suzhou-032-20261222/preview/impact.json",
          "sha256": "ec91caf4edf3e1e83f633e852e0cd46fdd4d60ec8b68bca11371ba5a70cc7c5f"
        },
        {
          "path": "build/e2e/suzhou-032-20261222/preview/admission.json",
          "sha256": "2d552b377b7c3579f6dec0019815f73ef29a16601b92afaf9d15d875d5680fe8"
        },
        {
          "path": "build/e2e/suzhou-032-20261222/preview/rebound.json",
          "sha256": "fdd91828af863711d749fbb4fdf563d16b8b06fd219d0627d56864837e147df8"
        }
      ]
    },
    "previous": {
      "predecessor": [
        {
          "path": "build/e2e/game-031-suzhou-serpent-2026-12-22T05-33-34-018Z/report.json",
          "sha256": "2f2e0643773ea2083d027ed0e752e15d4ac437219c74e7b38d3aca61078ad1f4"
        },
        {
          "path": "build/e2e/reforge-031-suzhou-serpent-2026-12-22T05-26-44-860Z/report.json",
          "sha256": "b38fb2aec02f88a54a3a5983232d3599a8a7a410413ea715157b7580586f8f21"
        }
      ],
      "source": {
        "path": "docs/tasks/evidence/E2E-031-1-suzhou-serpent-20261222.md",
        "sha256": "8ccb20860373f27b3d8c2ca4e36d6241ae608c2184e29c9e094d049206e85bd8"
      },
      "accepted": 9,
      "scope": "031 的 9 项验收已登记。旧依赖变动保留原结论，原验收不重复记账。复算 030、031 验证和录像八份，共 56 段 1972 步，含独立读回试走。031 鸟鸣与乐曲按原件重核，结果一致。028 至 032 复核 26 份报告，含 10 份首尾标签、11 处终档标签。三份旧错标原件均拒绝。"
    },
    "entries": [
      {
        "entry": {
          "sceneId": "s042",
          "channel": "onEnter",
          "schemeId": "default",
          "stageId": "initial"
        },
        "visit": 5,
        "runId": 9,
        "firstOrder": 2686,
        "path": [
          "initial",
          "entry",
          "prepare",
          0
        ],
        "game": {
          "label": "L_9412",
          "order": 1854,
          "visit": 4,
          "runId": 3
        },
        "preview": "e2e032-s042-approach",
        "selection": "default",
        "sample": "032-s042-v5-onEnter-initial",
        "inspected": 10,
        "player": [
          [
            167,
            57,
            0
          ],
          "left",
          3
        ],
        "observed": "月如在 [167,57] 朝左。首亮夜景，镜头 [1600,1680]。"
      },
      {
        "entry": {
          "sceneId": "s042",
          "entityId": "e695",
          "channel": "auto",
          "schemeId": "default",
          "stageId": "initial"
        },
        "visit": 5,
        "runId": 13,
        "firstOrder": 2866,
        "path": [
          "initial",
          0
        ],
        "game": {
          "label": "L_38724",
          "order": 2034,
          "visit": 4,
          "runId": 10
        },
        "preview": "e2e032-s042-approach",
        "selection": "default",
        "sample": "032-s042-v5-e695-initial",
        "inspected": 10,
        "player": [
          [
            167,
            57,
            0
          ],
          "left",
          3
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
        "observed": "按原盘 L_38724 核两声、等待和随机分支。"
      },
      {
        "entry": {
          "sceneId": "s043",
          "channel": "onEnter",
          "schemeId": "default",
          "stageId": "initial"
        },
        "visit": 6,
        "runId": 19,
        "firstOrder": 5016,
        "path": [
          "initial",
          "entry",
          "prepare",
          0
        ],
        "game": {
          "label": "L_36201",
          "order": 4930,
          "visit": 6,
          "runId": 12
        },
        "preview": "e2e032-s043-hut",
        "selection": "default",
        "sample": "032-s043-v6-onEnter-initial",
        "inspected": 2,
        "player": [
          [
            62,
            20,
            0
          ],
          "up",
          6
        ],
        "observed": "月如在 [62,20] 朝上，张老头在 [62,12] 朝下。镜头 [512,544]，首亮为日景。"
      },
      {
        "entry": {
          "sceneId": "s043",
          "entityId": "e696",
          "channel": "trigger",
          "schemeId": "default",
          "stageId": "initial"
        },
        "visit": 6,
        "runId": 22,
        "firstOrder": 5339,
        "path": [
          "initial",
          0
        ],
        "game": {
          "label": "L_9277",
          "order": 5155,
          "visit": 6,
          "runId": 13
        },
        "preview": "e2e032-s043-zhang",
        "selection": "default",
        "sample": "032-s043-v6-e696-initial",
        "inspected": 2,
        "player": [
          [
            62,
            14,
            0
          ],
          "up",
          6
        ],
        "actor": [
          [
            62,
            12,
            0
          ],
          "down",
          2
        ],
        "observed": "月如在 [62,14] 朝上站定，张老头在 [62,12] 朝下。上行触碰进入三页对白，还权后切为交互。",
        "input": [
          [
            "ArrowUp",
            5051,
            5148,
            5374
          ],
          [
            "ArrowUp",
            5187,
            5345,
            5904
          ]
        ],
        "cursor": [
          9277,
          "initial"
        ],
        "contact": [
          8,
          6
        ]
      },
      {
        "entry": {
          "sceneId": "s043",
          "entityId": "e696",
          "channel": "trigger",
          "schemeId": "default",
          "stageId": "legacy-002"
        },
        "visit": 6,
        "runId": 25,
        "firstOrder": 5920,
        "path": [
          "legacy-002",
          0
        ],
        "game": {
          "label": "L_9293",
          "order": 5397,
          "visit": 6,
          "runId": 14
        },
        "preview": "e2e032-s043-zhang",
        "selection": "default",
        "sample": "032-s043-v6-e696-legacy-002",
        "inspected": 2,
        "player": [
          [
            62,
            14,
            0
          ],
          "up",
          6
        ],
        "actor": [
          [
            62,
            12,
            0
          ],
          "down",
          2
        ],
        "observed": "初遇还权后原地确认，接第二阶段四页，核孙女姓名和洞口线索。",
        "input": [
          [
            "Space",
            5379,
            5392,
            5733
          ],
          [
            "Enter",
            5916,
            5922,
            6837
          ]
        ],
        "cursor": [
          9293,
          "legacy-002"
        ],
        "contact": [
          6,
          6
        ]
      },
      {
        "entry": {
          "sceneId": "s043",
          "entityId": "e696",
          "channel": "trigger",
          "schemeId": "default",
          "stageId": "legacy-003"
        },
        "visit": 6,
        "runId": 28,
        "firstOrder": 6854,
        "path": [
          "legacy-003",
          0
        ],
        "game": {
          "label": "L_9313",
          "order": 5755,
          "visit": 6,
          "runId": 15
        },
        "preview": "e2e032-s043-zhang",
        "selection": "default",
        "sample": "032-s043-v6-e696-legacy-003",
        "inspected": 2,
        "player": [
          [
            62,
            14,
            0
          ],
          "up",
          6
        ],
        "actor": [
          [
            62,
            12,
            0
          ],
          "down",
          2
        ],
        "observed": "再还权后原地确认，末次提醒一页。核二次主动触发与余留游标。",
        "input": [
          [
            "Space",
            5738,
            5750,
            5831
          ],
          [
            "Enter",
            6849,
            6856,
            7049
          ]
        ],
        "cursor": [
          9313,
          "legacy-003"
        ],
        "contact": [
          6,
          6
        ]
      },
      {
        "entry": {
          "sceneId": "s042",
          "channel": "onEnter",
          "schemeId": "default",
          "stageId": "initial"
        },
        "visit": 7,
        "runId": 35,
        "firstOrder": 7474,
        "path": [
          "initial",
          "entry",
          "prepare",
          0
        ],
        "game": {
          "label": "L_9412",
          "order": 6042,
          "visit": 8,
          "runId": 17
        },
        "preview": "e2e032-s042-return",
        "selection": "manual",
        "sample": "032-s042-v7-onEnter-initial",
        "inspected": 10,
        "player": [
          [
            147,
            36,
            0
          ],
          "down",
          0
        ],
        "observed": "月如在 [147,36] 朝下。首亮夜景，镜头 [1616,1352]。鸟鸣续行与首访分记。",
        "preserved": "e2e032-s042-approach"
      },
      {
        "entry": {
          "sceneId": "s042",
          "entityId": "e687",
          "channel": "trigger",
          "schemeId": "default",
          "stageId": "initial"
        },
        "visit": 7,
        "runId": 41,
        "firstOrder": 15275,
        "path": [
          "initial",
          0
        ],
        "game": {
          "label": "L_9139",
          "order": 17551,
          "visit": 8,
          "runId": 18
        },
        "preview": "e2e032-s042-mouth",
        "selection": "default",
        "sample": "032-s042-v7-e687-initial",
        "inspected": 10,
        "player": [
          [
            57,
            31,
            0
          ],
          "left",
          5
        ],
        "actor": [
          [
            56,
            31,
            0
          ],
          "down",
          1
        ],
        "observed": "月如在 [57,31] 朝左接八页。两端各 301 步连续，首句均保持左 5，后转右 9。山壁遮住月如。e693 横轴同点、e694 纵轴同点分路。原版随机，Reforge 取正，均逐拍复算。",
        "gait": [
          {
            "phase": 1,
            "moves": 163,
            "last": 5
          },
          {
            "phase": 1,
            "moves": 163,
            "last": 5
          }
        ],
        "pursuit": [
          {
            "id": "e693",
            "tie": [
              {
                "frame": 573,
                "point": [
                  816,
                  1144
                ],
                "pos": [
                  808,
                  1084
                ],
                "dir": "down",
                "last": 590,
                "final": [
                  87,
                  45,
                  0
                ]
              },
              {
                "frame": 2079,
                "point": [
                  816,
                  1144
                ],
                "pos": [
                  824,
                  1084
                ],
                "dir": "right",
                "last": 2175,
                "final": [
                  88,
                  44.5,
                  0
                ]
              }
            ]
          },
          {
            "id": "e694",
            "tie": [
              {
                "frame": 617,
                "point": [
                  592,
                  792
                ],
                "pos": [
                  648,
                  788
                ],
                "dir": "left",
                "last": 627,
                "final": [
                  64.5,
                  29,
                  0
                ]
              },
              {
                "frame": 2343,
                "point": [
                  592,
                  792
                ],
                "pos": [
                  648,
                  796
                ],
                "dir": "down",
                "last": 2403,
                "final": [
                  65,
                  29.5,
                  0
                ]
              }
            ]
          }
        ]
      },
      {
        "entry": {
          "sceneId": "s044",
          "channel": "onEnter",
          "schemeId": "default",
          "stageId": "initial"
        },
        "visit": 8,
        "runId": 45,
        "firstOrder": 16688,
        "path": [
          "initial",
          "entry",
          "prepare",
          0
        ],
        "game": {
          "label": "L_9671",
          "order": 18116,
          "visit": 10,
          "runId": 19
        },
        "preview": "e2e032-s044-entrance",
        "selection": "default",
        "sample": "032-s044-v8-onEnter-initial",
        "inspected": 25,
        "player": [
          [
            174,
            60,
            0
          ],
          "left",
          3
        ],
        "observed": "李逍遥在 [174,60] 朝左，月如跟队。首亮镜头 [1664,1760]，三个可见动画分别核揭幕和独立读回动作。"
      },
      {
        "entry": {
          "sceneId": "s044",
          "entityId": "e702",
          "channel": "auto",
          "schemeId": "default",
          "stageId": "initial"
        },
        "visit": 8,
        "runId": 49,
        "firstOrder": 17268,
        "path": [
          "initial",
          0
        ],
        "game": {
          "label": "L_35624",
          "order": 18279,
          "visit": 10,
          "runId": 20
        },
        "preview": "e2e032-s044-entrance",
        "selection": "default",
        "sample": "032-s044-v8-e702-initial",
        "inspected": 25,
        "player": [
          [
            174,
            60,
            0
          ],
          "left",
          3
        ],
        "actor": [
          [
            145,
            66,
            0
          ],
          "down",
          1
        ],
        "observed": "只核洞口自动循环起点和动作首令。对象未入镜，预览中另拖至中央检查。未验遇敌、战后或迷宫巡航。"
      },
      {
        "entry": {
          "sceneId": "s044",
          "entityId": "e703",
          "channel": "auto",
          "schemeId": "default",
          "stageId": "initial"
        },
        "visit": 8,
        "runId": 52,
        "firstOrder": 17269,
        "path": [
          "initial",
          0
        ],
        "game": {
          "label": "L_35624",
          "order": 18285,
          "visit": 10,
          "runId": 21
        },
        "preview": "e2e032-s044-entrance",
        "selection": "default",
        "sample": "032-s044-v8-e703-initial",
        "inspected": 25,
        "player": [
          [
            174,
            60,
            0
          ],
          "left",
          3
        ],
        "actor": [
          [
            140,
            74,
            0
          ],
          "down",
          1
        ],
        "observed": "只核洞口自动循环起点和动作首令。对象未入镜，预览中另拖至中央检查。未验遇敌、战后或迷宫巡航。"
      },
      {
        "entry": {
          "sceneId": "s044",
          "entityId": "e706",
          "channel": "auto",
          "schemeId": "default",
          "stageId": "initial"
        },
        "visit": 8,
        "runId": 55,
        "firstOrder": 17270,
        "path": [
          "initial",
          0
        ],
        "game": {
          "label": "L_35624",
          "order": 18303,
          "visit": 10,
          "runId": 24
        },
        "preview": "e2e032-s044-entrance",
        "selection": "default",
        "sample": "032-s044-v8-e706-initial",
        "inspected": 25,
        "player": [
          [
            174,
            60,
            0
          ],
          "left",
          3
        ],
        "actor": [
          [
            125,
            101,
            0
          ],
          "down",
          1
        ],
        "observed": "只核洞口自动循环起点和动作首令。对象未入镜，预览中另拖至中央检查。未验遇敌、战后或迷宫巡航。"
      },
      {
        "entry": {
          "sceneId": "s044",
          "entityId": "e707",
          "channel": "auto",
          "schemeId": "default",
          "stageId": "initial"
        },
        "visit": 8,
        "runId": 58,
        "firstOrder": 17271,
        "path": [
          "initial",
          0
        ],
        "game": {
          "label": "L_35624",
          "order": 18309,
          "visit": 10,
          "runId": 25
        },
        "preview": "e2e032-s044-entrance",
        "selection": "default",
        "sample": "032-s044-v8-e707-initial",
        "inspected": 25,
        "player": [
          [
            174,
            60,
            0
          ],
          "left",
          3
        ],
        "actor": [
          [
            107,
            40,
            0
          ],
          "down",
          1
        ],
        "observed": "只核洞口自动循环起点和动作首令。对象未入镜，预览中另拖至中央检查。未验遇敌、战后或迷宫巡航。"
      },
      {
        "entry": {
          "sceneId": "s044",
          "entityId": "e708",
          "channel": "auto",
          "schemeId": "default",
          "stageId": "initial"
        },
        "visit": 8,
        "runId": 61,
        "firstOrder": 17272,
        "path": [
          "initial",
          0
        ],
        "game": {
          "label": "L_35624",
          "order": 18315,
          "visit": 10,
          "runId": 26
        },
        "preview": "e2e032-s044-entrance",
        "selection": "default",
        "sample": "032-s044-v8-e708-initial",
        "inspected": 25,
        "player": [
          [
            174,
            60,
            0
          ],
          "left",
          3
        ],
        "actor": [
          [
            125,
            43,
            0
          ],
          "down",
          1
        ],
        "observed": "只核洞口自动循环起点和动作首令。对象未入镜，预览中另拖至中央检查。未验遇敌、战后或迷宫巡航。"
      },
      {
        "entry": {
          "sceneId": "s044",
          "entityId": "e709",
          "channel": "auto",
          "schemeId": "default",
          "stageId": "initial"
        },
        "visit": 8,
        "runId": 64,
        "firstOrder": 17273,
        "path": [
          "initial",
          0
        ],
        "game": {
          "label": "L_35624",
          "order": 18321,
          "visit": 10,
          "runId": 27
        },
        "preview": "e2e032-s044-entrance",
        "selection": "default",
        "sample": "032-s044-v8-e709-initial",
        "inspected": 25,
        "player": [
          [
            174,
            60,
            0
          ],
          "left",
          3
        ],
        "actor": [
          [
            120,
            31,
            0
          ],
          "down",
          1
        ],
        "observed": "只核洞口自动循环起点和动作首令。对象未入镜，预览中另拖至中央检查。未验遇敌、战后或迷宫巡航。"
      },
      {
        "entry": {
          "sceneId": "s044",
          "entityId": "e710",
          "channel": "auto",
          "schemeId": "default",
          "stageId": "initial"
        },
        "visit": 8,
        "runId": 67,
        "firstOrder": 17274,
        "path": [
          "initial",
          0
        ],
        "game": {
          "label": "L_35624",
          "order": 18327,
          "visit": 10,
          "runId": 28
        },
        "preview": "e2e032-s044-entrance",
        "selection": "default",
        "sample": "032-s044-v8-e710-initial",
        "inspected": 25,
        "player": [
          [
            174,
            60,
            0
          ],
          "left",
          3
        ],
        "actor": [
          [
            91,
            10,
            0
          ],
          "down",
          1
        ],
        "observed": "只核洞口自动循环起点和动作首令。对象未入镜，预览中另拖至中央检查。未验遇敌、战后或迷宫巡航。"
      }
    ],
    "resumes": [
      {
        "entry": {
          "sceneId": "s039",
          "entityId": "e634",
          "channel": "auto",
          "schemeId": "default",
          "stageId": "initial"
        },
        "visit": 4,
        "runId": 3,
        "firstOrder": 120,
        "path": [
          "initial",
          0
        ],
        "game": {
          "label": "L_38730",
          "order": 150,
          "visit": 2,
          "runId": 1
        },
        "preview": "e2e032-s039-summit",
        "selection": "manual",
        "sample": "032-s039-v4-e634-initial",
        "inspected": 3,
        "player": [
          [
            81,
            33,
            0
          ],
          "up",
          6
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
        "observed": "月如带队，原场景月如已隐藏。Game 沿用 L_38730 已等 6 拍，Reforge 从循环第 5 条还剩 233.4 毫秒处接续。",
        "preserved": "e2e031-s039-hill",
        "resume": [
          {
            "index": 0,
            "control": {
              "kind": "loop",
              "phase": "body"
            }
          },
          {
            "index": 4
          }
        ],
        "action": "wait",
        "actionOrder": 121,
        "wait": {
          "game": {
            "ip": 38730,
            "idle": 6,
            "frame": 0,
            "facing": "down",
            "position": [
              0,
              0
            ],
            "layout": 0,
            "autoFrames": 0
          },
          "reforge": {
            "order": 123,
            "path": [
              "initial",
              0,
              "body",
              4
            ],
            "ms": 233.39999999999418
          }
        }
      },
      {
        "entry": {
          "sceneId": "s042",
          "entityId": "e695",
          "channel": "auto",
          "schemeId": "default",
          "stageId": "initial"
        },
        "visit": 7,
        "runId": 39,
        "firstOrder": 7647,
        "path": [
          "initial",
          0
        ],
        "game": {
          "label": "L_38724",
          "order": 6234,
          "visit": 8,
          "runId": 10
        },
        "preview": "e2e032-s042-return",
        "selection": "manual",
        "sample": "032-s042-v7-e695-initial",
        "inspected": 10,
        "player": [
          [
            147,
            36,
            0
          ],
          "down",
          0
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
        "observed": "原版接 L_38724 已等 1 拍。Reforge 接循环第 7 条还剩 733.4 毫秒。核各自离场与再入等待连续。",
        "preserved": "e2e032-s042-approach",
        "resume": [
          {
            "index": 0,
            "control": {
              "kind": "loop",
              "phase": "body"
            }
          },
          {
            "index": 6
          }
        ],
        "action": "wait",
        "actionOrder": 7648,
        "wait": {
          "game": {
            "ip": 38724,
            "idle": 1,
            "frame": 0,
            "facing": "down",
            "position": [
              0,
              0
            ],
            "layout": 0,
            "autoFrames": 0
          },
          "reforge": {
            "order": 7650,
            "path": [
              "initial",
              0,
              "body",
              6
            ],
            "ms": 733.4000000000015
          }
        }
      }
    ],
    "transfers": [
      {
        "entry": {
          "sceneId": "s039",
          "entityId": "e632",
          "channel": "trigger",
          "schemeId": "default",
          "stageId": "initial"
        },
        "visit": 4,
        "runId": 5,
        "firstOrder": 2521,
        "tick": 86,
        "startOrder": 2520,
        "path": [
          "initial",
          0
        ],
        "first": "loadScene",
        "game": {
          "label": "L_9131",
          "order": 1784,
          "visit": 2,
          "runId": 2
        },
        "to": "s042",
        "departure": [
          22,
          10,
          0
        ],
        "arrival": {
          "scene": "s042",
          "game": 130,
          "reforge": 548,
          "point": [
            [
              1600,
              1680
            ],
            "night",
            [
              [
                "party",
                7,
                [
                  1760,
                  1792
                ],
                "left",
                3
              ],
              [
                "party-member-1",
                2,
                [
                  1776,
                  1800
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
          "sceneId": "s042",
          "entityId": "e688",
          "channel": "trigger",
          "schemeId": "default",
          "stageId": "initial"
        },
        "visit": 5,
        "runId": 15,
        "firstOrder": 4864,
        "tick": 136,
        "startOrder": 4863,
        "path": [
          "initial",
          0
        ],
        "first": "loadScene",
        "game": {
          "label": "L_9193",
          "order": 4861,
          "visit": 4,
          "runId": 11
        },
        "to": "s043",
        "departure": [
          147,
          35,
          0
        ],
        "arrival": {
          "scene": "s043",
          "game": 254,
          "reforge": 885,
          "point": [
            [
              512,
              544
            ],
            "day",
            [
              [
                "party",
                7,
                [
                  672,
                  656
                ],
                "up",
                6
              ],
              [
                "party-member-1",
                2,
                [
                  656,
                  664
                ],
                "up",
                6
              ]
            ]
          ]
        }
      },
      {
        "entry": {
          "sceneId": "s043",
          "entityId": "e697",
          "channel": "trigger",
          "schemeId": "default",
          "stageId": "initial"
        },
        "visit": 6,
        "runId": 31,
        "firstOrder": 7307,
        "tick": 214,
        "startOrder": 7306,
        "path": [
          "initial",
          0
        ],
        "first": "loadScene",
        "game": {
          "label": "L_9197",
          "order": 5973,
          "visit": 6,
          "runId": 16
        },
        "to": "s042",
        "departure": [
          62,
          22,
          0
        ],
        "arrival": {
          "scene": "s042",
          "game": 431,
          "reforge": 1391,
          "point": [
            [
              1616,
              1352
            ],
            "night",
            [
              [
                "party-member-1",
                2,
                [
                  1792,
                  1456
                ],
                "down",
                0
              ],
              [
                "party",
                7,
                [
                  1776,
                  1464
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
          "optimization"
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
        "context": "030:v5:r10:o1996",
        "axes": [
          "review",
          "optimization"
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
        "context": "030:v5:r13:o1997",
        "axes": [
          "review",
          "optimization"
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
        "context": "030:v5:r16:o1998",
        "axes": [
          "review",
          "optimization"
        ]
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
          "optimization"
        ]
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
        ]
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
        ]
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
        ]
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
        ]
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
        ]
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
          "optimization"
        ]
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
          "optimization"
        ]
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
          "optimization"
        ]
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
          "optimization"
        ]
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
          "optimization"
        ]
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
        ]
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
        ]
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
        ]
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
        ]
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
        "context": "030:v7:r75:o16243",
        "axes": [
          "review"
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
        "context": "030:v7:r77:o16244",
        "axes": [
          "review"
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
        "context": "030:v7:r79:o16245",
        "axes": [
          "review"
        ]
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
        ]
      },
      {
        "entry": {
          "sceneId": "s035",
          "channel": "onEnter",
          "schemeId": "default",
          "stageId": "initial"
        },
        "context": "031:v5:r15:o4108",
        "axes": [
          "review",
          "optimization"
        ]
      },
      {
        "entry": {
          "sceneId": "s035",
          "entityId": "e597",
          "channel": "auto",
          "schemeId": "default",
          "stageId": "initial"
        },
        "context": "031:v5:r42:o4306",
        "axes": [
          "review",
          "optimization"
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
        "context": "031:v5:r44:o4309",
        "axes": [
          "review",
          "optimization"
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
        "context": "031:v5:r46:o4312",
        "axes": [
          "review",
          "optimization"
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
        "context": "031:v5:r48:o9081",
        "axes": [
          "review",
          "optimization"
        ]
      },
      {
        "entry": {
          "sceneId": "s036",
          "channel": "onEnter",
          "schemeId": "legacy-001",
          "stageId": "initial"
        },
        "context": "031:v6:r56:o13298",
        "axes": [
          "review",
          "optimization"
        ]
      },
      {
        "entry": {
          "sceneId": "s036",
          "entityId": "e602",
          "channel": "trigger",
          "schemeId": "default",
          "stageId": "initial"
        },
        "context": "031:v6:r59:o13896",
        "axes": [
          "review",
          "optimization"
        ]
      },
      {
        "entry": {
          "sceneId": "s037",
          "channel": "onEnter",
          "schemeId": "legacy-002",
          "stageId": "initial"
        },
        "context": "031:v7:r62:o14763",
        "axes": [
          "review",
          "optimization"
        ]
      },
      {
        "entry": {
          "sceneId": "s037",
          "entityId": "e613",
          "channel": "auto",
          "schemeId": "legacy-001",
          "stageId": "initial"
        },
        "context": "031:v7:r66:o15240",
        "axes": [
          "review",
          "optimization"
        ]
      },
      {
        "entry": {
          "sceneId": "s039",
          "channel": "onEnter",
          "schemeId": "default",
          "stageId": "initial"
        },
        "context": "031:v8:r70:o29345",
        "axes": [
          "review",
          "optimization"
        ],
        "preview": "e2e031-s039-hill",
        "sample": "031-s039-v8-onEnter-initial"
      },
      {
        "entry": {
          "sceneId": "s039",
          "entityId": "e634",
          "channel": "auto",
          "schemeId": "default",
          "stageId": "initial"
        },
        "context": "031:v8:r74:o29500",
        "axes": [
          "review",
          "optimization"
        ],
        "preview": "e2e031-s039-hill",
        "sample": "031-s039-v8-e634-initial"
      },
      {
        "entry": {
          "sceneId": "s039",
          "entityId": "e633",
          "channel": "trigger",
          "schemeId": "default",
          "stageId": "initial"
        },
        "context": "031:v8:r76:o32185",
        "axes": [
          "review",
          "optimization"
        ],
        "preview": "e2e031-s039-together",
        "sample": "031-s039-v8-e633-initial"
      },
      {
        "entry": {
          "sceneId": "s034",
          "entityId": "e571",
          "channel": "trigger",
          "schemeId": "default",
          "stageId": "initial"
        },
        "context": "031:v4:r11:o3683",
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
        "context": "031:v5:r51:o12824",
        "axes": [
          "review",
          "optimization"
        ]
      },
      {
        "entry": {
          "sceneId": "s034",
          "entityId": "e575",
          "channel": "auto",
          "schemeId": "legacy-001",
          "stageId": "initial"
        },
        "context": "031:v4:r5:o166",
        "axes": [
          "review"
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
        "context": "031:v4:r7:o169",
        "axes": [
          "review"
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
        "context": "031:v4:r9:o170",
        "axes": [
          "review"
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
        "context": "031:v5:r28:o4299",
        "axes": [
          "review"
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
        "context": "031:v5:r30:o4300",
        "axes": [
          "review"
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
        "context": "031:v5:r32:o4301",
        "axes": [
          "review"
        ]
      }
    ],
    "gated": [],
    "source": [
      {
        "trace": {
          "path": "build/e2e/game-032-suzhou-xiaohui-2026-12-22T07-22-06-483Z/032-trace.json",
          "sha256": "55b4bb7e15890f6ddf4c37bf6c24eb5ed2877a4b6117956d604992f37abb736a"
        },
        "report": {
          "path": "build/e2e/game-032-suzhou-xiaohui-2026-12-22T07-22-06-483Z/report.json",
          "sha256": "d1fe5ee74e4f3adc9b533f62be7ec2f279c6211e7dcc7ba5bbae0f3c09a362a6"
        },
        "presentation": {
          "path": "build/e2e/game-032-suzhou-xiaohui-2026-12-22T07-22-06-483Z/032-presentation.json",
          "sha256": "a5192a547f185044ec836b9d1e9d10a53827349e609ec0850f9671a31554a878"
        }
      },
      {
        "trace": {
          "path": "build/e2e/reforge-032-suzhou-xiaohui-2026-12-22T07-22-06-530Z/032-trace.json",
          "sha256": "687ccf8290ba49080c7d08f8dd59f62734a0407eb9e7a539d1eb23eec647507e"
        },
        "report": {
          "path": "build/e2e/reforge-032-suzhou-xiaohui-2026-12-22T07-22-06-530Z/report.json",
          "sha256": "4965d385b57b6e78127378647b3e356fb6c4c5ce844fad9336af4e4e84fe95a7"
        },
        "presentation": {
          "path": "build/e2e/reforge-032-suzhou-xiaohui-2026-12-22T07-22-06-530Z/032-presentation.json",
          "sha256": "102f909fb74a63536c25a21d1146b3af58e7f74bb6745f159be383fc0cdbd6b0"
        }
      }
    ]
  },
  "checks": [
    [
      "cleanup.json",
      "72c592c9d26c45294644759ddf4d42dd7e9aaea467e24dd52d8aea12bf5e3545"
    ],
    [
      "final-plan.json",
      "e519e7cbaf7f876e1cb17216f3ca865f66e4961f35655b199ea84e4efb1b2f6f"
    ],
    [
      "reuse-032.json",
      "4348c61555dc09864c3e219f84c9108b079fc228ab288d21e733a9c3b801fab5"
    ],
    [
      "preview/receipt-part.json",
      "7ff4f01df59e95fee24730157687f0f0d57b154cf167523110422769030407d1"
    ],
    [
      "preview/formal-validation.json",
      "112fa15ba42819e3d0d853095b0433ac763f0cfdd8fc7c39b2b2673a7851f486"
    ],
    [
      "preview-installed.log",
      "defb460b85929e839292a4e9b4dd67bff4de8ce913293f81264fa8e41414885e"
    ],
    [
      "census.log",
      "ceccdb3184d86c6fb72b7b37e018be84f583094de1d2bbc73b241dee16da41a3"
    ],
    [
      "editor-ref.log",
      "a363f53290a94acda036c081f84638109763fe793d68b88d850f2200747d6679"
    ],
    [
      "tools.log",
      "1223a72de8a8d7400c93d8f643d2a86feeaa98bef5324cfc79e6e383f4fb4edd"
    ],
    [
      "negative-final.log",
      "7b09dd674468fe05162d4752d42e6bd7d2d6c5fda125b846e49cbd08c1e59810"
    ],
    [
      "script/final-controls.log",
      "3a999949aa6a463008fe2e16e84e30e56d383ed66d10caa3a3223e11e076c3ee"
    ],
    [
      "stale.log",
      "a0dc1882db65134c2126d61aefef578150dbef2a8076eafdb58245cec6bff3bf"
    ],
    [
      "prefix2.delta",
      "14454d11edde47b4afc5a78181f134e683480c5fa65408fd8232a36a4f03a5e4"
    ],
    [
      "old-labels.log",
      "10b3cf03bc604e22578809896f5980f825d9d4388d7c02bc844994f964a14bf1"
    ],
    [
      "script/strips.log",
      "291574c41b4b112b8111ff3c65b3171b02154d8e9f3f083562cc2f8a672a59d0"
    ],
    [
      "io-final.log",
      "e54e119e1c6692d1869c3d7f7d926286cc3d97313a30bd92aab9912e86ab1349"
    ],
    [
      "rc1.diag",
      "57787ae3bb59c9a61777c66e9d1f9784ad8d84898f3d2aef35812d968929a5f2"
    ],
    [
      "rc2.diag",
      "4f0dd1a56c3cd7fd3987505ade52d49e7d7b700efca89dbcf13c29945c796eb4"
    ],
    [
      "gc2.cadence",
      "cc9c02924d56097b5200888d07f7607cc51fc62f0a24a8f7496222a8962212b6"
    ],
    [
      "rc3.cadence",
      "4154a27ccc271b27f327d3dc3dbaedbead5a536a1bdf4c8c48d9f351656d966d"
    ],
    [
      "rf-tests.log",
      "def94e113c6bd39c6626ecb4274902359fcee256c52b74324aea6e0fce45297e"
    ],
    [
      "types.log",
      "3394c79721b16e2772a3a80c1b08651fd8189682e6fb727e15c1a4da04cb1003"
    ],
    [
      "lint.log",
      "f994cb61193ae3e7038a0ddbe431a4f3274bfa165a1150666608712e8ed48421"
    ],
    [
      "content.log",
      "6103eb36e9a26f2047e705aae2a69fd8009f08ed856dd055759d30ef54236836"
    ],
    [
      "preview/admission.json",
      "2d552b377b7c3579f6dec0019815f73ef29a16601b92afaf9d15d875d5680fe8"
    ],
    [
      "preview-rebound.log",
      "298cd30b57ba4360073a0aea050b012b6a8261f95f8ef16cbb945fae74545e48"
    ],
    [
      "rebound-content.log",
      "6103eb36e9a26f2047e705aae2a69fd8009f08ed856dd055759d30ef54236836"
    ],
    [
      "preview/impact.log",
      "67fd5f3b3ee345656d3c6dea61cbaef1fef89ee24023e7532d05a058a8439d7d"
    ],
    [
      "preview/locked.log",
      "e7502a05448794faf7b0c8ce5c788d25b2179457157ea5b7b7195c613f2b439b"
    ],
    [
      "preview/discard.log",
      "71128db2d43d235f8ace0c9eaee83ff96984390bb31eb571a05c127e2de3c859"
    ],
    [
      "preview/delta/live.log",
      "5c2e83afa056f5bdc01a1b959e4693f425acf6276c537372f72da517059b1fe6"
    ],
    [
      "preview/delta/sprites.log",
      "3785a41765bcd6c57a49b75e5e49fe4ebcc62715561642681487b52ab946cc55"
    ],
    [
      "script/label-guards.log",
      "9e9c7d2985a09a9e345f453c2290a045854c14a2f28b40b2c1b58cd62eb17446"
    ],
    [
      "script/prefetch-scope.log",
      "68e34b0d655c5d3d99fdb3a385df96d7d3946e62a4f6b10255d06fce2d7bccd5"
    ],
    [
      "actors/wait-after.log",
      "9a550f48590128db8850039c062f177570a24def145930633e9d2ca822c76fab"
    ],
    [
      "actors/wait-before.log",
      "db58cd6db1103b70c55c72b8460a5fe2d2af3e614be7347aa1680f452c67d199"
    ],
    [
      "rf-tests.first.log",
      "fe2a3b92d3d702a28f088c4276920f2d8b4ebd96e9adbe0c97e053ada4345a51"
    ],
    [
      "final-audit.log",
      "18ab7228798b911f8aa4986c8a7b2724c7c428bfeec89a99b7ecb3f41ce33197"
    ],
    [
      "actors/g5.controls.log",
      "b85f7f70ed51e5d7020104a789f22cc24ea4f335a73f0e490b0eb01f32af6d93"
    ],
    [
      "actors/r5.controls.log",
      "332ecc540db3666b74b070a7b1bbb523b61d4325e7a93097553b3eca91fc7a10"
    ],
    [
      "actors/gc2.controls.log",
      "0ae79c7111beab0cb44501d1ab5c71866a173516d5af1027944942afc85d2517"
    ],
    [
      "actors/rc3.controls.log",
      "4b63acde13132ce269edfb5e8412eea3bfe1345305152ef9675d8f7a3135189f"
    ]
  ]
}
```

## 限制与复核

- 以各端实绘逐拍检查，按动作对应跨端锚点。追击目标与敌人横轴或纵轴相同，原盘允许随机选边。正式验证中 e693 离屏横轴分路，e694 在 [656,792] 追 [592,792]，下一拍分别到 [648,788] 和 [648,796]。两者逐拍位移均合法，未触发战斗。场景外的巡游与随机鸟鸣按各自时钟验证。
- 洞口八页里月如被山壁完全遮住。双端逐页核绘制与盖瓦，逍遥可见。后续 s047 的小玉与晓慧以及回访仍须从本段终档接续实测。
- 以下命令从仓库根目录使用正式原件生成新的比较结果。保留原文件，复核时选用新的输出名。

```sh
F=build/e2e/suzhou-032-20261222
node --experimental-strip-types scripts/e2e/recompare-recording.mjs 032 "$(cat "$F/game-good")" "$(cat "$F/reforge-good")" "$F/review-verify.json"
node --experimental-strip-types scripts/e2e/recompare-recording.mjs 032 "$(cat "$F/game-capture")" "$(cat "$F/reforge-capture")" "$F/review-capture.json"
```
