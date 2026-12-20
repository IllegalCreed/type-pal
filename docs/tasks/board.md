# 项目任务看板

Status: current
Owner: Codex（分类与分工维护；各卡 Owner 负责事实写回）
Last reviewed: 2026-12-20
Template: governance-index-v1 / 1.0.0

## 目的

在同一入口区分长期质量治理、第二阶段功能开发和第三阶段储备，明确当前状态、阶段、依赖和下一步。
任务卡保存执行事实，本看板安排分工；[生成任务索引](cards/index.md)负责全量检索，[任务入口](README.md)负责导航。

## 范围

- 包含四条长期质量线、未终态任务和已有规划的依赖顺序；规划行不是新任务卡，也不授 build。
- 完成/取消任务从活动表退出，历史仍从生成索引及[原看板快照](archive/board-history/board-20261004.md)检索；不为分类搬文件、重编号或复制报告。
- 分类整理不验收产品、E2E、视觉、coverage 或部署，不把长期治理全量完成设为功能开发的共同前置。

## 当前状态

续办以PR40合并提交 `eb223e8ae7b9f0062cbbaaf9869e890b6a974c91` 为基点；当前事实按本候选任务卡与原始证据核对。表内英文状态严格取本树任务卡顶部；
“候选已接收”“代码已合入”“整卡 done”分别解释，不能相互替代。旧卡状态已按有限后继接受、主线归属与真实剩余义务对账，不照旧诊断重复开工。

- 文档治理：DOCS-FULL-TEMPLATE-1及五张治理子卡已完成；4536活动/6历史退役、严格待办与完整性0。GLM四包非作者accept及远端399工具/20222覆盖率测试、lint6681零诊断已实取，PR38已依保护规则合入main 75929310。长期规范继续生效，后续新增与清理另按实际范围推进。
- 006：技术与用户观感接收按后继 `33cfb9ad89f8696802b7c2ec466fbc93cccf8149` 及当前原卡范围复用；本候选原卡已明确船身起伏补修后11入口/10状态，不把前轮12/11推广成新同版全测。原技术/用户接受与文档/集成停止线均已闭合，任务done；不重做已闭合NPC和视觉，不授新剧情或音频信用。
- 四类取物：N6B-ITEM-FLOWS-1 与开盖试点 PAL-SHARED-CHEST-1 均已 done，完成依据从生成任务索引定位原卡。实现及清理经 PR #48–#50 合入。用户于 2026-11-07 明确接受新版参数表单与 008–010 分屏回归。Q2 已完成仙术、道具、装备、敌人、战场与剧情起战的逐项双端实测和复验。各项证据与原速分屏可从覆盖报告查阅。 [覆盖报告](../testing/domains/cross-phase/battle-foundation/report.md)
- 代码治理：本轮46张旧在办卡实质对账后，34张有限done、10张review、2张draft；终态卡已退出下表，原文和失败不改。剩余12张分别有产品/视觉或测试宿主范围内的未完义务，原全仓告警与未合main不再作为泛化阻塞。逐文件质量仍取[代码账本](audits/code-quality-file-ledger.md)，本次不新授whole-file信用。

## 入口与责任

