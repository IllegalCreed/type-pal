# E2E / 测试文档多维索引：按阶段

Status: current
Owner: Codex（新增索引与 producer 治理维护职责）
Last reviewed: 2026-10-30
Template: governance-index-v1 / 1.0.0

## 目的

选择稳定 E2E 阶段的正式报告，继续查其前驱、checkpoint 与证据；这张表不是顺序执行 runner。

## 范围

当前仅投影 kind=e2e-stage 的 23 个阶段、23 个稳定 ID。跨阶段合同、路线建议和共性审计不混入阶段表。

## 当前状态

阶段行状态来自 catalog：rework 1；verified 22。页面 current 不改变任何阶段的 rework、verified 或其它原状态，也不恢复旧运行授权。

页面 current 仅指导航投影有效；行的出版状态、历史验收与本轮深审分开。原视图没有文档级 Owner 或审查日期，上方责任是本次新增治理职责。
2026-10-16 只记录当时索引规则、来源与导航语义的审查；重新生成不会续期日期，也不授予变化后的正文或下游报告新的审查、runtime/E2E/视觉/coverage 信用。

## 入口与责任

catalog 的 kind 决定是否入表；阶段报告负责合法输入、前驱和录像证据，维护者需先核报告/evidence 配对。
本页由 [generate-testing-index.mjs](../../../scripts/docs/generate-testing-index.mjs) 生成，不能手工维护派生行；人工总入口是 [README](README.md)。

2026-10-30只审版本适用性投影与取消日历期限，不刷新下游执行。

| ID | 文档 | 状态 | Owner |
|---|---|---|---|
| e2e-001 | [001 开场](../e2e/stages/001-opening/report.md) | verified | Codex |
| e2e-002 | [002 客栈住客与赏银](../e2e/stages/002-inn-guests-and-reward/report.md) | verified | Codex |
| e2e-003 | [003 下楼、道士与厨房交代](../e2e/stages/003-kitchen/report.md) | verified | Codex |
| e2e-004 | [004 端菜、赠酒与道士离场](../e2e/stages/004-meal/report.md) | verified | Codex |
| e2e-005 | [005 买虾、报信与返程](../e2e/stages/005-shrimp/report.md) | verified | Codex |
| e2e-006 | [006 求药、出海与仙灵岛入口](../e2e/stages/006-doctor-boat/report.md) | rework | Codex |
| e2e-007 | [007 从仙灵岛码头到迷宫入口](../e2e/stages/007-island-entrance/report.md) | verified | Codex |
| e2e-008 | [008 仙灵岛迷宫与桃花林入口](../e2e/stages/008-fairy-island-maze/report.md) | verified | Codex |
| e2e-009 | [009 桃花林采药与池塘初遇](../e2e/stages/009-fairy-island-pool/report.md) | verified | Codex |
| e2e-010 | [010 水月宫取苗刀与紫金丹](../e2e/stages/010-water-moon-palace/report.md) | verified | Codex |
| e2e-023 | [客栈夜话与赴苗疆托付](../e2e/stages/023-inn-departure/report.md) | verified | Codex |
| e2e-037 | [隐龙窟外到白河村](../e2e/stages/037-baihe-arrival/report.md) | verified | Codex |
| e2e-038 | [韩家求医与分头找药](../e2e/stages/038-baihe-prescription/report.md) | verified | Codex |
| e2e-039 | [白河村采药与炼丹](../e2e/stages/039-baihe-ingredients/report.md) | verified | Codex |
| e2e-040 | [韩家服药与玉佛寺线索](../e2e/stages/040-baihe-recovery/report.md) | verified | Codex |
| e2e-041 | [白河村问路与玉佛寺山门](../e2e/stages/041-jade-gate/report.md) | verified | Codex |
| e2e-042-052 | [玉佛寺、将军冢与赤鬼王战后回村](../e2e/stages/042-052-baihe-return/report.md) | verified | Codex |
| e2e-053-065 | [鬼阴山、鬼阴坛与扬州城外](../e2e/stages/053-065-guiyin/report.md) | verified | Codex |
| e2e-066-081 | [扬州擒贼](../e2e/stages/066-081-yangzhou/report.md) | verified | Codex |
| e2e-082-096 | [蛤蟆山惊变](../e2e/stages/082-096-mountain/report.md) | verified | Codex |
| e2e-097-120 | [京城蝶恋](../e2e/stages/097-120-capital/report.md) | verified | Codex |
| e2e-121-157 | [蜀山与锁妖塔](../e2e/stages/121-157-shushan/report.md) | verified | Codex |
| e2e-158-242 | [苗疆寻药](../e2e/stages/158-242-miao/report.md) | verified | Codex |

