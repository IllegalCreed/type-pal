# PAL 场景与实体脚本逐步骤进度

Status: active
Validity: current
Owner: Codex
Last reviewed: 2027-01-01
Template: plan-status-v1 / 1.0.0

## 目标与时间范围

从2026-11-04起持续记录当前canonical场景`onEnter/onTeleport`与实体`trigger/auto`每个步骤的
脚本核对、预览初态和优化进度。入口身份含场景、实体、通道、方案、步骤；首次、回访、恢复等
实际调用现场用独立context区分。物品私有、共享库、敌人和技能脚本不计入本清单分母。

本页与它列出的有序分卷共同组成唯一台账。[查询工具](../../../../scripts/script-governance/progress-report.mjs)会从当前工程枚举所有入口，缺少记录的步骤显示为未核。
具体证据与判断依据见 [E2E 逐步骤合同](../contract.md#npc与场景脚本的逐步骤进度用户2026-11-04)。早期接入和初态补齐见 [R4 任务卡](../../../tasks/cards/E2E-R4-1-route-and-checkpoint-foundation.md)。章节验收和步骤核对分别记账。

## 里程碑

下表保留早期处理节点。查询后续章节和历次纠正事件请用下方命令。

| 结果 | Owner | 状态 | 证据与接受边界 |
|---|---|---|---|
| 当前步骤全量枚举与三个独立进度轴 | Codex | active | 查询工具按canonical身份读取；结构检查不授脚本或初态完成信用 |
| 001–006逐入口实态与编辑器持久化记录 | Codex | 本轮有限完成 | 95个已观测当前场景静态现场已验；旧001缺pose现场保持未核，完整世界恢复不外推 |
| 007 码头到迷宫入口 | Codex | 四个路线步骤已验证 | 两个触碰区、空进场和迷宫音乐的脚本、预览初态与优化判断分别记录。17 个环境入口留有首次循环取证。 [007 任务卡](../../../tasks/cards/E2E-007-1-island-entrance-to-maze.md) |
| 008 仙灵岛迷宫到桃花林 | Codex | 双轨与逐步初态复验 | 记录实际机关、取物和跨图入口，普通筏及变轨筏分别落到每次调用。五灵符箱首开另有普通宝箱抽取的定向复验。 [008 任务卡](../../../tasks/cards/E2E-008-1-fairy-island-maze.md) |
| 009 桃花林采药与池塘初遇 | Codex | 双轨和作者分屏已验 | 双轨核对两段池塘演出，九个步骤的初态在编辑器复验，八处雷击逐现场记录。 [009 任务卡](../../../tasks/cards/E2E-009-1-fairy-island-pool.md) |
| 010 水月宫取药 | Codex | 双轨和作者分屏已验 | 核对 10 个实际入口和 21 处静态前态。苗刀箱第 2–4 次单独预览的开启帧保留待核。 [010 正式报告](../stages/010-water-moon-palace/report.md) |
| 011 水月宫宫门到次晨 | Codex | 原双端实录及预览留存，当前前景待复验 | 宫门 `s020/e348/trigger/default/initial` 现接管婚房揭幕和逍遥动作。旧 `s020/e344/auto/default/initial` 事件保留原现场，退出当前入口清单。旧婚房状态仍可手选。 [011 任务卡](../../../tasks/cards/E2E-011-1-palace-overnight.md#2026-12-05-婚房前景演出与预览承接) |
| 013 服紫金丹至卧房醒来 | Codex | 双端实跑与本地预览复验 | 道具私有入口验证李大娘后进入前景治疗方案。场景转交到卧房的入场方案，黑幕后定位并选好床上姿态再亮屏。编辑器保存并重开治疗方案初态。 [013 任务卡](../../../tasks/cards/E2E-013-1-inn-recovery.md) |
| 014 客栈夜间出门 | Codex | 主线与楼梯分支均已双端实跑和复核 | 卧房开盖和爬下为相连步骤。门口三人离场由前景分段编排。正常楼梯折返单独验证及录像。 [014 任务卡](../../../tasks/cards/E2E-014-1-night-exit-to-hillside.md) |
| 015 十里坡至山神庙 | Codex | 双端实跑和原速分屏复核通过 | `e149` 与 `e170` 两次实际转场，`e168/e173` 环境声，结束时 `e195` 仍待触发。预览入口使用已核场景摆放。 [015 任务卡](../../../tasks/cards/E2E-015-1-hillside-to-mountain-temple.md) |
| 016 酒剑仙山神庙授艺 | Codex | 双端正式复验及编辑器重开已完成 | `s011/e195/default/initial` 接管一次性授艺。输入仅一步触发及 13 次对白确认。核影片与音效、天明换装、两次跪姿、师徒朝向、离场及技能学习。 [016 任务卡](../../../tasks/cards/E2E-016-1-jiu-jianxian-teaching.md) |
| 017 山神庙返回余杭客栈 | Codex | 双端实跑与编辑器重开复核 | 记录庙外天明、白苗使者问路与离场、回村及入店。客栈止于李大娘 824–826 首句，门外终档另开浏览器重走末步复现。 [017 任务卡](../../../tasks/cards/E2E-017-1-temple-return.md) |
| 018 客栈守门与卧房救人 | Codex | 双端实跑及分屏复核 | 两条路线各自读回 017 终档。守卫拒绝与麻袋实际触发单独取证，两个一次性随从动作由前景负责。柴房短楼梯和暗梯已按作者复核回到原版逐拍节奏。 [018 任务卡](../../../tasks/cards/E2E-018-1-inn-bedroom-rescue.md) |
| 020 水月宫临终托付 | Codex | 双端复验及编辑器重开已完成 | 宫门、宫内两次触发、跑动自动段与墓前入场共五个调用现场有原生回执。 [020 任务卡](../../../tasks/cards/E2E-020-1-palace-farewell.md) |
| 021 仙灵岛返航与客栈门外报信 | Codex | 双端复验及八处编辑器预览复验已完成 | 八个地图脚本调用有原生实绘和编辑器初态取证。绿叶小妖保留实际战斗和还权证据。 [021 任务卡](../../../tasks/cards/E2E-021-1-inn-door-return.md) |
| 022 余杭客栈伏击与安顿灵儿 | Codex | 双端实测和作者分屏均通过 | 四个地图脚本入口均有原生实绘和预览初态。苗人头领战按原生输入取胜，同队普通明雷复验未重播客栈对白。 [022 作者验收](../../../tasks/cards/E2E-022-1-inn-ambush.md#2026-12-05-作者验收) |
| 023 客栈夜话与赴苗疆托付 | Codex | 双端实测及编辑器复验 | 核大厅询问、卧房夜醒、走廊夜话和次晨交付包袱六个脚本起点。 [023 任务卡](../../../tasks/cards/E2E-023-1-inn-departure.md) |
| 024 客栈启程与苏州码头登陆 | Codex | 双端实测及编辑器复验 | 核灵儿入队、三个路线切换、出客栈、问船、航行及苏州入场八个步骤。 [024 任务卡](../../../tasks/cards/E2E-024-1-suzhou-arrival.md) |
| 第一章可选剧情的张四与皇甫英 | Codex | 六个步骤初态已验证 | 合并复验 `s014/e201` 三步和 `s009/e188` 三步。张四三步及皇甫英初见沿用场景摆放，两次复谈使用正式朝向预设。 [双端、成片与编辑器回执](../../../tasks/evidence/E2E-CH1-SIDE-STORIES-SAILOR-HUANGFU-20261206.json.gz) |
| 普通宝箱首开复用 | Codex | 两只箱子定向复验 | 五灵符箱和绣花鞋箱首开已共享，复查仍为各箱单条空箱提示。010 苗刀箱独立。 [抽取与复验证据](../../../tasks/cards/PAL-SHARED-CHEST-1.md#独立验收) |
| 四类类型化取物 | Codex | 当前内容已接入并复验 | 8 处作者入口、12 个步骤分别记录审查、优化与初态取证；绣花鞋箱仅本轮静态等值，不伪称林家堡剧情实跑。旧开盖试点由完整流程接替，010 特殊箱独立。[N6b 任务](../../../tasks/cards/N6B-ITEM-FLOWS-1.md) |
| 后续片段与脚本优化持续推进 | Codex | planned | 沿逐步骤合同更新，不以片段总状态替代各轴记录 |

## 怎样看每条记录

每条记录固定到“场景 → 实体（或场景入口）→ 脚本通道 → 方案 → 步骤”，同一步骤的不同执行现场分别保留。三个进度独立判断：

| 进度 | 阶段 | 完成含义 |
|---|---|---|
| 脚本审查 | 未核 → 核对中 → 已核（verified） | 已核正文、相关caller与合理性，不能由剧情跑通推定 |
| 预览初态 | 未核 → 已取证 → 已配置 → 已保存 → 已验证（verified） | 保存重开后核属性、选择及播放/重置；当前批只覆盖已观察的本场景静态字段 |
| 脚本优化 | 待判断 → 无需优化（not-needed），或计划 → 已修改 → 已验收（accepted） | 无需优化须有具体理由；已修改须有独立验收 |

源码、依赖、证据或默认初态改变后，查询会派生“待复核”（needs-review），同时保留原记录状态与原因。手动选择的回访初态不替代该步骤保存的默认引用。旧缺证现场继续未核，新现场另记，不覆盖旧事件。

在仓库根目录按场景、实体或未完成状态查询。

```sh
node scripts/script-governance/progress-report.mjs --scene s003 --entity e59
node scripts/script-governance/progress-report.mjs --pending --json
```

## 批次追加与复验

1. 先按入口和调用现场查旧记录。用原始证据核定本次事件，按记录时间组成一个非空 JSON 数组。每条事件沿用原字段，`from` 取该现场该轴上一次的记录状态。缺证或有新裁定时追加事件，保留旧判断。
2. 在仓库根目录运行下列[历史工具](../../../../scripts/script-governance/progress-history.mjs)。`export` 按原顺序输出每行一条的完整 JSON，便于按事件 ID 搜索。把命令中的 `batch.json` 换成本次已复核的事件数组文件。使用无 BOM 的 UTF-8，禁止重复字段。单批最多 64 MiB、200 万个 JSON 值，超限时按原顺序分批。
3. 检查新批次所涉调用、依赖、原件和预览。将本页、新增分卷与文档复核记录同提交。临时数组和导出不另存为台账。

```sh
node scripts/script-governance/progress-history.mjs export
node scripts/script-governance/progress-history.mjs append batch.json
node scripts/script-governance/progress-history.mjs verify origin/main
node scripts/script-governance/progress-report.mjs --check --against origin/main
```

`append` 对照 HEAD 和工作树，跨卷校验顺序、ID、现场与状态，回读新卷后发布清单。`verify` 只证明历史完整且旧卷未改。最后一条命令另核当前全库的适用性，待复核或已无入口的记录仍会使它失败。逐条核清影响，不能改写历史或把结构检查算成剧情验收。

## 当前状态

2027-01-01，[第九章苗疆寻药](../../../tasks/evidence/E2E-CH9-1-miao-20270101.md)从两端各自的 157 终档接续到 242 女娲神殿外。85 段主线和 104 条分支实测覆盖 543 个入口、3277 个执行上下文，追加 6617 条裁定。另按依赖复核前八章 9843 项。历史上仍有 1039 项待复核、44 项已无入口。本章另有 151 个定义入口未调用，不计入实测。

2026-12-30，[第八章蜀山与锁妖塔](../../../tasks/evidence/E2E-CH8-1-shushan-20261230.md)核对 38 个场景的 400 个入口和 323 个编辑器预览，追加 5241 条事件。1358 次调用中，1342 次完成审查，10 次后台动作只执行一步便离场，6 次忆如隐藏且未执行动画，后两类保留 `in-review`。

普通箱定向核验另建调用现场，保留原 E2E 路线的运行身份及已保存初态。整文件依赖变动的历史记录仍按工具提示待复核。

2026-11-19，末柱红廊、两片之间群演及雪崖首句改按[剧情分片](../../../tasks/cards/E2E-PILLAR-CINEMATIC-1.md)验收；Q2 战斗记录沿用原范围。同局双端与编辑器证据见分片卡。

2026-11-19，雪崖入场已有同局双端、前景权属与编辑器默认初态回执。取证到剑圣首句，全文合理化和离场未判完成。 [Q2 雪崖回执](../../domains/cross-phase/battle-foundation/report.md#2026-11-19-雪崖剑圣入场正文)

2026-11-07，010 按正式 Reforge 的首叶前现场核对入宫、引路、开箱、饮水和交药。跨图预览、两份状态的引用、原生保存和重开单步复位分别留证。桃花林出口补名触及场景指纹，008/009 既有现场以原脚本和绑定的精确差异及新前驱复验续核，原历史事件保留。

2026-11-06 双轨回归保留 009 及 008 桃花林交接的原现场标识。新运行作为适用性证据，引用各自的首条有效指令。
009 以原保存字节在独立编辑器重开、单步和重置。008 出口及进场步骤沿用原编辑器原件，以新运行复核原默认布置。
队伍、运行帧、道具和脚本游标由游戏原件持有。

2026-11-06 明雷追敌回归按实际调用闭包复核受引擎文件变化影响的台账项。含跨图入口、共享调用与场外绑定。
007 空进场沿用原保存和预览回执，补上当前运行的还权现场。迷宫入口以新运行取证并实际保存、重开初态。
其余记录沿用各自的实际运行和编辑器回执，适用范围见归档中的逐现场回执。

008 朝向回归按实际乘漂位置和绘制帧复核，同时核六座雕像的原盘帧。
共同路线改变五个锤击的前置已毁集合。原调用证据按历史现场保留，当前共同路线另记可复验的默认初态。

骑乘站姿复核区分实际移动方向和玩家绘制。006 的朝下站姿和船体起伏通过专项对照，整段仍有差异待核。
008 同路实跑复核转向和六锤击，原保存侧车的实体字段保持适用。007 与 009 以新运行核相关入口，原编辑器回执和历史现场继续保留。

### 有序事件分卷

第二版清单按追加顺序引用同目录 `script-progress/` 下的 gzip JSON Lines 文件。文件名是卷内首条事件的全局序号，从 1 起算。每卷最多 1,024 条，解压后不超过 4 MiB，清单记录条数与压缩文件的 SHA-256。每批另起新卷，跨卷使用同一条历史。第一版内联事件可从原 Git 提交按原顺序读取。[迁移复验](../../../tasks/cards/E2E-LEDGER-1-sharding.md)保留拆分前的定位与校验方法。

```json script-progress-ledger
{
  "kind": "type-pal-script-progress",
  "version": 2,
  "project": "pal",
  "scope": "scene-hooks-and-entity-behavior-steps",
  "eventCount": 48537,
  "parts": [
    {
      "file": "00000001.jsonl.gz",
      "count": 996,
      "sha256": "f9f7dd22fbb0635a1d0e3246f2774ac5b927217f8f9592289f59001f1169270d"
    },
    {
      "file": "00000997.jsonl.gz",
      "count": 1024,
      "sha256": "826b254cf37dc5b74981d3892e47189dbb8e20b15ef0f0001e9d2db3eed27afc"
    },
    {
      "file": "00002021.jsonl.gz",
      "count": 1024,
      "sha256": "4b1aa81d8cc036a53e79abe6e00351781d5207eda95d0ea56125a5470c72bbb0"
    },
    {
      "file": "00003045.jsonl.gz",
      "count": 1024,
      "sha256": "3a9de12002c6a50da8da9400658f03be46cd2d6662a1e77a59dc824a67def3fd"
    },
    {
      "file": "00004069.jsonl.gz",
      "count": 1024,
      "sha256": "068273a7efb547aba6dc0f8e49a0be7c0c5ccb03875044fd16cdd1e7db2ba90e"
    },
    {
      "file": "00005093.jsonl.gz",
      "count": 353,
      "sha256": "0382e8e825542428e41e4e5b165faf07d23d835b087cec06058152bd9258e55b"
    },
    {
      "file": "00005446.jsonl.gz",
      "count": 1024,
      "sha256": "f7b45167fcfe4d8f31c6af5f12036a13cf0073406d5be7dacfb42d3cade775e6"
    },
    {
      "file": "00006470.jsonl.gz",
      "count": 782,
      "sha256": "a89e5d214f4d069382819e676b86493a0d6ad4791af127add638ab65543520d4"
    },
    {
      "file": "00007252.jsonl.gz",
      "count": 1024,
      "sha256": "8f49fe6ac458bd62cfa3ec8e0b9bc65b277836b9c75b4e583a5be7ba0c8e9a37"
    },
    {
      "file": "00008276.jsonl.gz",
      "count": 185,
      "sha256": "2f466e6d12712e506de4650ee9871905030c0249cab9aae2ceb50dd3904bfdc6"
    },
    {
      "file": "00008461.jsonl.gz",
      "count": 1024,
      "sha256": "bd05c920fbf2d5bc09054a13659bb6d9e9de32379d5c3bd3309264efa218dbcf"
    },
    {
      "file": "00009485.jsonl.gz",
      "count": 855,
      "sha256": "328fa75448cfbd93b9b97157bf260ab99a97324165070537fbff4f1f6e5b336f"
    },
    {
      "file": "00010340.jsonl.gz",
      "count": 1024,
      "sha256": "752cc889a324fa22972594b98039898fe5632c414b18554d4d11f78b42aff09b"
    },
    {
      "file": "00011364.jsonl.gz",
      "count": 1024,
      "sha256": "f42da85709d71d29559a3c16876aed38911388d95da2471189e23eaa6eb489b7"
    },
    {
      "file": "00012388.jsonl.gz",
      "count": 1024,
      "sha256": "cf526002f73150b9f6f6b8bee727500ae874ab71d17044722db89ed562fb3c49"
    },
    {
      "file": "00013412.jsonl.gz",
      "count": 433,
      "sha256": "fe85804e8f7187e25a5ed4aee3024d635435af7d4f1abc63a637116cd1114dc4"
    },
    {
      "file": "00013845.jsonl.gz",
      "count": 947,
      "sha256": "52bc96499d106b62964bc88cad03ba2f086734beb542d389c1ae0d159692f187"
    },
    {
      "file": "00014792.jsonl.gz",
      "count": 1024,
      "sha256": "679145cbc0c1b3dd097f0874761f61d261dd8200bb9c39dabc228d3d269adaf1"
    },
    {
      "file": "00015816.jsonl.gz",
      "count": 1003,
      "sha256": "2957c2eac2c2e502d4c23222ac5bf4d42776b133958189075033a5eadfa2472b"
    },
    {
      "file": "00016819.jsonl.gz",
      "count": 1024,
      "sha256": "7e826bad3115215307c6fd1808fb4998f7fb4d55cc2b9ed9a49aa3668a33e9e5"
    },
    {
      "file": "00017843.jsonl.gz",
      "count": 1024,
      "sha256": "9b1d24e6ac9b5b3eeb4530555068661c44739b481fbd2bc6df2058aa63902e80"
    },
    {
      "file": "00018867.jsonl.gz",
      "count": 878,
      "sha256": "8927d8dd15c73256ee82ea71887031041a35c0c5e76c4697e91dfa33da07c9bc"
    },
    {
      "file": "00019745.jsonl.gz",
      "count": 845,
      "sha256": "ea1338eac35c693c61356812663eee6f97390a0f2b48252cda6920bed8e83d9f"
    },
    {
      "file": "00020590.jsonl.gz",
      "count": 1024,
      "sha256": "b25924145ecd00f6e94061cf3ebb20372fd4cebe52a69aa212db51f5b29b8c75"
    },
    {
      "file": "00021614.jsonl.gz",
      "count": 1024,
      "sha256": "f3ce65875353d99623de4f25342461fc6be8da5483e01849a7505c5b50f54f12"
    },
    {
      "file": "00022638.jsonl.gz",
      "count": 1024,
      "sha256": "05c2dc37ff5006a1d0180be2dc151540b5a7a861906672e0fae81d8d32e09bf5"
    },
    {
      "file": "00023662.jsonl.gz",
      "count": 1024,
      "sha256": "81068d7592251f3f4d1ea5119300e852dae5f0ecc81b9708072782003a929632"
    },
    {
      "file": "00024686.jsonl.gz",
      "count": 1024,
      "sha256": "f527cbd628aadccb7ac8406c893535793279e0db4e1e7123b1b5c1e6ef4863d5"
    },
    {
      "file": "00025710.jsonl.gz",
      "count": 1024,
      "sha256": "54993eab947b54ec03e6f03b6e00422bd7060ccd399bc1eaca6c4fdc99ef6f90"
    },
    {
      "file": "00026734.jsonl.gz",
      "count": 103,
      "sha256": "356cff4187b128130bc06916ca7afb3ba58819947d9f6d8a122098ac957ad375"
    },
    {
      "file": "00026837.jsonl.gz",
      "count": 978,
      "sha256": "c174fc16184dda67af7ff2b30760c86d0d083c72291a3a74770073b565f42bec"
    },
    {
      "file": "00027815.jsonl.gz",
      "count": 1024,
      "sha256": "848ce29d3f267fc75b7dcc38867d45dfa4d68926b3a638601550e29e23b10e64"
    },
    {
      "file": "00028839.jsonl.gz",
      "count": 973,
      "sha256": "0485d3ae765e7e97f64c04c1b99ecacd9918dfbfbb9c1d3ab61e0a2385395494"
    },
    {
      "file": "00029812.jsonl.gz",
      "count": 1024,
      "sha256": "3c713056bd73f1ed163db3ed1a02b6eb5bca0c1fdf289f6b0d10f9cbea9d1d1f"
    },
    {
      "file": "00030836.jsonl.gz",
      "count": 1024,
      "sha256": "b2b5da81f4697a4d509f1feec9d09ae270c7491557931c6a3c3037624d3be441"
    },
    {
      "file": "00031860.jsonl.gz",
      "count": 218,
      "sha256": "56081c5f75df68dbe7a551a620f73baa73065db5a62db1e4f4c7c5751ca2eb1e"
    },
    {
      "file": "00032078.jsonl.gz",
      "count": 1024,
      "sha256": "c556b481c73ebf5247fc52f348e1484c77e516f5c77b452a96dab5fbdeb94b67"
    },
    {
      "file": "00033102.jsonl.gz",
      "count": 747,
      "sha256": "c16ef714ddff3c91d38fdddc94674e7d0b9cfd78d2980f461ae4d8931f457ddf"
    },
    {
      "file": "00033849.jsonl.gz",
      "count": 752,
      "sha256": "846c6adbfafdf2432b6299135679ff368aecd6aea1cdeaaae38598a43caa33e6"
    },
    {
      "file": "00034601.jsonl.gz",
      "count": 740,
      "sha256": "68c71f7dbdfce2cd83c5472d29bcf4a2853e85b07ef9e4593d1289e21d0aa137"
    },
    {
      "file": "00035341.jsonl.gz",
      "count": 746,
      "sha256": "dd257eed7f447a2afb2798bc3618607db38dcfd93f075547ef0f3399efadd873"
    },
    {
      "file": "00036087.jsonl.gz",
      "count": 750,
      "sha256": "7cdb53683fb9ea3f16007c9d683a604c6eeccf21ec06110c6064300bc97d7d50"
    },
    {
      "file": "00036837.jsonl.gz",
      "count": 751,
      "sha256": "58167622eff0f434b5c1fae3f3356f135030c02bbf0b01e51306e483e35f978c"
    },
    {
      "file": "00037588.jsonl.gz",
      "count": 744,
      "sha256": "d8807a2e43d3a4a9ff1db599ddc9bbd87b531115af164674617b657e5f84b2d2"
    },
    {
      "file": "00038332.jsonl.gz",
      "count": 363,
      "sha256": "6b1408d02c7fed5c446949383ed5be0495fc53a74aaadc69728d08aff8516526"
    },
    {
      "file": "00038695.jsonl.gz",
      "count": 1024,
      "sha256": "d5c096870bbd4b2fb8deda3a152eee82f8faed3f7b1618d202300eecab5aadcb"
    },
    {
      "file": "00039719.jsonl.gz",
      "count": 1024,
      "sha256": "7f310c5e1140c1fc181004dd3999ce10af047208682ed581ca1760652009b1a0"
    },
    {
      "file": "00040743.jsonl.gz",
      "count": 1024,
      "sha256": "6f74f3a68f02aa568a2a7cd0580640ed6305fe5ba46f5ff59e29cff4e1e0d05a"
    },
    {
      "file": "00041767.jsonl.gz",
      "count": 1024,
      "sha256": "05a64d092dd74e9cd2366a114a061cc6ba7170550e18d611f4d4b3031c0ab836"
    },
    {
      "file": "00042791.jsonl.gz",
      "count": 1024,
      "sha256": "71171ef131894924a2fed3d22c1337466f4ced000ac3f5318993a8a0f07643b5"
    },
    {
      "file": "00043815.jsonl.gz",
      "count": 1024,
      "sha256": "17fd91fba45beab4100ec0b781102bcbe31147ba704569bbc5859b0533973bd5"
    },
    {
      "file": "00044839.jsonl.gz",
      "count": 1024,
      "sha256": "85fae37d00c7283e460c6745080d2542f2b27bd8f0a6158ed7dc985269cfca36"
    },
    {
      "file": "00045863.jsonl.gz",
      "count": 874,
      "sha256": "975f5b18fba83185b2f2c23793334d57814504031b2ece5c88dcb5d4000ebb33"
    },
    {
      "file": "00046737.jsonl.gz",
      "count": 1024,
      "sha256": "74794984cdcd29ea2994171dbdf90d5c9dfd77385ef632da2ecebd0e0c788b37"
    },
    {
      "file": "00047761.jsonl.gz",
      "count": 777,
      "sha256": "5a480aef2ee31631ec501c9316f77d8c0ea4cddfc448097923d5d38da0c9a0ec"
    }
  ]
}
```

## 阻塞与决策

未核入口、缺失原件、版本漂移或尚未完成的编辑器操作保持各自未完成状态。工具只验证身份、
线性记录和已声明的字节边界，依赖完整性与证据语义由独立核验者裁定。删除或改写旧事件不可接受；
确有旧判断错误时追加纠正事件，并保留其原范围。新增或删除canonical步骤须核稳定身份与去向。

## 下一步

后续分片按场景与实体筛选待核现场，核对前驱后按批次追加。每个调用现场的三个轴分别提供可恢复的证据和独立验收。