- Codex 维护本看板、状态一致性和跨工作包依赖；实现仍按原卡单一 Owner 与白名单执行。
- [长期质量治理](#长期质量治理)：代码、文档、仓库瘦身、测试与覆盖率。
- [第二阶段功能开发](#第二阶段功能开发)：E2E、公共脚本与模式、实体初态、脚本内容、发布闭环。
- [第三阶段储备](#第三阶段储备)：完整美术构件还原及其它后续方向。
- 从[任务入口](cards/README.md)读准入和状态规则；新状态先写回原卡，再生成索引并更新本表。

## 长期质量治理

常驻方向与有限批次分开：方向长期存在，每批有明确范围和完成出口。文档治理核保留内容的准确性，仓库瘦身核文件是否仍需存在。

| 工作线 | 唯一事实入口 | 当前状态 | 阶段 | 依赖 | 下一步 |
|---|---|---|---|---|---|
| 代码治理 | [逐文件账本](audits/code-quality-file-ledger.md)、[质量规范](../engineering/guides/code-quality.md) | 持续；当前批次与存量分开 | 跨第一/二阶段及工程工具 | 真实 caller、风险与单一 Owner；不等覆盖率目标才推进 | 核下表旧卡收口义务；新批从实际 pending 选有限模块，复用有效证据 |
| 文档治理 | [质量与验收](../engineering/guides/document-quality.md)、[生成任务索引](cards/index.md) | 本全量批次done；日常增量持续 | ops / 跨阶段 | 原固定接受/来源及真实变更范围 | 新增或变更按公共合同接入；不重复治理已接受正文 |
| 仓库瘦身 | [产物退出流程](../engineering/guides/agent-workflow.md#任务产物收口用户-2026-11-02-固化)、[长期覆盖清单](../engineering/guides/agent-workflow.md#长期清理覆盖范围) | 本批本地清理done；长期方向持续 | 全仓 / 文件与本地Git资源 | 当前归属/会话占用、未提交及忽略内容、真实消费者与可恢复来源 | 本批统一PR；后续任务按现行流程收口新产物，保留活跃开发与有Owner/触发的必要恢复资料 |
| 测试与覆盖率 | [测试治理](../testing/governance.md)、[官方 fast 基线](../../scripts/coverage/baseline.fast.json)、[测试目录](../testing/indexes/README.md) | 持续；基线已有，按真实业务缺口补强 | 跨第一/二阶段 | 合法输入、真实 caller/oracle、排重；集中窗口核官方门 | 结合当前模块补关键未覆盖分支、精简弱测试；不以例数/总比例替代质量 |

### 游戏运行、内容与作者工具

| ID | 原任务入口 | 状态 | 阶段 | 依赖 | Owner / 下一步 |
|---|---|---|---|---|---|
| GAME-RIX-BUILD-OUTPUT-1 | [DOS 音源重建保护](cards/GAME-RIX-BUILD-OUTPUT-1.md) | draft | 第一阶段 | 隔离重建探针 | Codex / 生成物写入待裁定 |
| REFORGE-SCRIPT-ENTRY-IDENTITY-1 | [交互和等待身份](cards/REFORGE-SCRIPT-ENTRY-IDENTITY-1.md) | build | 第二阶段 | 合法实体名、开发检查点 | Codex / 登记键和工具可修，交互分派待裁定 |
| ED-BATTLEFIELD-ID-EXHAUSTION-1 | [战场建议编号耗尽](cards/ED-BATTLEFIELD-ID-EXHAUSTION-1.md) | draft | 第二阶段 | 编号已达上限 | Codex / 新建入口待裁定 |
| ED-HOSTILE-CHASE-FIELDS-1 | [明雷追逐参数](cards/ED-HOSTILE-CHASE-FIELDS-1.md) | draft | 第二阶段 | 输入和保存范围 | Codex / 提交前检查待裁定 |
| ED-SCRIPT-INSERT-DEFAULTS-1 | [搭话模板与动作插入](cards/ED-SCRIPT-INSERT-DEFAULTS-1.md) | draft | 第二阶段 | 说话人与精灵用途 | Codex / 两种插入的默认值待裁定 |
| ED-SPRITE-FRAME-ACTION-REF-1 | [删除源帧与动作引用](cards/ED-SPRITE-FRAME-ACTION-REF-1.md) | draft | 第二阶段 | 动作只剩一帧 | Codex / 仍在引用时的删除行为待裁定 |
| ED-PREVIEW-STEP-OWNER-1 | [不同实体预览步骤](cards/ED-PREVIEW-STEP-OWNER-1.md) | draft | 第二阶段 | 预览完整来源 | Codex / 切换对象的选择待裁定 |
| ED-SCENE-TOOLBAR-HINT-1 | [场景工具栏操作说明](cards/ED-SCENE-TOOLBAR-HINT-1.md) | draft | 第二阶段 | 窄屏长文本 | Codex / 完整呈现待裁定 |
| ED-REORDER-FOCUS-SCOPE-1 | [排序后切换对象的焦点](cards/ED-REORDER-FOCUS-SCOPE-1.md) | draft | 第二阶段 | 同名图层切换 | Codex / 焦点回调待裁定 |
| CONTENT-ENTITY-ACTION-INPUTS-1 | [预制动作输入](cards/CONTENT-ENTITY-ACTION-INPUTS-1.md) | draft | 第二阶段 | 作者页与播放指令 | Codex / 播放器拒绝的动作起点待裁定 |
| CONTENT-ITEM-SKILL-INPUTS-1 | [物品与技能输入](cards/CONTENT-ITEM-SKILL-INPUTS-1.md) | draft | 第二阶段 | 打开和保存工程 | Codex / 价格、施法及习得异常待裁定 |
| CONTENT-GROWTH-BOUNDS-1 | [满级经验与单次成长](cards/CONTENT-GROWTH-BOUNDS-1.md) | draft | 第二阶段 | 自定义工程 | Codex / 已以有界回放确认超长计算，待裁定 |
| REFORGE-HIDDEN-CHASE-RESTORE-1 | [隐藏中的追逐恢复](cards/REFORGE-HIDDEN-CHASE-RESTORE-1.md) | draft | 第二阶段 | 存档现场 | Codex / 已复现重复写入差异 |
| REFORGE-BATTLE-SOUND-READINESS-1 | [战斗回合音效准备](cards/REFORGE-BATTLE-SOUND-READINESS-1.md) | draft | 第二阶段 | 预算保留 64 | Codex / 先核实际选招与工作集 |

### 文档治理：已完成批次

全量父卡、catalog/registry存储、原生JSON/Vitest与记录可信度五子卡已经按后继有效接受和最终主线硬门收口，006任务仅复用原技术/用户判断解除集成停止线。终态卡从活动分工退出，通过[生成索引](cards/index.md)检索；旧R波撤信不恢复，未知历史来源不认证。

### 代码治理：角色与指令表单

原两项脚本留审已闭合。静态路线和真实预览在两种屏宽均经过中间位置，脚本会话与诊断的集中门已完成。逐文件和画面原件见[会话与轨迹归档](evidence/QUALITY-EDITOR-SCRIPT-SESSIONS-1.tar.gz)。

### 代码治理：作者工程生命周期

作者工程生命周期窗口完成 100 个原路径的八维核验，开发素材读流已验收。逐文件结论和集中门见[复验归档](evidence/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.tar.gz)。

后继三个留审已闭合。`QUALITY-DOC-GOVERNANCE-TOOLS-1` 完成 21 个原待核文件，五个承接路径单列。后继范围从[任务索引](cards/index.md)查阅，集中质量门见[复验归档](evidence/QUALITY-DOC-GOVERNANCE-TOOLS-1.tar.gz)。

### 代码治理：编辑器作者引用和物品工作台

`QUALITY-EDITOR-REFERENCE-INDEX-1` 处置 45 个原 pending。物品工作台最后一项留审由 `QUALITY-EDITOR-DATA-WORKBENCHES-1` 收口，已修正图标在途归属和开战表单的敌队选择。 [本窗复验归档](evidence/QUALITY-EDITOR-DATA-WORKBENCHES-1.tar.gz)

全仓检查按原命令的组成门分段通过。整条 `pnpm check` 两次均 exit 1，先遇到设计系统校验失败，后遇到本机 Chrome 看门狗超时。官方 fast 覆盖率和主线保护基线复算通过。各次执行与逐文件依据见[证据归档](evidence/QUALITY-EDITOR-REFERENCE-INDEX-1.tar.gz)。

### 代码治理：内容资产批次留项

[Game 收口后的关闭复核](cards/QUALITY-POST-GAME-ACCEPTANCE-AUDIT-1.md)汇总 #68–#73 的对账、同类扩查和定向返工。物品操作专测在 #74 合入后已补真实同时在途的回归。[占位精灵与 FBP 预览的输出所有权](cards/MIGRATION-BATTLE-PLACEHOLDER-OUTPUT-OWNERSHIP-1.md)已通过隔离回归，统一门随稳定窗口执行。

[Reforge 呈现治理窗口](cards/QUALITY-REFORGE-PRESENTATION-1.md)保留 #73 合并和首轮撤回的原时点统计。物品操作实现本轮恢复保留，专测裁定与现行证据见[合入后收口](cards/QUALITY-POST-GAME-ACCEPTANCE-AUDIT-1.md#q2-合入后的文件收口)。

迁移五张后继卡的六个原 review 路径已有独立验收，经[生成任务索引](cards/index.md)查看各自修复。集中验证由当前窗口记录。Reforge 的音频、入口、时钟和菜单未决取舍由该卡列出具体解除条件。

[资源引用登记诊断](cards/CONTENT-ASSET-RECORD-OWNERSHIP-1.md)与 Content 物品世界夹具已核实际入口。#74 后原有六项已收口。后继场景、资源与呈现项已逐文件复审。两处获批旧出口已[退役并迁移有效测试](cards/QUALITY-REFORGE-PRESENTATION-1.md#地图和-midi-旧出口退役)。BGM 与 MIDI 试听的最后两项留审经[配套升级和真实退出](cards/QUALITY-REFORGE-PRESENTATION-1.md#spessasynth-配套升级与真实退出)收口。[PR #76](https://github.com/IllegalCreed/type-pal/pull/76) 已合入，main 的文档和覆盖率 CI 已通过。分组件门保留于[集中收尾](cards/QUALITY-REFORGE-PRESENTATION-1.md#pr-集中收尾)。

### 代码治理：Reforge 战斗与 PAL 发布

Reforge 战斗治理已完成本窗口。账本为 1,492 closed、0 review。#77 的 31 条留审中，26 条原路径验证、5 条旧专测迁移退役。普通战斗和试打都在准备期校验动画配置。[生成任务索引](cards/index.md)可查两张终态卡。

[凤纹手绢旧方案退役](cards/MIGRATION-PAL-HANDKERCHIEF-SCHEME-1.md)由 Codex 在同树核验。用户批准清理主线剧情已经替代的自动方案并校准实际发布计数。

### 代码治理：Reforge 场景作用域

`QUALITY-REFORGE-SCENE-OWNERSHIP-1` 完成 96 个原 pending 并闭合基点两个 review。场景实体地址和旧编译出口退役随本窗收口，同由[生成任务索引](cards/index.md)查阅。SAVE12 游标与场景引用在后继窗口通过真实 codec 和恢复入口验证，账本的唯一存档留审已闭合。

### 代码治理：编辑器精灵动作与编排

`QUALITY-EDITOR-SPRITE-AUTHORING-1` 完成 100 个基点原路径，含 56 个验证保留及 44 个按职责退役。42 个承接路径单列。精灵动作、路由、完整场景地址、双库过期删除及候选键盘选择的依据见[逐文件与执行归档](evidence/QUALITY-EDITOR-SPRITE-AUTHORING-1.tar.gz)。两份在飞共用夹具等原 Owner 释放。

`QUALITY-EDITOR-CATALOG-RECIPES-1` 完成 99 个基点原路径。82 个验证保留，17 个按实际职责退役，19 个承接路径独立验收。集中质量门及失败复跑见[执行归档](evidence/QUALITY-EDITOR-CATALOG-RECIPES-1.tar.gz)。

导航与地图留审（`QUALITY-EDITOR-NAVIGATION-MAP-REVIEWS-1`）已有 12 个实现通过定向验收，旧导航及两份共用转发夹具已按实际归属退役。本次最后两项已退出逐文件留审。[地图指针归属](cards/EDITOR-MAP-POINTER-OWNERSHIP-1.md)和[战场大预览](cards/EDITOR-BATTLEFIELD-PREVIEW-REVISION-1.md)各自保持 review，已补正式回归。

[地图查表](cards/EDITOR-MAP-DOCUMENT-LOOKUP-1.md)和[地图数值边界](cards/EDITOR-MAP-PATCH-VALUE-DOMAIN-1.md)保持 review。已批准的修复与各自红例沿地图命令窗口交付。

### 代码治理：最近完成的文件批次

`QUALITY-DOC-SOURCE-ADMISSION-1` 复核文档来源、脚本普查和运行时边界，完成 101 个原待核路径的处置及 2 个原留审。原路径中保留 59 个，合并或退役 42 个。新增路径另计 44 个验收、33 个待核。任务卡从[生成索引](cards/index.md)进入，集中验证见[复验包](evidence/QUALITY-DOC-SOURCE-ADMISSION-1.tar.gz)。

`QUALITY-EDITOR-PROJECT-AUTHORING-1` 闭合 9 个原 review，完成 74 个原 pending。逐文件结论与集中门原件见[执行归档](evidence/QUALITY-EDITOR-PROJECT-AUTHORING-1.tar.gz)。

地图和场景工作台（`QUALITY-EDITOR-MAP-WORKSPACES-1`）完成 98 个原 pending 的逐文件处置。集中验收见[执行归档](evidence/QUALITY-EDITOR-MAP-WORKSPACES-1.tar.gz)。

`QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1` 完成 99 个原 pending 的逐文件处置。41 个保留、58 个按职责退役，33 个接替路径单列。按实际作者入口验证地图选择、图章及瓦片集，原件见[集中归档](evidence/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1-window.tar.gz)。

`QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1` 完成 73 个原 pending 的逐文件处置，含 24 个保留路径与 49 个按实际职责合并或退役的路径。68 个承接路径单列，3 项留审。法术声音及草稿、战斗和大世界源帧、两种精灵导入的回归见[逐文件与执行归档](evidence/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.tar.gz)。

`QUALITY-EDITOR-PREVIEW-LIFECYCLES-1` 核过 78 个原 pending 路径。图片、WAV 和过场视频的交错撤销归 `EDITOR-MEDIA-UNDO-REVISION-1`。两张卡可从[生成任务索引](cards/index.md)查看，逐文件依据、测试承接与原件见[集中归档](evidence/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.tar.gz)。

`QUALITY-EDITOR-AUTHOR-COMMANDS-1` 完成 94 个原 pending 的逐文件处置。60 个路径验证保留，34 个旧路径按职责退役或合并，10 个接替路径单列。从[生成任务索引](cards/index.md)查看本轮范围和执行归档。

`QUALITY-MIGRATION-SOURCE-PROJECTIONS-1` 已完成 98 个原 pending 文件的逐文件处置。合并时新增 100 条关闭登记，七项留审。当前后继裁定从上方回溯卡进入。集中门的完整结果见[单一执行归档](evidence/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.tar.gz)。

内容资产后继复核已处理 13 个原 review 文件，其中 8 个实现已验证、5 个旧专测路径退役。四个承接测试和夹具按实际职责独立登记。 [后继执行归档](evidence/QUALITY-CONTENT-ASSET-REVIEW-CLOSEOUT.tar.gz)

`QUALITY-CONTENT-ASSET-CONTRACTS-1` 已接受 Content 校验和夹具、Editor 资源工具及 Reforge 资源和呈现事务的 97 个原文件，当时 14 个进入后继复核。ActiveScene 两个证据绑定归活跃 E2E 的文件保持 pending。质量门和必要失败复验见[单一执行归档](evidence/QUALITY-CONTENT-ASSET-CONTRACTS-1.tar.gz)。

`QUALITY-PHASE1-PENDING-93-1`：原game78/pal-extract15已逐文件接受，含6项获准整改与旧回合15合同返工；Codex单一Coding Owner。中央3667/970/0/2697；原93不按拆分目的路径重复计数。组成门及必要失败恢复见[唯一回执](evidence/QUALITY-PHASE1-PENDING-93-1/README.md#集中门最终组成与必要返工)，旧撤回不恢复。文件批次done不预授PR/main未来结果；发布按同一治理分支保护检查执行。

`QUALITY-CONTENT-REFERENCES-1` 已完成 101 个原文件，七个风险文件在该批发布时留为 review。全仓、覆盖率、lint 和账本的实际回执见[唯一执行归档](evidence/QUALITY-CONTENT-REFERENCES-1-execution.tar.gz)。

### 代码治理：内容引用风险留项

七项内容引用留项已按五张卡收口，原实现均已验证。新增帧容量专测单列，集中门见[后继执行归档](evidence/QUALITY-CONTENT-REFERENCES-1-review-closeout.tar.gz)。

### 代码治理：既有批次与卡面收口

下表仅保留本轮对账后仍未终态的11张卡，范围与下一步取原卡当前层；不能把登记风险当作已证玩家缺陷。
后继[pre94 回执](evidence/QUALITY-PRE94-RETROSPECTIVE-1/final-pre94-gates/README.md)、
[52 文件收口](evidence/QUALITY-REVIEW-52-CLOSEOUT-1/README.md)、[第三窗口收口](evidence/QUALITY-PENDING-100-3/local-closeout.json)
和[语言资源批次](evidence/QUALITY-GAME-LOCALIZATION-1/README.md)按各自版本消费；不能把旧 coverage/act 阻塞当成今天统一门仍红。
Codex按原卡现有范围推进剩余有界工作，复用已核原件；新的产品取舍与真实缺口各自准入，不重做已接受范围。

| ID | 原任务入口 | 卡面状态 | 阶段 | 当前剩余范围 | 下一步 |
|---|---|---|---|---|---|
| CODE-QUALITY-103 | [editor残余测试逐文件复核](cards/CODE-QUALITY-103-editor-residual-tests-review.md) | review | 第二阶段 | 仅P1 puppet自动battleOnly的产品选择；测试及旧发布已承接 | 明确可见before/after后交用户裁定，不夹改行为 |
| QUALITY-EDITOR-DIAGNOSTICS-1 | [editor测试诊断清理](cards/QUALITY-EDITOR-DIAGNOSTICS-1.md) | review | 第二阶段 | 共享host挂起/异常清理及C01三个oracle候选 | 按原卡真实caller窄核root/DOM/spy恢复与指定oracle |
| QUALITY-EDITOR-DIAGNOSTICS-2 | [C02宿主与删除生命周期](cards/QUALITY-EDITOR-DIAGNOSTICS-2.md) | review | 第二阶段 | 共享host pending/失败退出与清理独验 | 只核已有harness catch/finally及实际caller |
| QUALITY-EDITOR-DIAGNOSTICS-3 | [C02导入与历史回流](cards/QUALITY-EDITOR-DIAGNOSTICS-3.md) | review | 第二阶段 | 原挂起输入的导航/退出清理证据 | 复用29例与反控，补具体故障路径，不全库重扫 |
| QUALITY-EDITOR-DIAGNOSTICS-4 | [Kimi战斗精灵工作流](cards/QUALITY-EDITOR-DIAGNOSTICS-4.md) | review | 第二阶段 | C02/C03 host前提及六工作流复用范围 | 跟随共享host有界接受，再核本卡六工作流 |
| QUALITY-EDITOR-UPLOAD-DIAGNOSTICS-1 | [C03向导真实异步等待](cards/QUALITY-EDITOR-UPLOAD-DIAGNOSTICS-1.md) | review | 第二阶段 | 原四scope完整非作者据证接受；作者已交付 | 核before/after/native/身份转移，仅矛盾再展开 |
| GAME-ACTION-QUEUE-TIE-ORDER-1 | [第一阶段同速队列](cards/GAME-ACTION-QUEUE-TIE-ORDER-1.md) | review | 第一阶段 | 真实动画/dualMove的功能表现接受 | 按原两敌一玩家/seed5范围观察动作先后 |
| GAME-MAGIC-NUMERIC-ASSIGNMENT-1 | [第一阶段法术数值赋值](cards/GAME-MAGIC-NUMERIC-ASSIGNMENT-1.md) | review | 第一阶段 | 原授权的有限caller/数值域及功能展示 | 按原卡seed/正防御边界核实际可见结果 |
| QUALITY-BATTLE-MAGIC-PARITY-1 | [pre-94战斗机制counter](cards/QUALITY-BATTLE-MAGIC-PARITY-1.md) | review | 第一阶段 | 原卡明示的浏览器功能表现；机制窄修已接受 | 先核合法caller，再按原批准核模拟选靶/防御/复活 |
| QUALITY-RLE-COMMAND-TRUTH-1 | [PAL资源来源规则](cards/QUALITY-RLE-COMMAND-TRUTH-1.md) | review | 跨阶段 / 资源 | 当前canonical格式/decoder catch判别力边界 | 核合法大图与caller合同，不默认扩大格式修复 |
| GAME-OUTSIDE-MAGIC-DISABLED-1 | [大世界法术显示与禁用](cards/GAME-OUTSIDE-MAGIC-DISABLED-1.md) | draft | 第一阶段 | 未批③：已学法术显示真值与可用范围 | 先核DOS实机或用户产品选择，保持draft |

战斗回合返工已并入上述有限批次收口，旧15VALID/accept永久撤回；原卡由[生成索引](cards/index.md)按需追溯，不再保留活动席位。

## 第二阶段功能开发

依赖主线沿既定[路线](../phase2/roadmap.md)与[能力地图](../phase2/capability-map.md)推进：
薄 E2E（前十段、四种取物 canary、编辑保存重开试玩）→ N6b 窄版 → 同一基线复验 → 完整战斗/剧情与编辑器综合验证 → 录制与发布闭环。
代码、文档和覆盖率按影响范围提供门禁，不要求全部存量先清零。实体初态与脚本用途整理随实际剧情一起推进。

010 已完成同路双轨、终档存读与作者分屏验收。苗刀箱续查的开启帧仍在预览台账待核。[010 正式报告](../testing/e2e/stages/010-water-moon-palace/report.md)

### 当前执行任务

| ID | 原任务入口 | 卡面状态 | 阶段 | 依赖 / 当前范围 | Owner / 下一步 |
|---|---|---|---|---|---|
| E2E-PILLAR-CINEMATIC-1 | [末柱至雪崖首句](cards/E2E-PILLAR-CINEMATIC-1.md) | review | 双端分片 E2E | 同局双端逐帧、交付拦截、编辑器预览和带声分屏已复验 | Codex / 原速分屏交作者查看 |
| PAL-ENTRY-FADE-1 | [场景淡入与前景正文](cards/PAL-ENTRY-FADE-1.md) | review | Reforge 入场编排 | 同局双端、脚本权属及编辑器初态已复验到首句 | Codex / 原速分屏交作者查看 |
| E2E-018-1 | [客栈守门与卧房救人](cards/E2E-018-1-inn-bedroom-rescue.md) | review | 双端分片 E2E | 从各自 017 终档验证楼梯守卫、柴房密道、麻袋、战斗与还权 | Codex / 速胜、原生结算与战后还权已双端复验，新版分屏供作者验收 |
| E2E-020-1 | [水月宫重返与姥姥临终托付](cards/E2E-020-1-palace-farewell.md) | review | 双端分片 E2E | 从各自 019 终档入宫，完成托付及墓前拜别 | Codex / 双端复验和作者观感验收通过，待集成 |
| E2E-021-1 | [仙灵岛返航与客栈门外报信](cards/E2E-021-1-inn-door-return.md) | review | 双端分片 E2E | 020 墓前终档至客栈门外对白后的自由行动 | Codex / 双端复验和作者观感验收通过，待集成 |
| E2E-022-1 | [余杭客栈伏击与安顿灵儿](cards/E2E-022-1-inn-ambush.md) | review | 双端分片 E2E | 从各自 021 终档进客栈，实打剧情 Boss 并完成战后演出 | Codex / 双端复验和作者观感验收通过，待集成 |
| E2E-023-1 | [客栈夜话与赴苗疆托付](cards/E2E-023-1-inn-departure.md) | review | 双端分片 E2E | 从 022 客房到大厅、走廊夜话和次晨托付 | Codex / 正式测试已登记，作者验收通过，待集成 |
| E2E-024-1 | [客栈启程与苏州码头登陆](cards/E2E-024-1-suzhou-arrival.md) | review | 双端分片 E2E | 从 023 李大娘房内终档，经物品、装备、会合与坐船，到苏州还权 | Codex / 双端实测和作者验收通过，确认第一章止于苏州码头，候选待集成 |
| E2E-025-1 | [苏州城外初遇林月如](cards/E2E-025-1-suzhou-encounter.md) | review | 双端分片 E2E | 从 024 苏州码头到初战胜利、银花长贵离场后还权 | Codex / 双端复验、七项预览及新版作者验收通过，候选待集成 |
| E2E-026-1 | [折返营救林月如与入苏州](cards/E2E-026-1-suzhou-rescue.md) | review | 双端分片 E2E | 从城外被绑处到两次折返、营救及还魂后进城 | Codex / 双端复算及预览通过，原速带声分屏待作者验收 |
| E2E-027-1 | [苏州赌坊解围与刘晋元告辞](cards/E2E-027-1-suzhou-jinyuan.md) | review | 双端分片 E2E | 由 026 城门到刘晋元告辞后逍遥还权 | Codex / 双端复算及预览通过，作者验收通过，候选待集成 |
| E2E-027-MARKET-1 | [苏州过夜前的街市支线](cards/E2E-027-MARKET-1.md) | review | 双端分支 E2E | 从 026 城门核过夜前的两个孩子 | Codex / 两条分屏作者验收通过，候选待集成 |
| E2E-027-CITY-1 | [苏州城其余支线与客栈阻拦](cards/E2E-027-CITY-1.md) | review | 双端分支 E2E | 城郊、赌坊战前、唤醒前及次晨回访 | Codex / 23 条双端分支与预览已复核，分屏待作者验收 |
| E2E-028-1 | [叫醒灵儿与林家堡擂台前停步](cards/E2E-028-1-suzhou-arena.md) | review | 双端分片 E2E | 从 027 客房到比武招亲触发前 | Codex / 双端复算及预览通过，擂台前停步分屏待作者验收 |
| E2E-R4-1 | [路线驱动与合法检查点薄基线](cards/E2E-R4-1-route-and-checkpoint-foundation.md) | build | 第二阶段与双阶段对照 | 同引擎真实前驱与检查点，完整战斗专项后置 | Codex / 001–010 已分段验收，N6b 同基线复验与用户视觉已收口；010 正式终档为 011 前驱 |
| E2E-005-1 | [买虾出门与香兰报信](cards/E2E-005-1-shrimp-errand-and-xianglan-news.md) | review | 第二阶段；双阶段对照 | 原卡技术接收与用户观感分开；005 也是 006 前驱 | Codex / 核后继连续链和用户裁决覆盖范围，回写原卡；后继跑通不自动接收未覆盖专项 |
| E2E-005-SHOES-1 | [丁秀兰赠布靴支线](cards/E2E-005-SHOES-1.md) | review | 双端分片 E2E | 各自 004 正式终档接首次出客栈，独立验证赠靴及复谈 | Codex / 双端正式与录像复比通过，原速带声分屏待作者过目 |
| PAL-CH1-ACTOR-CURATION-1 | [第一章人物提取与实体关联](cards/PAL-CH1-ACTOR-CURATION-1.md) | draft | 第二阶段 / 作者内容 | 李大娘为本轮试点，其余 001–024 相关人物待核 | Codex / 按分片核身份、场景实例和对白引用 |
| ED-ENTITY-STATE-PLAN-1 | [实体状态方案与编辑器预览](cards/ED-ENTITY-STATE-PLAN-1.md) | review | 第二阶段 | 初态编排UI已获用户接受；跨场景预览已接入，006船入口到仙灵岛对白/暂停/返回实页通过 | /root/ui_affordances / Codex；编辑选择与起播视角保持，载具/音乐等预览桩限制保留；001–006当前场景静态前态与保存已在R4有限收尾，完整现场恢复不外推 |
| SCRIPT-AUTHOR-2 | [脚本用途命名与编排整理](cards/SCRIPT-AUTHOR-2-readable-inn-choreography.md) | build | 第二阶段 / 作者内容 | 已核正文、真实调用和 E2E 现场；保存 counter 已有后继闭合 | Codex / 按实际剧情补用途名、整理复杂流程；不猜未读剧情、不恢复退役转换规则 |

### 已有规划的后续工作

这些行只指向已有规范/规划，没有另建任务状态源；实际开工仍从原方向核定有限任务范围。

| 工作 | 已有入口 | 当前状态 | 阶段 | 依赖 | 下一步 |
|---|---|---|---|---|---|
| 完整战斗、剧情与编辑器 E2E | [E2E 合同](../testing/e2e/contract.md)、[阶段路线](../phase2/roadmap.md) | 001–010 和 N6b 已完成，Q2 逐项验收进行中 | 第二阶段 | 当前 content23 同基线复验已完成；编辑器综合前核敌队大目录滚动 | 逐项执行 Q2，后续接续 Q1 全剧情和空白工程创作保存试玩 |
| 录制与第二阶段发布闭环 | [能力地图](../phase2/capability-map.md)、[路线图](../phase2/roadmap.md) | 后续收口；不是当前已交付 | 第二阶段 | Q1/Q2 与编辑器工作流；当前 canonical 工程资源闭包 | 按既定顺序核 capture/录制、A1 版本化预制库、A8 独立可玩包及干净环境 E2E |

## 第三阶段储备

| 工作 | 已有入口 | 当前状态 | 阶段 | 依赖 | 下一步 |
|---|---|---|---|---|---|
| 从碎 tile 还原完整游戏美术构件 | [构件提取、房间重绘与场景脚本迁移](../phase3/map-reconstruction.md)、[D32](../phase2/decisions.md#d32--构件化地图重建与拆房迁移归第三阶段2026-09-28) | 方向已确认；设计 draft，未 build | 第三阶段 | 第二阶段范围保持；试点先核原始像素、遮挡高度、地图/脚本坐标与引用迁移 | 从一扇门/一个房间试点，再扩完整构件、刷绘和重建；不是第二阶段 E2E 前置，也不等于自有素材替换 |
| 自有素材替换及其它第三阶段方向 | [第三阶段 backlog](../phase3/backlog.md) | 候选池，按原决定分别排期 | 第三阶段 | 第二阶段发布边界与各方向自己的前提 | 开工时核当前范围；不借本次导航整理提前实施或改变阶段 |

## 证据与下一步

- PR40/41的状态对账与产物清退已交付；本轮本地资源批次已收齐106个旧分支、15棵手工工作树、用户删除的S53及已核临时载体，5棵活动工作树保护。已完成卡经[生成索引](cards/index.md)按需追溯；长期清理规则回现行工程流程，本批统一PR。此前文档治理仍取原DOCS-FULL-TEMPLATE-1，不新建平行状态或清理账本。
- 最新状态先写原卡，再由 `node scripts/docs/check.mjs --print-task-index` 生成索引；本表同步原状态和真正下一步。
- 已合入代码、局部接收、统一门、远端发布和用户观感各有范围；旧失败仍按原时点保留，不冒充当前失败，也不删除未闭合义务。
- 纯导航检查只验证可达性、状态一致和本次文档差异；不能代替全仓语义治理、runtime、E2E、视觉或 coverage 验收。