### 已记录版本

| ID | 候选 SHA | content | minimumSave | sourceRefs | lastVerified |
|---|---|---|---|---|---|
| e2e-001 | d02278dc0154dd73b5db24388a35c30bb096cc81 | 22 | 11 | 7 | 2026-09-28 |
| e2e-002 | d02278dc0154dd73b5db24388a35c30bb096cc81 | 22 | 11 | 6 | 2026-10-02 |
| e2e-003 | d02278dc0154dd73b5db24388a35c30bb096cc81 | 22 | 11 | 7 | 2026-10-02 |
| e2e-004 | d02278dc0154dd73b5db24388a35c30bb096cc81 | 22 | 11 | 7 | 2026-10-02 |
| e2e-005 | d02278dc0154dd73b5db24388a35c30bb096cc81 | 22 | 11 | 8 | 2026-10-02 |
| e2e-006 | c68d369869dce63cb884e2203dab2b9e53f65e2f | 22 | 12 | 7 | 2026-10-03 |
| e2e-007 | 743be436c70bf3519e1324ec356dafcf0f6d040a | 22 | 12 | 8 | 2026-11-06 |
| e2e-008 | 743be436c70bf3519e1324ec356dafcf0f6d040a | 22 | 12 | 6 | 2026-11-06 |
| e2e-009 | 743be436c70bf3519e1324ec356dafcf0f6d040a | 22 | 12 | 12 | 2026-11-06 |
| e2e-010 | 5af4380bcab0e9d412f874e5bae7c7ce88e68c13 | 22 | 12 | 5 | 2026-11-07 |
| e2e-023 | 38c1547c961460a1516760be1f551baba7489ea3 | 23 | 12 | 5 | 2026-12-05 |
| e2e-037 | 7558b3415ecbf9844642890b0f29fccc2fb8fdec | 23 | 12 | 8 | 2026-12-24 |
| e2e-038 | 9b29f6780ed4c01c467531e63c968fe589751694 | 23 | 12 | 8 | 2026-12-26 |
| e2e-039 | c9eccfa9892afa4b0f835756cc76dca66a1e442c | 23 | 12 | 10 | 2026-12-26 |
| e2e-040 | d7f318ba9767dca9fa5e78d88f0bf99d3013957f | 23 | 12 | 10 | 2026-12-26 |
| e2e-041 | 0e6e19b9245aede1da7410170e0f7fe75ad7ccb2 | 23 | 12 | 10 | 2026-12-26 |
| e2e-042-052 | 6c2b43cb427d660b1e4e4ce94211d431192dda85 | 23 | 12 | 26 | 2026-12-26 |
| e2e-053-065 | 9c76482d50642aa1fe8314640aa472fdf0487268 | 23 | 12 | 27 | 2026-12-27 |
| e2e-066-081 | b52616fe5fda91753ede1353c35c39848857e47b | 23 | 12 | 32 | 2026-12-27 |
| e2e-082-096 | b52616fe5fda91753ede1353c35c39848857e47b | 23 | 12 | 34 | 2026-12-27 |
| e2e-097-120 | 7133fee50e91d9476cde4db2c207a376757b7191 | 23 | 12 | 48 | 2026-12-28 |
| e2e-121-157 | 227854998c932aa322b023358724381a98f51eb4 | 23 | 12 | 23 | 2026-12-30 |
| e2e-158-242 | ceb8975bb5916a04b6288dd44a2da7ec48e0478a | 23 | 12 | 51 | 2027-01-01 |

只读对比：在仓库根运行 `node scripts/docs/testing-revisions.mjs`。HEAD不同不单独判过时；matching/changed/unknown按[版本适用性](../governance.md#版本适用性)解释，不授新的E2E信用。

## 证据与下一步

业务来源为 [catalog.json](../catalog.json)；原始报告、SHA、输入、oracle 与执行证据须继续沿目标正文回读，不能由本索引补证。
模板与源保真边界见 [L 冻结设计](../../phase-governance/reviews/20261016-testing-index-design.md)。本轮只替换同路径索引版式，不 supersede 下游报告或其历史结论。
缺来源、成员或链接不一致、重生成丢章节时停止接收；先在对应事实源解释并审查变更，再运行公开生成命令及完整文档门。真实语义 scope 改变须新审查和 review 记录，不能刷日期或 SHA 代替核读。
