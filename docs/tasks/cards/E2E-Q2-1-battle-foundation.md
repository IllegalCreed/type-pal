# E2E-Q2-1 — Q2 战斗专项与首批小闭环

Status: done
Phase: cross-phase
Owner: Codex（范围、独立验收、中央接入与集成）
Coding Owner: Codex（逐项验收目录、原件核对与集成）
Reviewer: Codex
Visual Verification Owner: Codex（双端采集与复验） / User（产品取舍）
Visual Verification Timing: mixed
Last reviewed: 2026-11-21
Template: task-card-v1 / 1.0.0
Branch: codex/q2-content-coverage

## 目标

通过合法固定局面和真实浏览器操作验证正常战斗，逐项记录指令、目标、状态变化、实际呈现与结算。Q2 按入口及覆盖记录、规则与操作、AI/状态/特殊机制、动画音画、完整生命周期五批推进。第四批已复验回合末反馈和具名动作音效。

## 范围

复用 `scripts/e2e` 下测试专用 Vite 适配、真实输入 runner、事实采集、离线判定与不可变证据绑定。Game 使用已有 `applyFixture`，Reforge 使用现有 trial parser、正式 BattleSession 与结算。每例使用独立测试快照和新的浏览器上下文，与用户存档隔离。首批返工、第二批机制和文件准入见各自的记录，结果写回同一覆盖报告。

末柱后红廊、影片间群演、影片交接和雪崖入场自 2026-11-19 按[剧情分片](E2E-PILLAR-CINEMATIC-1.md)验收。本卡仍持有剧情起战、战斗及返场证据；下文历史演出回执留原范围。

Q1 速胜入口、001–010 前驱、content23/SAVE12 及原始资源按各自的现行合同。完整音画、世界存读按后续批次验收。需要新的产品取舍或改变机制真值时先单独核前提。

## 前提与证据

| 维度 | 已核事实与来源 | 本轮适用边界 |
| --- | --- | --- |
| 原始数据 | Game 原队 1 / 3 对应一个 / 三个灯笼；敌数据 2 与物件 399 不同层。Reforge 为 team-1 / team-3、enemy-399。止血草 99 单体治疗 50、消耗一份。 | 原始数据和当前作者定义分别读取；场景不使用带灵儿触发逃跑剧情的草妖。 |
| 第一阶段 | `packages/game/src/dev/dev-panel.ts` 的公开 `applyFixture(deps, fixture, rngSeed)` 重建合法队伍/背包并正常调用 `startBattle`；浏览器原有 B 键 fixture picker 可复用。 | 只在测试专用配置装配固定局面与种子，之后使用真实按键；不改私有状态模拟行动或胜利。 |
| 第二阶段 | `battle-trial-config.ts`、`battle-trial-prepare.ts`、`battle-trial-session.ts`、`battle-trial-host.ts` 共用当前 loader、正式 BattleSession、资源准备、正常输入及正式结算。 | 新 host 接入仍核真实 sourceToken/revision。独立试打不提供正常存档和场景战后剧情。 |
| 首批开工 | 用户已批准五批计划，并要求“复用现有基建，把测试入口、采集器、比较器和覆盖台账做好，先跑通小闭环”。 | 2026-11-07 首批按入口与比较闭环准入。第二批准入见下文。 |

首批最强替代解释是“同一随机种子必然得到同一伤害与行动队列”。首批基点 Game 构队先抽敌方再抽玩家，Reforge 相反。Game 使用 mulberry32，RF trial 默认 Math.random。首批记录各端种子、算法与逐次抽样，验证各端重复性、跨端指令、目标与实际生效状态。原始伤害和抽样用途进入第二批。

若观察器供给期望值、漏失行动或结算、重复扣药未被拒绝、用同一日志自比代替双轨、缺失字段被当相等，或 overflow / 启动失败被当业务反控，即推翻第一批通过结论。

## 上下文锚点

- [阶段规则](../../phase2/READ-FIRST.md)、[五批既定范围](../../phase2/roadmap.md#104-q1-全流程-e2e-硬契约)、[知识收获](../../phase2/reference/phase1-knowledge-harvest.md)、[机制来源与勘误](../../phase1/game-mechanics.md)。历史缺口先复现，不把旧状态当现有缺陷。
- [E2E 合同](../../testing/e2e/contract.md)、[测试治理](../../testing/governance.md)、[工程质量](../../engineering/guides/code-quality.md)、[文档交付协议](../../engineering/guides/document-quality.md)。
- `scripts/e2e/browser-journey.mjs`、`evidence-recorder.mjs`、`input-ledger.mjs`、`capture-local.mjs`、`evidence-artifact.mjs`、`evidence-dependencies.mjs`、`trace-refinement.mjs`。复用独占进程、watchdog、输入回执、深拷贝/容量拒绝、依赖指纹、原件绑定与录制。
- Game `core/battle/battle-system.ts` 的正常 action queue / tickPerformAction / 结算；RF `battle/battle-session.ts` 的 stepBattle 后、lastAction 清空前的真实动作提交点。只轮询现有地图 dump 或文字日志不足以证明完整动作。

## 验收

1. 各批列出的合法场景从当前工程和原始数据启动，真实输入完成指令和目标选择、正常动作与结算。新上下文重复执行得到同端相同业务轨迹，输入与观察原件可追溯。所有速胜配置关闭。
2. 采集器只存实际事实，具备统一序号、时间、引擎/场景/执行身份；保留阵容、原槽/实例、HP/MP、状态、库存、指令、动作与随机调用。缺开始/终点、截断、异常、丢行动须拒绝。
3. 离线验证既核各端独立业务预期，也核双端可比行动序列，输出首个失败现场。随机数值和音画的已授/未授范围分开，不能靠最终胜利抵消错误。
4. 错目标、重复扣药、漏行动等反例使用同一判定入口；区分坏记录 IO 拒绝与真实功能变异检出。至少一个隔离真实错误重新采集后由指定业务断言拒绝，保留失败与恢复。
5. 覆盖记录按场景与义务指向真实报告、trace、比较、录像与未完成项，接现有目录/报告体系；不另建手填全绿计数。每批运行、双端比较、视觉及后续范围分别维护。
6. 贡献者逐文件八维、必要有判别力的工具测试和反控；Codex 独立核交付、真实录制与原始结果。相关静态门零诊断；最终统一门与保护 PR 按现行流程执行。用户分屏接受另记，作者不能代签。

## 当前模式推进记录

2026-11-07 Codex build allowed。基点 `43fea71735236272cfb7f6a1c61c3ac2e691a349`，用户已明确批准第一批。两份只读盘点核定入口、采集缺口和随机顺序差异，以上事实不包含本轮产品实跑。

root 单写集成树 `shared-item-flows` 中本卡、场景、RF 适配、公共 runner、覆盖/目录与中央文档；Game owner 独占 `battle-game-*` 适配与其测试；比较 owner 独占 `battle-trace-*`、`battle-comparison-*` 与相应工具测试。公共合同先由 root 固定，交接后不同时改同一文件。

贡献者复用已经核干净、没有活动进程的独立树 `shared-chest-opening` 和 `item-flow-model`，分别使用 `codex/q2-game-driver`、`codex/q2-battle-compare`。原 HEAD 和仍有消费者的 ignored 证据保留在本轮本地回执；不清除旧 build，不恢复退役分支。任务结束按实际接收与消费者清理本轮分支/临时资源。

新增 Q2 测试域出版有界接入由 `q2_catalog_audit` 在独立 `item-flow-editor-validation` 树、`codex/q2-test-publication` 分支持有：只增加固定 43fea 基点之上的一个明确记录和配对 native 执行载体的验证，既有 catalog、来源桥与历史原件逐值保全。该贡献者可修改相应 docs 工具与必要测试、隔离 fixture 依赖清单；root 在接收前不改相同实现文件。catalog 实际条目、报告、原生证据、位置表与最终 SHA 仍由 root 单写。

## Draft: 设计与风险

场景参数与业务预期由 runner/判定方持有，观察器不能导入预期。各端适配保留原生阶段和实际动作，再投影到明确的战斗语义；相同敌定义的不同实例及空槽不能合并。runner 用现有输入回执，菜单提交事件另证输入已被消费。原生录像与判定分离，离线重比使用固定来源和原件指纹。

主要风险为随机调用分配不同、轮询漏失 lastAction、用调试器设胜利冒充真实战斗、前端默认 AI 触发剧情逃跑、实际生效装备/初态不一致，以及再次调查/结算的重复入账。前置固定合法输入、在提交点观察、容量封口和逐次业务断言分别覆盖这些风险。

## Build: 实现与自测

代码冻结候选 `a8673cfcc9fc5767a6d02a3895964e7977bd7e16`。首批三个固定样本在Game和Reforge各跑两次，十二场均走真实手动战斗、原生动作和结算；六组跨端有效状态和六组同端规则随机/原生动作重复均通过。入口复用现有browser journey、watchdog、input ledger、依赖闭包及不可变artifact；JSON输入池1401项。具体参数、覆盖和原件以[唯一报告](../../testing/domains/cross-phase/battle-foundation/report.md)与配对evidence为准。

真实test-only双扣药变体在合法用药后报 `business/action-after`，库存实际2→0；改回正常serve模式后恢复通过。另四项原件入口反控准确拒绝缺SHA、缺真实输入回执、重复context和陈旧依赖，恢复通过；IO反控不授产品变异信用。22项定向工具测试和贡献者174项相邻出版测试通过，零失败/skip/todo；本地全仓typecheck、439项E2E工具测试、50项质量工具测试及lint已通过；lint为6788文件、0 error/warning/info。文档门及受保护集成取本次PR的实际检查，不提前记未来结果。

归档保留实际运行、校准失败、逐文件八维/独立返工、三条原速分屏及原Git候选恢复bundle，不复制原始游戏资产或整棵临时树。当前代码库存新增21项仍pending，保留原970项closed。

## Review: 审查与返工

三个贡献者分别在独立分支冻结交付，root核实际差异、A–H、原件及必要反控后集成。独立只读复核发现的依赖/输入回执、反控信用、非代码输入、原件绑定、native行动与失败生命周期六项缺口均已修复；最后核三个收尾提交后无剩余项。root另核实际装备/派生属性、首批矩阵、原生业务反控和原件离线重比。复核完整回执在[唯一归档](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-battle-foundation-20261107.tar.gz)的 `build/q2/delivery/`。

原始伤害与随机分配未授信：当前多人原件保留340/354、857/908，以及Reforge飘字有效扣血30的差异，后续分别按规则/表现核对。绘制Math.random、音频、完整动画与世界/存读仍未测；不因此修改第一批判据或标完整Q2通过。

文档全套门曾发现旧目录身份专测仍固定24条，实际新增有界Q2后为25；仅追加明确ID并保留旧18及原生合同检查，失败身份与原TAP保留在同一归档，恢复后再核集成资格。

## 用户验收

范围与第一批开工已获用户批准。首版三条原速静音分屏随首批执行归档。用户于 2026-11-11 回报底栏、死亡淡出和用药飘字三处差异，进入下述返工。用户同时确定先由 Codex 使用双端日志对照和修复，证据无法判断的产品取舍再由用户裁定。

2026-11-11，用户对修正后的三灯笼战斗和止血草用药两段分屏回复「通过」。三灯笼片段验收行动时隐藏底部队员信息框，以及敌人淡出完成后下一位队员才出手。止血草片段验收归位后显示回血黄字，数字位置与受药角色对齐。

分屏来自冻结候选 `54d7b378d5094950c10b73bb38a81883cd3d375d`，录像在复验归档的 `build/q2/followup/final-review/` 下，分别为 `party-lanterns-split.mp4` 和 `herb-settlement-split.mp4`。对应实现已随 PR #53 合入主线，合并提交为 `89cb749a4dc63d4adf23669c98c0f043578568ad`。 [复验归档](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-battle-followup-20261111.tar.gz) · [PR #53](https://github.com/IllegalCreed/type-pal/pull/53)

2026-11-12，用户对主动防御受击复位和单人自动格挡两段原速带声分屏回复「通过」。两段来自冻结候选 `3ac5c7b8b42c967b51ca12c9ddeeba6b1397ee9b`，归档的 `build/q2/av/guard-recovery/` 下分别为 `equivalent-poison-split.mp4` 和 `automatic-block-split.mp4`。实现已随 PR #57 合入主线，合并提交为 `92695f18b975f8521bfb531566387149147b893e`。 [分屏归档](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-battle-guard-20261112.tar.gz) · [PR #57](https://github.com/IllegalCreed/type-pal/pull/57)

2026-11-12，用户对血口虫主动防御至首次命中的原速带声分屏回复「通过」。分屏来自冻结候选 `f38df3e308b7b0c6df5a4fbb883fbb1f77cb864f`，归档成员为 `build/q2/av/action-cadence/equivalent-poison-split.mp4`。本次验收覆盖主动防御至首次命中的节拍。 [分屏归档](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-battle-action-cadence-20261112.tar.gz)

2026-11-12，用户对李逍遥受灯笼物攻后濒死、阵亡和阿奴续战的原速带声分屏回复「通过」，要求本段收口。分屏来自冻结候选 `55d5512d81a87660185b17afad621a3d33e9e5a0`，归档成员为 `build/q2/av/player-casualties/lantern-player-casualty-split.mp4`。 [分屏归档](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-battle-player-casualties-20261112.tar.gz)

2026-11-13，用户对伤亡对白、敌方雷咒、回合末毒伤和普通全灭的原速带声分屏回复「通过」，要求本段收口。验收媒体来自 `31002d214bb106272f34af46c86c57872b9b2849`，归档成员 `build/q2/av/casualty-presentations/casualty-presentations-split.mp4`，SHA-256 为 `cddf938310e8d1596910c70ab79d34663c6d8c66f6eb4ecd2d26805a8e2d4ca2`。普通全灭验收范围为固定 m01。玩家五灵仙术的伤害与随机顺序在下一批处理。 [分屏及日志归档](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-battle-casualty-presentations-20261113.tar.gz)

2026-11-13，用户对爆炸与同批法术图层修正后的原速带声分屏回复「通过」，要求收口玩家仙术、合击、投掷与状态批次。验收媒体来自 `4c7d4f9a78981f13a4c3ab3b9df441bc776eed23`，归档成员 `build/q2/av/spell-layers/spell-layer-recheck-split.mp4`，SHA-256 为 `95fbd0f135013d0949b87a51b26842702e109b4a8dfa4af2b09264616819f99d`。合击降级第二击和回梦后敌方起手节拍由下一批接续。 [分屏及日志归档](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-spell-layer-recheck-20261113.tar.gz)

该批合并候选 `7138b4899bc1bb86f75efe682693c5c94a5574bf` 补齐 Game 投掷后防御队友与已败敌槽的回归，按保护基点实测七包 20,489 项，并写回快测基线。文档与快测覆盖通过后，PR #62 合入 `fb1105ccabecbaa46bc1019280ad51e2aed5d323`。本地 main 已快进，清理 19 个已并入的本地分支及一个远端分支。两条旧版反例与贡献候选的可恢复引用有独立收据。 [PR #62](https://github.com/IllegalCreed/type-pal/pull/62) · [文档门](https://github.com/IllegalCreed/type-pal/actions/runs/43377748515/job/131728101201) · [快测覆盖](https://github.com/IllegalCreed/type-pal/actions/runs/43377748425/job/131728101339)

2026-11-13，用户对合击降级后的仙女剑双击、回梦命中收招和回梦抵抗收招三段原速带声分屏回复「通过」。分屏来自冻结候选 `c0261df4ad87aff4d89a972a60c03a0f6eb9b294`，归档成员为 `build/q2/av/player-action-followup/coop-sleep-followup-split.mp4`，SHA-256 为 `af8a48c1321ad281820fdced1c9dd6bee8f77d86328156ad38c5dc459e5b5104`。两项保护检查通过后，PR #63 合入主线 `398a930d2c1ddb4c0fe1a8a96271dba70e3aa93c`。本地 main 已快进。五个已接收本地分支和一个远端分支已退役，来源和恢复引用随道具批次归档。 [分屏及日志归档](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-cooperative-fallback-and-spell-recovery-20261113.tar.gz) · [PR #63](https://github.com/IllegalCreed/type-pal/pull/63) · [文档门](https://github.com/IllegalCreed/type-pal/actions/runs/43384329764/job/131749153331) · [快测覆盖](https://github.com/IllegalCreed/type-pal/actions/runs/43384329762/job/131749153182)

2026-11-13，用户对灵蛊与风灵符、毒龙砂、吸星锁、还魂香四段原速带声分屏回复「通过，继续推进吧」，随后要求由 Codex 逐项核对差异和补齐采集原件。分屏来自冻结候选 `bd48eda19ab9e08b9c17c176c08ff1a9243862d4`，归档成员为 `build/q2/item-effects/battle-item-effects-split.mp4`，SHA-256 为 `3f17f29b8c00b3cb7c536b7aa2d7c0348d3199bc5a9669a2855d8ce68350e317`。覆盖报告继续记录化尸水、七件投掷入口为零的原盘道具及重新核出的濒死出手姿态。 [道具分屏与原件](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-battle-item-effects-20261113.tar.gz)

2026-11-17，用户对修正后的敌方变身原速带声分屏回复「好了」，本批变身演出视觉验收通过。分屏取候选 `cc32d9214288e559dab6f0d47293afd438807861`，覆盖凤梨小妖、傻仔龟和小土鬼三组变身的闪色与渐变。分屏 SHA-256 为 `a50ea29e3fed3c508e4d3cc65b0d134daa65111016c4caebc2fd2cd19d8a6b30`。 [复验原件与重录入口](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-enemy-transform-pixels-20261117.tar.gz)

2026-11-17，用户确认角色默认合击分屏通过。验收范围为七个固定局面，录像候选为 `22e9bc60473ac401d94ec4f05a24d37407de13f1`，成片 SHA-256 为 `fa4dd7c2d85a9d4bbb9e817bca86ad3867070afeee8d639db23602b5cdb1e5a1`。 [合击复验与重录入口](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-cooperative-roster-20261117.tar.gz)

## 2026-11-11 首批分屏返工

用户在首批短片发现 Reforge 行动时仍画底部队员信息框，后续队员抢在上一个敌人淡出结束前出手。旧比较判定覆盖指令、有效状态与结算。其呈现观察记录绘制调用，缺少实际信息框绘制、死亡淡出与后续出手的时序合同。

| 维度 | 人物信息框与死亡淡出依据 |
| --- | --- |
| SDLPal CLASSIC | `reference/sdlpal/uibattle.c:888–925` 在行动期跳过底栏绘制。`reference/sdlpal/fight.c:748–763,889–894,4419` 在动作结束后检查死亡并同步等待淡出。`reference/sdlpal/battle.c:632–681` 的淡出为 72 个间隔 16 ms 的步骤。 |
| Game | `draw-battle-ui.ts:226–256` 在开始手动选择时画信息框，行动中隐藏。`battle-system.ts:414–416,1902–1950` 的死亡淡出等待阻断后续动作。 |
| Reforge 基点 | `battle-session.ts:2373–2415` 以对话控制底栏。`:1945–1960,2185–2198` 登记并绘制淡出，`:1109–1181` 仅终态分支有等待。首批多人原速分屏中巫后出手时第一只灯笼仍在右侧淡出，Reforge 底栏可见。 |
| 本轮目标 | 手动选指令和目标时显示底栏，行动与结算中隐藏。每批死敌淡出播完后推进后续动作。沿用作者此前选定的 alpha 渐隐和末敌结算短停拍。 [战斗表现审计的原裁决](../../phase2/archive/audits/battle-presentation-audit-2026-07-05.md) |

若旧录像中仍可见的是未受击的同形灯笼或飘字，需用敌实例槽位与实际 alpha/绘制记录推翻本归因。新的双端采集必须在真实绘制/回放边界区分淡出、动作开场、实际底栏与结算，保留事件次序和时间。对照在同一多人样本上用基点原生执行检出旧故障，并在恢复后验证非末敌、末敌与再次选择的可观察边界。两端内部帧数按各自时钟记录，画面语义和起止顺序独立核验。

Codex build allowed。基点 `18fac8f47fbb002bf76a4c97283225c7156447f2`。`q2_panel` 独占 Reforge `battle-session.ts` 及相应定向测试，在 `shared-chest-opening` 树的 `codex/q2-presentation-runtime` 交付。 `q2_inputs` 独占 `scripts/e2e/battle-*` 的双端观测、比较和测试，在 `item-flow-model` 树的 `codex/q2-battle-observation` 交付。Codex 持有本卡、现行合同/覆盖写回、集成与独立复验。保留旧原件和用户反馈，复验后提供正常速度可暂停分屏。

同日用户发现止血草回血黄字早于回位、位置随前移偏离。SDLPal `fight.c:4385–4406,940–946,665–684` 依次执行用物动画、脚本、复位、显示变化与收尾等待，按受益队员位置定位。Game `battle-system.ts:2194–2217,2625–2659` 在动画收尾用药，`present-battle.ts:175–195` 消费复位坐标。Reforge 基点 `battle-anim.ts:492–509` 在归位前出字，`battle-session.ts:1891–1913` 当时定锚。2026-11-11 用户要求回位后显示，与本轮核对的 SDLPal 和 Game 一致。若出字时受益者已在原位而锚点仍偏移，须进一步核数字绘制右缘和坐标。扩准入 `q2_panel` 独占 `battle-anim.ts` 及对应测试，`q2_inputs` 采集实际首次出字、用药者回位、受益者及逻辑画布坐标。用药原生反例与恢复均须实跑原地、前移、归位三个阶段。

手动指令状态由 `BattleCommandSelection` 持有。底栏绘制只读该类的自动攻击状态，`q2_panel` 可在 `battle-command-selection.ts` 公开只读查询，复用真实选择所有者。

非末敌淡出的 1152 ms 已满足 240 ms 行动间隔。放行后按下一次正常调度开始后续动作。末敌结算沿用既定停拍。`q2_panel` 持有 `battle-action-presentation-scheduler.ts` 的相应节拍操作及现有定向测试。

## 2026-11-11 第二批规则与操作

用户批准推进第二批。固定相同输入和随机值，先对齐已有多人样本的队列随机值分配与单体普攻结算，再实跑两回合的手动防御、对队友施法、用药、取消和重新选目标。

| 维度 | 随机用途和操作依据 |
| --- | --- |
| SDLPal CLASSIC | `fight.c:1461–1498,1535–1565` 先敌后我分配队列随机值。`:3636–3658,3756–3757` 单体先加值、暴击、逍遥额外判定、浮动，后抽体力经验。`:5139–5145` 普攻有效命中按附带道具概率抽取，即使概率为零。 |
| Game | `battle-system.ts:705–754,2550–2570` 与 `actions/attack.ts:94–104,401–418` 对应上述用途。单人巫后及原灯笼种子 708 实跑原伤 344、体力权重 3，等身法两方的队列为玩家 22、敌人 18。 |
| Reforge 基点 | `battle-core.ts:1103–1121,2145–2159,2375–2392,2709–2736` 先玩家身法、单体先体力、先暴击。未格挡非致死普攻的附带道具判定在无配置时提前返回。相同 seed708 局面实跑原伤 360、体力权重 2，等身法队列为敌人 22、玩家 18。原三灯笼原件的巫后 340/354、阿奴 857/908 按实际浮动抽样可复算。 |
| 本轮目标 | 对齐上述用途和执行次序。原伤、实际扣血和信息数字各自取证。双端沿用测试注入的 mulberry32，原版引用确定用途与区间，原生数据确定初态。 |

最强替代解释是初始装备、派生值或敌防御不同。原件核两端实际攻 252/350/300 和灯笼有效防 28 相同，固定种子让两端抽到同一串原值。等身法交换先手、巫后不同原伤和体力权重能分别拒绝对应错误。真实目标和取消回执是多回合结论的必要证据。

Codex build allowed。基点 `18fac8f47fbb002bf76a4c97283225c7156447f2`。`q2_rules` 独占 Reforge `battle-core.ts` 与邻近定向规则测试，在 `item-flow-editor-validation` 树的 `codex/q2-rules-runtime` 交付。允许已核队列及单体普攻随机顺序、无附带道具率的原生消费与相关回归。 `q2_inputs` 完成首批演出观测后，继续独占 `scripts/e2e/battle-*` 增加合法双回合操作、原生敌动作、取消和重选回执及必要规则比较。 Codex 核两个所有者的候选、原件、运行和台账。群攻、连击换敌、AI选择、音频与完整生命周期保留原计划的相应范围。

SDLPal `fight.c:3665,633–650` 用 16 位无符号生命扣原伤，以有符号差值显示原伤。Game `actions/attack.ts:261–282` 让 HP 钳零，显示值使用原伤。Reforge 基点 `battle-session.ts:1799–1831` 以已钳 HP 差减去第二击计算第一击，首批 30 HP 灯笼只显示 30。目标为正式动作结果携带首击原伤并由时间线绘制消费，实际扣血钳零。`q2_rules` 持有 `battle-last-action.ts` 与规则结果生产端，`q2_panel` 持有正式动作回放消费端。比较器同时核原伤、实际数字和 HP，以击杀样本拒绝使用剩余 HP 计算首击数字。

## 2026-11-11 执行与独立复核

冻结候选 `54d7b378d5094950c10b73bb38a81883cd3d375d`。Codex 核两个阶段实际绘制、合法输入、规则用途、定向红绿和原件绑定。最终 16 场正常战斗及双端与同端重比均通过，四个固定局面的覆盖、测得值与余项见[唯一覆盖报告](../../testing/domains/cross-phase/battle-foundation/report.md)。独立重比拒绝旧运行时的底栏、死亡淡出重叠、用药过早和位置偏差。复验按本批实采的动作首帧、淡出和数字判定。

相关 Reforge 全包 370 文件、9033 测试通过。规则所有者保留五个定向业务反例的真实红绿结果。表现所有者保留正常画布及节拍的失败和恢复。集成实际测试、比较原件、反控与原速分屏在 [11-11 复验归档](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-battle-followup-20261111.tar.gz)。

集成仓全包 typecheck、440 项 E2E 工具测试和全仓 lint 通过。lint 为 6793 文件零错误、零警告、零信息。最终候选双扣药反控由 `business/action-after` 拒绝，恢复后一次消费与实际绘制复验通过。四个新增代码路径按代码治理账本列 pending。

PR #53 首次 fast coverage 跑完 20,433 项测试，覆盖率满足旧门槛。该次检查因 Reforge 测试范围和执行指纹需更新而退出 1。以保护基点 `18fac8f47fbb002bf76a4c97283225c7156447f2` 执行 `pnpm coverage:ratchet`，七包重新实测，Reforge 由 9,026 增至 9,033 项，四项覆盖率指标和汇总四项均提高。新基线记录生成时刻、Reforge 测试身份与覆盖计数和对应总计。 [首轮检查](https://github.com/IllegalCreed/type-pal/actions/runs/42948139226/job/130285796690) · [实测基线](../../../scripts/coverage/baseline.fast.json)

文档门定位到战斗会话归属报告的三个现行源码引用漂移。Codex build allowed，`q2_inputs` 负责已有出版桥、位置校验及相应测试，Codex 负责配对正文、目录与机器回执。校准 `battle-session.ts` 的三个 caller 源 SHA、范围和相应索引指针，以首批出版前的固定来源对照并追加适用性历史。原业务主张、候选与版本由比较门按既有原件核验。 [来源适用性回执](../evidence/E2E-Q2-1-battle-session-source-applicability.md)

## 2026-11-11 第三批准入

用户已验收前两段分屏并确认继续推进。第三批以 `3a921678f20950cccee3f631dfbb1e60bb8efa3b` 为基点，复用正式战斗入口、两端相同输入、随机调用采集与离线比较。

| 局面 | 原版与数据 | Game 基点 | Reforge 基点 | 验收目标 |
| --- | --- | --- | --- | --- |
| 镰刀鼬 | 原队 294、物件 414、双动、弦月斩 339。SDLPal `fight.c:1461–1498,4540–4545,4656–4769` 分配双动、选目标和法术，`util.c:244–247` 的单元素区间直接返回。 | seed64 真实双动，先弦月斩 94 再普攻 44，整场 19 抽包含两轮队列。 | 同输入首次普攻、第二次才施法。单人目标先多抽一次，诊断跳过此抽后队列、伤害和结算与 Game 一致。 | 一人队伍直接使用原槽，双动实际施法与物理回退次序、HP 和后续抽样相同。 |
| 半人树妖 | 原队 204、物件 507、回梦 303。原脚本 `L_43085 → L_43089 → L_39391` 在敌人回合先按 0x06 掷 1–100，再应用睡眠 3 和 HP −1。 | 同一战斗种子，施法时只改变全局随机值就能改变是否睡眠，证明 0x06 从战斗种子外抽取。 | 作者敌侧回梦已用战斗 RNG 执行概率门。 | 战斗脚本使用同一战斗 RNG。采集真实状态、回合末衰减和睡眠槽的原生跳过，复核有效队员仍能输入和行动。 |
| 血口虫 | 原队 115、物件 406、附带毒蛇卵 117。SDLPal `fight.c:5139–5145` 的外层毒抗及 `script.c:1257–1285` 的 0x29 各掷一次。`global.c:1511–1515` 在新增时执行入口。赤毒 551 的 `L_40862` 入口 HP −7，0x00 保留入口供下一轮；雄黄 87 解此毒。 | 正式普攻已有两道毒抗。附带物品调用缺少执行入口的战斗上下文，当前首次 HP −7 延后到回合末。 | 只掷外层毒抗，首次 tick 同样延后。 | 两个毒抗门及首次新增的即时 tick，随后独立回合 tick。用真实雄黄解除并消耗一份，验证之后无额外 tick。 |

最强替代解释是两端初始装备、队列或视觉时机不同。固定原队、当前作者数据、合法队员及实际派生值，并逐次采集实际调用、动作后状态和回合末状态。若单元素多抽、全局随机混入、漏掉内层毒抗、入口延后、睡眠槽仍接收命令或解毒后继续扣血，比较须定位首次差异。

Codex build allowed。 `q2_rules` 独占 Reforge 战斗核及定向规则测试，在 `item-flow-editor-validation` 树交付。 `q2_panel` 独占 Game 的战斗脚本随机路由、附毒调用及 Game 专用 E2E 适配，在 `shared-chest-opening` 树交付。 `q2_inputs` 独占共享 runner、采集比较、随机标注及 Reforge E2E 适配，在 `item-flow-model` 树交付。Codex 持有局面及独立预期、台账、集成和复验。修改限于已证实路径，保留普通世界脚本、作者毒数据、自用和投掷等其它路径的合同。

附毒入口的即时伤害由回合状态采集。SDLPal `fight.c:5080` 在 `:5139–5148` 附毒前绘制物理伤害，后续普通附毒脚本执行无独立飘字。Game 保留原生物理值 1 的绘制，隔离附毒入口的隐式 HP 数字。Reforge 的同一 Coding Owner 可修改 BattleSession 及邻近定向测试，令敌普攻动画消费核心实际物理伤害。对照同时核即时总扣血 8 和实际物理飘字 1。

SDLPal 在附毒前按物理命中后的体力选择恢复姿态，见 `fight.c:5107–5135`。两端敌普攻动画都应从直接命中后的体力确定该动作的倒地姿态。新增入口毒伤将目标从 7 扣到 0 时，由随后状态同步体现倒地。Codex build allowed。原各端 Coding Owner 复核直接命中致死和附毒才致死，补必要测试。

BattleSession 的当前源码变化需重绑归属报告三个 caller。Codex build allowed。 `q2_inputs` 持有现有归属出版桥及相应工具测试。以已接收基点 `3a921678f20950cccee3f631dfbb1e60bb8efa3b` 校验首次追加与本轮增量，保留既有来源重绑记录。Codex 持有配对报告、来源适用性回执与目录。更新只涉及三个已登记 caller 的当前锚点和适用性历史。

## 2026-11-11 第三批执行与独立复核

冻结候选 `e746620556cf961eed871ec3f8038f5223d37357`。七个场景两端各在两个新上下文执行，共 28 场。14 组跨端比较和 14 组同端复跑通过独立业务、规则抽样及指定实际绘制断言。两端浏览器错误为零，Reforge 原件保留干净工程缺省保存状态的 404 提示。覆盖报告记录实际选招、状态、结算、输入回执和节拍差异。 [覆盖报告](../../testing/domains/cross-phase/battle-foundation/report.md)

Codex 独立核三位 Coding Owner 的差异和原件。旧 Reforge 镰刀鼬首动与漏内层毒抗的隔离版本均完成真实战斗，随后分别被 `action-semantic`、`action-after` 拒绝。Game 旧随机源的实跑前缀记录回梦未施睡，合法下一步菜单随之不同。原生测试另核随机来源、首次毒伤、重复毒、物理数字与低血量归位，恢复候选同输入通过。临时校验器误将残留法术数字 94 认成普攻 44，改由原生数字身份取首次绘制后复判。 [双端原件、反例与分屏](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-battle-mechanisms-20261111.tar.gz)

定向 Game 八套 283 项及 Reforge 战斗 59 文件 535 项通过。集成 E2E 工具 442 项、文档工具 580 项通过。会话归属报告的三段 caller 原始片段和范围相同，现行 SHA 与新增来源适用性历史通过出版比较。 [来源适用性回执](../evidence/E2E-Q2-1-battle-session-source-applicability.md)

全仓覆盖门命中 Game 黑毛球战后 0x06 的两个旧测试。它们原先用全局随机替身分别供给 21 和 22。源码确认结算脚本仍在同一战斗上下文，原版在奖励后走同一随机序列。Codex build allowed。 `q2_panel` 只更新现有 `battle-settlement.scripts.test.ts` 的随机输入和回执观察，保留原盘阈值、掉落、对话、一次性结算及清理断言。冻结候选的两端浏览器原件按生产依赖与测试增量比对适用性。

以战斗种子 72 和 29 分别掷出 21 和 22。测试直接观察战后真实 `rangeInclusive(1,100)` 的参数、结果和唯一调用，整文件 8 项通过。集成提交 `909be869537d6307ab237ecc30e8b7969e9be2c1` 只改测试，双端原件重比与冻结比较文件深度相等。旧覆盖失败和定向红绿保存在第三批归档。

全仓 typecheck 通过，lint 核 6,793 个文件，错误、警告和信息均为零。按保护基点 `3a921678f20950cccee3f631dfbb1e60bb8efa3b` 重新执行正式快测覆盖，七包共 20,443 项通过，12 个覆盖指标提升。Game 的 3,783 项、Reforge 的 9,040 项及实际测试指纹已写入基线。 [覆盖基线](../../../scripts/coverage/baseline.fast.json)

## 2026-11-11 赤毒头像返工

用户在血口虫分屏指出赤毒头像颜色不同，PR #55 暂停合并。基点 `18bfe998333912bf2b1449e534133ce73cafca44`。SDLPal `uibattle.c:126–161` 选毒色，`palcommon.c:530,601–616` 把毒色高四位与头像原像素低四位合成索引。Game `player-info-box.ts` 保留同一索引色阶。Reforge 先把毒色缩成单个 RGB，再乘头像亮度。赤毒 551 的颜色 16 因此只能输出不高于 52 的红色通道，脸部压暗。

核对 PAL 五张小头像原始索引 PNG、当前工程 RGBA 图与工程标准色表。每张头像的实色像素都能从色表恢复唯一亮度档，标准色表 RGB 与原盘第 0 套一致，透明遮罩一致。方案使用既有工程标准色表恢复对应档位，再按选中毒色所在的 16 色段重绘。超出色表的作者自定义 RGBA 像素按自身亮度落到色段。保持原有选毒优先级与头像来源。对照需采实际绘制的中毒前、赤毒时和雄黄解毒后像素。缺面部亮色层次、误染透明区、旧版黑红画帧逃过比较或解毒后仍染色均推翻通过结论。

Codex build allowed。 `q2_rules` 独占 Reforge `battle-ui.ts`、`battle-session.ts` 的头像染色及定向画布测试，在 `item-flow-editor-validation` 树交付。 `q2_inputs` 独占双端测试专用绘制采集与比较，在 `item-flow-model` 树交付。Codex 独立核色表、原版索引、实际画面与恢复，持有原卡、归档和 #55 合并门。

BattleSession 头像返工触及已登记源码。Codex build allowed。 `q2_inputs` 继续持有原出版桥及定向测试。以 #55 返工前已通过文档门的 `18bfe998333912bf2b1449e534133ce73cafca44` 作第三段固定前驱，保留先前两个历史事件。更新限同一源码三个 caller 的现行 SHA 与范围，并追加本次源码适用性。

旧版同输入实跑在第二回合由 `portrait-palette` 拒绝，行动和结算正常完成。Codex 独立核实际画帧的四个颜色和两个透明采样点。冻结候选 `4f1bea68f897ca59d4a2cd892e7619ffdebe479e` 再跑 28 场，14 组跨端和 14 组同端比较通过。四次血口虫执行均确认未中毒、赤毒与解毒三态。Reforge 战斗 536 项和集成 E2E 工具 443 项通过。前两次来源重绑保留原记录，新增现行绑定。 [头像返工原件与分屏](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-battle-poison-face-20261111.tar.gz)

返工后按同一保护基点复跑正式快测覆盖，七包共 20,444 项通过。Reforge 增至 9,041 项，测试指纹已写入基线，四项包覆盖指标均高于返工前。全仓 typecheck 通过，lint 核 6,793 个文件，零诊断。 [覆盖基线](../../../scripts/coverage/baseline.fast.json)

## 2026-11-12 第四批动画与音效

用户确认继续推进。保护基点 `5a3093c93746d6e04e8f569ef526e07778aa439f`。复用七个固定局面，先处理实测的回合末数字等待，再按原版和实际素材核近战、法术、物品、死亡的画面与音效。音效核到已解码声音在运行中的 Web Audio 上实际启动，记录与动作和画面相对的顺序。覆盖范围随实际样本逐项写回，混音及背景音乐另记实测边界。

| 来源 | 回合末状态数字与选招 |
| --- | --- |
| SDLPal CLASSIC | [fight.c:1600–1689](../../../reference/sdlpal/fight.c#L1600) 在队列耗尽后备份状态、执行毒脚本和检查伤亡。`PAL_BattleDisplayStatChange()` 返回真时等八个战斗帧，然后执行下一轮起手脚本。[battle.h:28–29](../../../reference/sdlpal/battle.h#L28) 定义 25 fps，八帧共 320 ms。 |
| Game | `battle-system.ts:496–512,2874–2898` 在回合末毒伤改变 HP 时用八个逻辑 tick 阻住下一次手动选择。旧真实血口虫样本的首个 7 点数字到下一轮选招为 348.2、348.5 ms。 |
| Reforge 基点 | `battle-core.ts:1130–1162` 同一步结算并转下一轮。`battle-session.ts:1129–1168,1238–1281` 绘制变化数字后，下个 tick 即可输入。相同血口虫样本为 16.6、16.6 ms。 |
| 目标 | 回合末已产生数值反馈时，由会话的表现时钟承接 320 ms，再开始下一轮选招。相同局面的无新数值回合按正常调度开始。用物解除赤毒后，第二回合末提供同场对照。 |

最强替代解释是比较器取了上一次命中的残留数字，或把规则 phase 变化当成实际开菜单。复核须用队列耗尽的原生回合边界、首次实际绘制的数字身份、首个可用选招帧和输入回执。旧 Reforge 完成真实战斗后应被这项呈现判据拒绝。加快到少于原版等待、给无变化回合一律添加同样停拍、或出现提前受理指令都可推翻验收。 [既有双端原件](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-battle-poison-face-20261111.tar.gz)

Codex build allowed。 `q2_rules` 独占 Reforge `battle-session.ts` 和邻近的现有会话定向测试，在 `item-flow-editor-validation` 树交付。限非终局的回合末已显示状态数字后的选招节拍及必要回归。其他音效或呈现差异先按实际证据归因并追加各自准入。Codex 持有本卡、独立场景预期、集成和冻结复验。

回合采集与比较 build allowed。 `q2_panel` 独占 `battle-game-*` 的 Game 测试专用回合时钟采集，在 `shared-chest-opening` 树交付。 `q2_inputs` 独占共享回合事实、Reforge 测试专用采集和实际帧比较及相应工具测试，在 `item-flow-model` 树交付。时长按各端与实绘同源的单调时钟核验。回合排序用全局序号。首个新数字与前一动作的残留数字须能区分。

音效链路 build allowed。 [原版敌普攻](../../../reference/sdlpal/fight.c#L4910) 区分起手、前摇结束的 action 声和命中 call 声。四个固定敌人都有独立起手音。原始 2、17、108、9 号敌分别为 50、368、265、357，现行作者工程已在 `sounds.attack` 配置且 readiness 收入工作集。Reforge 保护基点的物攻时间线只读 `action` 和 `call`。原版玩家出招、兵器、用物 28、施法和敌死亡声分别核 `fight.c:2058–2124,2292–2300,2377–2392,2926–2929,4695,756`。Game 的 shell 在实际 draw 前消费战斗 bus，真正播放须通过 `shell/audio.ts` 的解码缓存、context running 和 `AudioBufferSourceNode.start()`。Reforge 同样核真实 SFX 解码和启动。若漏音已有实际启动，或启动前相应音源未真正解码，则推翻当前归因或验收。

七局面每条预期音效按具体动作和语义位置绑定 24 种原始与作者 WAV。采集器记录请求、已解码 buffer、原生启动及相对实绘时点。比较器以同一 buffer 和请求身份核缺失、重播、错声、错误归属或时序。真实漏音反例保留完整行动和正式结算。 `q2_panel` 独占 Game 测试专用采集，`q2_inputs` 独占共享证据与判据、Reforge 测试专用采集。Codex 持有独立音效预期、资产验证和原件。现阶段音效信用限这些合法局面的实际浏览器解码、启动及动作关联。

敌普攻起手音 build allowed。 `q2_rules` 独占 `battle-session.ts`、`battle-anim.ts` 及其现有定向测试。将现行 `sounds.attack` 交给物攻时间线的首帧，保留已有 `action`、`call` 与替挡挂帧，验证有无起手音时的帧时间、音效次序和正常结算。现行 readiness 已收集该字段。原版 Win95 双动且敌魔法为零的特殊音效按其专用输入另核。

## 2026-11-12 第四批定向执行与复核

冻结候选 `5d42c84ffaa20fb5cb3b8df3a57c8c248342b7e3`。七局面双端各两次，28 场真实输入与结算通过。14 组跨端和 14 组同端比较通过，验证 24 种原始音源上的 180 次动作音效实际启动。前一候选 `d599ebc9f` 的首轮 Game 验证完成七场，加载第八场时遇到浏览器 `ERR_NETWORK_CHANGED`，保留失败原件，同候选重试通过。当前冻结的血口虫 Game 等待 348.2、348.3 ms，Reforge 333.4、333.3 ms。 [覆盖报告](../../testing/domains/cross-phase/battle-foundation/report.md) · [原件与分屏](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-battle-av-20261112.tar.gz)

回合和音效使用真实旧版红例。旧 Reforge 会在赤毒回合数字后提前选招，四个局面缺敌普攻起手音。定向测试证实 320 ms 前选招和起手被拦，带魔法前摇与替挡的音效顺序和正常结算也通过。新 Game 带声录制等原生启动遮罩淡出后开始，两个独立 capture 都录得非零原声，与 verify 报告分别归档。现行 BattleSession 的三个归属 caller 片段逐字节对应固定前驱，追加第四段来源适用性。 [源码适用性](../evidence/E2E-Q2-1-battle-session-source-applicability.md)

Reforge 战斗定向 59 文件、538 项通过。集成 E2E 工具 446 项通过。七包 typecheck 通过，lint 核 6,793 个文件，零诊断。

以保护基点 `5a3093c93746d6e04e8f569ef526e07778aa439f` 复跑正式快测覆盖，七包 20,446 项通过。Reforge 增至 9,043 项，四项包覆盖指标提高，测试指纹与实测覆盖计数已更新。 [覆盖基线](../../../scripts/coverage/baseline.fast.json)

## 2026-11-12 防御受击复位返工

用户在血口虫首回合分屏看到 Reforge 两次进入防御姿态。真实输入与规则回执在两端均只执行一次主动防御，血口虫随后命中并扣 1 点血。原版主动防御提升物防，自动格挡另外判定；主动防御时普通命中仍用受击帧，免伤格挡用防御帧。原版物攻保存受击前姿态，击退后恢复该姿态，死亡或濒死优先。Game 录像显示受击、击退后直接回防御，Reforge 在回防御前多播一段约 200 ms 的站姿。现有逐帧记录只保存了玩家坐标，遗漏了这次差异。 [原版防御与物攻](../../../reference/sdlpal/fight.c#L4915) · [命中帧](../../../reference/sdlpal/fight.c#L5052) · [恢复帧](../../../reference/sdlpal/fight.c#L5132) · [Game 动画](../../../packages/game/src/core/battle/animation/physical-attack.ts#L449)

Codex build allowed。`q2_rules` 独占 Reforge 物攻时间线、会话及必要的邻近测试。让普通物攻击退后恢复受击前的实际姿态，沿用物理伤害导致的死亡与濒死优先级。保留实际命中的受击帧、格挡判定、音效与帧时长。`q2_panel` 独占 Game 测试专用采集，`q2_inputs` 独占 Reforge 测试专用采集和共享实绘姿态比较。复用血口虫局面，须从实际精灵绘制区分防御、受击、复位、下一轮站姿。旧版完成真实战斗后应由复位姿态差异拒绝。Codex 持有范围、同输入复跑、归档与 PR 集成。初次 PR 两项检查通过后暂缓合并。 [PR #57](https://github.com/IllegalCreed/type-pal/pull/57)

用户确认自动格挡保持防御姿态并使用格挡音。原版与 Game 在敌冲到目标面前时进入格挡姿态，随后命中拍播放队员的格挡音。返工前 Reforge 在命中拍才切姿态。以同一血口虫的合法低速队员配置和自然掷骰验证单人自动格挡。Codex build allowed，原 Owner 同时校正单人自动格挡姿态的开始边界，核冲锋、命中、击退和复位的实际画帧、免伤与实际格挡音。 [原版起姿与格挡音](../../../reference/sdlpal/fight.c#L5007) · [Game 冲锋帧](../../../packages/game/src/core/battle/animation/physical-attack.ts#L397)

旧产品加实绘采集的候选 `f42a309c85661cd4c4596de6e0c432459d9890b4` 两端八个局面均完成正常战斗。离线复判在旧 Reforge 中分别命中 `defend-recovery-frame` 和 `automatic-block-guard-frame`。Game 同输入的两项对照均通过。自动格挡新用例的种子 11 在第三次原生抽样达到阈值 10，李逍遥只提交一次攻击。两端血口虫先手、HP 不掉、实际播放格挡音 015。正常命中的对照实际播放 092。

冻结候选 `3ac5c7b8b42c967b51ca12c9ddeeba6b1397ee9b` 双端各 16 场通过，16 组跨端和 16 组同端比较通过。检查两段击退、首个回位、回合末站姿及自动格挡首个冲锋和命中音。25 种音源的 200 次动作音效实际启动通过。两个局面另采带声分屏。首次 Reforge 带声复核在启动浏览器新上下文时到 30 秒限时，同一候选重试通过。 [覆盖报告](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-12-防御受击复位与自动格挡) · [实跑原件与分屏](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-battle-guard-20261112.tar.gz)

Reforge 战斗定向 59 文件、540 项通过，集成 E2E 工具 449 项通过。七包 typecheck 和 6,793 文件 lint 零诊断。首版 PR 文档和快测覆盖均通过。新姿态候选随完整文档和快测检查重新提交。 [首版文档门](https://github.com/IllegalCreed/type-pal/actions/runs/43152573735/job/130964998615) · [首版快测覆盖](https://github.com/IllegalCreed/type-pal/actions/runs/43152573741/job/130964999202)

正式快测覆盖七包共 20,448 项通过，Reforge 增至 9,045 项。以同一保护基点实测并更新覆盖率基线。首条防御提交到敌动作启动的节拍差异留在第四批覆盖报告。 [覆盖基线](../../../scripts/coverage/baseline.fast.json) · [节拍记录](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-12-防御受击复位与自动格挡)

## 2026-11-12 第四批行动队列节拍

用户指定先处理血口虫首次命中晚约 450 ms，使用同一合法局面和操作复跑双端日志，交付原速分屏。保护基点 `d0020e0749483651d9b0f86cf79ef738ac34663e` 的运行时及 E2E 工具与上次防御候选 `3ac5c7b8b42c967b51ca12c9ddeeba6b1397ee9b` 相同。

修前两次实跑中，提交防御至实绘防御分别为 Game 33.5 / 50.9 ms、Reforge 267.7 / 268.3 ms，实绘防御至血口虫实绘起手为 Game 36.1 / 34.8 ms、Reforge 249.2 / 250.0 ms。起手至首个蓝色伤害数字为 Game 330.8 / 314.2 ms、Reforge 332.6 / 332.1 ms。原版 CLASSIC 每 40 ms 处理一个普通队列动作，主动防御即时生效。Reforge 的普通行动门从建队开始累计 240 ms，消费后归零，因此前两步各等一次。用独立区间区分队列节拍、血口虫攻击动画和渲染采样误差。 [原版战斗帧](../../../reference/sdlpal/battle.h#L28) · [原版队列](../../../reference/sdlpal/fight.c#L1710) · [原版主动防御](../../../reference/sdlpal/fight.c#L4111) · [修前原件](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-battle-guard-20261112.tar.gz)

Codex build allowed。`q2_rules` 独占 Reforge 普通行动调度器、必要的 BattleSession 调用和相邻既有测试。以原版战斗帧校准第一动作与连续即时动作的节拍，保留异步音效准备、脚本、完整时间线、死亡淡出和回合末反馈的既有阻塞边界。`q2_inputs` 独占共享表现比较及其工具测试，使用现有真实指令、原生动作、首次实际防御姿态、敌起手和伤害数字。分段检验可证伪，旧 Reforge 的合法实跑须被新的等待判据检出，旧 Game 实跑须通过同一判据。Codex 持有局面预期、来源适用性、冻结复跑和归档。全矩阵复核其它动作、音画与结算，再用同候选带声采集，按首条真实防御提交对齐两侧原速画面。

冻结候选 `f38df3e308b7b0c6df5a4fbb883fbb1f77cb864f` 的八个局面共 32 场通过，16 组双端和 16 组同端比较均通过。血口虫两次的提交至起手差为 14.2、13.6 ms，均在一个原版战斗帧内。两个旧 Reforge 完赛原件均由前两段等待判据拒绝，两个旧 Game 完赛原件通过。最终带声回放来自同候选，已按首条防御提交对齐并获[用户验收](#用户验收)。 [覆盖报告](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-12-主动防御至首次命中的行动节拍) · [原件与分屏](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-battle-action-cadence-20261112.tar.gz)

Reforge 战斗定向 59 文件、541 项和 E2E 工具 451 项通过。正式快测七包 20,449 项通过，按保护基点更新覆盖率基线。七包 typecheck、文档门和 6,793 文件 lint 零诊断。独立复核原速视频、首个受击音 092 和新旧归档 SHA。 [覆盖基线](../../../scripts/coverage/baseline.fast.json)

## 2026-11-12 第四批玩家濒死与阵亡

用户确认继续推进第四批。冻结基点 `58812c028ebd87dd75a9c5dda46a4ec997fb4b09`。复用正常战斗入口，战场 7、原队 1 的单灯笼、`mulberry32` seed 6、李逍遥与阿奴。第一轮均防御，第二轮李逍遥防御、阿奴普攻。两端实际先后为李逍遥 40→5→0、阿奴继续出手并胜利。李逍遥的守护者林月如在队外，本局面无伤亡对白。濒死、倒地、声音与结算分别判定。

| 边界 | 原版 CLASSIC | Game 基点 | Reforge 基点 | 本轮目标 |
| --- | --- | --- | --- | --- |
| 实绘与声音 | [fight.c:5052–5148](../../../reference/sdlpal/fight.c#L5052) 命中画受击并播普通受击声。首段击退后、第二段后坐开始时播阵亡声，随后回位为倒地帧。[fight.c:824–865](../../../reference/sdlpal/fight.c#L824) 在完整攻击结束后检查新跨入濒死者，播声后才检查守护者是否在队。 | 两轮蓝字 35、5，已画受击 4、回位 1 和 2。濒死声 019 缺失，阵亡声 023 在阿奴击杀与敌淡出后才启动。动作收尾和旧回合末扫音在 `battle-system.ts:2221–2227,2833–2846`。 | `battle-session.ts:1853–1895` 选择了实际伤后恢复帧。两个姿态已正确实绘，019 和 023 没有请求，音源已在 `audio/sfx-readiness.ts:29–38,298–319` 收集。 | 实际播放两条对应角色声音一次，保持两段受击位移、回位、普通受击音和队友下一次出手的顺序。 |
| 致死后的随机数 | [fight.c:5139–5145](../../../reference/sdlpal/fight.c#L5139) 非格挡命中后仍抽附带率，灯笼的原始率为 0。 | 致死一击后照常抽率，阿奴末击原伤 976。 `actions/attack.ts:415–453`。 | `battle-core.ts:2724` 在 HP 为 0 时整段跳过，导致下一次阿奴末击原伤 984。 | 两端使用相同随机序列和原伤，灯笼仍无附带效果。 |
| 战后经验与恢复 | [battle.c:1087–1100](../../../reference/sdlpal/battle.c#L1087) 阵亡者跳过经验，之后 [半恢复](../../../reference/sdlpal/battle.c#L1342)。 | 李逍遥经验 0、恢复至 20，阿奴经验 1、HP 150，钱 3。 | `battle-session.ts:2130–2136` 胜利写回把 0 钳为 1，`battle-world-result.ts:16–28` 因此给本应阵亡的角色经验 1，后续 HP 20 恰好相同。 | 结算用实际倒地 HP，保留合法半恢复、阿奴经验和金钱一次入账。 |

最强替代解释是同一素材加载或录音漏失。两端的真实 AudioBufferSource 已启动普通受击 352。旧 Game 023 有独立实际启动且超出受击窗口，旧 Reforge 无 019/023 请求。两个角色 WAV 在原始和现行项目中逐字节匹配。旧版完成真实两回合是业务反例，按画帧、实际音频、随机数与结算各自出结果。

Codex build allowed。`q2_panel` 独占 Game 直接敌方物攻时间线、收尾音效和必要的相邻既有测试。`q2_rules` 独占 Reforge 物攻声音、致死附带率、胜利真实 HP 写回及必要邻近测试。`q2_inputs` 独占共享表现比较器与相邻工具测试。根持合法局面、固定数据核验、文档与集成。现有两阶段守护、脚本、法术和回合末毒音规则各按既有路径，仅复核本段直接物攻；需要调整的其它分支按后续证据另行准入。复用原件比较、全矩阵回归和带声分屏，以首条实际提交对齐。

冻结候选 `55d5512d81a87660185b17afad621a3d33e9e5a0` 的双端各 18 场，18 组跨端及 18 组同端复验通过。旧 Game 的濒死音缺失及阵亡音迟到、旧 Reforge 的两条音缺失、少抽一次和结算经验错误分别由实际原件检出。新局面的音轨、两种姿态及队友续战从同一候选生成原速分屏，已获[用户验收](#用户验收)。 [覆盖报告](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-12-玩家物攻濒死和阵亡) · [复验归档](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-battle-player-casualties-20261112.tar.gz)

Game 战斗回归 1,206 项、Reforge 战斗回归 544 项、E2E 工具 453 项通过，七包 typecheck 零诊断。Game 在两段受击动画播放时导出的 V1 快照均通过实际解析，原件包含对应帧音和 HP 快照。 七包快测共 20,457 项通过，覆盖基线已更新。文档门和 6,793 文件 lint 零诊断。

## 第四批伤亡对白、法伤与中毒，以及普通全灭

用户通过物攻伤亡分屏后要求收口，并接续伤亡对白、法术和中毒造成的伤亡演出，同一局面双端先跑日志，再交原速带声分屏。普通全灭及其红屏一起核验。基点 `f84bcd91dd71498e1099e7bf8f4b2d7900507090`，单灯笼物攻的先前候选、记录和通过范围见[用户验收](#用户验收)。

| 边界 | 原版 CLASSIC | Game 基点 | Reforge 基点 | 目标 |
| --- | --- | --- | --- | --- |
| 伤亡对白 | [fight.c:775–883](../../../reference/sdlpal/fight.c#L775) 在完整动作后，按真实援护关系触发，等 10 个战斗帧才挂起并跑对白脚本。濒死声先播。 | `battle-system.ts:877–960,2221–2227` 脚本在动作完成后检查，未设 10 帧间隔。 | `battle-session.ts:936–962,1177–1212` 可在受击时间线推进前泵对白。 | 固定真实守护关系、随机分支和输入，核回位、音、停拍、文字、确认清除、增益和下一动作。 |
| 敌法伤亡 | [fight.c:4773–4908](../../../reference/sdlpal/fight.c#L4773) 法效后扣血、致死声和数字，再画五拍位移；先回位再检查濒死及对白。 | `actions/magic.ts`、`actions/magic-animation.ts` 与 `animation/hit-reaction.ts` 持伤害、演出与受击时间线，需核致死声、首帧和动作后检查。 | `battle-anim.ts:1322–1340` 首拍已移动，数字及角色伤亡声时机需复验。 | 真施法，以实际受击、声源启动和回位采样裁定。 |
| 回合末毒伤亡 | [fight.c:1602–1668](../../../reference/sdlpal/fight.c#L1602) 先复坐标，毒脚本后检查敌死，伤害数字停 8 帧；此边界禁玩家伤亡对白和声音。 | `battle-system.ts:2833–2884` 有可能额外播濒死声，并在数字窗口提前更新玩家姿态。 | `battle-session.ts:1287–1294` 及轮末表现立即复位，需分别核普通续战和终态。 | 原生附毒、毒伤与物攻分开，按数字、复位、实际音轨及玩家姿态判定。 |
| 普通全灭 | [script.c:3314–3325](../../../reference/sdlpal/script.c#L3314) 跳真实败分支，`41075` 死亡曲和 `0x4F`。 [palette.c:595–668](../../../reference/sdlpal/palette.c#L595) 把最后一帧战斗画面变红，继而文案和读档。 | `present.ts:224–246` 保留战斗定格帧，`event-system.ts:2558–2570` 执行红色调色板。 | `battle-host.ts:145–180` 释放战斗宿主后，`main.ts:2255–2261,4847–4849` 走默认 gameOver；背景、色序、死亡曲与读档须用真实世界遭遇核实。 | 使用 006 后的 007 同一明雷实际败分支，核实绘画面、死亡曲、文案、确认和固定测试档读回。 |

最强替代解释为两端脚本来源、角色装备、AI抽样或事件入口不同，或画面差来自漏采、预期冒充实际。先核原始及作者定义与初始派生值，再检查真实按键、伤害、姿态、显示、实际播放、结算与负对照。试打用于前三类固定局面，红屏使用正常世界遭遇。遇到状态或动画差异须回查首个实际分叉。

Codex build allowed。Game `q2_panel` 独占 `packages/game/src/core/battle` 的相关动作、调度、相邻测试，按实际旧版失败后修。Reforge `q2_rules` 独占 `packages/reforge/src/battle` 的相关动作、调度、相邻测试；普通全灭的 world 生命周期只在真实旧版败局对照确认后扩准入。采集与比较由 `q2_inputs` 独占 `scripts/e2e/battle-{game,reforge}-{adapter,instrumentation,input}.mjs`、现有公共采集/离线比较与相邻测试，等旧版实际原件及证伪判据，不改产品。根持场景定义、runner、世界败局入口、测试文档、集成与复验。分屏左为 Game、右为 Reforge，原速保留两端声轨。

用户另要求提高整套战斗的覆盖，特别是可投掷物品和各类仙术。覆盖台账沿用[唯一报告](../../testing/domains/cross-phase/battle-foundation/report.md)，清点现行合法输入与已有双端场景，补投掷的目标、消耗、武器与毒等不同规则，补玩家仙术的伤害、状态、治疗、复活、花费、群体与合击演出，再核逃跑、敌方特殊动作和世界生命周期。独立原件确认后按具体 ID 和义务更新状态。

2026-11-13 扩准入普通明雷默认败局的世界展示。用 s015/e206（队 16，对应 Game 原始 L_41179→L_41075）实跑，固定 006 码头起点、逍遥 1 HP、mulberry32 seed 6、一次防御和一次确认。两端按正常接敌进入战斗。旧 Reforge 红幕实绘抹掉战斗背景。保留画面后的中间候选仍在末击后空等 1,200 ms，定向修正常规败局交接。定制败局脚本保留自身时间线。普通战败读取固定最新有效 m01，本轮不改最近槽策略。 [原版败局流转](../../../reference/sdlpal/script.c#L1759)

Reforge 后续消费端准入同一个 owner。检查编辑器项目资源角色与 `packages/migrate/src/pal-manifest.ts` 的实际发布。作者工程可不配置战败音乐。已配置的资源继续核类型和存在性，PAL 原始 001 正常生成，正式项目角色与实际 MIDI 字节可复验。共享工具补现有渲染测试的全灭路径，仍用真实 render 核世界采样边界。

冻结候选 `31002d214bb106272f34af46c86c57872b9b2849`。13 个固定局面共 52 场，26 组跨端与 26 组同端复验。另用同路线原生全灭检查渐红、死亡曲、真实对白、确认后黑幕与恢复。旧版伤亡和败局原件与当前分屏归档。物攻段已由 PR #60 合入主线，当前分屏已获用户验收。两项必需检查通过，由 PR #61 合入 `c3b646acaedcb4f14b9262976edb5122be96b12c`。本地 main 已快进，清理十二个已并入的本地分支和本段远端分支。 [PR #61](https://github.com/IllegalCreed/type-pal/pull/61) [覆盖报告](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-13-伤亡对白雷咒毒伤和全灭) · [运行与媒体归档](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-battle-casualty-presentations-20261113.tar.gz)

Game 定向复验另检出英文定时对白遇正文清除标记时误丢标题和头像。按实际后继行消费同页清除，保留原标题与肖像，无新增确认。13 条旧轮末伤亡 sweep helper 用例随旧入口退役，五条原有物攻 caller 用例保留，并以正常回合和实际绘制核毒伤持姿。快测单文件从 18 条到 8 条，逐条旧用例去向留在归档的 `owner-game/poison-pose-review.md`。

用户补充要求合击、特殊状态、增益及整个战斗功能。按真实内容及入口维护覆盖，包含投掷、仙术、合击、异常与增益、敌方特殊行为、战斗选招、操作回退和战后生命周期。先记录每项合法输入及已验维度，再按共同规则、原版分支和实际生效覆盖。 [覆盖台账](../../testing/domains/cross-phase/battle-foundation/report.md#战斗功能覆盖盘点)

## 玩家仙术、合击、投掷、特殊状态与增益

2026-11-13 用户通过上一批分屏，并要求先收口伤亡和全灭，再对齐玩家仙术的伤害及抽样，按台账推进合击、投掷、特殊状态和增益。对照基点 `9881b2d6c1f7aa442e55074e3fc752d50c1f3808`，上一批合并回执由 PR #61 持有。

Codex build allowed。先固定血口虫原始敌队、角色裸值和实际装备、战场7、同一原始技能和种子，用实际菜单提交。对照敌防等级项、逐目标倍率、隐藏成长、MP、真实飘字和播放。按原版 `fight.c:174–241,4220–4329` 与 Game 的用户选定首帧音效规则，核单敌五灵和群体旋风咒、御蜂术。合击用赵灵儿爆炸381，投掷用木剑166，状态和增益用回梦303的命中与抵抗、金刚咒309的减伤。核实际 HP/MP/库存、技能或道具选择、失能和回合结算，以及先后顺序。原始伤害、有效扣血和画面数字分别记录。

`q2_rules` 独占 Reforge `battle-core.ts`、`battle-last-action.ts`、`battle-session.ts`、`battle-anim.ts` 和必要的相邻测试，按同输入的旧版反例修改。 `q2_inputs` 独占 Game 与 Reforge 原生采集和真实菜单输入，以及随机抽样标记与相邻测试。 `q2_panel` 负责 Game 原版、正常按键和旧版原件对照。Codex 持有固定局面、独立比较、正式复跑、带声分屏和覆盖台账。木剑实绘定位到两端投掷归位差后，`q2_panel` 追加 Game 的投掷收尾与现有测试，`q2_rules` 修 Reforge 对应时间线及实绘验证。普通调度沿用原入口。金刚咒与净衣咒另以实际落点和队友辉光证伪通用施法时间线，准入同一 Reforge owner 修友方呈现，`q2_inputs` 扩实际绘制采集。比较仅登记这两个同资源的合法队友目标样本。实绘发现两条 canonical 技能均缺原盘图层偏移，由同一 owner 补净衣咒与金刚咒的作者字段。比较核特效与无染色受术角色的实际绘制先后。冻结复核又用实际蓝字检出爆炸合击的耗血提示，按原版扣费后建立显示基线的依据，由 Reforge owner 修数字输出，比较继续核实际扣血。

冻结候选 `f03b46b2ae192f78d132ef933f86f0fa242dd0db` 完成 26 个固定局面、104 场正常战斗、52 组跨端及 52 组同端比较。五灵、防御等级项、施法抽样、群攻飘字、爆炸合击、木剑、回梦与护体分别按已登记的业务、实绘与声源判据复验。旧差异、失败的探索原件和本次固定候选均有独立身份。原速带声分屏交用户复核。合击降级双击、其它投掷与状态增益保留具体后续义务。 [覆盖报告](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-13-玩家仙术合击投掷与状态) · [双端原件与影音](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-player-battle-actions-20261113.tar.gz)

### 爆炸和同批法术图层返工

用户从交付分屏发现爆炸在 Reforge 被血口虫遮挡。前一候选的实绘顺序只对金刚咒和净衣咒设有判据，爆炸的伤害、声音和耗血飘字回执保留各自范围。基点 `f50338e5a92f05fa865cfac5742c9b24a694a882`。Codex 准入 `q2_inputs` 独占两端原生绘制采集和相邻测试，`q2_rules` 独占当前固定局面触达的十个技能 `animation.layerOffset`。`q2_panel` 独立核原盘、旧分屏和原始精灵像素重叠。Codex 持局面、离线比较、双端正式复跑与带声分屏。原盘带符号图层字段和已有作者排序复用，验收核实际落点、FIRE 资源、源帧及画布写入先后。完整 PAL 技能和物品的其他层序继续按覆盖台账推进。

旧内容装入新采集的 `9762136cb327ad483264bf56019987f86d674c7a` 复现 20 次 Reforge 画序差异。修正后的 `4c7d4f9a78981f13a4c3ab3b9df441bc776eed23` 双端共 104 场通过离线比较，含 64 个新增画序窗口。爆炸使用原盘 99，在同位置覆盖血口虫，旋风等同类错误也已按原值复验。正式可暂停的原速带声分屏交用户复核。 [覆盖报告](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-13-爆炸与同批法术图层返工) · [实跑原件](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-spell-layer-recheck-20261113.tar.gz)

### 合击降级与回梦收招

2026-11-13 用户通过上批原速分屏，指定先修合击降级漏第二击与回梦后敌早出手约 0.3 秒。修前运行候选 `6262428320fbf3ca839a2801dbf264dea3c8127b` 保留既有产品，新增 Game 正常合击指令降级的原生收据和固定局面。原敌队 204、战场 7、seed 25。赵灵儿实际装备仙女剑 170，两端都从真实菜单提交爆炸 381，半人树妖先行动，李逍遥 HP150→149 且睡眠 3。Game 随后的普通攻击为 141、437，敌 HP800→222，第二击会心。Reforge 旧路径只算 141，敌剩 659，下一轮同输入后仍剩 367，旧录制在第三轮无后续预设指令处超时。首轮原件中的动作、画面和 RNG 由同一比较器另行复判。

玩家回梦以队 62、战场 7、seed 4 的既有合法命中和抵抗局面复用实际取消与重选。修前回梦 FIRE40 消失至施法者归位在 Game 约 367 毫秒，Reforge 同帧归位。两种结果的首个实绘施法到实际敌起手约早 0.3 秒。CLASSIC 普通对敌施法先显示变化、三拍受击加一拍复位，再保持五拍。无掉血仍保留收势。Game 的实绘和逻辑副作用各自推进，雷咒、土咒的首个蓝字可在第一击退姿的后一个渲染采样出现。画面复判使用同一受击姿及一个 40 毫秒逻辑帧限定，跨端另核实际敌起手。 [原版合击降级](../../../reference/sdlpal/fight.c#L3364) · [原版普通攻击](../../../reference/sdlpal/fight.c#L3611) · [原版收招](../../../reference/sdlpal/fight.c#L3190) · [原版出手交接](../../../reference/sdlpal/fight.c#L4322)

Codex build allowed。`q2_rules` 独占 Reforge 合击降级、普通攻击的实际次击结果和相邻规则测试。`q2_panel` 独占普通对敌仙术收招、逐击声和数字底锚及相邻会话测试。`q2_inputs` 负责 Game 仅测试采集和 BattleSession 的源码适用性桥接，各切片隔离提交。Codex 维护固定局面、独立规则与画帧判据、正式双端复跑和同候选原速带声分屏。按原版规则验证合击降级后走普通武器路径，按 Game 的实际表现验证两次挥击的数字、音效、归位及随后出手。回梦抵抗沿用双端现行归位后显示「攻击无效」的顺序。 [源码适用性](../evidence/E2E-Q2-1-battle-session-source-applicability.md)

冻结候选 `c0261df4ad87aff4d89a972a60c03a0f6eb9b294` 完成 108 场正常战斗及 54 组双端、54 组同端比较。赵灵儿的两次攻击各有实际蓝字和音效，回梦命中与抵抗的旧版节拍差被新判据拒绝，复跑两端均在约九拍后归位。相同候选另录三段原速带声分屏，已获[用户验收](#用户验收)。三人及首击致死的降级边界按覆盖台账继续。 [合击与回梦原件及分屏](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-cooperative-fallback-and-spell-recovery-20261113.tar.gz)

Reforge 371 个测试文件、9,073 项及 E2E 工具 462 项通过。以 PR #62 的受保护基点复验七包 20,495 项，写回实测覆盖。七包 typecheck、文档工具 586 项、文档完整性及 lint 零诊断。当前分支已接入 PR #62 合并提交，生产与 E2E 采集输入的冻结字节保持一致。 [快测基线](../../../scripts/coverage/baseline.fast.json)

## 2026-11-13 战斗道具与投掷

用户批准按覆盖台账继续。基点 `398a930d2c1ddb4c0fe1a8a96271dba70e3aa93c`，Codex 记录 build allowed。Game 投掷及真实菜单采集由 `q2_item_fixture` 持有，Game 用物收尾由 `q2_item_originals` 持有，Reforge 用物演出及会话来源由 `q2_item_reforge` 持有，Codex 持 Reforge 投掷结算、PAL 道具正文、独立判据、正式双端复跑与出版。保持现行 content23/SAVE12。

| 义务 | 原盘、修前与修复 |
| --- | --- |
| 投掷伤害与消费 | 原盘 0x42、0x28、0x21 按脚本顺序执行，最后一次显示每个目标的统计变化。Game 的毒龙砂原来在同槽叠数字，Reforge 的风灵符原来把显示伤害钳到敌人剩余体力。修复后一敌一个总量，实际 HP 仍钳到零，背包只扣一次。 |
| 吸血与随机 | 原盘 0x39 的固定敌伤和施用者有效回血同帧显示在各自底锚。Game 原用施用者归位锚，Reforge 原晚约八拍。29 件物品原始模拟法术 24 的伤害为零，但仍有一掷，补回同一现行效果结构。 |
| 群体用物与复活 | 灵蛊辉光覆盖目标全队，青字按各自有效真气变化。还魂香在自然阵亡后真实使用，辉光末归位和复活姿态先于或同于黄字。Game 的八拍移到结果后，Reforge 保留已裁定的六步靠近。 [Reforge 动作](../../../packages/reforge/src/battle/battle-anim.ts#L457) |
| 反例 | 同输入核旧版毒龙砂分项数字、风灵符钳值、吸星锁锚点与异帧、灵蛊漏辉光、还魂香倒地帧和用物提前交接。完整比较要求实际指令、规则抽样、库存、伤害或回复、画面、音效与正式结算共同成立。 |

冻结候选 `bd48eda19ab9e08b9c17c176c08ff1a9243862d4`。七个固定局面各端各跑两次，共 28 场，14 组双端及 14 组同端比较通过。Game 首次全矩阵在浏览器关闭时超过 2 秒，保留失败报告。独立重跑 Game 后，完整 34 局面 136 场通过离线判定，共 68 组双端、68 组同端比较。代表四场交同候选的原速带声分屏，已获[用户验收](#用户验收)。 [覆盖报告](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-13-战斗道具与投掷) · [双端原件与分屏](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-battle-item-effects-20261113.tar.gz)

首次快测 20,499 项通过，Game 分支和函数、全仓函数的覆盖比例低于保护基点。测试补丁 `eb8d84283bedbfcc06d877b6a614706d92211180` 用合法菜单与组合脚本检查净回血和净零时的飘字，并用正式绘制器检查吸血黄字跟随出手位置。两份文件 32 项通过。三个新判据分别在对应修正前的实现上出现预期业务断言失败，在当前实现上恢复。报告、三组红绿回执和完整命令位于同一归档。

按保护基点重新跑快测，七包共 20,502 项通过。Game 分支达到 10,060/12,362，函数达到 1,905/2,181，快测基线实际更新。全仓类型检查和 lint 零诊断。 [前后运行及质量回执](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-battle-item-effects-20261113.tar.gz)

上一批通过受保护的文档与快测覆盖门，经 PR #64 合入主线 `5a5a02a2f56eb4748d0415e902c334999121dcdb`。已回收六个合入或逐补丁等价的本地分支及对应远端分支。 [PR #64](https://github.com/IllegalCreed/type-pal/pull/64)

## 2026-11-13 投掷复核、状态解除和护体

用户要求继续推进并由 Codex 独立核对差异，补齐缺失的采集原件。以 `559a7719b0767ab7cdfbab9894ad02245f5047cf` 道具复验后继为诊断基点，Codex 记录 build allowed。投掷空效果由 `q2_throw_empty` 独占内容守卫、PAL 道具配置和编辑器相邻表单。Game 濒死起手与化尸水原始脚本上下文由 `q2_restore_drain_probe` 独占。Game 友方仙术落点和后继 Reforge 失败提示由 `q2_status_rules` 分开独占相邻源码与专测。Codex 维护原盘友方仙术层、固定局面、双端判据与出版。

| 义务 | 原盘与对照 | 验收 |
| --- | --- | --- |
| 七件可投掷道具 | SSS 物品投掷标志存在，入口为 0。投掷调用仍走挥臂和扣一份。Game 菜单可选，旧 Reforge 菜单漏项。 | 逐件走两端真实菜单，核动作、消费、双方状态、浮字、FIRE 和抽样。盐巴选全体，其余六件选单敌，无影神针走原有伤害链。编辑器保存重开保留已启用能力的空效果。 |
| 濒死投掷与友方法术 | 投掷前移四步只改位置。防御类仙术按受术者当时的脚点和 MAGIC 层偏移绘制。旧 Game 在濒死前移时用站姿，自施及全队施法把施法者特效画回原位。旧 Reforge 五气朝元盖在受术者身后。 | 复核旧帧并接入位置、姿态、资源及画序的正式判据。以同一自然投掷或真实施法比较，区分原盘素材偏移和角色实时坐标。 |
| 解除异常与护体 | 灵心符清除状态 0–3。护体按回合下降，新持续回合长于当前剩余时刷新，较短效果保留较长剩余回合。 | 睡眠、定身、封咒都从合法对局的动作生效，再走真实菜单解除。护体用同种子同次受击的净衣咒对照，核最后一轮和过期后实际扣血。 |
| 化尸水 | 原始 SSS 的菜单为全敌，脚本 `0x64` 和 `0x60` 只消费解释器继承的数值。独立编译完整 SDLPal 解释器并输入本地原始 SSS、DATA，用入口 0、双槽、满血及 5% 边界证实。旧 Game 跳过这两个 opcode 的单槽判断，旧 Reforge 对部分成功也写失败提示。 | Game 复验显式战斗上下文和失败对白，Reforge 按现行作者工程逐敌 5% 判定，全体未生效时才显示一次失败提示。比较须区分原版兼容规则和作者工程明确配置。 |

[原盘投掷入口](../../../reference/sdlpal/fight.c#L4332) · [原盘触发解释器](../../../reference/sdlpal/script.c#L3140) · [原盘友方仙术](../../../reference/sdlpal/fight.c#L2527) · [现行覆盖报告](../../testing/domains/cross-phase/battle-foundation/report.md)

五个固定局面的 20 场原生战斗、10 组双端、10 组同端和离线原件重比均通过。七件投掷消费、化尸水四局及定身、封咒、护体续期和过期另按实际候选归档。修正后的双端收招、友方特效和濒死动作已分别量到实绘及音效。 [覆盖报告](../../testing/domains/cross-phase/battle-foundation/report.md) · [原始执行与分屏](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-battle-status-and-throws-20261113.tar.gz)

在 `8a100f4d19332c8b8aead301a8ce65db8ff608ed` 冻结源码和测试后，七包快测 20,521 项通过，清单与实际执行计数相同，保护基点下的覆盖率基线已更新。前一次执行中切入一条 Game 测试，清单比实跑少一项。该次日志保留，已丢弃它写出的基线。

同一实现再跑道具组 8 局共 32 场，16 组双端与 16 组同端比较通过。嵌套触发测试分别检出子脚本取错槽和返回父脚本后取错槽。

全仓类型检查与 lint 零诊断。校验现行原件后删除一份本地打包预检副本，释放 95,010,734 字节。当前唯一发布归档含 382 项，71,673,760 字节，原速分屏仍可从归档播放。

本批分屏待用户验收。后续沿台账核混乱、傀儡、勇气、加速、双动及其与命中、清除、回合边界的组合。仍用同输入两端先复验，再交分屏。

## 2026-11-14 敌方施法与毒道具复核

用户从分屏发现半人树妖在 Reforge 缺少施法动作，并要求系统复核敌方施法、化尸水和六种大毒、毒龙胆、无影毒。以 `a4d04282dbbdaecff8e97e37528b5c0d67659550` 为返工基点，Codex 记录 build allowed。Game 敌方施法由 `q2_restore_drain_probe` 持有，Reforge 敌方施法由 `q2_status_rules` 持有，`q2_throw_empty` 在隔离候选采集毒道具原件。Codex 维护原盘动画字段、正式局面、比较器、证据与集成。

| 义务 | 一手依据与已见差异 | 验收 |
| --- | --- | --- |
| 敌方施法 | SDLPal `fight.c` 敌方起手前移两拍，FIRE 播放时保留位置并按 `fireDelay` 切姿，受击后归位。旧 Game 在首张 FIRE 提前归位，旧 Reforge 半人树妖在整段 FIRE 保持待机帧。 | 两端同一合法局面和输入核前移、逐帧施法者、受击、音效、归位。静态核原盘 MAGIC 与作者技能，原生运行覆盖单体和三种群体锚点。 |
| 毒道具 | 原始 SSS 对自用和投掷采用不同分支。六种自用有定向相克和致死检查，投掷无定向解毒分支。毒龙胆根据当前毒状态判定，无影毒自用折半，投掷扣血有封顶。 | 核六条相克、三对致死的两个次序、自用抵抗与即时毒入口、毒龙胆有毒及无毒、无影毒的自用及投掷封顶。原盘规则、双端实跑、故障反例和用户分屏分别记证据。 |

敌方施法 10 个固定局面、40 场原生运行和 20 组双端/20 组同端比较通过。毒道具另外 36 个固定局面、72 场及 36 组双端焦点比较通过。可直接检查实际动作帧、特效、飘字、毒状态及抽样；本轮使用的五段原速带声分屏已归档，待用户验收。 [覆盖报告](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-14-敌方施法和毒道具) · [原件与分屏](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-enemy-casts-and-poisons-20261114.tar.gz)

固定测试候选 `0a1500989129ae1718640abec3994e76295ab399` 的七包快测 20,533 项通过，覆盖率基线按主线保护基点更新。与原生采集候选相比，产品源码及作者数据一致。回归补齐真实战斗用毒的抽样与首次发作、独立零伤封咒局面、两个队员各自的群体受击，以及敌法脚本与常规伤害的飘字槽位。覆盖首轮素材迁移超时及后继未达门的原始日志已留存。E2E 工具 464 项、质量工具 50 项、脚本治理 41 项、七包 typecheck、作者工程和全仓 lint 通过。 [覆盖基线](../../../scripts/coverage/baseline.fast.json)

校验归档中十条原始音视频与最终分屏的 SHA 后，清理五条可重建的中间分屏，释放 8,417,238 字节。发布归档含 281 个成员、57,055,455 字节，含离线重比入口及贡献者的 Git 恢复引用。保留最终分屏供用户验收，分支的合并和退役由验收结果触发。

## 2026-11-14 横向卷轴文字返工

用户指出无影毒分屏的练成仙术提示，并要求处理重复出现的横向卷轴字样问题。以 `58397d08f6e95863a0eb6ba835627ae98986975c` 为基点，Codex 记录 build allowed。`q2_status_rules` 执行 Reforge 结算和对应回归，以及拾取和旁白回归。Codex 持有共用样式及主菜单、旁白和拾取调用的接入，以及双端实绘、独立复核与集成。重点核对普通浅底提示的字形、字距、字色、阴影及显式着色。

两端在相同输入下完成一次正常胜利结算，实绘文字按字体和色板逐像素通过。另核主菜单实绘，补拾取和显式色标旁白回归。既有敌方施法及毒道具的执行保留各自的冻结版本。2026-11-14 用户确认战后卷轴的原速带声分屏通过并要求收口。 [覆盖报告](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-14-横向卷轴文字复核) · [原件与分屏](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-scroll-text-20261114.tar.gz)

原生采集用 `48a8ac4350208a5152d439c8d6e88f088bdcb34e`。测试候选 `22b1d074298f1bc9867d820d0c641e3497daa679` 相对该生产版本只增补两个现有测试文件。七包快测 20,534 项通过，四项覆盖指标均达到本分支上次基线和主线保护基线。七包 typecheck 和全仓 lint 零诊断。第一次运行的测试全部通过，删去已覆盖的旧默认和包装函数后精确覆盖比率回落。该次原始日志保留，补上拾取和旁白真实入口回归后，第二次才通过覆盖门。校验旧分屏仍可恢复后，清理六张中间截图，释放 2,802,035 字节。

## 2026-11-14 特殊状态与增益复核

用户确认上批横向卷轴分屏并要求继续实测剩余状态与增益。以 `60e698a00d5283394638b182ca93f8c6faff13a2` 为诊断基点，Codex 记录 build allowed。Reforge 规则与时间线由 `q2_status_rules` 持有，Game 物攻、打友和数字锚由 `q2_restore_drain_probe` 持有，附带道具抗性回归与独立对照由 `q2_throw_empty` 持有。Codex 负责实际录制、离线判据、证据验收和发布。

每例同阵容、装备、敌队、种子和战斗指令，两端各两个独立浏览器上下文。实查混乱的抽样、目标和打友节拍，傀儡与复活及全灭，勇气、加速、双动、梦蛇，封咒及敌普攻附带状态，异常叠加、清除和自然到期。区分实绘姿态、飘字、原生启播与业务状态。Game 试打复现蜜蜂掉蜂巢，Reforge 独立试打止于结算，正常世界宿主的同种子复验进入生命周期台账。

固定生产候选 `681040c59b1c6787cbaecb91e3dd20b9acd62b1d` 的 80 场原生战斗全部完整。40 组跨端及 40 组同端重比通过。原始运行和 1 倍速音视频采集分开，核实两份生产闭包字节相同。两个贡献者分别从最终原件复核受击时间线和附带状态。判据先误把隐藏成长抽样及菜单重按当作差异，按同份原件核原生指令、对应物理键、战斗和成长抽样顺序后重判。保留原失败回执。 [现行覆盖](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-14-特殊状态与增益) · [原始轨迹、独立审查和分屏](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-special-status-and-buffs-20261114.tar.gz) · [其余原始音视频](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-special-status-native-av-20261114.tar.gz)

合击降级、回梦命中与抵抗、投盐巴后的双击另做 16 场邻接回归。两端均从第一击击退后的站位出第二个数字。旧判据要求两击使用同一坐标，导致同一行为在两端都被拒绝。按原盘的净位移和实绘坐标重新核对，12 场合击及回梦组和 4 场盐巴局面均通过。把第二击数字改回首击坐标的八次判据反控均报出对应动作。

首次快测 20,540 项通过，Game 和 Reforge 新路径的四项精确覆盖比率低于基线。补装备用于选招与实绘、Game 试打实际加载的装备与素材、无动画坐标时的混乱攻击反馈三个公开入口回归，并保留失败与反控原件。重跑七包快测 20,543 项通过，覆盖率达到保护基线并更新；七包类型检查和全仓 lint 零诊断。七段中间分屏经摘要核对后移除，释放 14,450,085 字节，保留成片、原始录制和复生成入口。

上批卷轴已完成用户验收，经两项必需 CI 合入主线 `9662bbe177aa9567f15cb7e556a961c286a430da`。已清理一条已合并远端分支和十三条本地分支，其中十一条核对补丁等价及归档的精确恢复入口。新的状态分屏待用户验收。 [PR #65](https://github.com/IllegalCreed/type-pal/pull/65)

## 2026-11-14 复活组合与真实明雷掉落

用户要求继续 Q2 剩余工作。Codex 以 `11b5b8d81` 记录开工，核梦蛇自然阵亡与复活、傀儡与临时增益、十里坡蜜蜂的正常胜利回流。`q2_restore_drain_probe` 持有 Game 世界采集，`q2_status_rules` 持有 Reforge 胜利回流与提示，`q2_throw_empty` 独立核复活、群攻和世界回流的原件与规则。Codex 持有作者掉落与编辑器单源、Reforge 群攻取整、双端比较和正式复跑。

梦蛇和傀儡三组新增局面各端实跑两次。三组相邻回归使用同一生产候选 `e0726776bd2b5c1720001aef0a134706da4a40b7`，总计 24 场、12 组双端比较和 12 组同端重比通过。 [结果与覆盖范围](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-14-复活组合与真实明雷掉落)

正常世界以 s006 的 e154 为入口。两端同阵容、同地图位置、同四格前进和同一轮真实群攻。种子 138、4、99 检查无掉落、只首槽掉落、两槽分别掉落，包含抽到 11 和 12 的边界。正式候选 `840625b531130f6a9c4819c509ed3bf3a47353a5` 的 12 场实际遭遇、六组跨端和六组同端重比通过。战后用两次 Esc 验证原生菜单开关和同格恢复。独立试打使用自身结算入口。

两份分屏均使用各自正式候选的双端原始录像，左 Game、右 Reforge，各自声音在对应声道，待用户验收。十里坡的源胜利链含淡黑与地图淡入，Game 实画有，Reforge 现有胜利策略只做隐藏。转场已留原始指令和实画见证，按场景来源迁移后复验。 [同候选原件、分屏及反控](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-world-rewards-and-revival-20261114.tar.gz)

七包 20,553 项正式快测、类型检查及 464 项 E2E 工具测试通过，lint 0 错误、0 警告、0 提示。快测首轮发现采集源码锚点漂移，复原后第二轮显示 content 和 editor 覆盖比例下降。新增的断言覆盖半恢复按脚本结束时的属性执行，以及编辑概率时保留前置终止和原有行为。定向反控证实分别拒绝错误时点、倒置概率和错误可编辑区间，第三轮在保护基准上通过。 [快测基线](../../../scripts/coverage/baseline.fast.json) · [配对机器回执](../../testing/domains/cross-phase/battle-foundation/evidence.json)

本轮归档净增一份、92,107,574 字节，153 项原件逐项校验。清理本工作树 57 个可重建试录、重编码、截帧及暂存副本，释放 174,273,870 字节。两份独立解包比较已成功重跑。临时精度探针、转场见证、正式日志、原始带声录像及生成命令保留在归档，当前工作分支保留至验收及合并。

## 2026-11-14 双端差异返工准入

用户要求修复这批实跑中的全部差异。Codex 以 `9f5f57d4d` 准入明雷进场、胜利回场、梦蛇施法姿势与变身淡变。保持已裁定的用物六步接近及敌方死亡渐隐。对两端的对应事件时间单独取证，先核实际轨迹再交分屏。

| 义务 | 原盘来源及 Game 现状 | Reforge 基点与返工判据 |
| --- | --- | --- |
| 明雷开场 | PAL 战斗入口停止场景音乐、停驻并分六轮换入战场。Game 正常入口启用九拍的整像素揭场。 | 基点资源准备后立即开放菜单。以最后地图、实际换屏、可选招和首个生效输入确认因果与时长。 |
| 明雷胜利回场 | SSS 41127、41176、41180 的隐藏指令后均跟 `0x50`，Game 先战场淡黑再地图淡入。 | 基点直接返回地图。批量核对原队与隐藏参数，PAL 统一声明项目默认，仅在实体上声明例外。实际画面先淡黑再换到世界，完整地图前不恢复输入。 |
| 梦蛇变身 | PAL 将旧形态施法姿势、变身目标场景与淡变分开处理。Game 实绘可核变身前后帧号。 | 基点的首次姿势与淡变两端不同，采集也曾把透明目标层投影为已变身。改用真实绘制边界判定，复验自然阵亡及复活后姿势与双击。 |

最强反例为录像对齐点或采集投影造成的假差异。离线规则从两端分别核接敌、换屏的实绘阶段、有效按键及首个恢复帧，梦蛇同时记录原帧与目标帧。针对漏淡变及错误切帧保留可重验反例。

`q2_status_rules` 独占 Reforge 正常明雷宿主及相关测试，`q2_throw_empty` 独占梦蛇演出与对应战斗观察器，`q2_restore_drain_probe` 独占 Game 的蜜蜂浏览器采集。Codex 持有作者字段、来源批量核对、编辑器、Reforge 蜜蜂采集、离线判据及发布记录。规范写回脚本系统，来源说明与原始证据进入本卡及配对覆盖报告。

复核实录发现原生进场的两端时钟仍不同，且 Reforge 世界自动脚本在接敌后继续消耗等待并播放十里坡虫鸣。准入补明雷实际帧时钟、暂停期间的世界自动执行，以及原盘 `38641–38656` 的两张地图环境声。Game 实现由 `q2_restore_drain_probe` 独占；Reforge 宿主及首帧计时由 `q2_status_rules` 独占；Codex 持有共享作者脚本、原始指令的独立判据与双端录制。试打、剧情战、存档 schema 不扩大范围；绑定旧作者内容摘要的开发快照按既有校验重新生成。

用户追问是否要逐个配置 828 个明雷。再次从原始事件对象、队号、胜利指针核对后，三种尾链的转场指令完全一致，差异只在隐藏拍数。Codex 准入收敛为项目默认与实体例外：`q2_status_rules` 持有 manifest/实体字段合同及 Reforge 遭遇宿主；Codex 持有 PAL 数据、作者编辑器、原始数据比对及双端录制。删除先前候选的 828 项重复字段；不改变脚本启动战斗、逃跑、失败或试打的转场归属。作者页沿用 DS-0、DS-F.4、DS-P.6、DS-A.1 与 DS-A.2，在实际页面验证默认、覆盖、撤销、可访问名称和窄宽整行。

Codex 复核原始 SSS 与作者场景身份。最终相对重复字段候选净减 30,598 字节，73 张场景正文回到本轮前的同字节形态，项目仅增加一项默认值。覆盖优先级和继承都有真实遭遇反控。作者项目只读加载 294 场景、223 地图、1,934 资源；Chrome 在 1500×900 和 1120×800 核默认、例外与撤销，控件及相邻表单均为 36 px，无文字溢出。

正式十里坡矩阵每端 6 局，固定三种奖励数量；状态演出矩阵每端 12 局。两者均保留重复和双端比较、实际键盘回执及原速双声道分屏。Game 007 从正式 006 终档走到迷宫并读回；Reforge 旧 006 因既有内容摘要校验拒绝。同一版本另从合法仙灵岛入口起点运行 88 步，验证三场草妖的继承回场和 100/150/800 拍，单独记为场景回归。 [覆盖、候选和验收边界](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-14-明雷转场与复活演出差异复验)

清理了 18 份可按原浏览器 WebM 重建的分段 MP4，共 86,773,072 字节；三份重建样本的 SHA 与旧产物一致。原始音画、原始日志、失败证据和用户分屏保留。两段分屏仍待视觉验收，Q2 的其它工作按原覆盖台账继续。

## 2026-11-15 战斗退出与存读准入

用户授权依次验证玩家逃跑成功、失败、敌方逃跑、剧情必败和战后存读，先核同局面双端原件并修复，最后交原速带声分屏。Codex 核基点 `2d17adc06` 并记录 build allowed，独占十里坡双端入口、玩家逃跑命令与呈现、父卡和集成。敌方逃跑由 q2_status_rules 持有半人蛇妖脚本与独立入口，剧情必败由 q2_restore_drain_probe 持有女飞贼剧情与独立入口，战后存读由 q2_throw_empty 持有专用存读验证。涉及共用实现文件时顺序交接，入口以真实方向键、战斗命令和菜单验证。

| 义务 | 原盘或原版参考 | 第一阶段现状与第二阶段基点 | 反证和判据 |
| --- | --- | --- | --- |
| 玩家逃跑 | SSS 41142 的 0x07 逃跑分支指向 41073，0x4B 暂停接敌 15 拍。参考 fight.c 1788–1801、1975–1979 将逃跑设为全队，4119–4171 规定每人的判定和失败者吉运动作权重。 | Game 的 commitFleeAllPlayers 填入所有存活成员，Reforge 的战斗命令选择仅提交当前队员。两端采用 2026-06-13 已裁定的敌方吉运抵抗。 | 一次 Q 的指令提交、每次抽样、失败画帧及提示、成功后的移出与回场；确认逃跑没有触发胜利奖励。 |
| 敌方逃跑 | SSS 41069 为 0x69，41071 开始显示逃走旁白；Game 的原世界 8852 战斗终止走普通续行。 | Reforge 半人蛇妖保留逃离 hook 与场景续接，按实绘确认位移、音效、旁白和下一场景。 | 任何首次少画、错画、奖励入账或走玩家逃跑分支均报错。 |
| 剧情必败 | SSS 13782 的败北地址与自然后继同为 13783。 | Game 原事件续接 13783，Reforge 女飞贼的败北命令与随后的脚本当前各含同一份后续。 | 实际扣血全灭后只执行一次续接，队伍与对话以原件为准。 |
| 战后存读 | 十里坡同一正常遭遇，复用先前两端已实测的蜂巢和原地图回场。 | Game 的 IndexedDB 原生槽和 Reforge 的 SAVE12 原生槽分别落盘。 | 比较存前、重进和重读的场景位置、持久奖励、角色数值、明雷状态与实际恢复控制。坏输入及拒绝单独取证。 |

## 2026-11-15 战斗退出与存读复验

Codex 接手半人蛇妖入口，复核两端三次确认、头像槽保留与清除、音效 045、按真实精灵宽度退场与中央卷轴，并从实际 s037 画帧确认首段对白。女飞贼验证真实施法判负、按原脚本接唯一续段，补齐战场入场定格与六带揭场，清理归队前闪现的前一世界站位。战后两个槽位分别实跑当场读回与新会话读回，保留了坏档首次污染当前金额及拒绝后仍可继续用正常档的原件。每个局面保留同候选双端复跑和单次带声录制。

合入战斗生命周期工作分支后，以 `113460b34` 再跑一次双端存读，每端两个独立浏览器上下文。新增 Game 读档菜单回归覆盖损坏金额及随后读取正常档，改成只核当前世界金额的反控会实际改变金额和音乐。新增 Reforge 读资源失败和战斗中途替换两个宿主回归，分别通过旧世界恢复与旧续段撤销的反控。原 s093/e1759 自动脚本四个局面随重复退场移除，保留原 oracle 摘要，现行剧情通过编译后的触发脚本和浏览器验证。

前两轮快测保留超时与覆盖未达标的回执。补齐入场中断、读档与对话清除的入口回归后，最终七包 20,584 项快测全过，覆盖率达到本分支基线和主线保护基线。466 项 E2E 工具、167 项覆盖率工具、七包类型检查、lint 和文档检查通过。 [快测基线](../../../scripts/coverage/baseline.fast.json)

保留五份分屏、对应十份原始录制、原始失败轨迹和重比入口。两份归档按发布清单逐项校验，独立解包后五个局面的离线比较全部再次通过。独立重编码字节一致后清理四份单端临时转码，释放 22,935,100 字节。临时反控分支和工作版本指向同一 Git 对象，已清理该分支。

五条分屏待用户验收。当前卡仍为 build。 [覆盖与限制](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-15-敌方逃跑剧情必败与战后存读) · [固定候选、原件、质量回执与分屏](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-battle-lifecycle-20261115.tar.gz)

## 2026-11-15 分屏反馈返工

用户发现 Reforge 逃跑片停在战斗，并问暂停期间会否反复接敌；另指出同场景两端林月如站位，以及两个相同蜂巢卷轴的过渡。Codex 以 `761bc57b8` 核原盘及画面原件并记录 build allowed。Codex 持有玩家逃跑十五拍采集、比较与分屏合成；q2_restore_drain_probe 持有女飞贼剧情真实站位和相关跟随实现；q2_throw_empty 持有战利品画帧。共享 Reforge 主文件按先战利品呈现、后跟随移动的顺序交接。前轮原件和其时点结论保留，返工仅复验这三项。

玩家逃跑首轮成功与失败后成功，从同格无输入观察完 15 拍保护并看到下一拍实际接敌。旧录像结束时仍是战场，合成延用了该末帧。重录保留实际回场画面。女飞贼末步更新队形，旧两端错误站位均由新比较器拒绝。两个蜂巢已逐槽入账并验证一拍实际清屏。两端对每例各两次正式实跑，再各录一次带声回放。保留旧版实际轨迹和诊断。 [同场双端实跑](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-15-分屏返工与明雷暂停复验) · [返工归档](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-battle-lifecycle-visual-recheck-20261115.tar.gz)

按用户追问，又以同局面验证回场时实际按四个方向走一格，以及沿来路走四格。五组跨端的落点和归零后的再次接敌拍数一致，沿来路离开的两次观察均保持无接敌。原件与离线比较随返工归档。分屏待用户验收。

## 2026-11-15 读档呈现返工

用户指出 Reforge 读档缺少黑屏后的淡入，存档项目名与保存时间重叠，并确定保存序号只显示原版风格的数字。以 `77e5e24e7` 为前驱，Codex 记录 build allowed，持有两种读档入口的呈现、原生采集/判据和分屏。q2_throw_empty 负责槽位文本与已用数字素材的复用，按实际字形宽度验证。旧版回放、独立运行及原存档证据各自保留。 [本轮覆盖](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-15-读取进度的淡入与槽位布局)

同一双蜜蜂局面每端实跑两个局内读档、四个标题读档，实际画布亮度、保存数据和坏档响应均通过。旧版无黑与布局重叠各留一份反例。七项槽位绘制回归和集成录制验证右上黄数字、截图项目名及完整时间。原速带声分屏待用户验收。 [执行与视觉原件](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-save-load-presentation-20261115.tar.gz)

按用户追问，从 `95f05c703` 补测三人满队，复现姓名和等级被截断。按实际宽度换成两行后，核正常与窄画面、16 位保存序号及单人样例。保存数据和读档行为的验收取前轮原件。 [满队实绘原件](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-save-full-party-20261115.tar.gz)

## 2026-11-16 Q2 收尾准入

用户要求先完成 Q2。冻结前驱 `4b2692d65917034f3743a348ca161d2ffb447b97`，Codex 记录 build allowed。q2_throw_empty 独占十里坡 E2E 入口、战后存读采集与比较，q2_restore_drain_probe 独立核重现条件与实走路线，q2_status_rules 独立核台账中的未验证机制。Codex 独占卡面、出版接入、证据验收及集成。先复现可判定差异，再按根因单独分配产品路径。

| 义务 | 原版依据 | Game 当前入口 | Reforge 当前入口 | 目标与反证 |
| --- | --- | --- | --- | --- |
| 升级、新仙术和战后存档 | `reference/sdlpal/battle.c:1106–1120,1294–1324`，原经验阈值和习得表 | `packages/game/src/core/battle/battle-progression.ts:143` 和 IndexedDB 原生存读 | `packages/content/src/rewards.ts:191` 和 SAVE12 世界恢复 | 接敌前使用等价的合法升级前状态。真实胜利增加经验，跨表阈值后入账成长和新增仙术。以实际槽字节、标题读取和恢复后的世界核对差异。 |
| 明雷隐藏、计时与重现 | `reference/sdlpal/script.c:1798–1799`、`reference/sdlpal/play.c:87–106`；十里坡 e154 的胜利尾段 800 拍 | `packages/game/src/core/scene-system.ts:130` | `packages/reforge/src/entity-lifecycle.ts:176` 与世界步调用 | 两端以真实浏览器操作完成胜利、保存、读回和世界步行。保存拍数须继续递减。归零时可视范围内继续隐藏，离开 320×320 矩形重置站立帧，返回可再次接敌。漏计、归零立刻出现、退到矩形边界时提前或延迟重现均须能定位。 |

路线图的明确欠项另核 Reforge 杂项菜单与作者非伤害合体技。杂项菜单由 q2_status_rules 持有，保留原版菜单顺序、按键与实际提交语义。合体技按作者目标和已有术效核对，先完成效果层，再交接共用选招文件。Codex 另持有普通召唤与偷窃的原盘取证和现有状态战斗采集入口。

此前分屏逐条按用户反馈核验，已确认的三人存档槽布局沿用原件。已证实的候选差异先用双端日志定位，原速带声分屏以实际帧和声音核对。

## 2026-11-16 战斗与作者入口复验

原盘 uibattle.c 1387–1401 和 Game 都支持围攻与状态查看。Reforge 的五项杂项菜单已连到正常攻击、队员状态页和选招返回。原队 3 双端各两个原生上下文验证选人、实绘、零耗用、重选、音效和结算。原先仅在 Game 采集器中出现的独立语句粘连，从同一生产调用复现后修复。

非伤害作者合体技依实际技能目标选招，以技能定义的治疗量通过共享效果执行。角色体力筹资、濒死跳过和现有伤害合体路径按原实验对照。普通召唤和偷窃用相同原队与种子补测，原盘九个召唤本体偏移落入技能效果定义。编辑器修复召唤素材选择与相邻数字区的重叠，1360 和 1024 宽度均实测。飞龙探云手回原位再显示获得卷轴，新道具随正式战后结算存入背包。 [覆盖报告](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-16-杂项菜单与作者合体技)

## 2026-11-16 战后成长及明雷实走

固定十里坡种子 6。同一次真实胜利中记录经验阈值、六次成长随机抽样、面板旧新属性、新习得仙术、实际保存字节、重新启动和标题读回。旧 Reforge 升级面板绘裸属性；修复后两端五项装备加成值相同，30 级、经验余 1、万蚁蚀象和两份蜂巢均读回。每端各两轮正式实走，冷却归零后先保持隐藏，再在同一格离开判定范围重现，返回同一格再次接敌。再次进战斗后以真键选择仙术，实际绘出可用的万蚁蚀象。 [双端日志、原生帧、带声分屏及旧版反例](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-battle-closeout-20261116.tar.gz)

## 2026-11-16 独立验收与交付边界

Codex 已复核原版并复跑实际浏览器，逐义务核源码、公开入口、原始画帧、触发音效、比较结果和反例。Q2 五批覆盖与本轮退出义务以唯一覆盖报告为准。此前用户确认的分屏和满队槽位继续有效；新增原速带声分屏供回看，未将其记作用户已观看或接受。杂项菜单重开游标和圣灵珠在现有作者数据中的技能分派，均按实际范围记录。 [覆盖边界](../../testing/domains/cross-phase/battle-foundation/report.md)

快测在 `f597e5e1b` 完整通过 20,607 项。新增两处可判别回归分别核状态页读取施法后实时真气、召唤帧速清空并重开后的表单状态。反控各自复现旧真气或旧帧速。相对前一快测基线，19 项指标提升。门禁同时校验受保护基点。文档工具 591 项、E2E 工具 466 项、代码治理工具 50 项、脚本治理 41 项通过，lint 零诊断。 [收尾原件](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-battle-closeout-20261116.tar.gz)

## 2026-11-16 逐项战斗内容验收

用户要求逐一验证仙术、道具、装备、敌人、战场和 Boss，并以第一阶段已经逐项调好的实际效果为对照。前驱 `8fce7b6a485904d2b7e2adb076989fcb94ccb027` 保存五批固定局面的验收。逐项验证继续使用同一覆盖报告、双端采集和原件索引。

| 验收对象 | 每条回执需要确认的行为 |
| --- | --- |
| 仙术与合击 | 实际施放、目标、扣费、效果、绘制与音效。按能触发该条目的玩家、敌方、物品或合击入口准备局面。效果随调用入口而变时，原件标清入口。 |
| 道具与装备 | 从实际菜单或剧情入口使用。分别核每条可用的用物、投掷和装备入口。装备复核实际加成或触发行为，并检查卸下或换装后效果。 |
| 敌人 | 原编队入场或通过真实召唤、变身入场。核该敌人的特有行为、状态、演出及结算。 |
| 战场 | 正式战斗载入对应背景，核实际站位、画面波动与元素场地加成。 |
| Boss | 从原剧情入口进战，核实际敌队、战场、配乐、阶段变化和退场脚本。独立试打可补具体动作与演出。 |

Codex 记录 build allowed。先生成现行目录并链接可复用的既有双端原件，首轮按实际出招、画帧和结算设置判据。确认存在独立合法入口后再开各批实现权限。比较器要能区分配置列出条目、运行时实际触发和判据证实正确效果。当前对账、已知特殊入口和覆盖缺项见 [覆盖报告](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-16-逐项验收目录)。

## 2026-11-16 长鞭类和剧情战场首批准入

用户要求开始逐项测试。基点 `00eae5bb2`。本批先复验长鞭、九截鞭、金蛇鞭的实际装备群攻与背包投掷，再查玉佛寺连续起战的场地选择和召唤入场。

| 义务 | 原盘 | Game | Reforge | 实跑目标 |
| --- | --- | --- | --- | --- |
| 三件鞭类装备 | `fight.c:3681–3747` 的群攻顺序、整挥会心与衰减。原物件 163、164、165 的装备入口设置群攻、属性及战斗精灵。 | `battle/actions/attack.ts:194` 读取实际装备投影后的逐槽群攻。 | `battle-player-input.ts:52` 派生群攻，`battle-core.ts:2473` 逐槽执行。现行装备定义同样保留三个物件。 | 每件采用月如能装备的真实 ID，实际进入选招和出手。观察不同装备武术、默认形态、每个敌槽扣血及画帧和音效。回执记清实际装备和换装入口的覆盖范围。 |
| 三件鞭类投掷 | `script.c:2007–2014` 使用实际物件投掷指令的常量及投掷者武术抽样，目标取该次实际选择。 | `battle-opcodes.ts` 向生产投掷结算交实际脚本和角色。 | `battle-core.ts:2282` 从现行物品的投掷定义取数值、目标和演出。 | 从真实菜单各投一次，核单敌命中、独有强度常量、消耗、武器动作及效果着点与声轨。 |
| 玉佛寺场地和召唤 | 同一剧情链先用 SSS 11490 设战场 56，11491 起战 `team-28`，11535 起战 `team-35`。方丈 ready 脚本 42795 召出两名黄衣刀僧。 | `event-system.ts:3950–3953` 写场地，后续起战读取当前值。 | `s058.json:1349,1616,4565` 区分首战显式场地和后战场景默认；`battle-launch-preparation.ts:214` 解析场地。 | 复现原起战入口、前后次序、实载战场、出场后两个召唤槽。记录脚本前态和实际显示；场地差异先据运行证实。 |
| 全部战场的加载与初始表现 | 6–57 号的 FBP 图、原盘五灵系数与五处常驻波动。 | 战斗 fixture 经真实绘制链产出实际画布和站位。 | 独立试打经实际资源装配和战斗绘制产出画布及五灵系数。 | 固定原队与种子，逐战场比对原盘像素、站位和生效系数。剧情调用另用实际起战验收。 |

装备和投掷必须核实际动作中的物件 ID、队员来源和敌槽。若两端默认装备、武术、随机抽样或敌槽不同，先定位输入，本批结果不得从结算胜利推断。玉佛寺重点区分脚本确实保留前一战场和中间行为另设场地，必须记录两次起战的原生选择。

Codex 记录 build allowed。q2_throw_empty 持有三件鞭类的双端执行与比较工具。q2_status_rules 持有玉佛寺原脚本入口及原生观测工具。两处在隔离 worktree 交付，分别独占对应测试和适配文件。生产逻辑或迁移变更在复现实测差异后按归因单独准入。Codex 持有独立复核、回执绑定、覆盖报告和集成。

## 2026-11-16 玉佛寺召唤与战外装卸复验

接续 `b8b8dd2fc`。用户要求修玉佛寺方丈成功召唤时缺失的音效、对齐两端隐藏经验池的测试初态并重测首战成长，以及复验长鞭、九截鞭、金蛇鞭的战外换装和卸装。正式双端日志核清后生成原速带声分屏。

| 义务 | 原盘与已复现事实 | 生产入口与证据 |
| --- | --- | --- |
| 召唤音效 | SSS 42795 → `0x9E`。`script.c:2908–2945` 的成功分支在新敌入场时播 212，槽不足或禁制失败不播。此前 Game 实播一次而 Reforge 缺失。 | 复用项目音效角色与现有预载。核方丈施法、槽 0 与槽 2 同帧和实际 212 音频启动，另核成功一次、失败零次。 |
| 战后成长 | 既有两端均为 99 级李逍遥。Game 夹具保留 1 级隐藏经验池，Reforge 缺省从角色等级初始化。 | 真正读入同一隐藏经验初态，经 `s058/e958` 实际首战胜利。核战后金钱、经验、隐藏池、生命上限和半恢复，预先记录共同输入及可比较的动作。 |
| 三鞭战外装卸 | 163/164/165 的装备效果来自实际物件。原版更换由装备菜单执行，单槽清空沿原生卸装入口核。 | 双端真实菜单替换逐项记录装备槽、背包结余和属性投影。若清空槽位另由脚本承接，用合法同一事件触发生产卸装处理，记录效果撤销。 |

Codex 记录 build allowed，负责召唤音效的生产变更和独立集成。q2_status_rules 在隔离 worktree 负责玉佛寺双端夹具、原生采集、成长比较与录制。q2_throw_empty 独占三鞭战外双端采集和比较工具。q2_restore_drain_probe 独立追踪召唤演出次序与失败分支。产品差异先凭真实执行及原盘归因。

首轮分屏解码看到 Reforge 在装备选人面板省略了单件数量。Game 与原盘的实际调用绘出正库存数量。Codex 以本批换装覆盖准入修复，改动限定在选人面板数量和相应渲染用例。双端采集补记该帧实际绘制的数字，库存业务判定与实绘判定各自保留。

## 2026-11-16 玉佛寺方丈胜利与剧情退场

接续 `ef2dd635a`。沿玉佛寺真实交互 `s058/e958` 起两战，复用对齐后的隐藏经验、首战脚本与种子。第二战经过既有召唤断点后以正常选招胜利，核本次实际出手、击倒、结算、方丈的胜利道具与原剧情收取玉佛珠。观察战后对白、关键实体状态、三人复队、转入 `s057` 及真实方向键恢复操控。

Codex 记录 build allowed，负责双端离线复核、必要生产修复、台账和分屏。q2_status_rules 在独立 worktree 持有玉佛寺原生采集与执行入口，q2_restore_drain_probe 只读核对原盘指令及相关引擎入口。以保存起点、真实输入回执、原生结算和退场录像为验收依据。比较器按实际发生的场面定位差异，只有证实受影响的生产入口才改动。

首轮实跑核出庙内 11 次世界等待按战斗拍换算，以及庙外恢复控制后的首次跟随多退一格。分别修正作者 `s058/e958` 的显式等待和落点后的轨迹记录。再次统一两场的种子后，第二回合还实测到同身法的出手次序差异。对照原盘交换顺序与旧版局面反例，修正共用行动队列，实际抽样及防御公式各按既有使用方复验。

## 2026-11-16 敌方召唤与分裂优先复验

用户将战斗内召唤及敌人分裂列为逐项验收的优先项。Codex 记录 build allowed。q2_restore_drain_probe 持有方丈第九轮召唤的原生执行和比较，q2_status_rules 持有分裂的相同原队双端采集，q2_throw_empty 核原盘召唤来源及已实跑的玩家仙术。Codex 持有生产修复、复验和覆盖报告。三个包各用独立工作树或只读证据。

| 行为 | 本批采集与判据 |
| --- | --- |
| 方丈再召唤 | 从真实第二战按键推进至第九次 ready。分别留两孔、一孔和零孔，观察两条独立召唤指令、灰衣喇嘛实际入槽和声轨，以及它们在后续队列里的正常行动。 |
| 红史莱姆与血云雾分裂 | 使用原编队、固定种子和实际防御或投掷。记录脚本触发、血量分配、分身状态、展开位置和入队出手。多只活敌的原编队核拒绝路径。 |

原盘 `0x9C` 的分身从清空的敌人槽创建，复制身份、敌人数据和三个脚本游标，临时毒与状态使用空槽初值。原盘 `0x9E` 单条指令只有在原编队上限以内空位足够时才成功。方丈后段分别执行两条各召一个的指令，两条有独立的空位与音效结果。 [分裂与召唤原盘指令](../../../reference/sdlpal/script.c#L2776-L2945)

Codex 补测原盘九种玩家召唤。按原始习得者或剧情授予选角色，双端从合法试打入口相同初态用实际键盘施放。九种各两轮实测，通过实际随机抽样、每槽蓝字、本体底锚、后续 FIRE、真实声轨和胜利结算的双端复验。修复酒神的基础伤害、玩家分支本体偏移及公共召唤伤害出字节拍。 [玩家召唤覆盖与原件](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-16-九种玩家召唤仙术)

红史莱姆、投掷后带赤毒的红史莱姆、血云雾和双红史莱姆阻止分裂的四个原队局面各两轮，通过体力、分身清毒、在场槽、原盘足点、选招箭头及后续出手对照。闲站姿态相位和红史莱姆恢复选招约 52 毫秒的差值仍保存在原生采集。 [分裂运行明细](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-16-红史莱姆和血云雾分裂)

方丈第九轮再召唤完成两端同一候选的零孔、一孔和两孔复验。两孔严格核两名灰衣喇嘛入场、各自的 212 真音频，和已入场单位在下一次溶解时保持原色。菜刀婆婆独立试打追加核施法手势及飞头的新槽闲站帧。原盘敌方召唤的 11 种来源已登记，当前双端实跑覆盖方丈和菜刀婆婆。 [方丈再召唤](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-16-方丈第九轮再召唤) · [菜刀婆婆与飞头](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-16-菜刀婆婆召唤飞头)

## 2026-11-17 连续行动节拍返工

用户授权按证据自行判断和修复节拍。Codex 记录 build allowed，持有 Reforge 行动调度器、时间线播放器和会话接入，仅调整普通节拍结转及同步敌起手的派发。原盘以 40 毫秒战斗帧派队列动作，同一个同步起手脚本与行动连着执行；Game 每帧最多一拍并结转短余量。Reforge 每次把余量清零，同步起手回到队列后再等待一拍。固定原队和真实防御指令重测整段和每轮命中间隔，并用自动格挡、失败卷轴的真实画帧核等待边界。若两端指令、伤害或抽样出现变化，先核真实动作次序。 [对照与原盘来源](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-17-连续行动的累计节拍)

## 2026-11-17 敌方变身复验

Codex 负责 Game、Reforge 的敌方变身与脚本演出接入，已核原盘 `0x9F` 四条地址、三组原编队和实际运行差异，记录 build allowed。原盘保留血量和脚本游标，旧图旧位闪色后按新位装载并渐变。同一初态实跑显示 Game 提前换图且无渐变，Reforge 渐变后未重算脚点。改用既有场景过渡与脚本挂起，验六拍旧图、真实音效、72 步过渡、同槽新脚点、受伤血量和后续行动，并用原轨迹作为反例。 [原盘来源与覆盖](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-17-敌方变身与站位)

用户从验收录像指出 Reforge 一帧跳到变身终态。Codex 核到实际画布中间像素先出现在渐变合成之后，再被试打采集器分离出的普通绘制覆盖。敌方变身的画面义务退回 rework。Codex 持有采集器与对照判据，修复观察插入点后，核同一绘制链的梦蛇和敌方召唤，并将终帧像素与录制后解码纳入验收。

## 2026-11-17 角色默认合击

Codex 记录 build allowed，持有 Game 合击结算和呈现、Reforge 合击与会话呈现、合体气功的作者层偏移及相邻回归。使用仙剑原队血口虫、相同配置和实际按键，按原盘核角色默认合击的耗血、行动顺序、起手声、FIRE 锚点与层序、受击和淡出。额外复现队友的已提交防御先于合击，以及单敌阵亡后进入正常结算。 [第一阶段机制](../../phase1/game-mechanics.md#2026-11-17-合击执行与归位)

七个固定局面在候选 `22e9bc60473ac401d94ec4f05a24d37407de13f1` 完成双端实跑和独立录制。合体气功层序、弦月斩留痕、伤害锚点、先手防御和爆炸蛊死亡顺序均通过双端复算。成片已解码复核，用户确认通过。Game 战斗和存档 1,078 项、Reforge 战斗 617 项通过。 [覆盖报告](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-17-角色默认合击复验) · [本次原件](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-cooperative-roster-20261117.tar.gz)

回读归档后重比七组正式执行、七组录制和七组旧版反例。清理 379 个临时文件，共 259,832,253 字节；归档 1,357,653 字节，扣除归档净清理 258,474,600 字节。一条 11,914,841 字节的验收分屏供本轮查看。执行索引记录其校验值、失败回执和重录命令。 [归档](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-cooperative-roster-20261117.tar.gz)

## 2026-11-17 六名角色的队友阵亡联动

Codex 记录 build allowed，负责同局面的 Game 与 Reforge 正式对照。以原始角色援护关系、伤亡入口、三道概率门和临时属性槽为判据。执行单灯笼原队的六名阵亡角色，覆盖五个有联动的角色各四支和盖罗娇的无联动。复用真实键盘、渲染、随机抽样与结算采集。额外读取受影响的体力、真气、武术、灵力、身法和吉运，在对白清除后核效果，并读取真实退出后的属性。 [既有覆盖台账](../../testing/domains/cross-phase/battle-foundation/report.md#六名角色的队友阵亡联动) · [原版阵亡判定](../../../reference/sdlpal/fight.c#L774-L819)

同局面的 21 组正式双端日志通过。五个有联动的角色各跑四个随机分支，盖罗娇阵亡时阿奴与李逍遥均正常在场，两端均无联动并正常续战。修复 Game 吉运漏写与 Reforge 将装备计入增益基数的问题。按裸属性计算，生效到临时槽，战斗退出后实测清除。Game 战斗测试 1,055 项和 Reforge 战斗测试 617 项通过，两端类型检查通过。另跑 21 组，42 组同端重复性核对通过。12 组录制轨迹和成片解码通过，本批分屏待用户验收。 [覆盖台账](../../testing/domains/cross-phase/battle-foundation/report.md#六名角色的队友阵亡联动) · [原件与重录入口](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-player-casualty-roster-20261117.tar.gz)

解包复算 21 组正式运行、21 组独立复验和 9 组修前局面后，清理本批 342 个临时文件，共 210,986,044 字节。新增归档 1,990,362 字节，扣除归档净清理 208,995,682 字节。保留一条 14,068,261 字节的验收分屏。 [执行索引与校验值](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-player-casualty-roster-20261117.tar.gz)

### 胜利后补学仙术返工

用户指出阵亡联动分屏的 Game 有练成提示，Reforge 没有。旧 21 组原件核到两端都是 24 级、同一经验与结算，Game 实绘「练成」，Reforge 仅实绘首屏。原版对存活者按结算后的当前等级扫描未学仙术，Reforge 只在越级循环内授予。Codex 记录 build allowed，范围为胜利奖励、结算屏编排、双端习得及逐页实绘比较。保留同局面旧版反例，确认已学的不重复、倒地角色跳过、原本升级和次数已用尽的边界。 [原版存活判定](../../../reference/sdlpal/battle.c#L1087-L1097) · [原版习得](../../../reference/sdlpal/battle.c#L1298-L1328)

冻结候选 `798548a2573a6867496009cc5fd3c0fdfb0eb811` 的 22 组双端运行通过习得和逐屏实绘核对。旧版三组在真实入账和卷轴判据均留红，已学齐的对照在两版本均通过。原 21 局面另用原有阵亡比较器复算通过。内容测试 1,576 项、Reforge 战斗测试 618 项与两端类型检查通过。 [修复与覆盖](../../testing/domains/cross-phase/battle-foundation/report.md#战后练成仙术返工)

Codex 在续接会话用归档内的实际报告和 trace 重算。三个修前局面各只在 Reforge 的入账和实绘判据失败，已学齐对照通过。修后 22 组和原 21 组阵亡判据均通过。相同候选的两组独立录制共核到两端 26 张练成页，原速分屏约 13.2 秒，左 Game、右 Reforge，两声道均已解码。Reforge 自带的测试工程缺省存档 404 留在原报告，八份执行报告均无页面错误。技术验收收口，用户对补片的观看回执待记录。 [覆盖、原件与重录](../../testing/domains/cross-phase/battle-foundation/report.md#战后练成仙术返工)

来源桥接经过生产校验器正向复原和反向检验。篡改旧业务 claim 或当前源码任一项都会被拒绝。七包类型检查、468 项 E2E 工具测试和零诊断 lint 通过。本轮保持原测试出版状态与历史 claim。 [来源适用性](../evidence/E2E-Q2-1-battle-session-source-applicability.md#2026-11-17-胜利补学仙术后的来源)

归档复算后清理本轮 120 个可恢复或可重建的临时文件，共 48,722,333 字节。持久归档含 78 个成员、646,404 字节，净清理 48,075,929 字节。保留一份 1,653,685 字节的当前补片，原阵亡分屏仍供联动对白回看。执行索引保留各次报告、失败、成片摘要及重录命令。工作分支与原工作树继续承接 Q2 逐项验收。 [执行索引和归档](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-victory-spell-learning-20261117.tar.gz)

## 2026-11-17 逐项对账及四种全体灵符

Codex 接续 `de33ea3bebb7a9d7011c1607c97ded15a5aff889`，记录 build allowed。原工作树由 Codex 单写，范围为六类目录对账、原队 80 的四种全体灵符投掷、专用采集与原速分屏。合用已接受的试打入口和正式结算。若双端相同但违背原盘抗性、场效或动画，仍按独立判据定位。只在实际原件证明缺陷时改相应生产入口。

45 份归档按技能、使用入口、装备、敌人、场地和实际剧情指针回查。完整 ID、未定位义务与现有证据写入同一 [覆盖报告](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-17-逐项对账与待测范围) 及配套归档。普通仙术、合击和敌方 AI 分开计，战场加载与伤害场效分开计。母卡继续逐项验收。

四符 5 组双端验证通过，另 5 组录制复算通过。原盘 0x42、稳定敌槽、同种子、键盘输入、独立伤害与双端实绘共同支持结论。没有证实需改产品的差异。采集等待 Game 启动遮罩结束后重跑，源脚本变动导致的 Reforge 录制失败也保留了原件。成片约 13.7 秒，实际帧和双声道解码通过，用户观看回执待记录。

用解包后的报告和 trace 独立复算通过。清理本轮 161 个临时文件，共 188,911,271 字节。归档 4,024,092 字节，净清理 184,887,179 字节。暂存一条 11,768,326 字节的当轮原速带声分屏供验收，重录与原件入口随归档保存。 [逐项清单与原件](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-elemental-talismans-20261117.tar.gz)

## 2026-11-17 五种治疗与复活仙术

按用户指定顺序先核观音咒、凝神归元、元灵归心术、还魂咒、赎魂。Codex 记录 build allowed，限定原队 1 的双端实跑、原盘 0x1B 和 0x22 的生效前后状态、实绘及音效。治疗使用有实际 HP 缺口的存活者，复活对象由灯笼正常打倒，再以实际菜单施放并续战。

修前两个治疗局面发现 Game 空手的赵灵儿仍带双击状态 32760，普攻多一击，随机序列随之分叉。两端装备栏同为空，差异来自试打入口直写装备而绕过原版手部卸装效果清理。修复限定 applyFixture 中显式改变手部装备时复用卸装处理，再照常重算装备。回归以原 SSS 39027 接同一角色先装仙女剑、再空手、更换回仙女剑的真实启动路径。 [原版卸装](../../../reference/sdlpal/global.c#L1406-L1412)

2026-11-18 Codex 续核复活演出。装备修复候选的同局面录像和实绘轨迹显示，Game 在还魂咒和赎魂的起手就按复活后 HP 换帧。Reforge 在特效和色移期间仍实绘倒地帧。原盘先放完防御法术才执行成功脚本。记录 Game 复活演出的修复准入，施法链沿用受术者复活前的姿态，收尾按新 HP 复位；以修前真实浏览器轨迹为反例。 [原盘与机制锚点](../../phase1/game-mechanics.md#2026-11-18-治疗与复活仙术)

候选 `16003e21dc69e3ed9eecd811ad5a66df1bb45ab4` 的五组双端验证和五组独立录像均完成。实际输入、业务状态、规则抽样、HP、真气、FIRE 帧序、音效、复活换姿态和复活者续战均已对照。两类真实旧轨迹作为反例从归档独立复算。Game 战斗和试打定向测试 1,086 项通过，Game 类型检查通过，全仓 lint 覆盖 6,844 文件，零诊断。原速分屏已解码，用户观看回执待记录。 [逐项验收报告](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-18-五种治疗与复活仙术实测)

同一归档保留 26 次浏览器报告、原始轨迹、反例画面和重录入口。核解包成员 SHA 及复算后清理本轮 291 个临时文件，移除 263,502,274 字节。归档 7,567,860 字节，净清理 255,934,414 字节。仅留本轮成片 6,589,273 字节供观看。 [执行索引与原件](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-healing-and-revival-20261118.tar.gz)

Q2 继续按逐项台账推进。下一组先跑五雷咒、天雷破、狂雷、玄冰咒、风雪冰天，随后完成其余玩家与敌方仙术、道具战内外和投掷、装备装卸与效果、敌人及专属行为、战场五灵场效和剧情 Boss 起战到退场。

## 2026-11-18 五种雷冰仙术及正负场效

Codex 记录 build allowed，单写本轮原盘用例、Reforge 普通对敌仙术时间线和相邻定向测试。同一原队 28、合法仙术习得、种子 4 与实际按键复现五招，各命中槽独立复算防御、抗性和场地。另以五雷咒、风雪冰天各换一个负系数战场，对照相同抽样下的伤害。

旧候选双端伤害、所选敌槽、真气、逐敌抽样和 FIRE 顺序一致。Reforge 从实际施法姿到 FIRE 首帧只有约 483 毫秒。原盘在起手末拍和主特效循环之间还单独等一拍。Game 普通攻击仙术已表现这拍，Reforge 投掷路径也有对应等待。修复范围为有主特效的普通对敌仙术，保留旧原件用于反控。 [原盘起手收尾](../../../reference/sdlpal/fight.c#L2444) · [原盘主特效准备](../../../reference/sdlpal/fight.c#L2659)

候选 `f2607f9d10612336bc1d69eb90b6a185e55d2606` 的七组双端验证和独立录制完成，伤害、规则随机、场效、实际输入、FIRE 序列与层序、出手姿、蓝字和音效通过。缺拍真实反例与最后一槽数字反控均检出。Reforge 战斗测试 619 项、类型检查及全仓 6,844 文件零诊断 lint 通过。首版类型检查与解码判据的校准失败按原结果保留。用户分屏观看回执待记录。 [逐项验收报告](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-18-五种雷冰仙术与正负场效)

归档已解包逐成员核 SHA、重算双端原件与缺拍反例，再复核录制计划。移除本轮 236 个临时文件，共 319,516,822 字节。归档 5,759,137 字节，净清理 313,757,685 字节。暂留当前原速带声分屏 11,160,383 字节。台账更新为 36/63 招玩家仙术、54/57 种已出现敌人的实际行动。下一批先补冰心诀、灵血咒和真元护体的实际状态与解毒，再补其余攻击仙术。 [原件与恢复入口](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-player-thunder-ice-20261118.tar.gz)

## 2026-11-18 冰心诀、灵血咒与真元护体

Codex 记录 build allowed，单写本轮原盘输入、离线验收及报告。用原队 1 的真实菜单与物品施加状态，核冰心诀四种解除及当轮复控、灵血咒四种常见毒与 3 级毒边界、真元护体的九轮时效与同抽样实际减伤。 [逐项证据](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-18-解除状态解毒与护体)

候选 `43fc1eb8ad4b48456cf7e46b43c3cd37021f886e` 的九组双端战斗和九组独立录制通过。已核原始动作、规则抽样、用物消耗、FIRE、音效和原速分屏段尾。首轮 Reforge 单局导航中断后补跑成功。修正两处判据后保留原始失败回执，变造残留状态、毒等级和护体轮数均由同一判据拒绝。玩家仙术实放累计 39/63，战内道具入口累计 27/68。分屏观看回执待记录。

归档保留 23 份浏览器报告及配对轨迹。解包逐成员核 SHA，再独立复算执行和录制计划。清理本轮 259 个临时文件，共 308,995,614 字节，归档 6,465,085 字节，净清理 302,530,529 字节。暂留当轮原速带声分屏 5,600,816 字节。 [原件、反控与重录入口](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-cleanse-and-protect-20261118.tar.gz)

## 2026-11-18 火土仙术首轮

用原队 28、种子 4 跑三昧真火、炎杀咒、炼狱真火、飞岩术、地裂天崩和泰山压顶，另核三昧真火在 18 号战场的伤害下限，以及泰山压顶在 7 号战场的伤害对照。首轮八个局面均完成实际胜利。泰山压顶原盘 MAGIC 26 的层偏移为 69，Game 在相同局面把 FIRE 17 实绘于队员前方。Reforge 旧配置省略该偏移，实绘在队员后方，离线按原盘底锚和画序拒绝。Codex 记录该项 build allowed，单写泰山压顶作者元数据及相应验收。 [原盘排序](../../../reference/sdlpal/battle.c#L441-L442) · [全体仙术落点](../../../reference/sdlpal/fight.c#L2788-L2810)

候选 `bf0ed4d3a8bf0267f6cef55dc3d17fda0558eb82` 补回层偏移后，两端八组实战和八组独立录制通过。泰山压顶两场的旧轨迹各有 39 处画序差异，修后全部归零。作者工程检查通过，范围为 294 个场景、223 张地图、1934 项资源。台账累计 45/63 招玩家仙术已实际施放。20.4 秒原速分屏已核解码与双声道。用户观看回执待记录。 [逐项验收报告](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-18-六种火土仙术与场效)

归档保留 20 份浏览器报告及配对轨迹，已解包逐成员核 SHA、复算修前反例与修后双端结果，并重建录制计划。清理本轮 229 个临时文件，共 432,044,701 字节。归档 5,650,689 字节，净清理 426,394,012 字节。保留原速带声分屏 15,942,779 字节。 [执行索引、原件与重录入口](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-player-fire-earth-20261118.tar.gz)

## 2026-11-18 六种剑诀与战场留痕

Codex 记录 build allowed，单写六招剑诀的试打、原盘判据、作者数据确认及原速分屏。原队 28 和种子 4 下，林月如以自带气剑指及 7、13、20 级习得的一阳指、七诀剑气和斩龙诀出战。李逍遥按 SSS 2309 剧情授予后可用御剑术，12 级可用万剑诀。七个局面通过真实键盘输入，在实际胜利后退出结算。万剑诀以 7 号和 32 号战场对照原盘的残影屏波门槛。

首轮两端扣血、真气及选招结果相同。御剑术、万剑诀的旧 Reforge 元数据缺少 MAGIC 10、30 的层偏移 99，分别出现 130 和每个场地 66 处实际绘制顺序差异。Game 原盘偏移正确，两条 Reforge 作者数据已补回。旧双端原件保持为同一判据的反例，修后再核两端完整施法、场地留痕及实际音画。 [原盘施法排序](../../../reference/sdlpal/fight.c#L2733-L2755) · [留痕条件](../../../reference/sdlpal/fight.c#L2807-L2821)

斩龙诀录制回读发现，Game 的 14 张 FIRE 帧分别保持一拍 4 像素纵向偏移，Reforge 在同一窗口以 40 毫秒输出时钟产生 18 拍。SSS 43111 的 0x35 设置 14 拍和默认强度 4。按脚本剩余拍数确定每张 FIRE 帧的偏移，本帧保持到原时间线换帧。Codex 单写 Reforge 玩家 OffMagic 及渲染读取边界，以旧原生录像、帧内推进测试和修后双端录像为验收证据。 [脚本震屏](../../../reference/sdlpal/script.c#L1521-L1535) · [屏幕合成](../../../reference/sdlpal/video.c#L571-L615)

候选 `c209d141b270a49220e6373f90ccc334de3c00bd` 七组双端实战及七组独立录制通过。斩龙诀成片与两端原生录像均为 14 拍，万剑诀在 7 号留痕、在 32 号强屏波战场结束后恢复背景。覆盖累计 51/63 招玩家仙术。Reforge 战斗 619 项、类型检查和全仓 6,844 文件零诊断 lint 通过。16.8 秒原速带声分屏已核画面与声道，用户观看回执待记录。 [六招实战和解码判据](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-18-六种剑诀震屏与战场留痕)

作者工程按原 MAGIC 表补回两个层偏移，受影响的作者内容检查通过。Reforge 的施法时间线生成当前帧偏移，调度器沿现有播放器传给合成入口，偏移随时间线自然失效，尾部震屏由独立尾帧处理。用实际 dt 推进单帧和边界的回归曾在旧版失败，修后通过。会话构造与选招三个来源片段逐字节核对，现行指纹已回绑。 [来源适用性](../evidence/E2E-Q2-1-battle-session-source-applicability.md#2026-11-18-玩家仙术按-fire-帧震屏后的来源)

归档含 34 份浏览器报告、配对轨迹、修前与修后震屏的原生像素条带。解包逐成员核 SHA，复算三个候选、两类反例和录制计划。清理 387 个临时文件，共 626,273,721 字节。持久归档 10,692,570 字节，净清理 615,581,151 字节。保留本轮分屏 9,803,656 字节。 [原件及重录入口](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-player-sword-arts-20261118.tar.gz)

## 2026-11-18 风卷残云与三种攻击仙术

Codex 记录 build allowed，单写本批双端试打、普通玩家对敌仙术的吹飞抽样顺序及 Reforge 作者配置。用原队 28、种子 4 和合法习得的风卷残云、天师符法、万蚁蚀象、爆炸蛊完成真实键盘施放与胜利。风卷残云另在风系 +3 和 −6 的两处战场对照。

五个首轮双端原件核到同样的施放与伤害。旧 Game 在逐敌伤害后消耗 48 次吹飞抽样，三名在场敌人按同一序列移动，旧 Reforge 一直原地实绘，抽样序列从此分叉。WIN95 源程序在成功执行起手脚本后先播 FIRE 并抽取吹飞步长，之后才运行成功脚本与伤害。按这个顺序复验逐帧落点、FIRE 结束后的复位、逐槽伤害和后续规则随机。 [原盘抽样与位移](../../../reference/sdlpal/fight.c#L2659-L2694) · [施法顺序](../../../reference/sdlpal/fight.c#L4245-L4291)

应用户复核，增加风神的召唤路径。原盘两个技能共用 MAGIC 72 和 FIRE 44，风神的 43105 取 `-3`，风卷残云的 43103 取 `-2`。Codex 用现有召唤试打和合法教学入口先核双方漏掉吹飞的原件。Game 复用施法前已经确定的吹飞目标，预先生成召唤后的二次攻击步长。Reforge 风神以自己的有符号参数进入既有玩家群攻动画。补测核到本体、逐步足点、归位、蓝字、原生声音和胜利。 [双端结果](../../testing/domains/cross-phase/battle-foundation/report.md#风神召唤后的吹飞)

Game 源码初版在准备吹飞复位时以帧字段标记同步，类型检查指出该声明并入了 V1 战斗帧合同。现行版本将同步标记限定在内存演出帧，保留旧存档合同，并复跑战斗、渲染及存档 1,261 项。旧风神录制的首拍先于蓝字约 35 毫秒，新的反控复现绘制跑到逻辑提交前。最终双端验证在同一个实绘帧确认复位后受击与蓝字。 [源码和存档边界](../../../packages/game/src/core/battle/animation/summon.ts)

五组普通仙术和一组风神均通过双端正式验证与独立录制，共新增四招，累计 55/63。Reforge 战斗 620 项、内容校验 96 项、三包类型检查、PAL 作者工程检查和全仓 6,845 文件零诊断 lint 通过。20.2 秒原速分屏核两路真实声音及 26 个解码取样，用户观看回执待记。 [覆盖台账](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-18-风卷残云与三种攻击仙术)

归档保留 28 份报告、配对轨迹和原生像素样本。解包复算五组修前与修后比较、六章录制计划，以及成片对原生录像的 26 个像素取样。清理本批 272 个临时文件共 297,600,693 字节。持久归档 10,224,730 字节，净清理 287,375,963 字节。保留一条 10,910,737 字节的分屏，重录入口见执行索引。 [归档、重录与原件指纹](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-player-other-attacks-20261118.tar.gz)

## 2026-11-18 夺魂、鬼降与灵葫咒

Codex 记录 build allowed，负责三招的双端真实输入、原件比较和已证差异修复。夺魂与鬼降用阿奴原初仙术，灵葫咒循原盘 16622 的教学给李逍遥。分别核巫抗、固定概率、混乱行动、血量门槛、灵葫值和原失败卷轴。灵葫咒先用真实攻击打入阈值，另测高一格与可收值为零。试打只接既有真实菜单和结算，灵葫值取自两端原生运行态及退场后的世界状态。

修前零收值反例是原队 28 的红衣喇嘛从 125 HP 被错误处决，且 Reforge 四场灵葫咒的相对画序偏离原盘。现行按实际可收目标限制后续效果，并补回 MAGIC 84 的层偏移。夺魂和灵葫咒恢复失败卷轴，修正首次复验观察到的清除后额外队列拍。初始试打漏给场地、以及预设收尾少一轮的失败报告保留执行身份。正式验证绑定 7 号战场，并在旧版误杀自然提前胜利时按真实命令前缀比较。

十组合法局面正式复验通过，玩家仙术累计 58/63。零收值单测先报目标 25 HP 变 0，修后通过，Reforge 战斗定向共 621 项。类型检查、作者工程校验以及两套来源桥测试通过。 [双端复验](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-18-夺魂鬼降与灵葫咒) · [来源校准](../evidence/E2E-Q2-1-battle-session-source-applicability.md#2026-11-18-玩家处决与收妖失败分支的来源)

十组同候选独立录制通过，46 秒原速分屏核两路声音与 48 个解码取样，用户观看回执待记录。当前全仓 lint 核过 6,845 个文件，零诊断。 [原件与分屏索引](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-player-conditional-casts-20261118.tar.gz)

归档包含 30 份实跑和试跑报告。解包后复算三个候选、十组录制计划和 48 个像素取样。回读通过后清理本批 369 个临时文件、433,944,742 字节。持久归档 14,060,713 字节和分屏 21,405,504 字节，扣除新增归档净清理 419,884,029 字节。 [原件、重录入口与指纹](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-player-conditional-casts-20261118.tar.gz)

## 2026-11-19 两种蛊术与鬼降抖动

Codex 负责本批原队 59 与 28 的七组双端实战。用实际选招验证两种蛊术的耗材、常规真气、两个抗性域、蓝字与回合末三尸蛊毒。旧 Reforge 五个有蛊局面均漏直接伤害，两个缺蛊局面漏成长及原卷轴。以实战加原始脚本定性。修复有序效果与耗材收尾，在正式比较核原脚点、FIRE 层偏移及一次胜利。玩家可获得普通仙术实测 60/63。 [实测与剩余三招](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-19-三尸咒与万蛊蚀天)

按用户指出的鬼降抖动缺口重开视觉验收。用上批原始采样分别观察起手、FIRE 和收招。确认 Game 提前抖动，Reforge 延至整段收招后。按原成功脚本顺序修到主特效刚清除时启用。成功和两个失败分支在原局面独立复验，与历史原生业务和抽样一致。重录成功局，保留主特效、收招和混乱打同伴的画面。 [鬼降复验](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-19-鬼降命中后的抖动)

两端类型检查通过，最终 Game 战斗及绘制 1,237 项和 Reforge 战斗 621 项通过。E2E 工具 468 项，PAL 作者工程 294 场景、223 地图和 1,934 资源通过。全仓 lint 与文档门分别验收。原速带声分屏分别核 44 和 8 个原生像素取样。 [三尸咒与万蛊蚀天原件](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-player-gu-casts-20261119.tar.gz) · [鬼降抖动原件](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-ghost-confusion-20261119.tar.gz)

从两份归档恢复 24 份报告、前后比较、录制计划和 52 个成片取样。复核通过后清理 275 个临时文件共 334,147,079 字节。两份新归档共 13,042,247 字节，净清理 321,104,832 字节。保留各自原速带声分屏。后续格式化仅换行并补逗号，两份 Game 源码的解析树与录像候选相同。

## 2026-11-19 金钱仙术

Codex 记录 build allowed。原编队 28、269 与林月如原盘可学仙术固定入场。Game 通过真实标题菜单加载隔离测试存档中的金额，Reforge 通过现有试打入口设置金额，双方都执行真实选招与正常收尾。本批先核缺钱、恰足、低额和上限两侧的原生轨迹，再限定修复普通仙术的出手金钱门和伤害抽样。金蝉脱壳的实际退场和禁逃另跑固定局面。

双端七组正式实战均完成，五组独立录制逐项匹配。零余额失败卷轴、铜钱镖 500 文单槽伤害以及乾坤一掷 1、4999、5001 文的主特效、实际余额与浮动抽样均有原件。唯一覆盖报告登记 62/63。Reforge 战斗定向 621 项、E2E 工具 468 项、Reforge 类型检查及 PAL 作者工程通过。Game 绘制观察单测曾因缺失真实动画模块导入报错，补齐原模块后复跑通过。 [覆盖回执](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-19-铜钱镖与乾坤一掷)

归档回读复算正式轨迹、旧版反例、录制轨迹及 30 处成片取样。清理 230 个临时文件、228,088,313 字节，持久归档 10,771,772 字节，净清理 217,316,541 字节。保留一条 4,953,259 字节的原速带声分屏。 [实战归档与重录入口](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-player-money-casts-20261119.tar.gz)

## 2026-11-19 金蝉脱壳

Codex 记录 build allowed。李逍遥用原盘 26 级习得的仙术，在原队 28 的固定试打分别验允许退场和禁逃。比较器先核原盘入口、双端真实指令、结算与起手和失败卷轴的旧版反例。修复范围为两端现有施法前摇、退出和卷轴接线，以及能传入禁逃参数并记录真实退场的适配器。

两端均完成正式复验，各录可逃与禁逃一场。胜利奖励、真气、成长、吟唱、16 拍退场和禁逃后重新行动有实际采样。玩家普通仙术覆盖达到 63/63。Game 战斗及绘制 1,237 项、Reforge 战斗 621 项、两端类型检查、E2E 工具 468 项与全仓 lint 零诊断通过。启动遮挡和浏览器关闭超时保留首轮录制回执，重录用同一产品候选。 [逐项复验](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-19-金蝉脱壳的退场和禁逃)

从持久归档恢复并复算正式双端、历史反例、录制和 12 处成片像素。共清理 154 个临时文件、84,890,421 字节，归档 4,774,687 字节，净清理 80,115,734 字节。保留 1,929,468 字节的原速带声分屏。 [原件与重录](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-player-escape-cast-20261119.tar.gz)

## 2026-11-19 四种敌方五灵仙术

Codex 记录 build allowed。按原队 83、85、121 和 192 用真实敌方 AI 施放风咒、冰咒、玄冰咒和土咒。对照原盘 MAGIC、FIRE、施法声音门、实战伤害、动作收尾及随机抽样。土咒双端原始录制的纵向像素对照显示 Game 九拍、Reforge 十七拍，本批修复范围限 Reforge 敌方仙术的原生尾震时钟。

双端四组正式轨迹、随机抽样及伤害一致，实测累计 31/52。按同一像素判据复核重录土咒，Game 与 Reforge 均为 70 毫秒一拍、上下 3 像素交替九拍。旧 Reforge 仍被该判据拒绝。前三章沿用同场已验音画，修后完成四组实战再逐项复算。Reforge 战斗 621 项、类型检查、全仓 lint 零诊断和两套来源工具通过。 [逐项实测](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-19-敌方风咒冰咒玄冰咒与土咒)

回读归档并复算修前后实战、旧土咒反例、当前土咒像素和成片见证。清理 210 个临时文件、114,537,636 字节，归档 8,298,588 字节，净清理 106,239,048 字节。保留 4,178,419 字节的原速带声分屏。 [原件与重录入口](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-enemy-elemental-casts-20261119.tar.gz)

## 2026-11-19 敌方暗器、气功与三种震屏仙术

Codex 记录 build allowed，负责原队 299、177、273、278、285 的实战轨迹、原生声画和独立复验。修前五场的实际伤害与随机抽样一致。炼狱爪、火龙掌、横扫千军的原件量到 Game 11、7、14 拍和旧 Reforge 20、17、18 拍。实现范围限敌方施法时间线的脚本震屏及其现有回归。土蜘蛛额外从 s292 的 e4998 进入真实战斗，核胜利脚本、傀儡虫入包和返场操作。

五组实战复验和对应录制通过，敌方仙术累计 36/52。脚本震屏随三招各自的 FIRE 帧推进，原生尾震覆盖同帧脚本值。旧版三组像素反控与既有定向单测的一处旧版断言失败均保留。Reforge 战斗 621 项、类型检查、E2E 工具 468 项及全仓 lint 零诊断通过。土蜘蛛场景的首轮测试按键早于 Reforge 剧情结算的最短输入窗口。重录同步结算种子和隐藏池，两端真实入包一只傀儡虫并返场。 [逐项实测](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-19-暗器气功与三种敌方震屏仙术)

从持久归档恢复 26 份执行报告的所需原件，复算双端、旧版反例及 38 处成片像素。清理 339 个本批临时文件、222,972,838 字节，新增归档 11,412,338 字节，净清理 211,560,500 字节。保留一条 6,961,095 字节的原速带声分屏。 [原件与重录入口](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-enemy-direct-casts-20261119.tar.gz)

## 2026-11-19 姜清剧情与六种敌方仙术

Codex 记录 build allowed。本批负责原队 24、21、39、163 的实际施法与原生声画，以及锁妖塔迷宫3 e2407、战场 40 的姜清剧情。先核原盘编队、轮次脚本和李逍遥、林月如的入塔队伍，再核七星剑、天师道袍、姜婉儿对白和自由移动。修前正式场景的 35 次行动、118 次随机抽样、掉落、战后成长和队伍落点一致，六个 `0x09` 等待被原盘世界帧判据拒绝。改动限 e2407 的已证等待及相应机制说明。

六招实战与四组同版本原件复算通过。另回读玉佛寺四份轨迹补登记方丈的佛法无边，敌方仙术累计 43/52。姜清正式剧情复验覆盖取剑、战场 40、12 轮原生操作、天师道袍、姜婉儿对白和自由走动。六处世界等待修前反例、修后复验及重录均已回读。作者工程检查覆盖 294 场景、223 地图及 1934 资源，E2E 工具 468 项通过。 [逐项实测](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-19-姜清剧情与六种敌方仙术)

从持久归档恢复 35 份执行报告的必要原件，复算业务、随机序列、六处旧等待和 52 处成片取样。清理 366 个临时文件、495,049,619 字节，新增归档 12,835,670 字节，净清理 482,213,949 字节。保留原速带声分屏两条。 [原件与重录](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-jiang-qing-enemy-casts-20261119.tar.gz)

## 2026-11-19 三种敌方仙术和七星盘龙柱

Codex 记录 build allowed，单写七星盘龙柱 s144 的胜利、逃离和最后一柱演出。原队 38、138、305 的同局试打先核斩龙诀、三尸咒和万蛊蚀天的施法、抽样、受击和原生音画。毒神龙另从原剧情三人队的盘龙柱存档交互 e2390，实录首柱胜利、六柱已毁后的最后一柱及真实逃离。两端原场地 32、曲 042、可逃标志和战斗逐项对照。修前 Reforge 首胜和逃离都会接到全塔倒塌，末柱八次世界等待均被原盘帧长判据拒绝。修复范围为七个柱体的同构脚本和已证等待，复验覆盖各分支实际出口和声音。 [原盘机制](../../phase1/game-mechanics.md#2026-11-19-七星盘龙柱返场与倒塌演出)

三组试打独立复算及修后复验通过，累计敌方仙术 46/52。毒神龙首柱胜利、六柱先前已毁的末柱胜利、主动逃离分别核路径、状态和返场。旧候选定位两条误入倒塌的反例及末柱八处世界等待。修后正控与原生重录覆盖全部三条出口，计入一个正式剧情起战指针。作者工程检查覆盖 294 场景、223 地图及 1934 资源，E2E 工具 468 项通过。 [本批台账](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-19-三种敌方仙术和七星盘龙柱)

本批从归档重读 32 份报告及各自必要原件。验证归档恢复、两次错误倒塌、八处旧等待及 42 处成片像素。清理 339 个临时文件、381,646,516 字节，新增归档 10,151,120 字节，临时原件归档后净清理 371,495,396 字节。保留两条原速带声分屏。 [执行入口和归档](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-three-enemy-spells-and-dragon-pillars-20261119.tar.gz)

## 2026-11-19 各龙柱入口及弦月斩、爆炸、气魔焰

Codex 复用盘龙柱修后作者场景，负责原队 306 至 311 的正式入口、胜利与返回 s144。十二份独立验证及十二份录制的行动、随机抽样与返场逐项复算。本轮另实跑半人蛇弦月斩 338、女飞贼爆炸和石长老气魔焰，三招正式验证和独立录制均通过。补齐测试采集的条件标签，保留原有两端的抽样数值及其入口。敌方仙术累计 49/52，剧情 Boss 入口累计 11/39。 [逐项实测](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-19-六根龙柱与三种敌方仙术)

归档回读 37 份报告及必要原件，复算 66 处成片像素及气魔焰的原生震屏。清理 398 个临时文件、671,511,731 字节，新增归档 14,070,474 字节，净清理 657,441,257 字节。保留两条原速带声分屏。 [证据入口](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-six-dragon-entrances-and-enemy-casts-20261119.tar.gz)

## 2026-11-19 拜月教主三招

双端采用原队 313、战场 48 的正常试打，两个种子从实选防御打到胜利。爆炸蛊、大咒蛇及万蚁蚀象独立验证与四份重录一致。敌方仙术实战施放累计 52/52。首轮试打的空槽别名与采集字段问题保留诊断原件，漏帧反例通过正式判据检出。 [逐项实测](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-19-拜月教主三招)

从归档重读 14 份报告及必要原件，复算业务、抽样、原生声画和 18 处成片像素。清理 130 个临时文件、128,384,856 字节，新增归档 5,959,994 字节，净清理 122,424,862 字节。保留原速带声分屏。 [执行入口与原件](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-moon-leader-casts-20261119.tar.gz)

## 2026-11-19 五件战内恢复道具

四组正常试打实用观音符、圣灵符、净衣符、行军丹和天香续命露，各自完成胜利。复验库存消耗、目标和数值，核李逍遥被实际击倒、复活及重新选招。战内使用回执增至 32/68。 [台账结果](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-19-五件战内恢复道具)

从归档重读十份报告及必要原件，复算业务、随机抽样、复活提前站起的反例及 32 处成片像素。清理 130 个临时文件、110,649,313 字节，新增归档 7,174,122 字节，净清理 103,475,191 字节，保留原速带声分屏。 [执行入口与原件](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-five-battle-recovery-items-20261119.tar.gz)

## 2026-11-19 十九件战内补血回气与复活道具

八组试打实用十九件道具，逐件核脚本原值、体力与真气上限、两种飘字位置和库存。两组复活均实录倒地及恢复选招。战内使用回执增至 51/68。十六份独立重录与双端验证一致，一份 Game 录制初始化超时后重跑通过。 [台账结果](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-19-十九件战内补血回气与复活道具)

从归档重读十九份报告及必要原件，复算业务、抽样、回气飘字反例及 118 处成片像素。清理 240 个临时文件、238,257,488 字节，新增归档 20,493,514 字节，净清理 217,763,974 字节，保留原速带声分屏。 [执行入口与原件](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-nineteen-battle-restorative-items-20261119.tar.gz)

## 2026-11-19 战内解毒道具和毒卵

Codex 负责盐巴失败旁白修复及十一项当前入口验收。旧版缺旁白由同种子反例定位，修后实核成功、自动关闭及方向键提前关闭。八组验证和十四份独立录制逐项匹配，战内用物回执增至 62/68。Reforge 战斗 621 项、类型检查、E2E 工具 468 项及全仓 lint 零诊断。 [台账结果](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-19-战内解毒道具和毒卵)

从归档恢复二十三份报告和必要原件，复算旧版反例、修后规则、正常收尾与 72 处成片像素。清理 292 个临时文件、242,990,298 字节，新增归档 15,848,675 字节，净清理 227,141,623 字节。保留两条原速带声分屏。 [执行入口与原件](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-battle-antidotes-and-poison-eggs-20261119.tar.gz)

## 2026-11-19 最后六种战内道具

候选 `bc995df55ff2d5fdefc7c0477707b562e4fed3b4` 的七个实战局面核对 62 次行动、152 次抽样和实际结算。战内入口累计 68/68。两种香的全队辉光、金蚕王的战内成长抽样及隐蛊的两段渐变均以修前原件和安装后的重跑复核。Game 相关测试 1648 项、Reforge 战斗 621 项、E2E 工具 468 项及两端类型检查通过。 [逐项台账](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-19-最后六种战内道具)

归档恢复二十四份原始报告，重跑十次日志比较，并复算七组重录和 50 处原生解码取样。清理 8 份合成中间件和过渡归档，共 23,525,670 字节。唯一验收归档新增 19,226,323 字节，净清理 4,299,347 字节。原生录制和可直接播放的分屏保留。 [实战及重录](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-final-battle-items-20261119.tar.gz)

## 2026-11-19 七种投掷道具与捆仙绳抵抗

候选 `a4a90964f8ae2b4597521c27fdc9256ee5519d13` 在原队 28、80 的八个局面完成双端投掷与胜利。100 次行动、377 次抽样，以及库存、FIRE、声音和伤害蓝字逐项匹配。捆仙绳抵抗卷轴在两端保留原出手姿和末帧特效。修前的 Reforge 记录由同一判据拒绝。Reforge 战斗测试 621 项、类型检查及 E2E 工具 468 项通过。投掷累计 42/83。 [逐项台账](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-19-七种投掷道具与捆仙绳抵抗)

从归档复原二十二份报告，重跑十一组日志对照，复算八组重录和 64 处原生画面。删除八份合成中间片，共 5,628,639 字节。验收归档新增 22,317,745 字节，净增 16,689,106 字节，保留原生录制和最终分屏。 [证据归档与重录](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-seven-throw-items-20261119.tar.gz)

## 2026-11-19 二十七件武器投掷

候选 `a4a90964f8ae2b4597521c27fdc9256ee5519d13` 在两个原队完成七组实战，逐件确认 168–194 号道具消耗、两次独立伤害抽样、FIRE 31、音效和胜利结算。290 次行动和 1,135 次抽样双端一致，四档武器倍率均有实战样本。投掷入口累计 69/83。 [逐项台账](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-19-二十七件武器投掷)

从归档复原十六份报告，重跑八组比较与 162 处解码像素取点。删除二十七份中间片，共 10,580,564 字节。唯一验收归档新增 38,053,340 字节，净增 27,472,776 字节。保留原生录制和可直接播放的原速分屏。 [证据与重录](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-weapon-throws-20261119.tar.gz)

## 2026-11-19 最后十四件投掷道具与养蛊孵化

候选 `cf1c8fc889711622a0cf1fe942381b0e475aecb1` 的五组实际投掷核对 212 次行动、751 次抽样及胜利。食妖虫和碧血蚕各完整扣血八次，随后显示孵化卷轴、入账并各自自解。两种寄生毒同轮完成时，两张卷轴按序显示。修前和仅修时序的 Reforge 原件分别由业务状态与缺卷轴判据拒绝。投掷入口累计 83/83。 [逐项台账](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-19-最后十四件投掷道具与养蛊孵化)

Reforge 战斗测试 621 项、内容测试 1579 项、E2E 工具 468 项、内容工程及两包类型检查通过。归档恢复十九份报告，重跑九组正向比较、两组旧版拒绝与 98 处成片像素。删除十七份中间片，共 6,688,050 字节。唯一验收归档新增 26,103,731 字节，净增 19,415,681 字节。 [原件、复验与带声分屏](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-misc-throws-and-hatching-20261119.tar.gz)

## 2026-11-19 十三件战外恢复道具

同一站位、当前存档、单人缺口和一份库存下，两端逐件实用 99–111 号物品。候选 `cf1c8fc889711622a0cf1fe942381b0e475aecb1` 再验十三组正常菜单、分派、体力与真气变化、库存和返场，与基线对应原件逐项一致。战外入口累计 13/98。 [逐项台账](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-19-十三件战外恢复道具)

从归档恢复三十四份报告及其存档，重跑十五组比较并核对 78 处解码画面。保留录制超时、首个短窗口未纳入 Game 音轨及恢复阶段路径问题的诊断。删除十五份中间片和过渡归档，共 38,462,014 字节。唯一验收归档新增 27,339,586 字节，净清理 11,122,428 字节。 [原件与带声分屏](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-world-recovery-items-20261119.tar.gz)

## 2026-11-19 战外选人与下一批恢复道具

修前双端止血草用物报告复算时，Reforge 把选给赵灵儿的道具派发给李逍遥。定向回归先红后绿。正式候选 `8a3c6a96210b4ea4fb800b02bbd673deefe27ef5` 双端实跑真实方向键、取消重进和连续用药，复验赵灵儿体力和库存。另对同候选的 24 件恢复道具逐件复算，同初态、目标、用物后属性、消耗和返场一致。战外入口累计 24/98。 [逐项台账](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-19-战外选人与十一件恢复道具)

Reforge 全套 9,154 项、其中菜单相关 146 项通过，全仓类型检查通过。恢复包保留源候选、存档、原始比较、目标选错反例及两条原速带声分屏。选人在修复候选重新采集，十一件分屏按同一录制候选逐件比对正式复验。 [日志与分屏](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-world-recovery-followup-20261119.tar.gz)

从归档恢复 34 份报告，重跑 15 组正向比较、错目标反例及 80 处原生像素取样。选人分屏首次取样落在重绘过渡，改采选人面板稳定后的画面，成片原始时序一致。删除 15 份中间片与过渡归档，共 96,462,979 字节。唯一验收包新增 33,116,058 字节，净清理 63,346,921 字节。 [恢复包与执行索引](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-world-recovery-followup-20261119.tar.gz)

## 2026-11-19 战外复活与中毒致死

同一候选 `f51c2db9afecea32c209d22ebe63c9dac0e3582d` 从真实菜单选赵灵儿，四件复活药的 10%、30%、50%、100% 体力效果逐项复算。三组修前原件由各自比较断言拒绝，修后复验活人保留库存、重毒随复活清除、血海棠触发原盘致死。三尸蛊、鬼枯藤和血海棠均有真实地图用物及返场。战外入口累计 31/98。 [逐项台账](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-19-战外复活与中毒致死)

保留香袋毒抗引起的正式录像分叉。带毒复活的正式回执以实测的 0 毒抗为前提，毒抗分支进入下一组。两条原速带声分屏共核 50 处像素，恢复包保留修前和修后原始报告、存档、输入、给药目标及退场结果。 [日志与分屏](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-world-revival-and-poison-20261119.tar.gz)

两组定向回归先红后绿。内容包 1,579 项、Reforge 菜单 146 项和全仓类型检查通过。接回原工作区的 MKF 后，Game 全套通过 3,884 项，另用 GOP.MKF 单独通过此前跳过的 6 项素材快照。归档回读恢复 29 份报告，复跑九组正向比较、三组修前反例及香袋抵抗分叉。删除八份临时文件，共 26,428,985 字节。唯一验收包新增 18,409,786 字节，净清理 8,019,199 字节。 [执行索引、素材摘要与复算回执](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-world-revival-and-poison-20261119.tar.gz)

## 2026-11-19 战外施毒、条件用物与永久成长

候选 `b52a2803b759ed1dcb1875d7ce41bd3f7eb1ba9d` 完成十四件直接施毒、五组条件用物、七件永久成长，以及毒蛇卵和五毒珠两组反例复验。此前已登记的血海棠和三尸蛊复验正常施毒，新增入口累计 22 个，战外共 53/98。 [逐项结果](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-19-战外施毒条件用物与永久成长)

修前反例核首拍扣血、五毒珠满毒抗和体力取半。内容包 1,580 项、Game 全套 3,891 项、Reforge 受影响范围 311 项、类型检查和零诊断静态检查通过。归档恢复 71 份报告，复跑 32 组正向比较和三组修前反例。保留 27 段的原速带声分屏及 166 处解码取样。删除 29 份合成中间文件和暂存副本，共 76,518,641 字节。验收包新增 53,489,285 字节，净清理 23,029,356 字节。 [执行索引、原件与分屏](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-world-poison-and-growth-20261119.tar.gz)

## 2026-11-19 战外解毒、状态与升级道具

Codex 记录本批 build allowed，负责真实菜单给药、双端原件复核与已证差异修复。盐巴在同一双毒局面的掷值 49、50 两侧比较。试验仅固定原 0x06 的抽样输入，结算走各端正常用物。旧 Reforge 在 50 时保留盐巴并给出通用反馈。Game 扣一份盐巴，保留两种毒并显示「无任何效果」。

修复限于战外概率门的失败完成方式、后续效果的截断、已有结果框和 PAL 盐巴定义。内容字段为可选配置，按现行内容校验。旧反例与修后复验分别保留执行身份。并行纳入七件解毒道具、九件状态道具和金蚕王，使用真实给药建立前置状态及边界局面。

候选 `e8dada77acd7fb3e91632d4b4dee2bf3333168fb` 的 21 组双端正式比较和 21 段独立录制均通过。盐巴修前反例由同一库存、状态与反馈判据拒绝。内容包 1,581 项、Reforge 菜单、执行器及战斗共 772 项通过。全仓类型检查、作者工程和静态零诊断检查通过。台账新增 18 项，战外用物累计 71/98。 [逐项复验](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-19-战外解毒状态与升级道具)

恢复归档内 54 份原始报告，复算 25 组正式和录制比较、盐巴修前反例及 188 处像素。保留约 71 秒原速带声分屏。归档新增 69,111,503 字节，清理 73 个剪辑中间文件和临时副本共 206,488,290 字节，净清理 137,376,787 字节。 [执行索引、原件及分屏](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-world-conditions-and-level-20261119.tar.gz)

## 2026-11-19 战外感知香、炼化与读物

Codex 记录 build allowed，负责驱魔香与十里香的地图实测、限定修复和双端分屏。沿十里坡 s006 同一个蜜蜂路口，比较近距离正常追逐、驱魔香原地转向、十里香扩大感知、驱魔香计时结束恢复追逐。保留未转向和只转向的两组修前证据。修复限定现有倒计时、明雷掌握朝向和原地步态绘制。

炼蛊皿、紫金葫芦、包袱、天书与手卷从现行合法存档进真实菜单。逐项核原盘指令、五种配方、资源扣值、两件剧情物品的实际串接及技能入账。成功奖励的展示按已验收的统一卷轴处理。 [奖励呈现裁决](../archive/done/D14-3-reward-event-bus.md#状态与交接)

四组感知香实跑和六组炼化读物通过，战外累计 78/98。保留两种修前反例，Reforge 全包 9,157 项、全仓类型检查和来源复核通过。正式分屏 23.1 秒，核两路原声和 66 处解码像素。首版裁切漏掉三段 Game 的返场音乐，从原录像延长尾段后恢复双声道。 [覆盖报告](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-19-战外感知香炼化与读物)

从归档恢复 28 份报告，复算 11 组正式与录制比较、两组修前业务反例及 66 处成片取样。归档 24,239,880 字节。回读通过后清理 14 个剪辑中间件，共 17,734,727 字节。本批归档和剪辑中间件合计净增 6,505,153 字节。 [原件与原速分屏](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-world-incense-alchemy-and-reading-20261119.tar.gz)

## 2026-11-19 引路蜂和石钥匙

Codex 记录 build allowed，负责场景用物、已证差异修复与双端复验。引路蜂用十里坡 s006 双人队伍，核原盘传送出口、落地队形、成功音效和扣库存。无出口用 s004，核旁白和保留库存。石钥匙从隐龙窟 s047 石门 (77,47) 一侧读入合法存档，先实际调查锁门，再用钥匙。朝向错误和无石门分别试用，保持合法输入。首轮 (75,47) 邻格属于下一场景的触碰出口，排除这组不可比开局并保留原件。

修前双端复现 Reforge 扣钥匙后仍阻挡、引路蜂退出后队员未聚拢和无出口时使用顶部提示。候选范围为 PAL 两件用途、传送出口的可选队形和落地音效，以及物品私有脚本的音效准备。开门仍用石门已有的具名方案。成败、实际实绘和原声均由同局浏览器复验。

五组双端正式实跑和五组独立录制通过，战外道具累计 80/98。引路蜂核目的地、聚拢及成功音效，石钥匙核上锁、开门四帧和下一场景。原生录制转身重试并核第二次实际开门。Reforge 9,157 项、内容 1,581 项、编辑器定向 72 项、全仓类型检查、作者工程和零诊断 lint 通过。候选首次全包检查中，两组读档和退出调用链测试缺少新依赖，补齐原函数绑定后复验通过。 [覆盖报告](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-19-引路蜂和石钥匙)

归档恢复 24 份报告，复算 6 组正式与录制比较、5 组旧版反例及 36 处成片像素。归档 12,879,476 字节，清理 6 个剪辑中间件共 5,400,894 字节，合计净增 7,478,582 字节。 [原件与原速带声分屏](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-world-scene-items-20261119.tar.gz)

## 2026-11-19 桂花酒和布包

Codex 记录 build allowed。桂花酒从客栈 s003 的道士旁实际赠送，布包分别到 s097 面向古董商和 s137 面向宋氏交付，另在 s004 核两件无合格目标时的旁白及库存。原盘 39648、39715、39718 指定场景实体和面向条件。两端从各自合法载入的存档实际开菜单，并在分支完成后观测返场、库存、角色状态、对白位置和奖励。

修前两条布包分支均未执行选中的角色触发。宋氏分支已扣布包，角色对白和两项奖励都缺失。实施范围为 PAL 布包调用已有角色触发，并对齐古董商交付开头三段的上方对白。保留两条原有消耗时点和宋氏原有后续方案。 [用物及目标触发原盘依据](../../phase1/game-mechanics.md)

固定候选 `e651e897e43bbfaaa639713431899c18349c9e50` 的五组正式双端实测和五组独立录制通过。战外累计 82/98，三个有效局面和两个失败局面共核对 89 行对白以及返场结果。保留最初贴近客栈出口、缺继承乐曲、录制驱动漏绑定和单次浏览器上下文超时的原件。正式同源存档载入来路乐曲。首版录像发现 Game 测试档的月如与古董商叠位。按实际朝向向队首后方排布并核坐标后，五组均重新实跑和录制。零诊断 lint、全仓类型、作者工程、Reforge 9,157 项、内容 1,581 项及迁移定向 6 项通过。 [覆盖报告](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-19-桂花酒和布包)

归档恢复 27 份报告，复算 6 组正式和录制比较、3 组业务反例及 38 处成片取样。归档 19,521,524 字节。回读后清理 12 个拼接中间件或已替换产物，共 54,683,576 字节。本批新增归档扣除这些临时产物后净变化 -35,162,052 字节。 [原件与原速带声分屏](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-world-quest-items-20261119.tar.gz)

## 2026-11-19 姜清退移与末柱倒塌复验

同局旧候选复现姜清对白时林月如站位和朝向偏差，以及盘龙柱倒塌后三段震屏过快、第二段过场被黑幕遮住。修后用合法存档完成原生复验，核对 [119,26] 的相对脚点、三段世界震屏约 100 毫秒节拍、82 帧与 93 帧过场完整出画和 s150 实际淡入。覆盖计数仍按现行台账。 [双端复验明细](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-19-姜清退移与末柱倒塌复验) · [原速带声分屏与复算入口](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-story-presentation-recheck-20261119.tar.gz)

归档按成员逐一核验 SHA-256。删除本轮自有的 4 份中间成片与失败封包，共 76,367,721 字节。持久归档 31,876,999 字节，扣除后净清理 44,490,722 字节。两条验收分屏与本轮原生录制保留在 E2E 输出。

## 2026-11-19 末柱倒塌红廊外观复验

用户指出末柱分屏三人的造型和受色差异。更正双端取档，Reforge 从正常 s144 进场的原生存档保留外观和水波。双端复验从末柱实战到两段过场及 s150，另以旧存档复现衣装和红色像素差异。 [台账](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-19-末柱倒塌红廊外观复验) · [原件与新版分屏](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-dragon-pillar-party-appearance-20261119.tar.gz)

## 2026-11-19 末柱过场交接和走廊群像

修正两段过场之间的 NPC 启动时机和两次片尾持帧。雪崖首画面使用入场准备后的剧情站位。用同局双端实跑核每个呈现边界，并在共用宿主上复验提前丢末帧、提前揭示两种反例。 [复验台账](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-19-末柱过场交接和走廊群像) · [原件与原速带声分屏](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-dragon-pillar-cutscene-boundaries-20261119.tar.gz)

## 2026-11-19 雪崖剑圣入场正文

剑圣的 15 步改由场景前景正文随淡入发起。双端核第 7 步全亮、走满后停四拍、转向与首句；复核两段过场末帧、错误场景漏帧和角色初态。旧自动方案画面相符仍因归属不当被拒绝。当前复验到首句，走廊群演与离场替身另标待核，战斗覆盖计数维持现值。 [本轮台账](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-19-雪崖剑圣入场正文) · [原件与原速分屏](../evidence/E2E-Q2-1-cliff-sword-saint-walk-20261119.tar.gz)

## 2026-11-19 紫金丹、钓竿与六神丹

Codex 记录 build allowed。实施范围为三条场景用物脚本、紫金丹的客房换场与继承乐曲、钓鱼的原版等待节拍及双端验证。先实测三条有效路线和对应的无目标分支。用 010 双端原生终点原件交叉确认紫金丹库存和病中李大娘的初态。当前候选通过真实用物触发角色脚本，紫金丹由道具编排回客房，六神丹由合法目标分支扣除。客房默认开场仍由开场方案起曲。 [原始用物入口与节拍](../../phase1/game-mechanics.md)

## Q2 剩余批次接手

用户批准持续推进至完成。基点 `0cf78e75702313a15d675006d398c4352f09a02d`。按[逐项台账](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-17-逐项对账与待测范围)先完成战外用物，再收装备、原编队敌人及场效、剧情 Boss 起战至返场，最后逐条复核仍开放的机制和失败分支。已有双端原件先核来源和实际断言。战场背景和仙术施放按现有证据复用。

Codex 核定 build allowed。Codex 单写战外用物的双端采集、必要的作者用物编排与中央台账。三条旧局面已经复跑，六神丹的模型朝向出现首处分歧。先核实际绘帧与原盘 0x15 的朝向、选帧两项，再裁定是否需要改引擎或作者内容。装备、敌人及首组 Boss 的贡献者各自在隔离分支持有专用运行入口、参数及判据。装备复用真实菜单与卸装脚本，敌人使用原编队、真实出手及有效结算，隐龙窟使用实际场景触发和原编队，不用独立试打替代剧情入口。产品修复按双端首处分歧另核授权文件。所有候选由 Codex 核原件、反例和解码后接入本卡。

六神丹的原盘 10479–10483 连续隐藏病中角色、传送、恢复队伍并设姿势。选帧采集确认两端回场都实绘 0、6、3。Game 的旧全队朝向在灵儿转向时变为朝上。真正的差异出现在重组首帧，旧 Reforge 先在新坐标画一帧逍遥朝左，下一帧才同时画出队友。反例要求较早的任一队员只能持续画在旧队形，第一次画出新位置即有三人的完整队形。Codex 持有 `s053/e904` 重组步骤，把须预载资源并等待的入队命令移到本组位移之前。 [原始操作](../../../reference/sdlpal/script.c#L731-L739) · [作者正文](../../../projects/pal/content/scenes/s053.json)

钓竿候选的 33 次选帧通过后，分屏解码发现 Game 全亮后的持竿首姿只剩约一拍，Reforge 实绘约八拍。原盘 0x09 每次调用的 `PAL_MakeScene` 会阻塞到当前的待淡入结束。Codex 准入 Game 的事件等待及同一等待期的世界更新门，固定同一钓鱼局面复核实际全亮、抛竿、后续姿势和返场。 [原版场景淡入](../../../reference/sdlpal/scene.c#L503-L508) · [原版等待循环](../../../reference/sdlpal/script.c#L3343-L3370)

装备贡献者在独立分支复现普通背包里按方向键选林月如，Reforge 依旧把短刀装给李逍遥，且下一次列表缺九截鞭。原盘允许切换队员后重新判断可装资格。准入同一贡献者独写 Reforge 装备菜单状态、会话和绘制入口，验收选人实绘、真实装入、退回原装备、取消及不可装条件。 [原版菜单](../../../reference/sdlpal/uigame.c#L1930-L2053)

## 2026-11-19 白河村钓竿和两条鱼的巡游

钓竿 284 完成真实用物与巡游复验，战外累计 83/98。修复 Reforge 重复等待和游停交界漏绘，将两条鱼的循环改为按真实移动完成节拍运行。旧版两拍一步和只删等待的漏帧试验均被实际绘制比较拒绝。正式双端候选 `0d647586930527b011e750f47a089318af20f30f` 实绘两圈、原始上钩显隐及钓竿返场。作者工程检查和两条鱼的 8 项定向回归通过。完整作者轨迹回归还有 s149、s150 相关的 38 个失败，归档保留原始回执。 [逐项台账](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-19-白河村钓竿和两条鱼的巡游) · [原始记录与 24.34 秒原速带声分屏](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-fishing-patrol-20261119.tar.gz)

## 2026-11-19 紫金丹客栈夜景与分屏验收

旧分屏忠实保留了 Reforge 原生黑幕，旧判据遗漏了同句对白期间的背景与角色检查。紫金丹复验改用固定的分屏入口。采录绑定同一合法局面，比较原录像及成片的实际帧；应见的场景、角色资源帧和显示时间缺证或不符时拒绝发布。按原盘脚本区分喝药、夜谈、卧房和转场中的有意黑场。复算旧录像确切拒绝黑幕，用另一组旧实绘独立挑出李大娘的第 0 帧。修后 `6db18587bb6335c06c605a9eab49442e6be14978` 的背景、转身、倒地与站姿通过，战外累计 84/98。三个画帧判据测试和作者工程检查通过。 [比较与分屏入口](../../../scripts/e2e/inn-dialogue-review.mjs) · [逐项台账](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-19-紫金丹客栈夜景与分屏验收) · [原件与原速带声分屏](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-inn-night-visibility-20261119.tar.gz)

## 2026-11-19 紫金丹客栈逐句对白与首帧

Codex 复核同局起点、场景用物和真实绘制。修复客栈失忆旁白、末句整屏淡出及卧房初始镜头。采集接入 001–006 的全槽实绘并恢复 010 的 s002 演出态。分屏入口对双端 14 组对白、1 次切场和完整客栈演员状态出具回执。四组发布反例均因指定业务判据拒绝。完成解码和原件归档，战外覆盖项数沿用 84/98。 [覆盖与分歧归因](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-19-紫金丹客栈逐句对白与首帧) · [原件与带声分屏](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-inn-scene-handoff-20261119.tar.gz)

## 2026-11-19 106 件装备装卸与选人

六批装备目录的双端原始输入和执行逐项复算通过。106 件覆盖空槽装入、同槽替换进出与真实交互卸下，每端 324 次。当前候选双端各两轮验证六槽和双人选人，另独立录制两组，逐帧和左右原声验证均通过。身法 -2 时的不同数码显示及七件装备的不同施法入口已保留具体证据，待验范围维持开放。 [逐件台账](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-19-106-件装备装卸与选人) · [原件与分屏](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-equipment-operations-20261119.tar.gz)

按用户反馈复核选人页。Reforge 恢复卷轴框外阴影并提亮木纹，双端脚本增加画布亮度和阴影区域判定。旧版实跑分别检出两个差异，修后六槽和双人选人实跑及原速分屏复验通过。 [实测与判据](../../testing/domains/cross-phase/battle-foundation/report.md#装备选人页的底色与外阴影) · [双端原件](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-equipment-appearance-20261119.tar.gz)

## 2026-11-19 敌人出场与实际行动

按稳定 ID 从原件复算 153 种出场和 152 种实际战斗行动，另核半人蛇妖的剧情退场。五场代表战斗修复拼接积累的音画偏移后，经逐帧和左右声道检查通过。写入两份归档共 139,636,455 字节，回读核来源和哈希后清理本轮可重建的 274 个临时文件共 144,276,998 字节，净减少 4,640,543 字节。保留重跑入口及旧版失败回执。 [覆盖台账](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-19-153-种敌人的出场与行动) · [逐敌原件与分屏](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-opponents-153-20261119.tar.gz) · [录像原件](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-opponents-native-media-20261119.tar.gz)

## 2026-11-19 三场实际剧情起战

隐龙窟两战和黑蜘蛛均复算真实触发、进战与返场，剧情 Boss 累计 14/39。六份原生录像和原速带声分屏均核对。写入三份归档共 143,631,191 字节。归档回读后清理六份可恢复的临时解包共 121,606,513 字节，净增加 22,024,678 字节。 [入口与执行范围](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-19-隐龙窟两战与黑蜘蛛) · [原件与分屏](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-boss-entrances-20261119.tar.gz)

## 2026-11-19 六神丹、捕兽夹与芦苇漂复验

Codex 核定 build allowed。沿原工作树接续，范围为六神丹医馆的首次可见画面、捕兽夹和芦苇漂的实际放置与受阻提示。按原盘能力固定合法脚点和原生存档，经真实键盘确认，比较每次实际绘制、库存和返回控制。受阻提示修复后，轮到玩家操作前先核菜单收起、地图叙述、超时和按键退场。反例及轨迹、画面比较见 [唯一覆盖报告](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-19-捕兽夹与芦苇漂的放置提示)。

三件道具通过双端重新采录与复算，战外用物累计 87/98。两份归档共 113,052,220 字节。逐成员回读校验后，清理本轮四份已有归档原件的临时录像，减少 7,132,598 字节。证据用量净增 105,919,622 字节，清理的录像均可按归档原路径恢复。 [六神丹](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-clinic-first-visible-20261119.tar.gz) · [捕兽夹与芦苇漂](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-world-item-placement-20261119.tar.gz)

## 2026-11-19 祭坛六件战外用物

Codex 单写本批。由合法 s241 原生存档实测圣灵珠的错向提示与六颗珠子的有效使用。两端使用真实菜单，经过石阶并连续摆珠，直到求雨场景的第一次可见画面。修复 Game 固定镜头后的淡入、Reforge 的开启祭坛黑屏、三颗珠子的用物页退场和求雨入口错首帧。Game 定向 374 项、作者工程检查及全仓 typecheck、lint 通过。战外用物累计 93/98。桃花林支路对应的原地落点和聚队复验见下方 2026-11-20 记录。 [唯一覆盖报告](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-19-圣灵珠与五灵珠祭坛)

归档 61,601,956 字节。回读后清理一份已归档的修前录像和一份中间分屏，共减少 27,371,351 字节，证据用量净增 34,230,605 字节。修前录像可按归档原路径恢复，正式分屏由原件和期望约束重建。 [实测与分屏](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-altar-bead-chain-20261119.tar.gz)

## 2026-11-20 桃花林驱雾与土灵珠出口

Codex 单写，build allowed。原盘风灵珠 39829 切场沿用队伍现场，出口 25176–25179 改脚点，土灵珠 39665–39666 带音效并聚队。已从同一原生入口双端实跑，复现默认落点错误与出口漏聚队。本批白名单为场景落点与预览、风灵珠和土灵珠的作者命令及对应验收和知识回写。用默认入口及真实三步走到另一个脚点两例，记录驱雾的实际揭示、队伍实绘与传回后的首次可见状态。

两处脚点均复算通过。对照第一张真正重绘的目标画面及后续脚点，风灵珠在原地切场，土灵珠在新场景揭示前聚队，保留两个道具。编辑器沿用当前脚点的选择在 1220 和 640 像素宽实页切换、回开并检查行高。68 项定向测试和全仓 typecheck、lint、作者工程检查通过。台账保留两端实际音画提前量。

归档新增 53,328,750 字节，逐成员回读后清理六份完全可恢复的原生录像副本，共 36,659,764 字节，净增加 16,668,986 字节。按归档 manifest 的原路径恢复原生录像，复用祭坛归档中相同的采集来源。 [双端原件、判定与分屏](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-peach-grove-20261120.tar.gz) · [覆盖报告](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-20-桃花林驱雾与传送出口)

## 2026-11-20 破天锤六像和踏板

Codex 单写本批，沿 008 的已验路线核 Q2 正向用物入口。两端原生 636 步、41 段复跑，六次用锤的对象、帧、消耗和踏板开路独立复算。战外用物累计 94/98。入口误用的提示退场已在下批复验，碎裂声的实际提前量有双端原件，待继续归因。Reforge 以 007 已验入口和房间状态重建当前原生起点，沿用当前空闲筏动画。

归档新增 40,473,059 字节。14 段原生取景的音画包与时间戳逐个核过，完整原录留在本工作树供复算。由原录可重制的两份长预览和一份试裁共清理 130,116,474 字节，本轮新归档与清理合计净减少 89,643,415 字节。 [覆盖报告](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-20-破天锤六次碎像与踏板开路) · [双端原件与分屏](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-heaven-breaker-20261120.tar.gz)

## 2026-11-20 战外用物的定时叙述

Codex 单写本批，build allowed。破天锤原件复现超时与方向键退场两处差异。原盘无效果入口 38780 与放置失败同走定时场景叙述。本批按现有定时叙述归并退场入口，同步明确经原盘核对的用物失败时长。用原生背包和真实按键核超时、提前关闭、库存、菜单及后续操控。

双端各 32 次「无任何效果」和两个受阻放置局面复算通过。新版卷轴位置逐帧对照了原录和分屏，旧红底提示、错位帧和额外确认键的实际反例均被拒绝。Reforge 采集从旧的专用关闭点接到实际消费按键的共用入口。正向计数为 94/98。新增归档 18,428,821 字节，逐成员回读校验后移除本轮自有的 10 个重复原录或可重建对照图，共 14,150,464 字节，净增加 4,278,357 字节。原有用户改动逐项核对。 [复验台账](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-20-战外用物的定时叙述) · [原件与原速带声分屏](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-world-notices-20261120.tar.gz)

## 2026-11-20 情书、玉佩、香蕉与凤纹手绢

Codex 核定 build allowed。沿原工作树单写双端实跑、对比与明确归因的作者编排。按原盘合法脚点核情书两个选项及尚书夫人、玉佩两位守卫、香蕉两处目标及凤纹手绢渡口到山神庙再返回。检查实际按键、使用者与对象、队伍实绘、对白身份和库存。凤纹手绢旧原录的两次揭幕已定位默认脚点先于剧情准备。修复限定两处目标入场准备、香蕉支路的三个初现站姿，以及渡口回场所证实的自动续跑归属和物品切场收尾。旧原件中 e4723 还原默认方案的 1200 毫秒等待，正文随后切换至第一处等待为 100 毫秒的新方案。原有未提交实现按实测输入版本保留。

最终候选双端八局和前景复算通过，战外正向入口 98/98。独立录像核了两次入场首帧、三只猴的初现、对白身份及自动等待反例。两份归档共 149,128,054 字节，逐成员回读后清理 12 份有原件归档的临时录制共 139,737,983 字节，净增加 9,390,071 字节。钓竿回归当前实稿 700 毫秒与用户未提交测试期望 800 毫秒，失败原件保留。 [覆盖报告](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-20-四件剧情道具的战外使用) · [原件及原速带声分屏](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-final-world-quest-items-20261120.tar.gz) · [修前反例](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-final-world-quest-counters-20261120.tar.gz)

## 2026-11-20 毒娘子

Codex 单写本批，build allowed。s139/e2345 的原盘 21655–21658 进入 s138，从合法脚点 (131, 41) 向左触发 e2341。原盘 21805 发起 42 号战斗，六脚蜘蛛的 41533–41554 先换三种仙术，在第八回合脚本停战。Game 通过 0x89 的无结算终止继续 21806，Reforge 的敌方回合钩子已有对应 `endBattle`。是否实播全部效果、继续正确的前景和以正确画面落到 s140，须由双端实跑裁定。若出现普通胜负结算或漏走酒剑仙段，即推翻入口验证。

复用现有剧情起战执行器和离线比较器，终点为 s140 第一张可见帧。输入账本记录触发的一格移动、对白确认和七轮真实防御。比较每轮指令、实际施法与无奖励结算，覆盖走位、镜头、对白身份、精灵帧、转场首帧及声音。修前原件确认 Game 的 0x7F 漏绘和 Reforge 的入场姿势、对白及群演编排差异。白名单包含相应的 Game 镜头处理、敌人 435 与 s138、s140 作者数据、该验收入口、受影响的现行知识和覆盖回执。 [原盘镜头与停战](../../phase1/game-mechanics.md#2026-11-20-毒娘子停战与飞剑镜头)

## 2026-11-20 鬼阴坛石长老

Codex 单写本批，build allowed。原盘 12631–12634 可进入 s067，两端地形都可到 (103, 24)。向右实走一格触发 e1342 的 12655。12676 使用队 34、战场 57、战斗曲 040。败北操作数为零，战斗结束应接回 12677，随后进入 s077。两端从同一配置的三人体力 1 开始，通过正常操作和敌方行动走到实际败北。剧情转场的验收终点是 s077 第一张可见帧。

沿用原生存档、输入账本、Boss 录制和离线比较。比较敌方行动、伤害、败北接续、实绘队伍和见证角色、对白及继承的配乐。白名单为该入口的测试工具，以及修前双端原件证明的相关运行时、s067 和 s077 作者编排与验收回执。

首轮实绘还确认同一战斗的开场对白在 Reforge 被拆成 15 页，掉了原盘 41433–41471 的上下槽和头像。本批同时修正敌人 496 的鬼阴坛开场分支，逐页比较原盘的 8 页战内对白与 24 页地图对白。

## 2026-11-20 金蟾鬼母回访起战

Codex 单写本批，build allowed。以首次 s103 对话已选中 s101 回访入口、e1846 已退场为原生测试存档前提。两端实走 e1904 进入 s101，正常推进 21484 的回访演出，再经 e1843 返回 s103。鬼母 e1908 的横移和触发切换必须由实际回访产生。录像和比较核两次切场落点、战前对白、36 号队起战、结算、返场与可通行状态。

白名单是上述入口的测试适配，以及双端实测确定的 s101、s103 编排、战斗归因和验收回执。保留首次未开战分支、用户草稿和其他剧情分片。

双端同路诊断确认 Reforge 未落实跨场景的鬼母横移，Game 切场首帧的跟随间距受旧步态影响。消除差异后独立完成 verify 和 capture。两端实走回访、触发、打完 11 回合、各自发一只傀儡虫并走出回场脚点。实绘比较覆盖切场首帧、队伍两步后退和转向、十页对白、鬼母朝向、倒地帧与实际起播音。累计 29/39 个剧情 Boss 入口，原速带声分屏供视觉复核。 [覆盖与复算](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-20-金蟾鬼母回访与起战)

## 2026-11-20 圣姑家后门盖罗娇

Codex 单写本批，build allowed。按 30778–30779 从 s216 回到 s215 的原盘入口核过可走路线。两端恢复仍由李逍遥独行的等价原生存档，从 (52, -15) 向右实走一格触发 e3657。核 31162 起战、20 号场地、038 配乐、盖罗娇与五毒巨蝎两个原始敌槽，并通过实际指令打到胜利结算及回到地图。继续完成阿奴出场、现场对白、场景人物退场和阿奴归队，再实走一格。

先比较同一候选的双端原件，白名单为此入口的测试适配及实证归因的角色演出、敌方对白、场景脚本与验收回执。

同一入口的自然败北和胜利已完成双端 verify 与独立 capture。四页战中实绘和阿奴走位、停步讲话、清场归队逐项复验。当前剧情 Boss 累计 28/36。胜负两段均有从原片复算的原速带声分屏。 [覆盖与原件](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-20-圣姑家后门盖罗娇与阿奴归队)

## 2026-11-20 桃花林木道人

Codex 单写本批，build allowed。原盘 25116 与 27200 通向桃花林，落点到复验脚点之间的地形双端可达。恢复已走到 s181 (130, 81) 的等价原生存档。两端由李逍遥和阿奴左行一格，经 e2979 触发木道人和老村长对白。原盘 27241 启动 221 号队，场地 14，战斗曲 038。走实际选招、敌方两次召唤、战中变化和胜利领取金罡珠，验到 27412 切入 s183 的首张可见画面。

白名单为起点、采录和离线判定，以及双端实跑后归因的本段剧情编排、战斗演出与可复算回执。桃林之前的路线只核脚本和可走地形。

旧候选双端用实际施法走到胜利。Reforge 首张村内画面用默认镜头与双人队，旧编排还截断宋贺文的两段走路，在进战前的移步保留上一页对白。战中对白分页也有差异，Game 把阿奴的头像沿用到木道人的答话和后来回合。按原盘清屏、对话收尾、探索拍和 NPC 脚点更新两端。第二次冻结保留了毒娘子等未显式指定样式的开场战中对白布局，限于修复已选择样式后的清屏与收尾。固定候选另行 verify、capture、复算和解码。

候选 `27fe9192dab0a944a66331107069c9ef4a43f23d` 完成双端独立取证和原速分屏。当前剧情 Boss 29/36，另有 10 队禁逃编队待核剧情作用。验证结果、旧版差异和恢复入口见 [木道人覆盖回执](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-20-桃花林木道人与返村)。

## 2026-11-20 神木林金翅凤凰

Codex 单写本批，build allowed。核原盘 25965、25615 与 25527 神木林路线。从单人队伍走完上层树枝时的等价本机存档恢复。该处原盘与作者脚点均为 s185 (27, 7)，向左实走一格触发 e3115。用真实指令打到 26202 的 203 号队胜利，经风灵珠、凤凰与阿奴演出，验到 26311 切入 s188 的揭幕及首个姿态。白名单包括该局测试、执行原件和根因已证的相关场景演出。起点前完整登树路线单独保留核读范围。镜头与下坠人物须在同拍提交，单写范围含现有 `cameraPan` 的显式同帧起步、各入口与字段合同。

候选 63342b07dd2c3b990fed793eb4220889fc2fb7d8 通过双端独立 verify、capture、关键实绘与音画解码复验。Q2 剧情起战累计 30/36。 [金翅凤凰实战及返场回执](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-20-神木林金翅凤凰与风灵珠)

### 2026-11-20 擂台刘晋元的起移前姿态

据同局双端录像，e550 在触碰入口后朝队伍，另核实际镜头起移。Codex 单写已完成，前景在第一句前转身。候选 63342b07dd2c3b990fed793eb4220889fc2fb7d8 补核五名关键演员。旧原件及只改起移一帧的四项反例均被拒绝，独立 verify、capture 和解码复验通过。 [开场实绘回执](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-20-擂台刘晋元的转身与起移实绘)

### 2026-11-20 火麒麟同局实战

Codex 单写，build allowed。核麒麟洞 s201/e3353 的触发、29972 起战至 30215 归还操控的完整路径。起点按 s205 队伍重组、s206 与 s212 洞口指令及双端地形构造等价的阿奴带队存档。用实际方向键走最后一格，再按交互键。通过条件覆盖火灵珠、火眼麒麟角、两次实际渐变、人物显隐与前景状态，以及战后编队和返场实际移动。原盘洞内全路线仅供起点合法性核查。

复核同候选分屏发现，第二段渐变的出画备份带有上一页字形。原盘 30149 明确清屏重画。单写范围补入 Game 普通世界 0x05 确认后的重画边界、Reforge 本段先清后渐变的作者等待、相关回归和解码反控。旧成片降为反例。

候选 881f4655b8721d08a89eff04ca8cd5cf123c45b1 完成双端独立 verify、capture、实绘与音画解码复验，旧原件和 16 项单帧反例保留。Q2 剧情起战累计 31/36。 [火麒麟同局与归队回执](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-20-麒麟洞火麒麟与归队)

### 2026-11-20 石长老剧情自动战

Codex 单写，build allowed。从 s107 进 s106 的原盘落点核可达路线，在触发 e1970 前的等价本机存档开始，实走最后一格进入 s110。观察 e2061 触发、进战前切回 s106、原队 37 自动出手及 41494 剧情停战，随后核 s106 善后、s110 返场的实际首帧和关键角色。进战阵容按原盘角色槽 5、6、5 记录。限定修改本局的测试和证据，以及实跑证实的共性运行时或前景差异。前段完整步行目前仅核入口指令、双端地形和触发带。 [现行 E2E 合同](../../testing/e2e/contract.md)

修前双端首次分叉于野店迎客。修后复验自动选招、两个阿奴站位共用生命与真气、三页带头像的起战对白及返场首张可见场景。全帧采样另查到红幕继承了四像素震屏偏移。纯红幕无可见地图，客栈内景揭幕后逐项核镜头、四名角色的资源、脚点、朝向和画帧。Game 调色板红幕与 Reforge 现有红幕的色值有差异。

首份录制解码查出进战底帧保留上一幕的对白。清场后取底帧，旧原件由新判据拒绝。候选 `2155eb420c3388ab439f24c137f1391fa0dad796` 的双端独立复验、原速带声录制和解码均通过。剧情起战累计 32/36。 [同局数据、逐帧判据与分屏](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-20-野店石长老的剧情自动战)

### 2026-11-20 野店前景与分屏验收返工

Codex 单写，build allowed。用户指出的迎客对白槽位、仕女脚点与朝向、谈话底图三处，在既有同候选双端原件复现。原盘 16790–16967 持有迎客至离店前景，16779–16783、16784–16789 和 16968–16973 给出关键演员走位。以原盘真实消费的对白和实际绘制为判据，涵盖本条起战路线的四段世界对白、已接受的自动战与返场。旧次通过记录保留执行事实，旧分屏进入反例。

白名单包括已证缺陷的前景编排、采集和离线比较，以及正式分屏入口重算、回执和定向反例。保留原有合法起点及实际按键，画面变化由两端渲染记录与解码互证。一次性引座、添菜和传信属于剧情前景。

候选 `8a30dadd3` 双端实跑及正式分屏已复验。迎客对白回到上槽，仕女引座及盖罗娇入席符合原步序，谈话实绘底图可见。53 页对白及关键演员逐窗对照。旧分屏回执、采集截断及一像素错位均有失败反例。关闭本批三项返工；返场纯红幕色值差异保留记录。剧情 Boss 覆盖为 32/36。 [复验台账](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-20-野店前景与分屏验收复验) · [回执及原速带声分屏](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-forest-inn-review-20261120.tar.gz)

## 状态与交接

2026-11-20 用户指出擂台前景留字、月如转身、客栈醉道士和将军冢、血池起战时的留字。Codex 单写复验，build allowed。依原盘 7750–7823 比较擂台拍摄与转向，依 711 及 004 离场回执准备三场客栈起战档。将军冢和血池各以首个真实战场画面、选招与攻击实绘核清槽。锁妖塔狐妖女的两处遭遇按用户裁定计入普通遇敌。

六个入口的双端复验已完成。擂台、苗人头领、鬼将军和赤鬼王复录原速音画。转场逐带替换的混合画面和首张完整战场分别按原盘和解码核验。当前剧情 Boss 28/36。 [复验、输入反例和原录恢复](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-20-擂台客栈与进战清槽复验)

- 2026-11-07 核现有 fixture/trial、采集/比较与目录，建立上述第一批有限准入；普通游戏与作者工程尚无改动。
- 2026-11-11 首批用户视觉返回返工，三处差异均已核一手依据和缺陷路径。用户已批准第二批规则与操作，按一手规则证据及合法多回合局面的准入推进。
- 2026-11-11 前三批所列七个局面完成双端复验。第四批接续实绘节拍和音画，已知赤毒飘字等待差异纳入。其它敌 AI 与特殊机制的未测范围留在覆盖报告。
- 2026-11-12 已对齐回合末反馈与敌普攻起手音，并建立七局面的原生音效比较。第四批后续核玩家濒死与阵亡、其它声效分支和背景音乐。
- 2026-11-12 防御复位与单人自动格挡已用实绘帧和原生音效复验，矩阵新增自然格挡局面。第四批其余玩家伤亡及背景音乐继续待核。
- 2026-11-16 两端分别完成 52 个战场的独立起战。全部采样背景、角色初始站位和传入战斗的五灵系数一致，五个常驻波动均有多帧实绘。该执行停止于首次选招。 [覆盖与原件](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-16-战场载入与实绘)
- 2026-11-16 三件鞭类的群攻和投掷共 24 场经双端原生轨迹复验。修复群攻伤害数字提前一帧，旧候选留红；复跑双挥和单体相邻动作。战外装卸仍待测。 [武器回执](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-16-长鞭类的群攻和投掷)
- 2026-11-16 玉佛寺实际剧情复现 Reforge 第二战落到 12 号战场。显式补场地后，两端各两次确认连续两战实绘 56，两个黄衣刀僧同帧出现。实跑记录 212 召唤音缺失，列为待修。后续仍核方丈战斗余段与剧情退场。 [玉佛寺回执](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-16-玉佛寺连续两战)
- 2026-11-16 对齐七个隐藏经验池及已学仙术后，玉佛寺两端各两轮原生复验通过。首战实绘体力上限 +2 并正确半恢复，第二战两僧入场同帧播放 212 一次。 [成长与召唤复验](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-16-玉佛寺召唤音与成长复验)
- 2026-11-16 长鞭、九截鞭、金蛇鞭的战外装卸补测完成。两端各两轮实际装备菜单换装和脚本卸武器，每步核对属性、群攻和背包回收。卸错槽反控留红。 [战外装卸复验](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-16-三把鞭子的战外装卸)
- 2026-11-16 玉佛寺两战走到方丈胜利、两次实收道具、庙外对白及下一步自由走动。修复同速队列顺序、11 个世界等待与首次跟随。两端各两轮正式对照通过，第二战 60 次随机抽样逐项一致。 [方丈胜利与离寺复验](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-16-玉佛寺方丈胜利与离寺)
- 2026-11-16 九种玩家召唤、方丈三种空位的再召唤、菜刀婆婆的召唤手势和两种分裂已出版原件。当前范围与剩余观察由覆盖报告记载，两份原速带声分屏待用户视觉验收。 [玩家和敌方召唤及分裂回执](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-16-九种玩家召唤仙术)
- 2026-11-16 酒神两边的闪白均在原分屏中保留，相隔约 33 毫秒。采集器开始记录敌方实绘色偏，九种玩家召唤各跑一场双端复验，核到四拍位移、提亮和复色，以及提亮时的伤害数字。 [召唤受击复验](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-player-summon-hit-flash-20261116.tar.gz)
- 2026-11-16 敌方召唤覆盖到 11 种原盘召唤者和 32 个原始地址中的 23 个。补核整批容量、选招前生效、随机分支及实际出手。修复拜月随机跳转、四蜂复色源和层序、连续召唤已入场单位姿态与施法者收势首拍。明王复色时偶发普通闲站相位差已留证。 [逐项回执](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-16-敌方召唤逐项验收)

- 2026-11-16 拜月第三轮鬼降的两次失败卷轴已补齐。两份旧轨迹由新增实绘判据指出 Reforge 零次显示。固定候选复跑通过显示、清除、后续命中和随机序列，画面回归覆盖 1.4 秒超时和方向键提前关闭。按最小留存规则归档双端对照输入和判据，验收分屏临时交付。 [双端复验](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-16-拜月鬼降的失败卷轴)
- 本轮按最小留存规则将拜月归档减至 136,529 字节。用归档解出的两端回执与轨迹独立复算，修复版通过，旧版仍准确报出零次实绘。随后清理本轮 58 个临时文件，共 131,479,314 字节。单条验收分屏由执行索引定位。

- 2026-11-17 补齐菜刀婆婆、大手、赤鬼王、木灵道士剩余九个原盘召唤地址。五组双端实跑及离线复算通过，11 种敌方召唤者的 32 处指令均有实际触发记录。木灵道士四个晚段地址核了满槽拒绝。菜刀婆婆后续攻击的累计时差已登记，分屏待用户视觉确认。 [逐项回执](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-17-敌方召唤剩余九处)
- 本轮核过归档恢复与复算后，清理双端录制、拼接中间件和试跑临时输出，共 158 个文件、195,515,757 字节。持久归档 882,470 字节，单条临时验收分屏 14,314,670 字节。扣除新增归档，净清理 194,633,287 字节。 [执行索引与校验值](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-enemy-summon-followup-20261117.tar.gz)

- 2026-11-17 连续行动节拍修复后，菜刀婆婆每轮防御到八次命中的最大双端时间差为 18 毫秒。原盘的 40 毫秒节拍已由共用调度器结转，菜刀婆婆同步起手与动作共用一次派发。实际主动防御、自动格挡和两次鬼降失败卷轴完成双端复算。 [节拍复验](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-17-连续行动的累计节拍)
- 复验归档 1,157,224 字节，原速带声分屏 5,240,714 字节。确认从归档复算四个正向局面和旧版反例后，清理 103 个临时文件、125,558,501 字节，扣除新增归档净清理 124,401,277 字节。 [最小留存及执行索引](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-consecutive-action-cadence-20261117.tar.gz)

- 2026-11-17 三个原编队的十次变身实跑通过。两端保留血量和脚本续走，六拍旧图后在新位置实绘并渐变，每次核到实际音效和后续正常选招。菜刀婆婆三次召唤复验通过。 [覆盖报告](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-17-敌方变身与站位)
- 归档回读复算三个修后局面、三个旧版反例与召唤回归后，清理本轮 137 个临时文件，共 222,018,169 字节。新增归档 853,810 字节，净清理 221,164,359 字节。保留一条 7,066,663 字节的原速带声分屏，执行索引记录录制重试和重录入口。 [双端原件与最小留存](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-enemy-transform-20261117.tar.gz)

- 2026-11-17 按用户指出的一帧换形态，修复试打采集器中打断绘制分支的观察插入点。反例先红后绿。三组共十次变身逐段核最终画布和录像采集像素，通过双端轨迹与新分屏解码。梦蛇实跑、录像解码及菜刀婆婆召唤回归通过。 [终帧复验](../../testing/domains/cross-phase/battle-foundation/report.md#变身的最终像素复核)
- 回读原件复算成功后，将旧分屏换成一条 6,091,489 字节的原速带声分屏，清理旧分屏与本轮临时输出共 140 个文件、248,321,613 字节。扣除新增归档 988,373 字节，净清理 247,333,240 字节。 [本次归档与重录入口](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-enemy-transform-pixels-20261117.tar.gz)

- 2026-11-17 用户要求追踪每名角色的队友阵亡对白与临时增益。覆盖报告已按六名阵亡角色记录已验证分支与待测项。 [阵亡联动台账](../../testing/domains/cross-phase/battle-foundation/report.md#六名角色的队友阵亡联动)

- 2026-11-20 扬州城墙 s086/e1629 依原盘 13838 实际战斗胜利并回场，剧情 Boss 入口累计 15/39。首次接触与夜景回场实绘、14 个队伍站位及 21 个追赶状态复验通过，原速带声分屏待用户验收。 [覆盖报告](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-20-扬州城墙女飞贼)

- 2026-11-20 城外林月如 s021/e397 的胜利回场双端通过，剧情 Boss 入口累计 16/39。擂台 s032 对照已跑到 s034 首个可见帧，战斗曲、擂台回场镜头及下幕配乐留在返工。城外原速带声分屏待用户视觉验收。 [覆盖报告](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-20-苏州城外林月如)

- 2026-11-20 林家擂台 s032/e550 双端实战、镜头及林家首个可见画面复验通过，剧情 Boss 入口累计 17/39。原速带声分屏待用户视觉验收。全量内容对照的 59 项失败已与固定前驱对照，清单逐项相同。 [覆盖报告](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-20-林家擂台与返场)

- 2026-11-20 余杭客栈 s003/e59 双端实际进门、起战、结算及首张返场通过，剧情 Boss 入口累计 18/39。修前日志复现了入场采集错标、掉头像及翻页瞬间漏槽，原速带声分屏待用户视觉验收。两名随从追击步幅与相邻旁白测试的既有差异留有原件。 [覆盖报告](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-20-余杭客栈苗人头领)

- 2026-11-20 余杭客栈 s003 两名随从 e60、e61 双端独立起战、结算和返场实绘通过，剧情 Boss 入口累计 20/39。实绘比较拒绝旧追击步幅，北绕的碰撞实现差异已按原件归因。两局原速带声分屏待用户视觉验收。 [覆盖报告](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-20-余杭客栈两名苗人随从)

- 2026-11-20 将军冢 s065/e1302 和血池 s059/e1048 已完成双端实战、返场及独立重录，剧情 Boss 入口累计 22/39。入口第一可见帧、升起帧、出场对白和血池渐变后真正呈现的震屏逐步复算。两场可暂停的原速带声分屏待用户视觉验收。 [覆盖报告](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-20-将军冢鬼将军与血池赤鬼王)

- 2026-11-20 锁妖塔 s148/e2436 与 s165/e2716 实跑双端开战、胜利和恢复地图操控，剧情 Boss 入口累计 24/39。比较器拒绝旧触碰底图、待机节拍和提前露出的地图。原录和成片均解码核到黑幕和正确返场。原速带声分屏待用户观看。 [覆盖报告](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-20-锁妖塔两处狐妖女)

- 2026-11-20 锁妖塔天鬼皇 s148/e2433 完成双端开坛、九轮防御、第十回合停战和复活返场。修前原件被实际对白、确认和 HP 判据拒绝。独立重录逐帧核黑幕后首幕及停战返场，剧情 Boss 入口累计 25/39。原速带声分屏待用户观看。 [覆盖报告](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-20-锁妖塔天鬼皇开坛与停战)

- 2026-11-20 镇狱明王 s145/e2399 已实跑双端梦境入口、觉醒、胜利结算及 s153 首帧。逐次核六处切场、12 张下落姿势、明王走位与十拍震屏，以及 45 页实绘对白。剧情 Boss 入口累计 26/39。原速带声分屏待用户观看。 [覆盖报告](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-20-锁妖塔镇狱明王与灵儿觉醒)

- 2026-11-20 毒娘子 e2341 的双端停战、酒剑仙走位与 s140 首帧完成复验。剧情 Boss 入口累计 27/39。独立录制和原速带声分屏已解码核对，用户视觉验收待看。 [覆盖报告](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-20-毒娘子停战和酒剑仙入场)

- 2026-11-20 鬼阴坛石长老 s067/e1342 完成双端实战、剧情败北及 s077 首帧。核 32 页实绘对白、前景伏兵、两段镜头和第一次揭幕，剧情 Boss 起战入口累计 28/39。原速带声分屏供视觉复核。 [覆盖报告](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-20-鬼阴坛石长老与败北返场)

### 2026-11-20 尚书府林天南

Codex 单写，build allowed。核原盘 17782 已选中尚书府 s118 的剧情入口。延用林月如带李逍遥回府的队伍，从 s114 的 (102, 26) 向右实走一格，经 e2122 的 15657 回府。双端地形对入口与返场脚点均可走。记录 18261 展开的府内对话、18419 至 s117 的入场、18515 的 38 号队和场地 11。李逍遥按原盘单独迎战，实际选择七次防御，并在原盘 41511 停战后继续至 18735 收束，实走一步验证恢复操控。

白名单为上述入口的存档准备、实际输入、采录、离线判据与有同局双端差异原件的剧情编排。逐次核第一张非黑实绘、关键人物脚点、朝向、形象与显隐、对白身份与清屏、战中停战和战后还权。府外先前的选项及剧情分片另有证据范围。

双端同局实战和独立录像均已复验，逐帧判据关闭两次入场错位、进战留字及战后走位与清屏返工。剧情 Boss 覆盖为 33/36。 [轨迹、对白及成片回执](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-20-尚书府林天南的起战与返场)

### 2026-11-20 大理祭坛地魔兽

Codex 单写，build allowed。从 s241 圣灵珠与其余四颗灵珠已归位的等价存档开始，实走至土灵珠座前，经正常道具菜单提交土灵珠。原盘道具入口 39805 和 39822 穿过两次 s227 与中间降雨转场，在 32071 后进入 s231 的祭坛前景。32183 发起第 287 队与场地 54，胜利后由 32211 进入 s291。双端采录实际道具派发、每次场景入场、首个可见构图、祭坛相关演员轨迹、对白与进战清屏、真实结算及洞内首帧。降雨转场用原路径核前置，剧情分片的独立验收另计。

白名单为该入口的存档准备、输入账本、通用采录与比较，以及实录证实的本段演出缺陷。先采同局原件，每一拍关键人物的形象、脚点、朝向、显隐及对白需有消费方，缺失时不得作为验收分屏发布。

同局原件定位了旧首帧错位、进战留字、地魔兽出土漏帧和人群撤离的脚点差异。作者工程现按目标场景准备镜头、明确揭幕，族长与村民的一次性动作由前景时间轴持有。比较在屏缘区分零面积的精灵提交与真实绘制，并记录第一阶段垂直裁剪前的实际姿态。补查首次走位与震屏节拍后，修正了 40 毫秒挪步和族长张望失效。

首轮双端 verify、单帧坐标反例和祭坛部分录制曾通过。用户指出此前的求雨动画黑屏，旧分屏已撤回。原录确认两段动画都被黑幕遮住，修复范围增至这两段动画的实际呈现及第二段的街景回场。双端再次实跑通过，并复验两段动画、对白清除、街景首帧、拜月站姿与八名士兵的撤离帧。两段动画和街景有实测回执。因后续发现其余镜头仍有差异，原速带声分屏的整段验收已撤回，剧情 Boss 覆盖为 33/36。 [返工与原件](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-20-大理求雨过场返工)

继续由 Codex 单写，build allowed。补齐土灵珠提交至 s291 恢复控制的整段镜头证据，核对每次实际呈现的角色、对白和特效，特别核可见精灵的显隐、脚点、朝向、资源和帧号。先用旧同局原件证实漏判及缺采能拦截验收，再修复已归因差异，双端复验后恢复分子。

整段以 `d4e7104ad61166c927d691eee53a24c881460773` 双端原生复跑通过。原录、八个对账反例与原速带声成片解码均已核，恢复该入口，剧情 Boss 覆盖为 34/36。 [判据、证据与回执](../../testing/domains/cross-phase/battle-foundation/report.md#大理求雨整段验收状态)

### 2026-11-20 南诏王宫树妖

Codex 单写，build allowed。核 s284/e4806 的 35199–35202 实际入口。两端地形从 s278 的 (145, 34) 到 (114, 26) 可达。在等价本机存档中向上实走到 (114, 25)，经 e4742 原盘 35214 开始同一段前景。先实际打完 35312 的两名侍卫，再继续剧情打 35389 的 222 号队。原盘 35311 设置场地 51，直到第二战仍无替换场地的指令。作者起战配置和各端真实载入分开核。树妖胜利后须有 35395 激活 s281/e4800 的现场写入，实绘核到回场并恢复操控。

本批白名单为同局存档和真实输入、同一前景的连续起战采录与比较，以及双端原件证实的本段差异。每一战独立核队伍、敌槽、场地、音乐、进战清屏与胜利结算。两战之间核关键人物及对白实绘，后一战不能用前一战的采录或状态补证。

固定候选 `8f838c4bf2b7699c0f3f99cde11aa153ddd949a8` 双端完成两战并通过离线重算。补核同行顺序、灵儿继承造型及战后 e4749。旧 Reforge 只在树妖战后首帧留下老队形，现行判据从旧原件定位该帧并拒收。新录及原速分屏解码均核到当场正确队形。原名单剧情 Boss 为 35/36。 [逐帧判据与复验](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-20-南诏王宫两战与树妖返场)

### 2026-11-20 拜月教主起战与胜利交接

Codex 单写，build allowed。以前一战胜利后原盘 35395 的激活写入为依据，从 s281 的 (121, 52) 实走一格触发 e4800。原盘 35570 将李逍遥、赵灵儿、阿奴编为实际战斗队伍，35573 起战为 313 队、场地 48、曲 018。两端首轮防御后直接攻击，均在两名护卫仍在场的第五轮落败。保留落败原件；胜利复验使用相同人物和原队，以正常菜单施用隐蛊，其余行动仍由真实战斗执行。

比较从入口首张可见画面核到实际结算、原盘影片 009 的六段画面及 35621 的结束交接。按实际原版呈现核对白槽、演员出画与过场交界。白名单为触发存档、执行器、双端采录及判据，以及按日志和原盘归因的 s281 展演差异。

冻结候选 `f6e7de802badd974510db5074b1ba3f317724844` 双端完整执行、离线比较与原速带声成片解码通过。原名单剧情 Boss 入口 36/36。继续逐个核禁逃编队的实际剧情用途，发现 s092 队 30 的独立女飞贼起战。 [战斗、对白与影片实绘回执](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-20-拜月教主与结局交接)

### 2026-11-20 七件装备授法

现行装备授法的七个入口均实际走菜单施放并正常结算。原盘合击消耗两人 HP，Reforge 当前装备仙术消耗佩戴者 MP。逐件对账伤害、FIRE 资源帧及起播音。佛法无边另外独立采录和解码原速带声分屏。 [双端回执和设计边界](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-20-七件装备授予的战斗仙术)

### 2026-11-21 扬州院内女飞贼

Codex 单写，build allowed。等价原生存档复现 s081 前驱激活的 s092/e1692，实走触发原盘 14691 的队 30。实际核三次转向、两个护卫和环境水面精灵、三页对白、清框、正式胜利、战斗末帧及 s081 第一张可见画面。候选 `4ee8cc35237c55e3a9a08f468dbba64f10cbf1e8` 的真实双端录制、比较、反例和成片解码通过。原名单 36 个入口另加此局，现有 37 个剧情 Boss 入口均实跑。 [覆盖报告与原速带声分屏](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-21-扬州院内女飞贼)

当前已完成逐项目录实跑。酒神缺酒与负身法已经修复并完成双端实跑及带声分屏复验。破天锤碎像音的确认节拍另按实际触发时钟核定。 [覆盖台账](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-17-逐项对账与待测范围)

### 2026-11-21 酒神缺酒与负身法显示复验

Codex 核准既有 Q2 展示差异修复与复验。单写耗材失败提示字段和战斗消费边界、战外菜单有符号数字、比较适配及台账。实走酒神施放与装备装卸入口，两端各在隔离会话重复执行。酒神缺酒保留已付真气，方向键与约 1.6 秒停留均未关闭字幕，实际确认后收束。另以有酒局核消费和召唤。玄铁剑负身法在两端原录和成片均读到 `-2`。本轮保留旧失败原件，发布索引绑定各端录制依赖和解码回执。 [逐项复验](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-21-酒神缺酒与负身法显示复验)

### 2026-11-21 破天锤复跑与擂台暖场

Codex 单写，build allowed。依据失败回执修正 Game 读档期间的逻辑拍，保持完整存档字段核对。两端从正式 007 前驱完成 41 段路线，核六次碎像、踏板、终档和新会话读回。擂台按原盘合法随机分支复算两名暖场演员的实际脚点、朝向、帧号及等待。漏一帧和停在可达帧分别从两端原件派生，均被拒绝。原速带声分屏及判据回执共 58 个成员，归档 46,666,844 字节，逐成员回读校验。两端完整新原录保留在本地，归档另有用于分屏的原始音画包。 [破天锤实跑](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-21-破天锤原生读回与触发时钟) · [双端原件与分屏](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-hammer-route-and-ring-warmup-20261121.tar.gz)

### 2026-11-21 野店红幕核验

Codex 单写，build allowed。范围为 s106 赤血毒后与 s110 首次返场的色幕及其原生双端验收。原盘操作 16770 和 16978 指向色号 26，旧比较只检查红色是否占主导。重放现存双端原件确认 Game 实绘 RGB 190、73、60，旧 Reforge 为 150、12、12，精确判据从原录拒绝旧 Reforge。按同一故事起点复验，并保留两端原速。 [原盘颜色判据](../../../scripts/e2e/boss-entrances/stone-elder-auto-presentation.mjs)

新录制两端均实绘原 RGB，整段离线比较、原录及成片解码通过。共用色幕采集接到实际 Canvas 提交，核普通色幕与逐色道进度。 [野店复验](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-21-野店返场精确色幕) · [原速带声分屏](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-forest-inn-color-20261121.tar.gz)

### 2026-11-21 野店石长老赤血毒

用户指出自爆动作重复。Codex 单写，build allowed。从同局原件核 16748 的替身切换、16767–16769 的震屏、14 拍等待和起播，再核到红幕与 s110 返场。Game 实绘 432 号精灵的 0–7 帧各一次。旧 Reforge 记录 48 次姿态变化，560 毫秒等待后进入红幕时继续循环。两端爆炸音效各起播一次。旧成片的整段验收撤回，色幕实测回执保留。新版须核清框后只演出一次，第 7 帧在淡出中保持，以及两端原录和成片。 [原盘场景逻辑](../../../reference/sdlpal/script.c#L3343-L3370)

新版双端各跑 verify 和独立 capture，比较器通过 1,400 毫秒单次演出、末姿红幕及返场。旧 Reforge 原录由新判据拒绝。全场与短片各从原录像复算画面和原声。Game 冷加载 338 的动作错位也在本批复验闭合。 [台账](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-21-野店石长老赤血毒) · [原件、短片及全场分屏](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-forest-inn-explosion-20261121.tar.gz)

### 2026-11-21 主线候选独立复验

以受保护主线 `bfd5b5c4c179268a8dacedd42ac4adb651149652` 为基点，合并后的运行树 `76c27e66fe299b76d91010fd676ead91dbabc5fa` 重新实跑野店石长老。两端同局比较通过。Game 的 388 项依赖及 Reforge 的 371 项依赖逐项比对 SHA-256，适用于候选 `5bb734a007cf8cb4495975ad6a36a989efd9e326`。原速分屏和逐项覆盖按原有报告追溯。 [石长老复验](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-21-野店石长老赤血毒) · [主线集成原件](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-protected-integration-20261121.tar.gz)

编辑器已支持查看前景镜头平移、归还实体控制及传送落地队形。带对白的传送失败分支经表单提交保全。镜头每拍偏移、酒神提示错槽、战斗对白后的等待、角色轨重叠、编辑器镜头拍数各跑一次隔离反控。每次仅相应业务断言失败，恢复后以同一用例集合通过。另核战斗取消后的配乐状态和隐藏实体的实绘记录。

冻结候选的 fast 全仓实跑 20,418 项通过。逐包和全仓覆盖率达到保护基点，唯一的测试范围减少是已核定的旧自动行为登记断言 5,404 → 5,167。七个包的类型检查通过，lint 检查 6,883 个文件并记录零诊断，E2E 工具 489 项通过。基线由正式命令生成，完整本地文档门零诊断。归档 97 个成员，4,427,841 字节，SHA-256 为 `944035702338a80c16a847711ca83bc46742c611f6856c9a115dbd941ba83b70`。 [实跑、反控和基线回执](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-protected-integration-20261121.tar.gz)

首轮覆盖率预跑继承了工作树的 Git 元数据位置，落下一笔夹具提交。已恢复分支和配置，随后 Git 边界套件的 21 项复验通过。两份临时录制工作树已归档，原工作树保留五份作者草稿，字节指纹逐一核对。

GitHub Actions 在主线基点 `bfd5b5c4c179268a8dacedd42ac4adb651149652` 上通过了审查候选 `8f065501803b7f08cedf62acdafa2a84f6663b23` 的两项保护检查。远端同样实跑 20,418 项，文档工具 593 项通过，静态检查零诊断。正式合并回执由 PR 保留。 [保护 PR #74](https://github.com/IllegalCreed/type-pal/pull/74) · [文档检查](https://github.com/IllegalCreed/type-pal/actions/runs/44814779696/job/136560162707) · [快测覆盖](https://github.com/IllegalCreed/type-pal/actions/runs/44814779631/job/136560162116)

### 2026-11-21 合入版四件剧情道具复验

用户准入继续修正 PR #74 后的证据缺口。Codex 单写，build allowed。以 `10378100a33013d8c2030ca266e125b913e9c6a7` 开始，范围为情书三局、玉佩两局、香蕉两局和凤纹手绢一局。保全原目录五份差异。对白、库存、演员首帧与节拍、切场、返场和音画按同输入双端验收。

原盘相邻使用经 0x81 选中对象，0x25 写入剧情指针，Game 正常推进到下一世界拍。主线 Reforge 实录八局均消费输入并留下触碰选项，脚点保持不变、没有出画对白。验收按已存在的交互调用合同检查一次触发，子段收尾后由用物正文负责切场。文件范围为四件道具 use、两名守卫对白、两处猴子演出和船商交互。若修后还有任何缺对白、错误库存、错误切场首帧或错过所需动作节拍，保持返工并保留原记录。

固定候选 `aab54db0f443b44e4b864788b25c8d583a4cde1b` 的八局均完成双端日志与独立录制对照。按同一用物脚点、85 行实绘对白、演员走位、两处切场、库存与操控收尾闭合。原速带声分屏 95.87 秒，成片逐帧与各端原声完成复算。作者工程检查通过，定向回归 5,438 项通过。 [主线复验](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-21-四件剧情道具的主线复验) · [执行、比较器和成片](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-quest-main-recheck-20261121.tar.gz) · [原录卷 1](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-quest-main-recheck-20261121-native-1.tar.gz) · [原录卷 2](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-quest-main-recheck-20261121-native-2.tar.gz)

## 下一位 Agent 提示词

本卡的逐项实跑、双端复验及证据登记已收口。无下一位 Agent 提示词。后续分片演出从[剧情分片任务](E2E-PILLAR-CINEMATIC-1.md)进入，011 的正式前驱沿用 010 终档。
