# 任务卡索引

由 `node scripts/docs/check.mjs --print-task-index` 生成；只读取每张卡顶部状态。
当前行动入口为 [看板](../board.md)，维护规则见 [任务卡说明](README.md)。
已关闭卡内的旧指令、签字请求与交接提示均为历史，不自动授权当前执行。

Last reviewed: 2026-10-17
Template: governance-index-v1 / 1.0.0

## 目的
- 提供任务卡状态、入口和历史边界的单一导航视图。

## 范围
- 当前包含：活动、已完成和已取消任务卡的生成索引。
- 明确不包含：产品实现验收、runtime、E2E、视觉或 coverage 结论。

## 当前状态
- `status`: current
- `lastReviewed`: 2026-10-17

## 入口与责任
- canonical 入口：`docs/tasks/cards/index.md` 与当前任务卡。
- Owner：Codex 维护生成器与治理账本；任务 Owner 维护卡内状态。
- 下游使用者：看板、任务卡检查器和文档治理 registry。

## 证据与下一步
- 关键来源：`scripts/docs/check.mjs`、`docs/tasks/board.md`、各任务卡顶部 `Status`。
- 未决/阻塞：历史任务的产品验收和证据缺口仍以各卡为准。
- 下一步：每次任务状态或入口变化后重新生成索引并核验本轮变更；旧评审与原始来源保持不变。

## 活动任务

| 任务 | 顶部状态 | 说明 |
|---|---|---|
| [CODE-QUALITY-103 — editor 残余测试逐文件复核（ControlCommandForm / ItemUseEffectEditor）](CODE-QUALITY-103-editor-residual-tests-review.md) | review | 以任务卡当前准入与看板分工为准。 |
| [CONTENT-ASSET-RECORD-OWNERSHIP-1 — 资源引用诊断识别实际登记项](CONTENT-ASSET-RECORD-OWNERSHIP-1.md) | review | 以任务卡当前准入与看板分工为准。 |
| [E2E-005-1 买虾出门与香兰报信](E2E-005-1-shrimp-errand-and-xianglan-news.md) | review | 以任务卡当前准入与看板分工为准。 |
| [E2E-005-SHOES-1 — 首次出客栈的丁秀兰赠布靴支线](E2E-005-SHOES-1.md) | review | 以任务卡当前准入与看板分工为准。 |
| [E2E-018-1 — 客栈守门与卧房救人](E2E-018-1-inn-bedroom-rescue.md) | review | 以任务卡当前准入与看板分工为准。 |
| [E2E-020-1 — 水月宫重返与姥姥临终托付](E2E-020-1-palace-farewell.md) | review | 以任务卡当前准入与看板分工为准。 |
| [E2E-021-1 — 仙灵岛返航与客栈门外报信](E2E-021-1-inn-door-return.md) | review | 以任务卡当前准入与看板分工为准。 |
| [E2E-022-1 — 余杭客栈伏击与安顿灵儿](E2E-022-1-inn-ambush.md) | review | 以任务卡当前准入与看板分工为准。 |
| [E2E-023-1 — 客栈夜话与赴苗疆托付](E2E-023-1-inn-departure.md) | review | 以任务卡当前准入与看板分工为准。 |
| [E2E-024-1 — 客栈启程与苏州码头登陆](E2E-024-1-suzhou-arrival.md) | review | 以任务卡当前准入与看板分工为准。 |
| [E2E-CH10-1 — 第十章回魂仙梦](E2E-CH10-1-dream.md) | draft | 以任务卡当前准入与看板分工为准。 |
| [E2E-CH11-1 — 第十一章试炼窟与求雨](E2E-CH11-1-trial.md) | draft | 以任务卡当前准入与看板分工为准。 |
| [E2E-CH12-1 — 第十二章南诏与结局](E2E-CH12-1-finale.md) | draft | 以任务卡当前准入与看板分工为准。 |
| [E2E-PILLAR-CINEMATIC-1 — 末柱至雪崖首句分片返工](E2E-PILLAR-CINEMATIC-1.md) | review | 以任务卡当前准入与看板分工为准。 |
| [E2E-R4-1 — 路线驱动与合法检查点薄基线](E2E-R4-1-route-and-checkpoint-foundation.md) | build | 以任务卡当前准入与看板分工为准。 |
| [E2E-TURNS-1 — 旧章节转向、退场末步和换色复验](E2E-TURNS-1-early-facing.md) | draft | 以任务卡当前准入与看板分工为准。 |
| [ED-ENTITY-STATE-PLAN-1 — 实体状态方案、脚本组合与编辑器预览](ED-ENTITY-STATE-PLAN-1.md) | review | 以任务卡当前准入与看板分工为准。 |
| [EDITOR-BATTLEFIELD-PREVIEW-REVISION-1 — 战场背景预览的编辑资源归属](EDITOR-BATTLEFIELD-PREVIEW-REVISION-1.md) | review | 以任务卡当前准入与看板分工为准。 |
| [EDITOR-MAP-DOCUMENT-LOOKUP-1 — 作者地图查表与原字节复制](EDITOR-MAP-DOCUMENT-LOOKUP-1.md) | review | 以任务卡当前准入与看板分工为准。 |
| [EDITOR-MAP-PATCH-VALUE-DOMAIN-1 — 地图选区修改的整数边界](EDITOR-MAP-PATCH-VALUE-DOMAIN-1.md) | review | 以任务卡当前准入与看板分工为准。 |
| [EDITOR-MAP-POINTER-OWNERSHIP-1 — 地图涂改的指针归属](EDITOR-MAP-POINTER-OWNERSHIP-1.md) | review | 以任务卡当前准入与看板分工为准。 |
| [GAME-ACTION-QUEUE-TIE-ORDER-1 — 第一阶段同速行动排序分叉](GAME-ACTION-QUEUE-TIE-ORDER-1.md) | review | 以任务卡当前准入与看板分工为准。 |
| [GAME-MAGIC-NUMERIC-ASSIGNMENT-1 — 第一阶段法术中间赋值与随机倍率数值差异](GAME-MAGIC-NUMERIC-ASSIGNMENT-1.md) | review | 以任务卡当前准入与看板分工为准。 |
| [GAME-OUTSIDE-MAGIC-DISABLED-1 — 大世界已学法术的显示与禁用](GAME-OUTSIDE-MAGIC-DISABLED-1.md) | draft | 以任务卡当前准入与看板分工为准。 |
| [MIGRATION-BATTLE-PLACEHOLDER-OUTPUT-OWNERSHIP-1 — 占位精灵与 FBP 预览的输出所有权](MIGRATION-BATTLE-PLACEHOLDER-OUTPUT-OWNERSHIP-1.md) | review | 以任务卡当前准入与看板分工为准。 |
| [MIGRATION-PAL-HANDKERCHIEF-SCHEME-1 — 凤纹手绢旧自动方案退役](MIGRATION-PAL-HANDKERCHIEF-SCHEME-1.md) | review | 以任务卡当前准入与看板分工为准。 |
| [PAL-CH1-ACTOR-CURATION-1 — 第一章人物提取与实体关联](PAL-CH1-ACTOR-CURATION-1.md) | draft | 以任务卡当前准入与看板分工为准。 |
| [PAL-ENTRY-FADE-1 — 场景淡入同时执行前景正文](PAL-ENTRY-FADE-1.md) | review | 以任务卡当前准入与看板分工为准。 |
| [QUALITY-BATTLE-MAGIC-PARITY-1 — pre-94 战斗模拟法术与自动防御返工](QUALITY-BATTLE-MAGIC-PARITY-1.md) | review | 以任务卡当前准入与看板分工为准。 |
| [QUALITY-EDITOR-DIAGNOSTICS-1 — editor 测试异步生命周期诊断清理](QUALITY-EDITOR-DIAGNOSTICS-1.md) | review | 以任务卡当前准入与看板分工为准。 |
| [QUALITY-EDITOR-DIAGNOSTICS-2 — C02 宿主与删除生命周期](QUALITY-EDITOR-DIAGNOSTICS-2.md) | review | 以任务卡当前准入与看板分工为准。 |
| [QUALITY-EDITOR-DIAGNOSTICS-3 — C02 导入、迟到操作者与历史回流](QUALITY-EDITOR-DIAGNOSTICS-3.md) | review | 以任务卡当前准入与看板分工为准。 |
| [QUALITY-EDITOR-DIAGNOSTICS-4 — Kimi 战斗精灵真实工作流](QUALITY-EDITOR-DIAGNOSTICS-4.md) | review | 以任务卡当前准入与看板分工为准。 |
| [QUALITY-EDITOR-UPLOAD-DIAGNOSTICS-1 — C03上传向导真实IO与测试精简](QUALITY-EDITOR-UPLOAD-DIAGNOSTICS-1.md) | review | 以任务卡当前准入与看板分工为准。 |
| [QUALITY-POST-GAME-ACCEPTANCE-AUDIT-1 — Game 收口后历次关闭复核](QUALITY-POST-GAME-ACCEPTANCE-AUDIT-1.md) | review | 以任务卡当前准入与看板分工为准。 |
| [QUALITY-REFORGE-PRESENTATION-1 — Reforge 资源与呈现代码治理](QUALITY-REFORGE-PRESENTATION-1.md) | review | 以任务卡当前准入与看板分工为准。 |
| [QUALITY-RLE-COMMAND-TRUTH-1 — PAL RLE高位literal判定前提核验](QUALITY-RLE-COMMAND-TRUTH-1.md) | review | 以任务卡当前准入与看板分工为准。 |
| [REFORGE-BATTLE-SOUND-READINESS-1 — 战斗单回合音效准备上限](REFORGE-BATTLE-SOUND-READINESS-1.md) | draft | 以任务卡当前准入与看板分工为准。 |
| [SCRIPT-AUTHOR-2 — 客栈脚本语义命名与坐标走位](SCRIPT-AUTHOR-2-readable-inn-choreography.md) | build | 以任务卡当前准入与看板分工为准。 |

## 已完成（historical）

| 任务 | 顶部状态 | 说明 |
|---|---|---|
| [A4 - 自有精灵上传(作者行走图/静物/循环入库)](../archive/done/A4-own-sprite-upload.md) | done | 完成证据、历史签字与交接见原卡。 |
| [A5 - 工程打包导出 zip(分享/备份)](../archive/done/A5-project-export-zip.md) | done | 完成证据、历史签字与交接见原卡。 |
| [A7-0 - 工程资源闭包地基与音乐注册表首切片](../archive/done/A7-0-resource-closure-registry.md) | done | 完成证据、历史签字与交接见原卡。 |
| [A7-0A - 标题菜单音乐角色与删除保护](../archive/done/A7-0A-opening-menu-music-role.md) | done | 完成证据、历史签字与交接见原卡。 |
| [A7-1 - SFX 音效资源闭包与编辑工作台](../archive/done/A7-1-sfx-asset-closure.md) | done | 完成证据、历史签字与交接见原卡。 |
| [A7-2 - 静态内容图像闭包与引擎 chrome 自包含](../archive/done/A7-2-static-images-engine-chrome.md) | done | 完成证据、历史签字与交接见原卡。 |
| [A7-3 - 视频与帧动画资源闭包及过场工作台](../archive/done/A7-3-cutscene-asset-workbench.md) | done | 完成证据、历史签字与交接见原卡。 |
| [A7-3B - 战斗精灵索引资源闭包](../archive/done/A7-3B-battle-sprite-asset-closure.md) | done | 完成证据、历史签字与交接见原卡。 |
| [A7-3T - 瓦片集索引资源闭包](../archive/done/A7-3T-tileset-asset-closure.md) | done | 完成证据、历史签字与交接见原卡。 |
| [A7-3W - 大世界精灵索引资源闭包](../archive/done/A7-3W-world-sprite-asset-closure.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ARCH-ACTOR-CONDITION-SEED-1 - 入口与剧情入队角色当前状态播种](../archive/done/ARCH-ACTOR-CONDITION-SEED-1-entry-and-story-actor-conditions.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ARCH-CONTINUATION-1 — 剩余架构治理连续收口](../archive/done/ARCH-CONTINUATION-1-remaining-queue.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ARCH-CURRENT-ONLY-1 - 开发期单版本架构收口](../archive/done/ARCH-CURRENT-ONLY-1-development-current-only-consolidation.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ARCH-ENTRY-ACTOR-SEED-1 入口角色完整初始状态所有权与快照模型](../archive/done/ARCH-ENTRY-ACTOR-SEED-1-entry-actor-initial-state.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ARCH-ENTRYPOINT-CANONICAL-1 - 显式启动入口与独立开局配置](../archive/done/ARCH-ENTRYPOINT-CANONICAL-1-explicit-startup-entry-model.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ARCH-F2-CURSOR-BATCH-1 — 24组命令族与设计系统模块整理](../archive/done/ARCH-F2-CURSOR-BATCH-1-domain-modules.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ARCH-F2-CURSOR-BATCH-2 — 剩余九组编辑命令模块整理](../archive/done/ARCH-F2-CURSOR-BATCH-2-remaining-commands.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ARCH-F2-DS-LABELS-1 — DsTag / DsReadonlyValue 窄拆](../archive/done/ARCH-F2-DS-LABELS-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ARCH-F2-DS-OVERFLOW-1 — DsOverflowText 独立模块](../archive/done/ARCH-F2-DS-OVERFLOW-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ARCH-F2-EDITOR-BATTLE-FIELD-COMMANDS-1 — 战场命令族独立模块](../archive/done/ARCH-F2-EDITOR-BATTLE-FIELD-COMMANDS-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ARCH-PAL-SUPPLY-1 — 作者发布与PAL导入职责拆分、脚本转换退役](../archive/done/ARCH-PAL-SUPPLY-1-author-publication-and-import-retirement.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ARCH-REFORGE-BATTLE-1 — 战斗宿主生命周期拆分（A2）](../archive/done/ARCH-REFORGE-BATTLE-1-host-lifecycle.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ARCH-REFORGE-FRAME-1 — A3 首段：帧调度、时钟与输入仲裁](../archive/done/ARCH-REFORGE-FRAME-1-clock-and-input.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ARCH-REFORGE-MENU-1 — Reforge菜单与物品会话控制器](../archive/done/ARCH-REFORGE-MENU-1-session-controller.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ARCH-REFORGE-SCENE-1 — A3-b 场景资源所有权与预检](../archive/done/ARCH-REFORGE-SCENE-1-resources-and-preflight.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ARCH-REGRESSION-LAB-GLM-1 — 十二组可执行回归与功能视觉准备](../archive/done/ARCH-REGRESSION-LAB-GLM-1-twelve-packs.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ARCH-SUPPORT-GLM-1 — 八组并行准备取证](../archive/done/ARCH-SUPPORT-GLM-1-eight-audit-packages.md) | done | 完成证据、历史签字与交接见原卡。 |
| [AUDIT-TEST-QUALITY-1 — 全仓测试、fixture 与反控质量审计](../archive/done/AUDIT-TEST-QUALITY-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [B10-1 - 混乱敌人攻击同伴](../archive/done/B10-1-enemy-confused-attack.md) | done | 完成证据、历史签字与交接见原卡。 |
| [B10 - 毒/状态系统结构化编辑页(编辑器侧闭合)](../archive/done/B10-poison-structured-editor.md) | done | 完成证据、历史签字与交接见原卡。 |
| [B11-1 - 队友阵亡/濒死战斗脚本（scriptOnFriendDeath / scriptOnDying）](../archive/done/B11-1-player-casualty-scripts.md) | done | 完成证据、历史签字与交接见原卡。 |
| [B2-1 - 战场条目创作七环与安全引用闭环](../archive/done/B2-1-battlefield-authoring-closure.md) | done | 完成证据、历史签字与交接见原卡。 |
| [BATTLE-FIRE-READINESS-1 - 无特效技能的战斗资源准备](../archive/done/BATTLE-FIRE-READINESS-1-no-effect-marker.md) | done | 完成证据、历史签字与交接见原卡。 |
| [C1-1 - 预制人物与自定义实体双轨创作](../archive/done/C1-1-actor-preset-dual-authoring.md) | done | 完成证据、历史签字与交接见原卡。 |
| [C1-2 - 结构化人物对话身份与立绘约束](../archive/done/C1-2-actor-dialogue-identity.md) | done | 完成证据、历史签字与交接见原卡。 |
| [C1-3 - PAL NPC 人工归档与可审计迁移](../archive/done/C1-3-pal-npc-curation-migration.md) | done | 完成证据、历史签字与交接见原卡。 |
| [C2-ACT - 精灵预制动作消费闭环](../archive/done/C2-ACT-sprite-action-playback.md) | done | 完成证据、历史签字与交接见原卡。 |
| [C2-PAL - PAL 大世界特殊精灵布局清洗](../archive/done/C2-PAL-world-sprite-layout-cleanup.md) | done | 完成证据、历史签字与交接见原卡。 |
| [C3 - 装备结构化编辑器 + 数值单一真相源(desc 去脱节)](../archive/done/C3-equip-structured-editor.md) | done | 完成证据、历史签字与交接见原卡。 |
| [C8 - 物品用途机制、运行时与迁移闭环](../archive/done/C8-item-use-mechanisms.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-1 - 全仓代码质量治理与首批 RLE 解码边界](../archive/done/CODE-QUALITY-1-governance.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-2 - shared MKF / RNG codec 边界治理](../archive/done/CODE-QUALITY-2-shared-codec-boundaries.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-2b - shared YJ2 位流与回引边界](../archive/done/CODE-QUALITY-2b-shared-yj2-boundaries.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-3 - pal-extract 事件切分与标注类型边界](../archive/done/CODE-QUALITY-3-pal-extract-event-types.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-3b - pal-extract 原始表与消息边界](../archive/done/CODE-QUALITY-3b-pal-extract-io-boundaries.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-3c - editor coverage 分支确定性](../archive/done/CODE-QUALITY-3c-editor-coverage-determinism.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-3d - pal-extract indexed PNG 输入边界](../archive/done/CODE-QUALITY-3d-pal-extract-png-inputs.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-3f - pal-extract symbols 输入合同](../archive/done/CODE-QUALITY-3f-pal-extract-symbols-input.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-3g - pal-extract CLI IO 与失败边界](../archive/done/CODE-QUALITY-3g-pal-extract-cli-io.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-3h - game 资产与启动边界逐文件治理](../archive/done/CODE-QUALITY-3h-game-assets-shell.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-3i - game 对话资源与预缓存 UI 逐文件治理](../archive/done/CODE-QUALITY-3i-game-dialog-precache-ui.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-3j - game tools 与速通纯函数逐文件治理](../archive/done/CODE-QUALITY-3j-game-tools-speedrun.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-3k - game present 基础 primitive 逐文件治理](../archive/done/CODE-QUALITY-3k-game-present-primitives.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-3l - game battle present 逐文件治理](../archive/done/CODE-QUALITY-3l-game-battle-present.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-3m - game battle core 合同逐文件治理](../archive/done/CODE-QUALITY-3m-game-battle-core-contracts.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-3n - game core fade / identity / catalog 逐文件治理](../archive/done/CODE-QUALITY-3n-game-core-fade-identity-catalog.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-3o - game core mode/history/poison/search 逐文件治理](../archive/done/CODE-QUALITY-3o-game-core-mode-history-poison-search.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-3p - event player/equipment/poison opcode 逐文件治理](../archive/done/CODE-QUALITY-3p-event-opcode-player.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-3q - game scene-system 移动/碰撞/触发逐文件治理](../archive/done/CODE-QUALITY-3q-game-scene-system.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-3r - game event-system 事件解释器/脚本生命周期逐文件治理](../archive/done/CODE-QUALITY-3r-game-event-system.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-3s - game battle-system 战斗生命周期/phase 路由逐文件治理](../archive/done/CODE-QUALITY-3s-game-battle-system.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-3t - game battle-opcodes 战斗脚本解释器逐文件治理](../archive/done/CODE-QUALITY-3t-game-battle-opcodes.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-3u - game battle-state/runtime-context/positions 逐文件治理](../archive/done/CODE-QUALITY-3u-game-battle-state-runtime.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-3v - game battle actions attack/attack-mate/defend/flee 逐文件治理](../archive/done/CODE-QUALITY-3v-game-battle-actions-basic.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-3w - game battle settlement/finalization 逐文件治理](../archive/done/CODE-QUALITY-3w-game-battle-settlement-finalization.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-3x - game battle progression / hidden experience 逐文件治理](../archive/done/CODE-QUALITY-3x-game-battle-progression.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-3y — game analytics consent 窄批](../archive/done/CODE-QUALITY-3y-game-analytics-consent.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-3z — game Google Analytics page-view 窄批](../archive/done/CODE-QUALITY-3z-game-google-analytics.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-40 — game analytics 安装器窄批](../archive/done/CODE-QUALITY-40-game-analytics-install.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-41 — game analytics consent UI 窄批](../archive/done/CODE-QUALITY-41-game-analytics-consent-ui.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-42 — game dialog box 窄批](../archive/done/CODE-QUALITY-42-game-dialog-box.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-43 — game draw sprite 窄批](../archive/done/CODE-QUALITY-43-game-draw-sprite.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-44 — game font / text primitive 窄批](../archive/done/CODE-QUALITY-44-game-font.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-45 — game follower render 窄批](../archive/done/CODE-QUALITY-45-game-follower-render.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-46 — game draw confirm menu 窄批](../archive/done/CODE-QUALITY-46-game-draw-confirm.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-47 — game draw box 窄批](../archive/done/CODE-QUALITY-47-game-draw-box.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-48 — game draw equip 窄批](../archive/done/CODE-QUALITY-48-game-draw-equip.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-49 — game draw inventory live-zero 行为冲突](../archive/done/CODE-QUALITY-49-game-draw-inventory.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-50 — game draw magic 窄批](../archive/done/CODE-QUALITY-50-game-draw-magic.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-51 — game draw opening menu wave member](../archive/done/CODE-QUALITY-51-game-draw-opening-menu.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-52 — game draw shop wave member](../archive/done/CODE-QUALITY-52-game-draw-shop-wave-member.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-54 — game draw tilemap narrow batch](../archive/done/CODE-QUALITY-54-game-draw-tilemap.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-55 — game draw menu wave member](../archive/done/CODE-QUALITY-55-game-draw-menu-wave-member.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-56 — game minimap thumbnail lifecycle](../archive/done/CODE-QUALITY-56-game-minimap-thumbnail-lifecycle.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-58 — game tools panel audit](../archive/done/CODE-QUALITY-58-game-tools-panel-audit.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-59 — game save import version boundary](../archive/done/CODE-QUALITY-59-game-save-import-version-boundary.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-60 — game quick-save lifecycle](../archive/done/CODE-QUALITY-60-game-quick-save-lifecycle.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-61 — game speedrun store boundary](../archive/done/CODE-QUALITY-61-game-speedrun-store-boundary.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-62 — game speedrun timer boundary](../archive/done/CODE-QUALITY-62-game-speedrun-timer-boundary.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-63 — game speedrun snapshot boundary](../archive/done/CODE-QUALITY-63-game-speedrun-snapshot-boundary.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-64 — game speedrun detectors boundary](../archive/done/CODE-QUALITY-64-game-speedrun-detectors-boundary.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-65 — game speedrun index orchestration](../archive/done/CODE-QUALITY-65-game-speedrun-index-orchestration.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-66 — game speedrun overlay boundary](../archive/done/CODE-QUALITY-66-game-speedrun-overlay-boundary.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-67 — game speedrun checkpoint boundary tests](../archive/done/CODE-QUALITY-67-game-speedrun-checkpoint-boundary-tests.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-68 — game speedrun countdown test contracts](../archive/done/CODE-QUALITY-68-game-speedrun-countdown-tests.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-69 — game speedrun time format test contracts](../archive/done/CODE-QUALITY-69-game-speedrun-time-format-tests.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-6a - 逐文件账本唯一性与清单对账门](../archive/done/CODE-QUALITY-6a-ledger-integrity.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-70 — game audio volume boundary](../archive/done/CODE-QUALITY-70-game-audio-volume-boundary.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-71 — game fetch retry abort boundary](../archive/done/CODE-QUALITY-71-game-fetch-retry-abort-boundary.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-72 — game boot loading lifecycle](../archive/done/CODE-QUALITY-72-game-boot-loading-lifecycle.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-73 — game input lifecycle](../archive/done/CODE-QUALITY-73-game-input-lifecycle.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-74 — game audio manager contract](../archive/done/CODE-QUALITY-74-game-audio-manager-contract.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-75 — game audio MIDI async track race](../archive/done/CODE-QUALITY-75-game-audio-midi-race.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-76 — game main loop contract](../archive/done/CODE-QUALITY-76-game-main-loop-contract.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-77 — game RNG player contract](../archive/done/CODE-QUALITY-77-game-rng-player-contract.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-78 — game AVI player contract](../archive/done/CODE-QUALITY-78-game-avi-player-contract.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-82 — DATA.MKF 独立诊断脚本](../archive/done/CODE-QUALITY-82-data-mkf-diagnostic.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-83 — game menu mode / stack contract](../archive/done/CODE-QUALITY-83-game-menu-stack.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-84 — game inventory menu state / target contract](../archive/done/CODE-QUALITY-84-game-inventory-menu-contract.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-85 — game shop menu state / transaction contract](../archive/done/CODE-QUALITY-85-game-shop-menu-contract.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-86 — game equip menu state / role swap contract](../archive/done/CODE-QUALITY-86-game-equip-menu-contract.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-87 — game in-game/system menu state contract](../archive/done/CODE-QUALITY-87-game-ingame-menu-contract.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-88 — game magic-select state / catalog contract](../archive/done/CODE-QUALITY-88-game-magic-select-contract.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-89 — game in-game-magic state / execution boundary](../archive/done/CODE-QUALITY-89-game-in-game-magic-contract.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-91 - game inventory-action menu contract](../archive/done/CODE-QUALITY-91-game-inventory-action-contract.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-92 — protected fast 命令误标纠正](../archive/done/CODE-QUALITY-92-protected-fast-command-correction.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-93 — game sell menu state contract](../archive/done/CODE-QUALITY-93-game-sell-menu-contract.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-96 — sell 测试精确退役保护账](../archive/done/CODE-QUALITY-96-sell-test-retirement-evidence.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CURSOR-WAVE-2-1 — 五包连续文档纠偏与纯边界回归](../archive/done/CURSOR-WAVE-2-1-docs-and-pure-regressions.md) | done | 完成证据、历史签字与交接见原卡。 |
| [D12-1 - 音频动态过渡与分层（议题 12 剩余①）](../archive/done/D12-1-audio-transition-layering.md) | done | 完成证据、历史签字与交接见原卡。 |
| [D13-1 - 调试工具首刀（议题 13）](../archive/done/D13-1-debug-tools-first-batch.md) | done | 完成证据、历史签字与交接见原卡。 |
| [D14-1 - 对话系统外观继承（版式/头像/光标/字体/自动播放）](../archive/done/D14-1-dialogue-appearance-inheritance.md) | done | 完成证据、历史签字与交接见原卡。 |
| [D14-2 - 演出意图协议 + CutsceneController（议题 5/12/14 剩余②）](../archive/done/D14-2-presentation-intent-protocol.md) | done | 完成证据、历史签字与交接见原卡。 |
| [D14-3 - 奖励/事件总线统一收尾（议题 14 剩余③）](../archive/done/D14-3-reward-event-bus.md) | done | 完成证据、历史签字与交接见原卡。 |
| [D15-1 - NPC 移动补全：动态碰撞 + 互相让路 + 转向动画（议题 15）](../archive/done/D15-1-npc-movement-dynamic-collision.md) | done | 完成证据、历史签字与交接见原卡。 |
| [D6-1 - 遮挡半透明（方案 A，议题 6）](../archive/done/D6-1-occlusion-semi-transparent.md) | done | 完成证据、历史签字与交接见原卡。 |
| [DOC-CURSOR-1 — 十二份现行文档的轻量核对](../archive/done/DOC-CURSOR-1-current-guide-check.md) | done | 完成证据、历史签字与交接见原卡。 |
| [DOC-CURSOR-2 — 十二组包说明、CLI与索引核对](../archive/done/DOC-CURSOR-2-package-tools-indexes.md) | done | 完成证据、历史签字与交接见原卡。 |
| [DOC-CURSOR-3 — 覆盖率说明与现行命令定点核对](../archive/done/DOC-CURSOR-3-coverage-guide-audit.md) | done | 完成证据、历史签字与交接见原卡。 |
| [DOC-CURSOR-4 — 场景入场指南当前 UI 事实核对](../archive/done/DOC-CURSOR-4-scene-entry-current-ui.md) | done | 完成证据、历史签字与交接见原卡。 |
| [DOC-CURSOR-5 — 包说明三文件确定错误窄修](../archive/done/DOC-CURSOR-5-confirmed-source-fixes.md) | done | 完成证据、历史签字与交接见原卡。 |
| [DOC-CURSOR-6 — 第二阶段作者指南八组只读事实核对](../archive/done/DOC-CURSOR-6-author-guide-fact-batch.md) | done | 完成证据、历史签字与交接见原卡。 |
| [DOC-GOV-1 - 文档审计整改与自动检查](../archive/done/DOC-GOV-1-documentation-cleanup.md) | done | 完成证据、历史签字与交接见原卡。 |
| [DOC-GUIDE-REVISION-1 — 现行指南五文件窄修订准入](../archive/done/DOC-GUIDE-REVISION-1-current-entrypoints.md) | done | 完成证据、历史签字与交接见原卡。 |
| [DOC-IA-2 - 全仓文档信息架构整理](../archive/done/DOC-IA-2-repository-documentation-structure.md) | done | 完成证据、历史签字与交接见原卡。 |
| [DOC-TESTING-ARCH-1 — 测试文档分级索引与生命周期治理](../archive/done/DOC-TESTING-ARCH-1-testing-document-system.md) | done | 完成证据、历史签字与交接见原卡。 |
| [E18-1 - 编辑器角色战斗字段（coveredBy / casualty / cooperativeMagic）](../archive/done/E18-1-editor-actor-battle-fields.md) | done | 完成证据、历史签字与交接见原卡。 |
| [E2 - 巡逻模板(轻量卡)](../archive/done/E2-patrol-templates.md) | done | 完成证据、历史签字与交接见原卡。 |
| [E2E-001-CLOSE-1 — 开场完整对白与演出角色验证](../archive/done/E2E-001-CLOSE-1-dialogue-and-actors.md) | done | 完成证据、历史签字与交接见原卡。 |
| [E2E-002-1 — 正常出房路线、e56 演出与脚本编排审查](../archive/done/E2E-002-1-inn-route-and-trio.md) | done | 完成证据、历史签字与交接见原卡。 |
| [E2E-002-CHOREO-1 — 三苗人对白期间的显式接管](../archive/done/E2E-002-CHOREO-1-trio-dialogue-authority.md) | done | 完成证据、历史签字与交接见原卡。 |
| [E2E-002-DOOR-1 — 开门呈现的持久语义](../archive/done/E2E-002-DOOR-1-persistent-open-presentation.md) | done | 完成证据、历史签字与交接见原卡。 |
| [E2E-002-FEEDBACK-1 - 主角遮挡反馈与连续方向输入](../archive/done/E2E-002-FEEDBACK-1-player-occlusion-and-held-input.md) | done | 完成证据、历史签字与交接见原卡。 |
| [E2E-002-SAVE-1 — 已完成 auto 的保存安全点](../archive/done/E2E-002-SAVE-1-completed-auto-safe-point.md) | done | 完成证据、历史签字与交接见原卡。 |
| [E2E-003-1 - 下楼、道士交谈与厨房交代](../archive/done/E2E-003-1-inn-stairs-and-kitchen.md) | done | 完成证据、历史签字与交接见原卡。 |
| [E2E-004-1 - 端菜与使用桂花酒赠道士](../archive/done/E2E-004-1-meal-and-beggar-wine.md) | done | 完成证据、历史签字与交接见原卡。 |
| [E2E-004-2 - 连续剧情演示与呈现时钟修正](../archive/done/E2E-004-2-continuous-story-and-presentation-clock.md) | done | 完成证据、历史签字与交接见原卡。 |
| [E2E-1 - 空白工程可玩性:烟测缝隙全清](../archive/done/E2E-1-blank-project-playable.md) | done | 完成证据、历史签字与交接见原卡。 |
| [E2E-CAPTURE-1 — 001–004本地录制工具与节省空间验证](../archive/done/E2E-CAPTURE-1-local-001-004-media.md) | done | 完成证据、历史签字与交接见原卡。 |
| [E2E-CONTINUOUS-001-006 — 双轨连续主线演示与演出差异治理](../archive/done/E2E-CONTINUOUS-001-006.md) | done | 完成证据、历史签字与交接见原卡。 |
| [E2E-SCRIPT-NAMES-1 - 随剧情核验命名方案与步骤](../archive/done/E2E-SCRIPT-NAMES-1-plot-scheme-and-step-labels.md) | done | 完成证据、历史签字与交接见原卡。 |
| [E6-1 - 实体位置控制权运行态检视与调试面板重开](../archive/done/E6-1-runtime-authority-inspector.md) | done | 完成证据、历史签字与交接见原卡。 |
| [E9 - 商店/当铺(openShop 全链:UI + 数据 + 结算)](../archive/done/E9-shop-pawnshop.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ED-1 - 编辑器一级模块与创作闭环审查](../archive/done/ED-1-editor-authoring-closure-audit.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ED-2 - 编辑器八个一级模块与稳定深链](../archive/done/ED-2-editor-primary-modules.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ED-3 - 统一工程引用边与安全删除地基](../archive/done/ED-3-project-reference-index.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ED-4A - 实体类型边界与精灵/触发区创建闭环](../archive/done/ED-4A-entity-kind-role-boundary.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ED-5I - 物品工作台 CRUD、图标、用途与引用闭环](../archive/done/ED-5I-item-workbench.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ED-5J - 物品私有脚本新建入口（use 能力卡）](../archive/done/ED-5J-item-private-script-create.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ED-ACTION-GROUP-ADOPTION-1 - 同项动作组采用第一批（战斗 / 毒回合；项目设置 / 入口点）](../archive/done/ED-ACTION-GROUP-ADOPTION-1-editor-action-group-adoption-batch-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ED-ACTION-GROUP-ADOPTION-3 - 地图与组合库图层动作组及窄栏合同](../archive/done/ED-ACTION-GROUP-ADOPTION-3-layer-stack-actions.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ED-ACTION-GROUP-SPEC-1 - DsActionGroup 公共规范与当前采用闭合](../archive/done/ED-ACTION-GROUP-SPEC-1-editor-action-group-contract.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ED-ADD-PICKER-DIALOG-1 - 编辑器候选对象添加弹窗统一](../archive/done/ED-ADD-PICKER-DIALOG-1-editor-collection-add-picker-dialog.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ED-AMBIENCE-WORKBENCH-1 - 氛围滤镜工作台与真实场景预览](../archive/done/ED-AMBIENCE-WORKBENCH-1-ambience-filter-workbench.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ED-AUDIO-WORKBENCH-1 - 音乐 / 音效统一资源工作台与音频时间轴](../archive/done/ED-AUDIO-WORKBENCH-1-audio-resource-workbench.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ED-AUDIT-2 - 编辑器全页面视觉、闭环与代码质量审计](../archive/done/ED-AUDIT-2-editor-systematic-audit.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ED-BATTLE-UI-1 - 战斗数据工作台族与共享对象 Hero](../archive/done/ED-BATTLE-UI-1-skill-workbench-redesign.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ED-CATALOG-CONTROLS-1 - 编辑器全局目录筛选区统一](../archive/done/ED-CATALOG-CONTROLS-1-global-catalog-controls.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ED-CATALOG-ROW-IA-1 - 编辑器对象目录行信息层级收口](../archive/done/ED-CATALOG-ROW-IA-1-editor-catalog-row-information-hierarchy.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ED-DIAGNOSTIC-UI-1 - 属性面板问题与诊断呈现统一](../archive/done/ED-DIAGNOSTIC-UI-1-inspector-diagnostic-presentation.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ED-DS-1 - 编辑器设计系统与交互规范](../archive/done/ED-DS-1-editor-design-system-spec.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ED-DS-2 - 编辑器设计系统代码基础与 Design Lab](../archive/done/ED-DS-2-editor-design-system-foundation.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ED-DS-3 编辑器设计系统全量采用与防回流门禁](../archive/done/ED-DS-3-editor-design-system-adoption-gate.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ED-ENEMY-1 - 敌人、敌队预制与结算/偷取编辑闭环](../archive/done/ED-ENEMY-1-enemy-team-reward-authoring-closure.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ED-ENEMY-DEFEATED-EVENT-1 - 敌人击败后结果可读化与安全编辑边界](../archive/done/ED-ENEMY-DEFEATED-EVENT-1-enemy-defeated-event-readability.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ED-ENTITY-INSPECTOR-IA-1 - 场景实体 Inspector、状态指令与删除入口收口](../archive/done/ED-ENTITY-INSPECTOR-IA-1-scene-entity-inspector-command-unification.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ED-FIELD-COMMIT-1 - 编辑器字段草稿、提交与撤销边界统一](../archive/done/ED-FIELD-COMMIT-1-editor-field-draft-commit-boundary.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ED-FIELD-LABEL-TRACK-WIDE-1 - 编辑器整组宽标签轨合同](../archive/done/ED-FIELD-LABEL-TRACK-WIDE-1-editor-wide-field-label-track.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ED-FIELD-LAYOUT-1 - 编辑器字段标签列与响应式布局合同](../archive/done/ED-FIELD-LAYOUT-1-editor-field-label-layout-contract.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ED-FLOATING-LAYER-ADOPTION-1 - 编辑器浮层真实采用与防假绿门禁](../archive/done/ED-FLOATING-LAYER-ADOPTION-1-editor-floating-layer-real-adoption.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ED-FRAME-TIMELINE-UX-RESTORE-1 - 帧动画原始卡片拖拽形态恢复](../archive/done/ED-FRAME-TIMELINE-UX-RESTORE-1-original-card-drag.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ED-INPUT-PERF-1 - 编辑器输入提交与全局派生状态性能收口](../archive/done/ED-INPUT-PERF-1-editor-input-and-derived-state-latency.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ED-INSPECTOR-TABS-1 - 属性面板共享 Tab 全局统一](../archive/done/ED-INSPECTOR-TABS-1-global-inspector-tabs.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ED-ITEM-ALCHEMY-SURFACE-1 - 炼蛊皿与紫金葫芦双炼化工作台](../archive/done/ED-ITEM-ALCHEMY-SURFACE-1-two-item-refining-workbenches.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ED-MAP-MULTI-TILESET-1 - 地图多瓦片集作者模型](../archive/done/ED-MAP-MULTI-TILESET-1-multi-tileset-map-authoring.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ED-MAP-PALETTE-CONTROLS-1 - 地图组合 Palette 控件统一](../archive/done/ED-MAP-PALETTE-CONTROLS-1-map-stamp-palette-controls.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ED-MEDIA-ASSET-ACTIONS-1 - 媒体资源对象操作与生命周期统一](../archive/done/ED-MEDIA-ASSET-ACTIONS-1-media-resource-lifecycle.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ED-NUMBER-FIELD-1 - 编辑器数字控件与响应式数值字段密度合同](../archive/done/ED-NUMBER-FIELD-1-editor-number-control-and-responsive-density.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ED-PAL-WORKSPACE-MODES-1 - PAL 开发基线、评审沙盒与种子晋升边界](../archive/done/ED-PAL-WORKSPACE-MODES-1-pal-development-sandbox-seed-lifecycle.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ED-PROJECT-STARTUP-IA-1 - 入口与开局 / 全局资源与启动工作台收口](../archive/done/ED-PROJECT-STARTUP-IA-1-project-entry-startup-workbench.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ED-REFERENCE-UI-1 - 属性面板引用呈现全局统一](../archive/done/ED-REFERENCE-UI-1-inspector-reference-presentation.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ED-REORDER-DRAG-1 - 编辑器有序集合拖拽手柄统一](../archive/done/ED-REORDER-DRAG-1-editor-sortable-collection-drag-handles.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ED-REORDER-SURFACE-1 - 编辑器排序项可见边界与列表表面合同](../archive/done/ED-REORDER-SURFACE-1-editor-reorder-item-surface-contract.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ED-SCENE-LIFECYCLE-1 - 场景生命周期闭环](../archive/done/ED-SCENE-LIFECYCLE-1-scene-crud-and-safe-delete.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ED-SCENE-UX-1 - 场景画布直接操作与取消选择](../archive/done/ED-SCENE-UX-1-scene-canvas-direct-manipulation.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ED-SHARED-SCRIPT-UI-1 - 可复用脚本工作台与通用脚本控件收敛](../archive/done/ED-SHARED-SCRIPT-UI-1-shared-script-workbench.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ED-SHOP-LIFECYCLE-1 - 商店生命周期闭环](../archive/done/ED-SHOP-LIFECYCLE-1-shop-crud-and-safe-delete.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ED-SPRITE-ACTION-MODAL-1 - 大世界精灵预制动作中心弹窗编辑器](../archive/done/ED-SPRITE-ACTION-MODAL-1-center-dialog-editor.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ED-STAMP-EDITOR-1 - 组合模板内容编辑闭环](../archive/done/ED-STAMP-EDITOR-1-stamp-template-content-editor.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ED-STAMP-MAP-MODEL-1 - 组合/地图共享等距内容模型与相对高度](../archive/done/ED-STAMP-MAP-MODEL-1-shared-isometric-content-relative-height.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ED-TEXT-OVERFLOW-1 - 编辑器文本截断与完整值披露合同](../archive/done/ED-TEXT-OVERFLOW-1-editor-text-overflow-and-reveal-contract.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ED-WORKSPACE-ADOPTION-DEBT-1 - 编辑器旧工作区滚动壳真实采用清零](../archive/done/ED-WORKSPACE-ADOPTION-DEBT-1-editor-workspace-owner-adoption.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ED-WORLD-VARIABLES-1 - 世界变量定义表与作者工作台](../archive/done/ED-WORLD-VARIABLES-1-world-variable-workbench.md) | done | 完成证据、历史签字与交接见原卡。 |
| [EDITOR-AUTO-LOCATOR-1 — 精灵引用跳转到实际自动方案](../archive/done/EDITOR-AUTO-LOCATOR-1-current-script-target.md) | done | 完成证据、历史签字与交接见原卡。 |
| [EDITOR-CONDITION-INPARTY-1 — 队伍成员条件选择角色](../archive/done/EDITOR-CONDITION-INPARTY-1-actor-picker.md) | done | 完成证据、历史签字与交接见原卡。 |
| [EDITOR-ENTITY-NAMES-1 - 实体名称与稳定身份分离](../archive/done/EDITOR-ENTITY-NAMES-1-readable-scene-entities.md) | done | 完成证据、历史签字与交接见原卡。 |
| [EDITOR-HISTORY-ORDER-1 - 全局撤销顺序与成对操作完整性](../archive/done/EDITOR-HISTORY-ORDER-1-global-undo-transactions.md) | done | 完成证据、历史签字与交接见原卡。 |
| [EDITOR-ITEM-AUTHORING-1 - 物品作者记录与脚本引用身份](../archive/done/EDITOR-ITEM-AUTHORING-1-item-script-identity.md) | done | 完成证据、历史签字与交接见原卡。 |
| [EDITOR-LEAVE-GUARD-1 - 未保存修改的离开保护](../archive/done/EDITOR-LEAVE-GUARD-1-unsaved-project-changes.md) | done | 完成证据、历史签字与交接见原卡。 |
| [EDITOR-MAP-SELECTION-NOTICE-1 — Esc 清选后的状态通知语义](../archive/done/EDITOR-MAP-SELECTION-NOTICE-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [EDITOR-PREVIEW-STEP-1 — canonical 预览单步的无可见阶段门](../archive/done/EDITOR-PREVIEW-STEP-1-command-gates.md) | done | 完成证据、历史签字与交接见原卡。 |
| [EDITOR-SAVE-CONFLICT-1 - 编辑器旧快照保存冲突保护](../archive/done/EDITOR-SAVE-CONFLICT-1-stale-author-snapshot.md) | done | 完成证据、历史签字与交接见原卡。 |
| [EDITOR-SAVE-RECOVERY-1 - 编辑器保存中断恢复](../archive/done/EDITOR-SAVE-RECOVERY-1-interrupted-author-save.md) | done | 完成证据、历史签字与交接见原卡。 |
| [EDITOR-SCENE-FACING-1 — 切场景指令无法清除显式朝向](../archive/done/EDITOR-SCENE-FACING-1-clear-override.md) | done | 完成证据、历史签字与交接见原卡。 |
| [EDITOR-SCENE-REF-GUARD-1 - 场景删除前的引用保护补齐](../archive/done/EDITOR-SCENE-REF-GUARD-1-scene-deletion-reference-closure.md) | done | 完成证据、历史签字与交接见原卡。 |
| [EDITOR-SCRIPT-CARD-UI-1 — 脚本步骤卡与继续按钮](../archive/done/EDITOR-SCRIPT-CARD-UI-1-step-selection.md) | done | 完成证据、历史签字与交接见原卡。 |
| [EDITOR-SCRIPT-PREVIEW-1 — 指令重点摘要、选中步骤播放与地图轨迹](../archive/done/EDITOR-SCRIPT-PREVIEW-1-readable-commands-and-routes.md) | done | 完成证据、历史签字与交接见原卡。 |
| [EDITOR-SKILL-TRIAL-1 - 共享战斗模拟器首批与独立试打](../archive/done/EDITOR-SKILL-TRIAL-1-isolated-battle.md) | done | 完成证据、历史签字与交接见原卡。 |
| [EDITOR-SPRITE-DEEP-PREVIEW-1 — 深链自动脚本预览伪报帧 #0](../archive/done/EDITOR-SPRITE-DEEP-PREVIEW-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [EDITOR-SPRITE-PICK-1 - 精灵上传选图异步归属](../archive/done/EDITOR-SPRITE-PICK-1-latest-image-selection.md) | done | 完成证据、历史签字与交接见原卡。 |
| [GAME-RIX-MUSIC-1 - 第一阶段 MIDI / DOS FM 音源选择](../archive/done/GAME-RIX-MUSIC-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [GAME-RNG-SCENE-RESTORE-1 — 酒剑仙传功后动画末帧遮挡场景](../archive/done/GAME-RNG-SCENE-RESTORE-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [JS1 - 酒神一生九次限用与移除(持久化计数器)](../archive/done/JS1-jiu-shen-nine-use-limit.md) | done | 完成证据、历史签字与交接见原卡。 |
| [M3 - 迁移脚本去内联、按场景分片与体积门禁](../archive/done/M3-wander-arm-explosion.md) | done | 完成证据、历史签字与交接见原卡。 |
| [MG2 - 迁移器结构化三方合并与安全重导](../archive/done/MG2-incremental-migration-merge.md) | done | 完成证据、历史签字与交接见原卡。 |
| [MIG-PAL-ACTOR-FACE-1 - PAL 角色小头像缺席语义与迁移收口](../archive/done/MIG-PAL-ACTOR-FACE-1-pal-actor-face-absence.md) | done | 完成证据、历史签字与交接见原卡。 |
| [MIG-PAL-CRAFT-FAILURE-MESSAGE-1 - PAL 炼蛊失败原文迁移闭环](../archive/done/MIG-PAL-CRAFT-FAILURE-MESSAGE-1-pal-craft-failure-message.md) | done | 完成证据、历史签字与交接见原卡。 |
| [MIG-PAL-GOURD-FAILURE-MESSAGE-1 - PAL 紫金葫芦零灵葫值原文迁移闭环](../archive/done/MIG-PAL-GOURD-FAILURE-MESSAGE-1-pal-spirit-gourd-failure-message.md) | done | 完成证据、历史签字与交接见原卡。 |
| [MIG-PAL-INPARTY-ID-1 - PAL 四条队伍角色条件稳定 ID 修复](../archive/done/MIG-PAL-INPARTY-ID-1-pal-actor-condition-ids.md) | done | 完成证据、历史签字与交接见原卡。 |
| [MIG-PAL-ITEM-SCHEME-LABEL-1 PAL 物品剧情方案作者命名收口](../archive/done/MIG-PAL-ITEM-SCHEME-LABEL-1-pal-item-scheme-author-labels.md) | done | 完成证据、历史签字与交接见原卡。 |
| [MIG-PAL-MAP-NAME-1 - PAL 一阶段考据地图名迁入二阶段](../archive/done/MIG-PAL-MAP-NAME-1-phase1-map-name-adoption.md) | done | 完成证据、历史签字与交接见原卡。 |
| [MIG-PAL-ROLE-SPRITE-ALIAS-CLOSURE-1 PAL 角色大世界精灵语义别名全量闭包](../archive/done/MIG-PAL-ROLE-SPRITE-ALIAS-CLOSURE-1-pal-role-world-sprite-alias-closure.md) | done | 完成证据、历史签字与交接见原卡。 |
| [MIG-PAL-STORE0-SHOP-BOUNDARY-1 - PAL Store[0] 奖励表与商店边界收口](../archive/done/MIG-PAL-STORE0-SHOP-BOUNDARY-1-pal-store-zero-resource-pool.md) | done | 完成证据、历史签字与交接见原卡。 |
| [MIG-PAL-WORLD-SPRITE-ALIAS-1 PAL 大世界角色精灵语义别名收口](../archive/done/MIG-PAL-WORLD-SPRITE-ALIAS-1-pal-world-sprite-semantic-alias.md) | done | 完成证据、历史签字与交接见原卡。 |
| [MIGRATION-WRITE-GUARD-1 - 迁移规划快照与二进制路径保护](../archive/done/MIGRATION-WRITE-GUARD-1-planned-snapshot-and-paths.md) | done | 完成证据、历史签字与交接见原卡。 |
| [N1-1 - 对话控制码退出内容与运行时](../archive/done/N1-1-dialogue-control-code-retirement.md) | done | 完成证据、历史签字与交接见原卡。 |
| [N3-1 - 结构化控制流、实体具名行为与内部脚本退役](../archive/done/N3-1-script-control-flow-modernization.md) | done | 完成证据、历史签字与交接见原卡。 |
| [N6 - 共享脚本/子程序创作闭环](../archive/done/N6-shared-script-authoring.md) | done | 完成证据、历史签字与交接见原卡。 |
| [OPENING-HANDOFF-1 — 开场视频结束不露出旧标题菜单](../archive/done/OPENING-HANDOFF-1-no-stale-title-frame.md) | done | 完成证据、历史签字与交接见原卡。 |
| [OPS-0001 - 建立三贤人系统协作工作流](../archive/done/OPS-0001-agent-workflow-bootstrap.md) | done | 完成证据、历史签字与交接见原卡。 |
| [OPS-CONTENT-DOC-REVIEW-1 - Lore / 三阶段 / Ops 内容深审](../archive/done/OPS-CONTENT-DOC-REVIEW-1-deep-reading.md) | done | 完成证据、历史签字与交接见原卡。 |
| [OPS-CURSOR-TEMP-CLEANUP-1 - Cursor 反控临时工作树去重清理](../archive/done/OPS-CURSOR-TEMP-CLEANUP-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [OPS-DOC-GOVERNANCE-1 - 协作文档深度治理与入口收口](../archive/done/OPS-DOC-GOVERNANCE-1-deep-layout.md) | done | 完成证据、历史签字与交接见原卡。 |
| [OPS-GA4 - 同意后启用独立 GA4 页面浏览](../archive/done/OPS-GA4-consent-pageviews.md) | done | 完成证据、历史签字与交接见原卡。 |
| [OPS-MAP-1 - 能力地图真值对账与选择器校准](../archive/done/OPS-MAP-1-capability-map-truth-reconciliation.md) | done | 完成证据、历史签字与交接见原卡。 |
| [OPS-MAP-2 - X3 通关/结局流转真值纠偏](../archive/done/OPS-MAP-2-x3-ending-truth-reconciliation.md) | done | 完成证据、历史签字与交接见原卡。 |
| [OPS-MAP-3 - 能力地图、议题池与看板当前真值对账](../archive/done/OPS-MAP-3-current-truth-reconciliation.md) | done | 完成证据、历史签字与交接见原卡。 |
| [OPS-RW1 - R13-3 后代班提交回归返工](../archive/done/OPS-RW1-delegated-regression-rework.md) | done | 完成证据、历史签字与交接见原卡。 |
| [OPS-TRUTH-1 - 三贤人前提真值门](../archive/done/OPS-TRUTH-1-premise-gate.md) | done | 完成证据、历史签字与交接见原卡。 |
| [OPS-TST-PERF-FRESH - release fresh hook/test 超时根因](../archive/done/OPS-TST-PERF-fresh-hook-timeout.md) | done | 完成证据、历史签字与交接见原卡。 |
| [OPS-TST-PERF-RW - release worker 墙钟优化](../archive/done/OPS-TST-PERF-release-wallclock.md) | done | 完成证据、历史签字与交接见原卡。 |
| [OPS-TST-PERF - 迁移测试 fixture 分层与冷启动性能债](../archive/done/OPS-TST-PERF-test-fixture-stratification.md) | done | 完成证据、历史签字与交接见原卡。 |
| [PRE-005-DEBT-1 — 005前当前边角与验收欠账收口](../archive/done/PRE-005-DEBT-1-current-edge-closeout.md) | done | 完成证据、历史签字与交接见原卡。 |
| [Q1-CHECKPOINT-EXPORT-1 - 当前存档检查点导出接线](../archive/done/Q1-CHECKPOINT-EXPORT-1-current-save-hook.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-OPQ-RETIREMENT-1 - 历史测试退役保护账窄维护](../archive/done/QUALITY-OPQ-RETIREMENT-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-TEST-INPUTS-1 — 两处旧测试输入的确定性与CI可重建性](../archive/done/QUALITY-TEST-INPUTS-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-ZERO-1 — 全仓静态诊断清零与硬门收紧](../archive/done/QUALITY-ZERO-1-static-diagnostics.md) | done | 完成证据、历史签字与交接见原卡。 |
| [R13-CANARY - R13-Z 闭包批次 canary 父账重建漂移（6A 冷 canary 恢复绿）](../archive/done/R13-CANARY-canary-parent-ledger-drift.md) | done | 完成证据、历史签字与交接见原卡。 |
| [R2 - 事件脚本单一模型与 unmigrated 退役](../archive/done/R2-script-single-model.md) | done | 完成证据、历史签字与交接见原卡。 |
| [REFORGE-BATTLE-EQUIP-1 — 装备常驻状态与临时状态分层](../archive/done/REFORGE-BATTLE-EQUIP-1-permanent-granted-status.md) | done | 完成证据、历史签字与交接见原卡。 |
| [SAVE-AUTO-CHECKPOINT-1 — 后台自动脚本不阻塞保存](../archive/done/SAVE-AUTO-CHECKPOINT-1-background-script-snapshots.md) | done | 完成证据、历史签字与交接见原卡。 |
| [SAVE-BARRIER-LINEAGE-1 - 保存与嵌套脚本活动互等修复](../archive/done/SAVE-BARRIER-LINEAGE-1-nested-script-save.md) | done | 完成证据、历史签字与交接见原卡。 |
| [SAVE-ISOLATION-1 - 工程与工作区存档隔离](../archive/done/SAVE-ISOLATION-1-project-workspace-save-scope.md) | done | 完成证据、历史签字与交接见原卡。 |
| [SAVE-PREFLIGHT-1 - 当前存档预检与恢复失败隔离](../archive/done/SAVE-PREFLIGHT-1-current-save-restore-preflight.md) | done | 完成证据、历史签字与交接见原卡。 |
| [SCRIPT-COMPLETE-1 — 脚本完成语义与空结束步骤清理](../archive/done/SCRIPT-COMPLETE-1-explicit-flow-completion.md) | done | 完成证据、历史签字与交接见原卡。 |
| [SCRIPT-GOV-1 剧本共性问题族治理](../archive/done/SCRIPT-GOV-1-script-family-governance.md) | done | 完成证据、历史签字与交接见原卡。 |
| [SCRIPT-GOV-2 统一作者步骤模型](../archive/done/SCRIPT-GOV-2-unified-author-steps.md) | done | 完成证据、历史签字与交接见原卡。 |
| [SCRIPT-GOV-3 剩余问题族治理与开场回归](../archive/done/SCRIPT-GOV-3-residual-families-and-regression.md) | done | 完成证据、历史签字与交接见原卡。 |
| [SCRIPT-STEPS-1 — 首次对话与复读回归普通步骤](../archive/done/SCRIPT-STEPS-1-redundant-machine-cleanup.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-BATTLE-WORKFLOWS-1 - 战斗会话完整流程补测](../archive/done/TEST-BATTLE-WORKFLOWS-1-session-flows.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-CODEX-COMMAND-FORMS-1 — 当前命令弹层参数与输入保真](../archive/done/TEST-CODEX-COMMAND-FORMS-1-current-dialogs.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-CODEX-CONTENT-RESOURCES-1 — 五组资源索引与引用边界](../archive/done/TEST-CODEX-CONTENT-RESOURCES-1-indices-and-references.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-CODEX-DEBUG-TOOLS-1 — 调试面板公开动作六组](../archive/done/TEST-CODEX-DEBUG-TOOLS-1-public-actions.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-CODEX-ENEMY-HOOKS-1 — 当前敌人钩子翻译六组边界](../archive/done/TEST-CODEX-ENEMY-HOOKS-1-current-translation.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-CODEX-FRAME-EDITOR-1 — 当前帧动画编辑五组工作流](../archive/done/TEST-CODEX-FRAME-EDITOR-1-current-workflows.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-CODEX-MIGRATE-ASSEMBLY-1 — 当前迁移汇总六组回归](../archive/done/TEST-CODEX-MIGRATE-ASSEMBLY-1-current-aggregation.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-CODEX-MIGRATE-PURE-1 — 六组自包含转换边界](../archive/done/TEST-CODEX-MIGRATE-PURE-1-self-contained-translators.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-CODEX-MIGRATE-SCENES-1 — 当前场景迁移六组回归](../archive/done/TEST-CODEX-MIGRATE-SCENES-1-current-scenes.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-CODEX-PAL-ASSETS-1 — 自包含资源加载与所有权八组回归](../archive/done/TEST-CODEX-PAL-ASSETS-1-loader-and-ownership.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-CODEX-PLAYBACK-1 — 当前脚本预览控制与隔离态](../archive/done/TEST-CODEX-PLAYBACK-1-canonical-controls.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-CODEX-TRANSLATE-EVENTS-1 — 当前脚本翻译六组边界](../archive/done/TEST-CODEX-TRANSLATE-EVENTS-1-current-boundaries.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-CONTENT-CONTRACTS-1 - 内容数据校验与引用边界补测](../archive/done/TEST-CONTENT-CONTRACTS-1-content-validation-boundaries.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-CONTENT-RESIDUAL-1 - 内容合同已登记残项补测（队列 TB-01）](../archive/done/TEST-CONTENT-RESIDUAL-1-registered-gaps.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-COVERAGE-DETERMINISM-1 - 编辑器覆盖率计数确定性](../archive/done/TEST-COVERAGE-DETERMINISM-1-editor-ratchet.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-COVERAGE-PLUS5-1 — 全仓分支覆盖率连续提升五个百分点](../archive/done/TEST-COVERAGE-PLUS5-1-continuous-batches.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-COVERAGE-TRUTH-1 - 类初始化覆盖率合并真值修复](../archive/done/TEST-COVERAGE-TRUTH-1-class-initializers.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-COVERAGE85-GLM-EDITOR-1 — editor workflow branch-contract closure](../archive/done/TEST-COVERAGE85-GLM-EDITOR-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-COVERAGE85-GLM-GAME-1 — game runtime branch-contract closure](../archive/done/TEST-COVERAGE85-GLM-GAME-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-COVERAGE85-GLM-REFORGE-1 — Reforge runtime branch-contract closure](../archive/done/TEST-COVERAGE85-GLM-REFORGE-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-COVERAGE85-KIMI-EXTRACT-MIGRATE-1 — extract/migrate pipeline branch-contract closure](../archive/done/TEST-COVERAGE85-KIMI-EXTRACT-MIGRATE-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-CURSOR-ASSET-UI-LARGE-1 — 已交付测试有限收口](../archive/done/TEST-CURSOR-ASSET-UI-LARGE-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-CURSOR-COMMAND-BOUNDARIES-3 — 八组编辑命令行为残项](../archive/done/TEST-CURSOR-COMMAND-BOUNDARIES-3-editor-residuals.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-CURSOR-CONTENT-PURE-WAVE-2 — 内容模型十六模块纯逻辑回归](../archive/done/TEST-CURSOR-CONTENT-PURE-WAVE-2-sixteen-modules.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-CURSOR-MAP-LOGIC-2 — 地图与组合块纯逻辑六组补测](../archive/done/TEST-CURSOR-MAP-LOGIC-2-selection-stamps.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-CURSOR-PURE-WAVE-1 — 三包十二模块纯逻辑回归](../archive/done/TEST-CURSOR-PURE-WAVE-1-twelve-modules.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-CURSOR-SCRIPT-PREVIEW-MEDIUM-1 — 已交付测试有限收口](../archive/done/TEST-CURSOR-SCRIPT-PREVIEW-MEDIUM-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-CURSOR-TOOLS-1 — 八组工具纯函数候选回归](../archive/done/TEST-CURSOR-TOOLS-1-pure-regressions.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-EDITOR-ALCHEMY-BOUNDARIES-1 — 炼蛊与灵葫机制编辑边界](../archive/done/TEST-EDITOR-ALCHEMY-BOUNDARIES-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-EDITOR-AUTHOR-COMMAND-FORM-CONTRACTS-1 — 当前作者命令表单引用与草稿合同](../archive/done/TEST-EDITOR-AUTHOR-COMMAND-FORM-CONTRACTS-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-EDITOR-IMPORT-CODEC-1 - 导入、编码工作线程与视频元数据补测（队列 TB-03）](../archive/done/TEST-EDITOR-IMPORT-CODEC-1-workers-metadata.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-EDITOR-LOGIC-COVERAGE-1 - 编辑器命令与引用边界补测](../archive/done/TEST-EDITOR-LOGIC-COVERAGE-1-editor-command-boundaries.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-EDITOR-MAP-DATA-1 - 地图选区与组合模板数据补测（TB-06）](../archive/done/TEST-EDITOR-MAP-DATA-1-selection-stamps.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-EDITOR-SCRIPT-HELPERS-1 - 脚本与内容编辑辅助补测（TB-07）](../archive/done/TEST-EDITOR-SCRIPT-HELPERS-1-authoring-boundaries.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-EDITOR-SCRIPT-INTERACTION-1 — 当前脚本编辑器交互与草稿生命周期](../archive/done/TEST-EDITOR-SCRIPT-INTERACTION-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-ENV-STABILITY-1 - 检查环境隔离与宿主测试负载](../archive/done/TEST-ENV-STABILITY-1-cache-and-host-load.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-FOUNDATION-COVERAGE-1 - 四包基础边界正式测试补强](../archive/done/TEST-FOUNDATION-COVERAGE-1-core-boundaries.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-FROZEN-CLOSE-1 — GLM/Kimi/Grok/Cursor 已交付测试有限收口](../archive/done/TEST-FROZEN-CLOSE-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-GAME-HOST-BOUNDARIES-1 - 第一阶段宿主、隐私与计时补测（TB-09）](../archive/done/TEST-GAME-HOST-BOUNDARIES-1-privacy-timer.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-GAME-MEDIA-LIFECYCLE-1 — 视频与RNG异步收尾及资源所有权](../archive/done/TEST-GAME-MEDIA-LIFECYCLE-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-GAME-MENU-BOUNDARIES-1 - 第一阶段菜单导航与请求补测（TB-08）](../archive/done/TEST-GAME-MENU-BOUNDARIES-1-navigation-requests.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-GEMINI-PHASE1-STATS-1 — 一阶段有效属性与战斗状态只读投影候选回归](../archive/done/TEST-GEMINI-PHASE1-STATS-1-effective-readouts.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-GLM-CONTENT-GUARDS-2 — 六组校验叶边界补测](../archive/done/TEST-GLM-CONTENT-GUARDS-2-leaf-boundaries.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-GLM-CONTENT-GUARDS-3 — 八组同步脚本与记录守卫补测](../archive/done/TEST-GLM-CONTENT-GUARDS-3-script-and-records.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-GLM-EDITOR-ASSET-LIFECYCLE-1 — asset lifecycle and sprite action contracts](../archive/done/TEST-GLM-EDITOR-ASSET-LIFECYCLE-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-GLM-EDITOR-AUDIO-OWNERSHIP-1 — audio preview ownership contracts](../archive/done/TEST-GLM-EDITOR-AUDIO-OWNERSHIP-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-GLM-EDITOR-AUTHORING-PANELS-1 — authoring panel state contracts](../archive/done/TEST-GLM-EDITOR-AUTHORING-PANELS-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-GLM-EDITOR-BATTLE-REGISTRY-1 — battle sprite registry authoring contracts](../archive/done/TEST-GLM-EDITOR-BATTLE-REGISTRY-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-GLM-EDITOR-CONTROL-FORM-RESIDUAL-1 — ControlCommandForm 残余合同审计（音频选择/店铺身份/共享脚本 self）](../archive/done/TEST-GLM-EDITOR-CONTROL-FORM-RESIDUAL-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-GLM-EDITOR-DATA-BATTLE-AUTHORING-1 — data and battle authoring contracts](../archive/done/TEST-GLM-EDITOR-DATA-BATTLE-AUTHORING-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-GLM-EDITOR-ITEM-EFFECT-RESIDUAL-1 — Item use effect residual contracts](../archive/done/TEST-GLM-EDITOR-ITEM-EFFECT-RESIDUAL-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-GLM-EDITOR-PERSISTENCE-RECOVERY-1 — project persistence, recovery and history contracts](../archive/done/TEST-GLM-EDITOR-PERSISTENCE-RECOVERY-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-GLM-EDITOR-UI-WAVE-1 — 编辑器十二模块交互回归](../archive/done/TEST-GLM-EDITOR-UI-WAVE-1-twelve-surfaces.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-GLM-EVENT-WAVE-K-1 — 一阶段事件系统六组当前脚本合同补测](../archive/done/TEST-GLM-EVENT-WAVE-K-1-current-script-contracts.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-GLM-GAME-BATTLE-STATE-1 — battle action, AI and settlement contracts](../archive/done/TEST-GLM-GAME-BATTLE-STATE-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-GLM-GAME-DIALOGUE-PAGINATION-1 — dialogue pagination contracts](../archive/done/TEST-GLM-GAME-DIALOGUE-PAGINATION-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-GLM-GAME-EVENT-CONTRACTS-1 — event script semantic contracts](../archive/done/TEST-GLM-GAME-EVENT-CONTRACTS-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-GLM-GAME-EVENT-CONTROL-FLOW-1 — event interpreter control-flow contracts](../archive/done/TEST-GLM-GAME-EVENT-CONTROL-FLOW-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-GLM-GAME-EVENT-STATE-OPCODES-1 — event state and opcode business contracts](../archive/done/TEST-GLM-GAME-EVENT-STATE-OPCODES-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-GLM-GAME-MENU-SAVE-IO-1 — menu, input and save boundary contracts](../archive/done/TEST-GLM-GAME-MENU-SAVE-IO-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-GLM-GAME-PLAYER-OPCODE-RESIDUAL-1 — player opcode residual contracts](../archive/done/TEST-GLM-GAME-PLAYER-OPCODE-RESIDUAL-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-GLM-GAME-SHELL-BOOTSTRAP-1 — shell bootstrap and resource boundary audit](../archive/done/TEST-GLM-GAME-SHELL-BOOTSTRAP-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-GLM-ITEM-LOGIC-1 — 物品纯逻辑六组补测](../archive/done/TEST-GLM-ITEM-LOGIC-1-world-use-residuals.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-GLM-LARGE-WAVE-4 — 五批大型当前合同补测](../archive/done/TEST-GLM-LARGE-WAVE-4-five-large-batches.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-GLM-LEAF-WORKFLOWS-1 — 三十二组叶层与小界面补测](../archive/done/TEST-GLM-LEAF-WORKFLOWS-1-thirty-two-groups.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-GLM-MIGRATE-ASSET-SUPPLY-1 — asset supply, ownership and publication boundaries](../archive/done/TEST-GLM-MIGRATE-ASSET-SUPPLY-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-GLM-MIGRATE-PLAN-TRANSACTION-1 — migration plan, journal and publication boundary audit](../archive/done/TEST-GLM-MIGRATE-PLAN-TRANSACTION-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-GLM-NEW-F-1 — 编辑器主工作台与预览](../archive/done/TEST-GLM-NEW-F-1-editor-shell.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-GLM-NEW-G-1 — Reforge 战斗与场景宿主边界](../archive/done/TEST-GLM-NEW-G-1-reforge-host.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-GLM-NEW-H-1 — 一阶段战斗当前合同](../archive/done/TEST-GLM-NEW-H-1-game-battle.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-GLM-NEW-I-1 — 一阶段壳层、菜单与呈现](../archive/done/TEST-GLM-NEW-I-1-game-shell.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-GLM-NEW-J-1 — 迁移编排与发布前校验](../archive/done/TEST-GLM-NEW-J-1-migrate-orchestration.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-GLM-PALEXTRACT-EVENT-BOUNDARIES-1 — event codec and resource parser boundary audit](../archive/done/TEST-GLM-PALEXTRACT-EVENT-BOUNDARIES-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-GLM-PHASE1-LEAVES-3 — 第三对话一阶段菜单、呈现与工具六批补测](../archive/done/TEST-GLM-PHASE1-LEAVES-3-menus-presentation-tools.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-GLM-REFORGE-ASSET-RESOLVER-1 — asset resolver and cache lifecycle contracts](../archive/done/TEST-GLM-REFORGE-ASSET-RESOLVER-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-GLM-REFORGE-AUDIO-LIFECYCLE-1 — runtime audio lifecycle contracts](../archive/done/TEST-GLM-REFORGE-AUDIO-LIFECYCLE-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-GLM-REFORGE-BATTLE-CORE-SESSION-1 — battle core and session business contracts](../archive/done/TEST-GLM-REFORGE-BATTLE-CORE-SESSION-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-GLM-REFORGE-BATTLE-FLOW-1 — public battle flow contracts](../archive/done/TEST-GLM-REFORGE-BATTLE-FLOW-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-GLM-REFORGE-HOST-LIFECYCLE-1 — Reforge host lifecycle contract wave](../archive/done/TEST-GLM-REFORGE-HOST-LIFECYCLE-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-GLM-REFORGE-MAIN-HOST-BOUNDARIES-1 — main host orchestration boundary audit](../archive/done/TEST-GLM-REFORGE-MAIN-HOST-BOUNDARIES-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-GLM-REFORGE-MENU-BOX-RESIDUAL-1 — MenuBox 未证明公开绘制合同审计](../archive/done/TEST-GLM-REFORGE-MENU-BOX-RESIDUAL-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-GLM-REFORGE-MOTION-TRANSITION-1 — motion, scene transition and input lifecycle audit](../archive/done/TEST-GLM-REFORGE-MOTION-TRANSITION-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-GLM-REFORGE-RUNTIME-SESSION-1 — runtime input and frame-session contracts](../archive/done/TEST-GLM-REFORGE-RUNTIME-SESSION-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-GLM-REFORGE-WORLD-LIFECYCLE-1 — world entity and scene lifecycle contracts](../archive/done/TEST-GLM-REFORGE-WORLD-LIFECYCLE-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-GLM-RUNTIME-RESOURCE-2 — 第二对话运行时与资源七批补测](../archive/done/TEST-GLM-RUNTIME-RESOURCE-2-parallel-wave.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-GLM-STATE-COMMANDS-1 — 菜单与编辑命令十六组连续补测](../archive/done/TEST-GLM-STATE-COMMANDS-1-sixteen-leaf-modules.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-GLM-WAVE-L-1 — 地图、场景、精灵与印章创作大包](../archive/done/TEST-GLM-WAVE-L-1-editor-map-scene.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-GLM-WAVE-M-1 — 编辑器数据页、资源库和设计控件大包](../archive/done/TEST-GLM-WAVE-M-1-editor-data-assets.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-GLM-WAVE-N-1 — Reforge 非剧情运行时宿主与资源生命周期大包](../archive/done/TEST-GLM-WAVE-N-1-reforge-runtime-host.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-GLM-WAVE-O-1 — 供应/内容守卫冻结交付收口](../archive/done/TEST-GLM-WAVE-O-1-supply-validation-tenfold.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-GLM-WAVE-P-1 — Editor冻结交付收口](../archive/done/TEST-GLM-WAVE-P-1-editor-residual-tenfold.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-GLM-WAVE-Q-1 — runtime/解码冻结交付收口](../archive/done/TEST-GLM-WAVE-Q-1-runtime-residual-tenfold.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-GROK-BOOT-RESOURCES-MEDIUM-1 — 已交付测试有限收口](../archive/done/TEST-GROK-BOOT-RESOURCES-MEDIUM-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-GROK-PRESENT-1 — 一阶段菜单与索引渲染十组候选回归](../archive/done/TEST-GROK-PRESENT-1-phase1-menu-regressions.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-GROK-PRESENT-2 — 一阶段画面合成与战斗呈现候选回归](../archive/done/TEST-GROK-PRESENT-2-phase1-composition.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-GROK-RENDER-HOST-LARGE-1 — 已交付测试有限收口](../archive/done/TEST-GROK-RENDER-HOST-LARGE-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-KIMI-CURRENT-CONTINUATION-MEDIUM-1 — 已交付测试有限收口](../archive/done/TEST-KIMI-CURRENT-CONTINUATION-MEDIUM-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-KIMI-EDITOR-WORKFLOWS-1 — 编辑器十二组真实工作流补测](../archive/done/TEST-KIMI-EDITOR-WORKFLOWS-1-twelve-groups.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-KIMI-SCRIPT-LIFECYCLE-MEDIUM-2 — 已交付测试有限收口](../archive/done/TEST-KIMI-SCRIPT-LIFECYCLE-MEDIUM-2.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-MIGRATION-BOUNDARIES-1 - 当前迁移辅助与隔离文件系统补测（TB-10）](../archive/done/TEST-MIGRATION-BOUNDARIES-1-current-isolated-io.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-NONVISUAL-COVERAGE-2 - 六领域非视觉测试覆盖率第二波](../archive/done/TEST-NONVISUAL-COVERAGE-2-six-domain-boundaries.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-PAL-TABLES-COVERAGE-1 - 原版表格与文本自包含补测（TB-04）](../archive/done/TEST-PAL-TABLES-COVERAGE-1-self-contained-inputs.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-REFORGE-ASSET-IO-1 - 资源读取、缓存与音效准备补测（队列 TB-02）](../archive/done/TEST-REFORGE-ASSET-IO-1-read-cache-sfx.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-REFORGE-BATTLE-HOST-TEST-RELIABILITY-1 — 战斗宿主终局测试确定性与原子性](../archive/done/TEST-REFORGE-BATTLE-HOST-TEST-RELIABILITY-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-REFORGE-BATTLE-PREVIEW-BINDING-1 — 试打场景演出与canonical脚本接线](../archive/done/TEST-REFORGE-BATTLE-PREVIEW-BINDING-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-REFORGE-CURRENT-SAVE-TEST-PRECISION-1 — 当前存档校验测试精简与输入边界](../archive/done/TEST-REFORGE-CURRENT-SAVE-TEST-PRECISION-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-REFORGE-OPENING-IO-LIFECYCLE-1 — 标题读档IO与缩略图生命周期](../archive/done/TEST-REFORGE-OPENING-IO-LIFECYCLE-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-REFORGE-PROJECT-LOADING-BOUNDARIES-1 — 当前工程加载与跨表引用边界](../archive/done/TEST-REFORGE-PROJECT-LOADING-BOUNDARIES-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-REFORGE-RUNTIME-CONTRACTS-1 - 运行时基础功能五组非视觉补测](../archive/done/TEST-REFORGE-RUNTIME-CONTRACTS-1-runtime-boundaries.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-RESOURCE-TOOLS-COVERAGE-1 - RLE、事件与资源工具补测（TB-05）](../archive/done/TEST-RESOURCE-TOOLS-COVERAGE-1-rle-events-font.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-RUNTIME-SHELL-COVERAGE-1 - 真实启动与菜单宿主流程补测](../archive/done/TEST-RUNTIME-SHELL-COVERAGE-1-boot-menu-flows.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-RUNTIME-SHELL-COVERAGE-2 — 真实宿主战斗、物品与脚本二批](../archive/done/TEST-RUNTIME-SHELL-COVERAGE-2-battle-items.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-RUNTIME-STATE-BOUNDARIES-1 - 运行时状态与作者元数据六组补测](../archive/done/TEST-RUNTIME-STATE-BOUNDARIES-1-state-and-metadata.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TESTING-DOC-GOVERNANCE-1 - 测试文档深度治理](../archive/done/TESTING-DOC-GOVERNANCE-1-depth.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TESTING-DOC-LAYOUT-1 - 测试文档根目录结构收口](../archive/done/TESTING-DOC-LAYOUT-1-clean-root.md) | done | 完成证据、历史签字与交接见原卡。 |
| [W4-1 - 命名落点闭环与迁移去重](../archive/done/W4-1-named-scene-entry-closure.md) | done | 完成证据、历史签字与交接见原卡。 |
| [W6 - 昼夜氛围系统(全帧乘法滤镜 + 氛围数据表)](../archive/done/W6-ambience-day-night.md) | done | 完成证据、历史签字与交接见原卡。 |
| [W7B - tileset 库:自有瓦片图集(上传 → 量化贴盘 0 → 入库可选)](../archive/done/W7B-tileset-library.md) | done | 完成证据、历史签字与交接见原卡。 |
| [W7C-3 - 地图绘制:双层(layer1)+ 碰撞笔刷](../archive/done/W7C-3-dual-layer-collision-brush.md) | done | 完成证据、历史签字与交接见原卡。 |
| [W7D - 自有地图 N 层新格式(schema 级返工,修正 W7a 旧格式地基)](../archive/done/W7D-nlayer-map-schema.md) | done | 完成证据、历史签字与交接见原卡。 |
| [W7E-0 - 空白工程新场景地图引用止血](../archive/done/W7E-0-blank-scene-map-reference.md) | done | 完成证据、历史签字与交接见原卡。 |
| [W7F - 单一新版地图管线（无损迁移、地图库、图层与高度导航）](../archive/done/W7F-canonical-map-pipeline.md) | done | 完成证据、历史签字与交接见原卡。 |
| [W7G - 组合地物图章与可持久放置组](../archive/done/W7G-composite-tile-stamps.md) | done | 完成证据、历史签字与交接见原卡。 |
| [W8 - 地图内容选择、实例属性检查与可逆变换](../archive/done/W8-map-content-selection-inspector.md) | done | 完成证据、历史签字与交接见原卡。 |
| [W9 - 实体生命周期、重现与明雷逃跑冷却](../archive/done/W9-entity-lifecycle-respawn.md) | done | 完成证据、历史签字与交接见原卡。 |
| [WORLD-ASYNC-COMMIT-1 - 世界异步操作提交一致性](../archive/done/WORLD-ASYNC-COMMIT-1-world-async-commit.md) | done | 完成证据、历史签字与交接见原卡。 |
| [X3-1 - 场景入场呈现事务](../archive/done/X3-1-scene-entry-presentation.md) | done | 完成证据、历史签字与交接见原卡。 |
| [X3/M3 - 通用 0x73 逐像素过渡、开场恢复与 opcode 迁移语义修复](../archive/done/X3-opening-dither-speaker-inheritance.md) | done | 完成证据、历史签字与交接见原卡。 |
| [X7-1 - manifest 工程设置与启动流程工作台](../archive/done/X7-1-manifest-project-workbench.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ARCH-PAL-RESOURCE-SLIM-1 — PAL 资源维护与作者工程边界](ARCH-PAL-RESOURCE-SLIM-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-100 — 存档槽菜单审核（save-slot-menu 切片）](CODE-QUALITY-100-save-slot-menu-review.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-101 — Save API 存档域本体审核（api / indexed-db）](CODE-QUALITY-101-save-api-review.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-102 — 快存快读工具审核（quick-save）](CODE-QUALITY-102-quick-save-review.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-104 — editor M02 测试 act 生命周期诊断](CODE-QUALITY-104-editor-act-diagnostics.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-105 — Reforge MenuBox 残余测试逐文件复核](CODE-QUALITY-105-reforge-menu-box-residual-review.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-106 — Reforge reward-gain 测试 Promise 诊断](CODE-QUALITY-106-reforge-reward-gain-act-diagnostic.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-107 — Game menu primitives / item-select 逐文件复核](CODE-QUALITY-107-game-menu-primitives-item-select-review.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-108 — game magic-script warning ownership](CODE-QUALITY-108-game-magic-script-warning-diagnostic.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-109 — game analytics 安装器生命周期复核](CODE-QUALITY-109-game-analytics-install-review.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-110 — game present draw-sprite 逐文件复核](CODE-QUALITY-110-game-draw-sprite-review.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-3Y-CLOSEOUT-1 — 统一治理分支与3y复审集成](CODE-QUALITY-3Y-CLOSEOUT-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-53 — game player status runtime-zero ownership conflict](CODE-QUALITY-53-player-status-runtime-zero.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-57 — game bootstrap thumbnail seam boundary](CODE-QUALITY-57-game-bootstrap-thumbnail-seam-boundary.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-79 — 战斗0x61装备伪毒判定边界](CODE-QUALITY-79-battle-poison-level-boundary.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-80 — game Dev Panel 换队生命周期](CODE-QUALITY-80-dev-party-edit-lifecycle.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-81 — game Dev Panel picker 生命周期](CODE-QUALITY-81-dev-panel-picker-lifecycle.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-90 — magic revive status clearing boundary](CODE-QUALITY-90-magic-revive-status-boundary.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-94 — menu 独立阶段集成窗口](CODE-QUALITY-94-menu-integration-window.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-95 — menu 测试夹具合法性 counter](CODE-QUALITY-95-menu-fixture-legality-counter.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-97 — menu 基础 helper 逐文件审核（primitives / item-select）](CODE-QUALITY-97-menu-helper-primitives-item-select.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-98 — menu 域剩余状态机审核（opening-menu / player-status）](CODE-QUALITY-98-menu-opening-player-status.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CODE-QUALITY-99 — menu 输入路由中枢审核（menu-driver 及其测试）](CODE-QUALITY-99-menu-driver-review.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CONTENT-ACQUISITION-CHEST-FACING-1 — 宝箱打开方向的作者字段校验](CONTENT-ACQUISITION-CHEST-FACING-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CONTENT-ACTOR-WORLD-INITIAL-SKILLS-1 — 角色首次入队的技能归属](CONTENT-ACTOR-WORLD-INITIAL-SKILLS-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CONTENT-DEFEATED-REFERENCE-DIAGNOSTICS-1 — 战后条件引用的诊断归属](CONTENT-DEFEATED-REFERENCE-DIAGNOSTICS-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CONTENT-ENEMY-COMMAND-DOMAINS-1 — 敌脚本字段与命令诊断](CONTENT-ENEMY-COMMAND-DOMAINS-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CONTENT-ENTITY-ACTION-INPUTS-1 — 预制动作在工程读写时的检查](CONTENT-ENTITY-ACTION-INPUTS-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CONTENT-GROWTH-BOUNDS-1 — 满级经验扣减与单次成长次数](CONTENT-GROWTH-BOUNDS-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CONTENT-ITEM-ALL-ALLIES-EFFECTS-1 — 大世界全队物品效果](CONTENT-ITEM-ALL-ALLIES-EFFECTS-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CONTENT-ITEM-SKILL-INPUTS-1 — 物品与技能表的作者输入边界](CONTENT-ITEM-SKILL-INPUTS-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CONTENT-MIGRATION-DIAGNOSTIC-CAPABILITY-1 — 迁移诊断能力应为字符串](CONTENT-MIGRATION-DIAGNOSTIC-CAPABILITY-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CONTENT-REWARD-THRESHOLD-SHAPE-1 — 战后经验阈值输入校验](CONTENT-REWARD-THRESHOLD-SHAPE-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CONTENT-SCENE-REFERENCE-OWN-KEY-1 — 命名落点与入口方案存在性](CONTENT-SCENE-REFERENCE-OWN-KEY-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CONTENT-SCRIPT-COMPARISON-SHAPE-1 — 作者脚本比较运算符形状](CONTENT-SCRIPT-COMPARISON-SHAPE-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CONTENT-SHARD-RETIREMENT-BOUNDARY-1 — 旧脚本分片出口与在用测试分界](CONTENT-SHARD-RETIREMENT-BOUNDARY-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CONTENT-SKILL-PLACEMENT-SHAPE-1 — 法术落点模式的输入形状](CONTENT-SKILL-PLACEMENT-SHAPE-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CONTENT-SPRITE-FRAME-BOUNDARY-1 — 精灵声明与实际帧容量](CONTENT-SPRITE-FRAME-BOUNDARY-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [CONTENT-WORLD-ITEM-MAX-POOL-1 — 大世界物品降低资源上限](CONTENT-WORLD-ITEM-MAX-POOL-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [DOC-RELOCATION-PATH-OWNERSHIP-1 — 旧文档重定位的目标目录归属](DOC-RELOCATION-PATH-OWNERSHIP-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [DOCS-CATALOG-SPLIT-1 — phase/lore catalog 分片与统一 loader 迁移](DOCS-CATALOG-SPLIT-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [DOCS-FULL-TEMPLATE-1 — 全 docs 深度治理与模板化改写](DOCS-FULL-TEMPLATE-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [DOCS-NATIVE-JSON-1 — 原生JSON历史证据逐篇治理](DOCS-NATIVE-JSON-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [DOCS-NATIVE-VITEST-269-1 — S29 原生 Vitest 269篇语义接入](DOCS-NATIVE-VITEST-269-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [DOCS-RECORD-INTEGRITY-1 — R 波记录可信度撤回与补救](DOCS-RECORD-INTEGRITY-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [DOCS-REGISTRY-SPLIT-1 — 文档 registry 存储拆分](DOCS-REGISTRY-SPLIT-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [E2E-006-1 — 回客栈求药与张四出海上仙灵岛](E2E-006-1-inn-doctor-and-boat-to-island.md) | done | 完成证据、历史签字与交接见原卡。 |
| [E2E-007-1 — 从仙灵岛码头到迷宫入口](E2E-007-1-island-entrance-to-maze.md) | done | 完成证据、历史签字与交接见原卡。 |
| [E2E-008-1 — 仙灵岛迷宫与桃花林入口](E2E-008-1-fairy-island-maze.md) | done | 完成证据、历史签字与交接见原卡。 |
| [E2E-009-1 — 桃花林采药与池塘初遇](E2E-009-1-fairy-island-pool.md) | done | 完成证据、历史签字与交接见原卡。 |
| [E2E-010-1 — 水月宫取苗刀与紫金丹](E2E-010-1-water-moon-palace.md) | done | 完成证据、历史签字与交接见原卡。 |
| [E2E-011-1 — 水月宫宫门至次晨还权](E2E-011-1-palace-overnight.md) | done | 完成证据、历史签字与交接见原卡。 |
| [E2E-012-1 — 水月宫返回客栈至李大娘房间](E2E-012-1-return-to-inn.md) | done | 完成证据、历史签字与交接见原卡。 |
| [E2E-013-1 — 给李大娘服紫金丹至卧房醒来](E2E-013-1-inn-recovery.md) | done | 完成证据、历史签字与交接见原卡。 |
| [E2E-014-1 — 客栈夜间出门至十里坡](E2E-014-1-night-exit-to-hillside.md) | done | 完成证据、历史签字与交接见原卡。 |
| [E2E-015-1 — 十里坡至山神庙](E2E-015-1-hillside-to-mountain-temple.md) | done | 完成证据、历史签字与交接见原卡。 |
| [E2E-016-1 — 酒剑仙山神庙授艺](E2E-016-1-jiu-jianxian-teaching.md) | done | 完成证据、历史签字与交接见原卡。 |
| [E2E-017-1 — 山神庙回客栈](E2E-017-1-temple-return.md) | done | 完成证据、历史签字与交接见原卡。 |
| [E2E-019-1 — 送灵儿回仙灵岛至水月宫门前](E2E-019-1-island-return.md) | done | 完成证据、历史签字与交接见原卡。 |
| [E2E-025-1 — 苏州城外初遇林月如](E2E-025-1-suzhou-encounter.md) | done | 完成证据、历史签字与交接见原卡。 |
| [E2E-026-1 — 折返营救林月如与入苏州](E2E-026-1-suzhou-rescue.md) | done | 完成证据、历史签字与交接见原卡。 |
| [E2E-027-1 — 苏州赌坊解围与刘晋元告辞](E2E-027-1-suzhou-jinyuan.md) | done | 完成证据、历史签字与交接见原卡。 |
| [E2E-027-CITY-1 — 苏州城其余支线与客栈阻拦](E2E-027-CITY-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [E2E-027-MARKET-1 — 苏州过夜前的街市支线](E2E-027-MARKET-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [E2E-028-1 — 叫醒灵儿与林家堡擂台前停步](E2E-028-1-suzhou-arena.md) | done | 完成证据、历史签字与交接见原卡。 |
| [E2E-029-1 — 比武招亲与林家堡东厢房](E2E-029-1-suzhou-tournament.md) | done | 完成证据、历史签字与交接见原卡。 |
| [E2E-030-1 — 林家堡探病、合八字与西厢房报妖](E2E-030-1-suzhou-alarm.md) | done | 完成证据、历史签字与交接见原卡。 |
| [E2E-031-1 — 西厢房半人蛇妖与后山结伴](E2E-031-1-suzhou-serpent.md) | done | 完成证据、历史签字与交接见原卡。 |
| [E2E-032-1 — 张老头托付与进入隐龙窟](E2E-032-1-suzhou-xiaohui.md) | done | 完成证据、历史签字与交接见原卡。 |
| [E2E-033-1 — 穿过隐龙窟至蛇妖男面前](E2E-033-1-suzhou-cave.md) | done | 完成证据、历史签字与交接见原卡。 |
| [E2E-034-1 — 隐龙窟蛇妖男与战后还权](E2E-034-1-suzhou-guardian.md) | done | 完成证据、历史签字与交接见原卡。 |
| [E2E-035-1 — 隐龙窟府邸与石钥匙](E2E-035-1-suzhou-fox.md) | done | 完成证据、历史签字与交接见原卡。 |
| [E2E-036-1 — 隐龙窟救人与出洞告别](E2E-036-1-suzhou-gate.md) | done | 完成证据、历史签字与交接见原卡。 |
| [E2E-037-1 — 隐龙窟外到白河村](E2E-037-1-baihe-arrival.md) | done | 完成证据、历史签字与交接见原卡。 |
| [E2E-038-1 — 韩家求医与分头找药](E2E-038-1-baihe-prescription.md) | done | 完成证据、历史签字与交接见原卡。 |
| [E2E-039-1 — 白河村采药与炼丹](E2E-039-1-baihe-ingredients.md) | done | 完成证据、历史签字与交接见原卡。 |
| [E2E-040-1 — 韩家服药与玉佛寺线索](E2E-040-1-baihe-recovery.md) | done | 完成证据、历史签字与交接见原卡。 |
| [E2E-041-1 — 白河村问路与玉佛寺山门](E2E-041-1-jade-gate.md) | done | 完成证据、历史签字与交接见原卡。 |
| [E2E-CH1-1 — 第一章 001–024 主线双端验收](E2E-CH1-1-chapter-one-closeout.md) | done | 完成证据、历史签字与交接见原卡。 |
| [E2E-CH1-SIDE-STORIES-1 — 第一章可选剧情分片](E2E-CH1-SIDE-STORIES-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [E2E-CH2-1 — 第二章苏州收口](E2E-CH2-1-suzhou-closeout.md) | done | 完成证据、历史签字与交接见原卡。 |
| [E2E-CH3-1 — 白河村、玉佛寺与将军冢](E2E-CH3-1-baihe.md) | done | 完成证据、历史签字与交接见原卡。 |
| [E2E-CH4-1 — 鬼阴山、鬼阴坛至扬州城外](E2E-CH4-1-guiyin.md) | done | 完成证据、历史签字与交接见原卡。 |
| [E2E-CH5-1 — 第五章扬州擒贼与第六章蛤蟆山惊变](E2E-CH5-1-yangzhou.md) | done | 完成证据、历史签字与交接见原卡。 |
| [E2E-CH7-1 — 第七章京城蝶恋](E2E-CH7-1-capital.md) | done | 完成证据、历史签字与交接见原卡。 |
| [E2E-CH8-1 — 第八章蜀山与锁妖塔](E2E-CH8-1-shushan.md) | done | 完成证据、历史签字与交接见原卡。 |
| [E2E-CH9-1 — 第九章苗疆寻药](E2E-CH9-1-miao.md) | done | 完成证据、历史签字与交接见原卡。 |
| [E2E-CHECKPOINT-REUSE-1 — 按实际依赖复用 Reforge 分片终档](E2E-CHECKPOINT-REUSE-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [E2E-INFRA-1 — 双端采集、比较与执行基建重构](E2E-INFRA-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [E2E-INN-GREETING-PAINT-1 — 回客栈时李大娘转身与对白首帧](E2E-INN-GREETING-PAINT-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [E2E-LEDGER-1 — 脚本逐步骤台账拆分](E2E-LEDGER-1-sharding.md) | done | 完成证据、历史签字与交接见原卡。 |
| [E2E-Q2-1 — Q2 战斗专项与首批小闭环](E2E-Q2-1-battle-foundation.md) | done | 完成证据、历史签字与交接见原卡。 |
| [E2E-RETENTION-1 — 分片验收后清理与双检出复核](E2E-RETENTION-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ED-BATTLEFIELD-ID-EXHAUSTION-1 — 战场建议编号耗尽](ED-BATTLEFIELD-ID-EXHAUSTION-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ED-HOSTILE-CHASE-FIELDS-1 — 明雷追逐参数与保存校验](ED-HOSTILE-CHASE-FIELDS-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ED-PREVIEW-STEP-OWNER-1 — 不同实体的预览步骤隔离](ED-PREVIEW-STEP-OWNER-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ED-REORDER-FOCUS-SCOPE-1 — 排序后切换对象的键盘焦点](ED-REORDER-FOCUS-SCOPE-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ED-SCENE-TOOLBAR-HINT-1 — 场景操作说明可读性](ED-SCENE-TOOLBAR-HINT-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ED-SCRIPT-INSERT-DEFAULTS-1 — 搭话模板和预制动作插入](ED-SCRIPT-INSERT-DEFAULTS-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [ED-SPRITE-FRAME-ACTION-REF-1 — 删除源帧时保留动作引用](ED-SPRITE-FRAME-ACTION-REF-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [EDITOR-ADD-PICKER-ACTIVE-SELECTION-1 — 候选高亮与待提交选择](EDITOR-ADD-PICKER-ACTIVE-SELECTION-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [EDITOR-BATTLE-SPRITE-IMPORT-SELECTION-1 — 战斗精灵导入只应用最后选择](EDITOR-BATTLE-SPRITE-IMPORT-SELECTION-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [EDITOR-ENTITY-PAGE-ACTION-1 — 实体页预制动作的作者归属](EDITOR-ENTITY-PAGE-ACTION-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [EDITOR-FIRE-PREVIEW-AUDIO-OWNERSHIP-1 — 法术预览的声音归属](EDITOR-FIRE-PREVIEW-AUDIO-OWNERSHIP-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [EDITOR-FIRE-PREVIEW-DRAFT-TIMING-1 — 法术预览的草稿计时边界](EDITOR-FIRE-PREVIEW-DRAFT-TIMING-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [EDITOR-FRAME-WORKER-POST-CLEANUP-1 — 过场编码发送失败后的 Worker 释放](EDITOR-FRAME-WORKER-POST-CLEANUP-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [EDITOR-ITEM-REFERENCE-FORM-CONTEXT-1 — 物品脚本与装备引用表单](EDITOR-ITEM-REFERENCE-FORM-CONTEXT-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [EDITOR-ITEM-USE-SUMMARY-IDENTITY-1 — 物品使用效果摘要行身份](EDITOR-ITEM-USE-SUMMARY-IDENTITY-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [EDITOR-MEDIA-UNDO-REVISION-1 — 替换素材时撤销字节的版本归属](EDITOR-MEDIA-UNDO-REVISION-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [EDITOR-PLAY-PERMISSION-ERROR-1 — 本地试玩授权异常归属](EDITOR-PLAY-PERMISSION-ERROR-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [EDITOR-PREVIEW-MOVE-OWNERSHIP-1 — 脚本预览的队长与实体移动归属](EDITOR-PREVIEW-MOVE-OWNERSHIP-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [EDITOR-PROJECT-FILE-OWNERSHIP-1 — 项目文件集与作者表顺序](EDITOR-PROJECT-FILE-OWNERSHIP-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [EDITOR-REFERENCE-LARGE-BUCKET-1 — 作者引用索引的大型分桶](EDITOR-REFERENCE-LARGE-BUCKET-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [EDITOR-RELEASE-ENTITY-TARGET-1 — 归还控制指令的实体选择](EDITOR-RELEASE-ENTITY-TARGET-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [EDITOR-SAVE-OUTCOME-DIAGNOSTIC-1 — 编辑器保存结果提示归属](EDITOR-SAVE-OUTCOME-DIAGNOSTIC-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [EDITOR-SCENE-CANVAS-POINTER-OWNERSHIP-1 — 场景画布拖动提交归属](EDITOR-SCENE-CANVAS-POINTER-OWNERSHIP-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [EDITOR-SCENE-SAVE-MERGE-1 — 场景保存保持作者操作](EDITOR-SCENE-SAVE-MERGE-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [EDITOR-SCRIPT-PREVIEW-STALE-SCHEME-ID-1 — 初态引用识别已登记的脚本方案](EDITOR-SCRIPT-PREVIEW-STALE-SCHEME-ID-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [EDITOR-SCRIPT-TIMELINE-ROUTE-1 — 静态路线承接时间线位移](EDITOR-SCRIPT-TIMELINE-ROUTE-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [EDITOR-SHARED-SCRIPT-ID-OWNERSHIP-1 — 共享脚本 ID 的登记判断](EDITOR-SHARED-SCRIPT-ID-OWNERSHIP-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [EDITOR-SPRITE-ACTION-EMPTY-DIRECTORY-1 — 删空预制动作后保持工作台可用](EDITOR-SPRITE-ACTION-EMPTY-DIRECTORY-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [EDITOR-SPRITE-ACTION-FOCUSED-DRAFT-1 — 新动作确认读取最新草稿](EDITOR-SPRITE-ACTION-FOCUSED-DRAFT-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [EDITOR-SPRITE-AUTO-PREVIEW-ADDRESS-1 — 精灵库自动行为预览保留完整场景地址](EDITOR-SPRITE-AUTO-PREVIEW-ADDRESS-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [EDITOR-SPRITE-DELETE-REVISION-1 — 删除源帧绑定作者已确认的资源版本](EDITOR-SPRITE-DELETE-REVISION-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [EDITOR-SPRITE-FRAME-REVISION-1 — 源帧编辑的读取版本与图片释放](EDITOR-SPRITE-FRAME-REVISION-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [EDITOR-STAGE-LIVE-MAP-REVISION-1 — 场景舞台就绪时采用当前地图](EDITOR-STAGE-LIVE-MAP-REVISION-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [EDITOR-WORKSPACE-RECENT-CONNECTION-1 — 最近项目数据库连接寿命](EDITOR-WORKSPACE-RECENT-CONNECTION-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [EDITOR-WORLD-SPRITE-ACTION-ROUTE-1 — 动作编辑与引用页的地址回灌](EDITOR-WORLD-SPRITE-ACTION-ROUTE-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [EDITOR-WORLD-SPRITE-IMPORT-LAYOUT-1 — 精灵导入只提供现行布局](EDITOR-WORLD-SPRITE-IMPORT-LAYOUT-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [EDITOR-WORLD-VARIABLE-DIAGNOSTIC-1 — 世界变量缺登记的保存提示](EDITOR-WORLD-VARIABLE-DIAGNOSTIC-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [GAME-ANALYTICS-FAILED-INSTALL-OWNERSHIP-1 — GA安装失败后的订阅所有权](GAME-ANALYTICS-FAILED-INSTALL-OWNERSHIP-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [GAME-ASSET-SERVER-READ-FAILURE-1 — 本地资源读取失败的请求与流清理](GAME-ASSET-SERVER-READ-FAILURE-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [GAME-AVI-RETRY-OWNERSHIP-1 — 视频再次播放失败后的重试入口](GAME-AVI-RETRY-OWNERSHIP-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [GAME-BATTLE-AI-INPUT-CLEANUP-1 — 敌方决策输入只保留生产目标表](GAME-BATTLE-AI-INPUT-CLEANUP-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [GAME-BATTLE-COOP-CONFUSED-QUEUE-1 — 合击后的混乱队员不得追加行动](GAME-BATTLE-COOP-CONFUSED-QUEUE-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [GAME-BATTLE-HIDDEN-WORD-BOUNDARY-1 — 隐藏成长的16位属性边界](GAME-BATTLE-HIDDEN-WORD-BOUNDARY-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [GAME-BATTLE-ITEM-LIVE-INVENTORY-1 — 物品脚本后的库存与标志所有权](GAME-BATTLE-ITEM-LIVE-INVENTORY-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [GAME-BATTLE-ITEM-ROLE-CONTEXT-1 — 战斗使用物品的脚本角色上下文](GAME-BATTLE-ITEM-ROLE-CONTEXT-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [GAME-BATTLE-NONPARTY-EXTRA-CLEANUP-1 — 非队员Extra战后清理可达性](GAME-BATTLE-NONPARTY-EXTRA-CLEANUP-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [GAME-BATTLE-POSTSCRIPT-DIALOG-ORDER-1 — 战后脚本与提示的逐敌顺序](GAME-BATTLE-POSTSCRIPT-DIALOG-ORDER-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [GAME-BATTLE-POSTSCRIPT-PLAYER-STATE-1 — 战后脚本角色状态归属](GAME-BATTLE-POSTSCRIPT-PLAYER-STATE-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [GAME-BATTLE-PRESENT-LIFECYCLE-1 — 战斗画面宿主生命周期](GAME-BATTLE-PRESENT-LIFECYCLE-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [GAME-BATTLE-THROW-LIVE-INVENTORY-1 — 投掷脚本后的库存归属](GAME-BATTLE-THROW-LIVE-INVENTORY-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [GAME-COMMAND-BUS-API-CLEANUP-1 — 一阶段命令通道无用回执清理](GAME-COMMAND-BUS-API-CLEANUP-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [GAME-DEV-SCENE-JUMP-SPAWN-1 — 开发跳转落点避开移动边界](GAME-DEV-SCENE-JUMP-SPAWN-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [GAME-DRAW-NUMBER-NONFINITE-1 — 非有限数字阻塞绘制](GAME-DRAW-NUMBER-NONFINITE-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [GAME-ENGLISH-1 - 第一阶段英文语言包与界面](GAME-ENGLISH-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [GAME-INPUT-FADE-DIRECTION-OWNERSHIP-1 — 场景渐变后的方向重算](GAME-INPUT-FADE-DIRECTION-OWNERSHIP-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [GAME-INPUT-KEYMAP-OWN-KEY-1 — 未定义键名的查表所有权](GAME-INPUT-KEYMAP-OWN-KEY-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [GAME-INPUT-ROTATION-1 - 手柄摇杆与虚拟方向键旋转](GAME-INPUT-ROTATION-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [GAME-MAGIC-PLAYERINFO-STATUS-1 — 大世界仙术页 PlayerInfoBox 状态显示边界](GAME-MAGIC-PLAYERINFO-STATUS-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [GAME-MAP-RELOAD-FAILURE-OWNERSHIP-1 — 换图失败的活资源与拒绝归属](GAME-MAP-RELOAD-FAILURE-OWNERSHIP-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [GAME-MENU-HELPER-API-1 — menu helper 公共出口删除准入](GAME-MENU-HELPER-API-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [GAME-MOBILE-LAYOUT-1 - 第一阶段移动端与标准手柄支持](GAME-MOBILE-LAYOUT-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [GAME-NANZHAO-ROOM-EXIT-1 - 南诏地宫中间房间出口回归](GAME-NANZHAO-ROOM-EXIT-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [GAME-OPENING-CANCEL-CURSOR-1 — 标题读档取消默认光标](GAME-OPENING-CANCEL-CURSOR-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [GAME-PLAYER-POISON-SLOT-COMPACTION-1 — 卸装备后的毒列表压缩差异](GAME-PLAYER-POISON-SLOT-COMPACTION-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [GAME-PRE94-MENU-PIXEL-PARITY-1 — pre94三处既有菜单显示分歧](GAME-PRE94-MENU-PIXEL-PARITY-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [GAME-RIX-BUILD-OUTPUT-1 — DOS 音源重建保护](GAME-RIX-BUILD-OUTPUT-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [GAME-SAVE-EXPERIENCE-DOMAIN-1 — 导入经验余数与结算终止性](GAME-SAVE-EXPERIENCE-DOMAIN-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [GAME-SAVE-IDB-COMMIT-1 — 第一阶段存档事务提交与失败传播](GAME-SAVE-IDB-COMMIT-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [GAME-SAVE-IMPORT-PAYLOAD-VALIDATION-1 — 第一阶段导入内容合法性](GAME-SAVE-IMPORT-PAYLOAD-VALIDATION-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [GAME-SAVE-INPUT-DOMAIN-1 — Save 槽位输入域与双路径一致性](GAME-SAVE-INPUT-DOMAIN-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [GAME-SCRIPT-CORRECTIONS-1 - 原盘脚本纠错与英文补丁差异核对](GAME-SCRIPT-CORRECTIONS-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [GAME-TOOLS-LABEL-OWN-KEY-1 — 工具标签仅读取自有译文](GAME-TOOLS-LABEL-OWN-KEY-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [GAME-TOOLS-SAVE-IMPORT-READ-ERROR-1 — 工具面板导入读取失败提示](GAME-TOOLS-SAVE-IMPORT-READ-ERROR-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [GAME-TOOLS-SAVE-IO-ERROR-FEEDBACK-1 — 工具面板导出失败提示](GAME-TOOLS-SAVE-IO-ERROR-FEEDBACK-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [GAME-UI-ASSET-FRAME-IDENTITY-1 — UI 单帧加载失败后的编号漂移](GAME-UI-ASSET-FRAME-IDENTITY-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [GAME-VIDEO-PUBLISH-BOUNDARY-1 — 视频转码子路径所有权与失败发布](GAME-VIDEO-PUBLISH-BOUNDARY-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [MIGRATE-PAL-CATALOG-INPUTS-1 — 立绘来源和氛围发布边界](MIGRATE-PAL-CATALOG-INPUTS-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [MIGRATE-PAL-RETIREMENT-PATH-1 — PAL 旧资源的路径所有权](MIGRATE-PAL-RETIREMENT-PATH-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [MIGRATION-CHROME-BAKE-PREFLIGHT-1 — 引擎素材重建的失败前置检查](MIGRATION-CHROME-BAKE-PREFLIGHT-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [MIGRATION-ITEM-SCHEME-ORDINAL-1 — PAL 物品方案编号归属](MIGRATION-ITEM-SCHEME-ORDINAL-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [MIGRATION-LEGACY-SCRIPT-DISCOVERY-1 — 退役脚本索引与托管范围](MIGRATION-LEGACY-SCRIPT-DISCOVERY-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [MIGRATION-MAP-SOURCE-WORD-DOMAIN-1 — PAL 提取地图的原始字范围](MIGRATION-MAP-SOURCE-WORD-DOMAIN-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [MIGRATION-SPRITE-DEFINITION-OBJECT-ORDER-1 — PAL 视觉定义按内容比对](MIGRATION-SPRITE-DEFINITION-OBJECT-ORDER-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [MIGRATION-STORE-COMMAND-SCAN-RETIREMENT-1 — 旧商店指令计数退役](MIGRATION-STORE-COMMAND-SCAN-RETIREMENT-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [N6B-ITEM-FLOWS-1 — 四类共享取物流程与参数表单](N6B-ITEM-FLOWS-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [P2-TREE-LIFT — 神木林的树干升降](P2-TREE-LIFT-shenmu.md) | done | 完成证据、历史签字与交接见原卡。 |
| [PAL-PUBLICATION-PURPLE-PILL-SCHEMES-1 — 紫金丹演出后的发布校验](PAL-PUBLICATION-PURPLE-PILL-SCHEMES-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [PAL-SHARED-CHEST-1 — 普通宝箱首次开盖](PAL-SHARED-CHEST-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [PHASE2-DEV-ASSET-STREAM-LIFECYCLE-1 — 二阶段本地素材读取与响应清理](PHASE2-DEV-ASSET-STREAM-LIFECYCLE-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-BOOT-FAILURE-PROGRESS-1 — 启动失败后的进度所有权](QUALITY-BOOT-FAILURE-PROGRESS-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-CONTENT-ASSET-CONTRACTS-1 — 内容资产登记与引用闭包专测](QUALITY-CONTENT-ASSET-CONTRACTS-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-CONTENT-REFERENCES-1 — 二阶段内容引用与场景复制治理](QUALITY-CONTENT-REFERENCES-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-COVERAGE-PREFLIGHT-PROBES-1 — 工具预检与原生合并探针](QUALITY-COVERAGE-PREFLIGHT-PROBES-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-DIALOGUE-REFERENCE-OWNERSHIP-1 — 二阶段对话引用的定义归属](QUALITY-DIALOGUE-REFERENCE-OWNERSHIP-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-DOC-GOVERNANCE-TOOLS-1 — 文档登记与发布工具代码质量](QUALITY-DOC-GOVERNANCE-TOOLS-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-DOC-SOURCE-ADMISSION-1 — 文档位置与测试来源绑定](QUALITY-DOC-SOURCE-ADMISSION-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-DOCS-GIT-PATH-ENUMERATION-1 — Git路径枚举缓冲区边界](QUALITY-DOCS-GIT-PATH-ENUMERATION-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-E2E-BATTLE-1 — 双端战斗操作、结算与演出取证](QUALITY-E2E-BATTLE-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-E2E-CHAPTER-1 — 章节回放、交接与客栈演出取证](QUALITY-E2E-CHAPTER-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-E2E-EVIDENCE-1 — E2E 原件、取证与连续回放](QUALITY-E2E-EVIDENCE-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-E2E-INN-ROUTES-1 — 客栈路线与采集插件装配](QUALITY-E2E-INN-ROUTES-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-E2E-RECORDING-1 — 双端录像、路线与分片判据](QUALITY-E2E-RECORDING-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-E2E-STEP-1 — 自动行走、移动归属与演出取证](QUALITY-E2E-STEP-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-E2E-SUZHOU-1 — 苏州战斗与支线判据](QUALITY-E2E-SUZHOU-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-EDITOR-AUTHOR-COMMANDS-1 — 编辑器作者数据命令质量审核](QUALITY-EDITOR-AUTHOR-COMMANDS-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-EDITOR-CATALOG-RECIPES-1 — 编辑器目录行与工作区组件治理](QUALITY-EDITOR-CATALOG-RECIPES-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-EDITOR-CHARACTER-COMMAND-FORMS-1 — 角色工作台与指令表单治理](QUALITY-EDITOR-CHARACTER-COMMAND-FORMS-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1 — 编辑器战斗与精灵预览质量审核](QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-EDITOR-DATA-WORKBENCHES-1 — 编辑器数据工作台代码治理](QUALITY-EDITOR-DATA-WORKBENCHES-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-EDITOR-FORM-FIXTURES-1 — 数值表单宿主、合法夹具与oracle](QUALITY-EDITOR-FORM-FIXTURES-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1 — 编辑器地图与图章编辑命令治理](QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-EDITOR-MAP-WORKSPACES-1 — 编辑器地图和场景工作台治理](QUALITY-EDITOR-MAP-WORKSPACES-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-EDITOR-NAVIGATION-MAP-REVIEWS-1 — 编辑器导航与地图留审收口](QUALITY-EDITOR-NAVIGATION-MAP-REVIEWS-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1 — 编辑器成长编辑与素材预览质量审核](QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-EDITOR-PROJECT-AUTHORING-1 — 编辑器场景与项目作者边界治理](QUALITY-EDITOR-PROJECT-AUTHORING-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-EDITOR-PROJECT-LIFECYCLE-1 — 作者工程生命周期与编辑器验收](QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-EDITOR-REFERENCE-INDEX-1 — 编辑器项目引用与作者数据治理](QUALITY-EDITOR-REFERENCE-INDEX-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-EDITOR-SCRIPT-FORMS-1 — 作者指令表单留审与脚本工作台](QUALITY-EDITOR-SCRIPT-FORMS-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-EDITOR-SCRIPT-SESSIONS-1 — 脚本会话、引用与静态轨迹](QUALITY-EDITOR-SCRIPT-SESSIONS-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-EDITOR-SPRITE-AUTHORING-1 — 编辑器精灵动作与编排质量审核](QUALITY-EDITOR-SPRITE-AUTHORING-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-EDITOR-VIEWER-DIAGNOSTICS-1 — C03 查看器宿主、回调与迟到读取](QUALITY-EDITOR-VIEWER-DIAGNOSTICS-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-EDITOR-WORLD-SPRITE-DIAGNOSTICS-1 — 大世界精灵宿主与真实资源见证](QUALITY-EDITOR-WORLD-SPRITE-DIAGNOSTICS-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-EVENT-SLICE-CONTROL-TRUTH-1 — 事件切分控制流与人读元数据边界](QUALITY-EVENT-SLICE-CONTROL-TRUTH-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-EXTRACT-EVENT-TESTS-1 — 事件编解码专测及原始夹具](QUALITY-EXTRACT-EVENT-TESTS-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-EXTRACT-FONT-TESTS-1 — 字体专测合同与排重](QUALITY-EXTRACT-FONT-TESTS-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-EXTRACT-MANIFEST-TESTS-1 — 资源清单三专测的oracle与ownership](QUALITY-EXTRACT-MANIFEST-TESTS-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-EXTRACT-OUTPUT-BOUNDARY-1 — 提取器共享输出目录清理停止线](QUALITY-EXTRACT-OUTPUT-BOUNDARY-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-EXTRACT-RAW-TABLE-TESTS-1 — 原盘表专测与散落守卫归属](QUALITY-EXTRACT-RAW-TABLE-TESTS-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-EXTRACT-RAW-TEST-EXECUTION-1 — extractor原盘用例执行完整性](QUALITY-EXTRACT-RAW-TEST-EXECUTION-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-EXTRACT-SCENE-IMAGE-TESTS-1 — 场景/地图与单帧图片专测](QUALITY-EXTRACT-SCENE-IMAGE-TESTS-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-EXTRACT-TABLE-TESTS-1 — 二进制表与调色/音频专测](QUALITY-EXTRACT-TABLE-TESTS-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-EXTRACT-UNUSED-ADAPTERS-1 — 提取器旧适配器退役候选](QUALITY-EXTRACT-UNUSED-ADAPTERS-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-FAST-TEST-IDENTITIES-1 — 覆盖率基线与同名用例的判别力](QUALITY-FAST-TEST-IDENTITIES-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-FETCH-ABORT-LIFECYCLE-1 — GET重试等待期与Request取消停止线](QUALITY-FETCH-ABORT-LIFECYCLE-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-GAME-ASSET-RENDER-TESTS-1 — 资产读取与渲染专测的合同收口](QUALITY-GAME-ASSET-RENDER-TESTS-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-GAME-LOCALIZATION-1 — 第一阶段语言资源与展示合同治理](QUALITY-GAME-LOCALIZATION-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-GAME-PRESENT-HOST-TESTS-1 — present 主测与冻屏合同质量](QUALITY-GAME-PRESENT-HOST-TESTS-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-GAME-RUNTIME-DIAGNOSTICS-1 — game包17块运行时诊断核清](QUALITY-GAME-RUNTIME-DIAGNOSTICS-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-HOST-NAVIGATION-DIAGNOSTICS-1 — 测试宿主原生导航与真实事件](QUALITY-HOST-NAVIGATION-DIAGNOSTICS-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-INITIALIZER-FIXTURES-1 — 原生初始化器探针的九个 fixture](QUALITY-INITIALIZER-FIXTURES-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-LEGACY-OGG-RETIREMENT-1 — 未接入的旧OGG后端退役](QUALITY-LEGACY-OGG-RETIREMENT-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-LINT-ZERO-TEST-CONTRACT-1 — 零诊断专测输入排重](QUALITY-LINT-ZERO-TEST-CONTRACT-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-LOCALE-DEFINITION-OWNERSHIP-1 — 二阶段文本缺键回退](QUALITY-LOCALE-DEFINITION-OWNERSHIP-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-MIGRATION-ASSET-TAKEOVER-1 — 作者资源接管与三方快捷路径](QUALITY-MIGRATION-ASSET-TAKEOVER-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-MIGRATION-BASELINE-PATH-DOMAIN-1 — 基线清单路径输入域](QUALITY-MIGRATION-BASELINE-PATH-DOMAIN-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-MIGRATION-CONTROL-OWNERSHIP-1 — 事务内部写入路径所有权](QUALITY-MIGRATION-CONTROL-OWNERSHIP-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-MIGRATION-MERGE-OWN-JSON-1 — 三方合并 JSON 字段所有权](QUALITY-MIGRATION-MERGE-OWN-JSON-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-MIGRATION-SOURCE-PROJECTIONS-1 — 迁移来源投影与专测质量复审](QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-MIGRATION-UNMANAGED-AUDIT-RETIREMENT-1 — 无生产调用的非托管哈希接口](QUALITY-MIGRATION-UNMANAGED-AUDIT-RETIREMENT-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-NAMING-ORGANIZATION-1 — 命名与文件职责补审](QUALITY-NAMING-ORGANIZATION-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-PAL-REIMPORT-1 — PAL 重导输入与作者工程边界](QUALITY-PAL-REIMPORT-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-PAL-SCENE-INPUTS-1 — PAL 历史场景的来源和合并边界](QUALITY-PAL-SCENE-INPUTS-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-PAL-SCRIPT-HOSTS-1 — 剧情交互、运行宿主与作者工具](QUALITY-PAL-SCRIPT-HOSTS-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-PENDING-100-1 — 约百文件代码治理窗口](QUALITY-PENDING-100-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-PENDING-100-2 — 第二个百文件代码治理窗口](QUALITY-PENDING-100-2.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-PENDING-100-3 — 第三治理窗口：按复杂度逐片核验 pending](QUALITY-PENDING-100-3.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-PHASE1-PENDING-93-1 — game 与 pal-extract 剩余 pending 批次](QUALITY-PHASE1-PENDING-93-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-PRE94-RETROSPECTIVE-1 — 94前全部治理成果逐卡复审](QUALITY-PRE94-RETROSPECTIVE-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-RECENT-200-ACCEPTANCE-AUDIT-1 — 两百文件回执返工与风险抽核](QUALITY-RECENT-200-ACCEPTANCE-AUDIT-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-RECENT-200-CONTENT-AUDIT-2 — 最近两百文件剩余项逐文件复核](QUALITY-RECENT-200-CONTENT-AUDIT-2.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-REFORGE-BATTLE-1 — Reforge 战斗实现与专测治理](QUALITY-REFORGE-BATTLE-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-REFORGE-EXECUTION-1 — Reforge 实体动作、移动与脚本执行](QUALITY-REFORGE-EXECUTION-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-REFORGE-SCENE-OWNERSHIP-1 — Reforge 场景作用域与世界操作留审复核](QUALITY-REFORGE-SCENE-OWNERSHIP-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-REFORGE-WORLD-CONTROLS-1 — Reforge 世界操作与局内菜单代码治理](QUALITY-REFORGE-WORLD-CONTROLS-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-REVIEW-52-CLOSEOUT-1 — 剩余52个review文件收口](QUALITY-REVIEW-52-CLOSEOUT-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-REVIEW-PUBLICATION-1 — 评审发布事务与治理工具](QUALITY-REVIEW-PUBLICATION-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-ROLLFORWARD-PUBLICATION-1 — 文档滚动发布计划与回执](QUALITY-ROLLFORWARD-PUBLICATION-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-SCRIPT-CENSUS-OUTPUT-1 — 脚本普查报告输出归属](QUALITY-SCRIPT-CENSUS-OUTPUT-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-SHOP-DEFINITION-OWNERSHIP-1 — 二阶段商店物品定义归属](QUALITY-SHOP-DEFINITION-OWNERSHIP-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [QUALITY-TOOLS-CONTRACT-TESTS-1 — 覆盖率工具专测的合同与判别力](QUALITY-TOOLS-CONTRACT-TESTS-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [REFORGE-BATTLE-ANIMATION-TIMING-1 — 战斗法术动画配置的帧时间与计数](REFORGE-BATTLE-ANIMATION-TIMING-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [REFORGE-BATTLE-MAGIC-NUMERIC-1 — 二阶段法术的中间赋值](REFORGE-BATTLE-MAGIC-NUMERIC-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [REFORGE-ENTITY-ADDRESS-WRITES-1 — 场景实体状态与坐标按登记地址写入](REFORGE-ENTITY-ADDRESS-WRITES-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [REFORGE-FRAME-SEQUENCE-INVALIDATION-1 — 过场素材换版后旧解码重写缓存](REFORGE-FRAME-SEQUENCE-INVALIDATION-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [REFORGE-FSA-URL-OWNERSHIP-1 — 本地工程的对象 URL 归属](REFORGE-FSA-URL-OWNERSHIP-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [REFORGE-HIDDEN-CHASE-RESTORE-1 — 隐藏中的跨实体追逐恢复](REFORGE-HIDDEN-CHASE-RESTORE-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [REFORGE-IMAGE-CACHE-DISPOSAL-1 — 静态图片在途解码的释放生命周期](REFORGE-IMAGE-CACHE-DISPOSAL-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [REFORGE-MENU-SAVE-REFRESH-OWNERSHIP-1 — 存档完成只更新当前浏览界面的元数据](REFORGE-MENU-SAVE-REFRESH-OWNERSHIP-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [REFORGE-OPENING-LOAD-ERROR-1 — 标题读档IO失败的悬空拒绝](REFORGE-OPENING-LOAD-ERROR-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [REFORGE-RUNTIME-COMPILER-ENTRY-1 — 退役仅旧专测使用的命令编译出口](REFORGE-RUNTIME-COMPILER-ENTRY-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [REFORGE-SAVE-CURSOR-IDENTITY-1 — 读档时自动游标的等义比较](REFORGE-SAVE-CURSOR-IDENTITY-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [REFORGE-SAVE-OPEN-RETRY-1 — 存档数据库打开失败后的再次访问](REFORGE-SAVE-OPEN-RETRY-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [REFORGE-SAVE-SCENE-REFERENCES-1 — 保存现场按真实实体记录验证引用](REFORGE-SAVE-SCENE-REFERENCES-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [REFORGE-SCENE-NAMED-ENTRY-OWNERSHIP-1 — 运行时只解析工程登记的命名落点](REFORGE-SCENE-NAMED-ENTRY-OWNERSHIP-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [REFORGE-SCRIPT-ENTRY-IDENTITY-1 — 脚本调用目标和自动进度的身份](REFORGE-SCRIPT-ENTRY-IDENTITY-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [REFORGE-VIDEO-PLAY-RETRY-1 — 二阶段视频多次播放重试](REFORGE-VIDEO-PLAY-RETRY-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [REPO-SLIM-PLAN-1 仓库瘦身总纲](REPO-SLIM-PLAN-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [REPO-SLIM-Q2-1 — Q2 历史原件与 E2E 工作树瘦身](REPO-SLIM-Q2-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TEST-GLM-GAME-TURN-BOUNDARIES-1 — battle turn and finalization contracts](TEST-GLM-GAME-TURN-BOUNDARIES-1.md) | done | 完成证据、历史签字与交接见原卡。 |
| [TESTING-EVIDENCE-REVISION-1 — 以版本适用性替代 E2E 日历期限](TESTING-EVIDENCE-REVISION-1.md) | done | 完成证据、历史签字与交接见原卡。 |

## 已取消（superseded / historical）

| 任务 | 顶部状态 | 说明 |
|---|---|---|
| [D15-2 - PAL auto 地形路线兼容修复](../archive/cancelled/D15-2-pal-auto-terrain-route-compat.md) | cancelled | 用户否定 authored 移动必须查地形的前提，回到 D15-1 修运行时语义。 |
| [ED-ACTION-GROUP-ADOPTION-2 - 帧动画时间线动作组与纵向可见边界](../archive/cancelled/ED-ACTION-GROUP-ADOPTION-2-frame-animation-timeline.md) | cancelled | 用户要求恢复原始帧时间线，由 ED-FRAME-TIMELINE-UX-RESTORE-1 承接。 |
| [ED-FRAME-TIMELINE-VIRTUALIZATION-1 - 长帧动画时间线 DOM windowing](../archive/cancelled/ED-FRAME-TIMELINE-VIRTUALIZATION-1-frame-card-dom-windowing.md) | cancelled | 合并进 ED-FRAME-TIMELINE-UX-RESTORE-1，保留原始可见窗口合同。 |
| [GAME-PLAYER-POISON-KEY-DOMAIN-1 — 玩家毒键域前提返工](../archive/cancelled/GAME-PLAYER-POISON-KEY-DOMAIN-1.md) | cancelled | 取消原因与替代项见卡内终态裁决。 |
| [OPS-TST-PERF-C - P2/P3/P4 consolidated determinism proof](../archive/cancelled/OPS-TST-PERF-consolidated-determinism.md) | cancelled | current-only 已删除 P2/P3/P4 producer，证明对象已退役。 |
| [OPS-TST-PERF-B - shared/fresh 隔离并行 release runner](../archive/cancelled/OPS-TST-PERF-parallel-gates.md) | cancelled | current-only 已删除 shared/fresh release 路由，不重建旧并行链。 |
| [W7E - 独立地图库与场景地图绑定（已取消）](../archive/cancelled/W7E-map-library-scene-binding.md) | cancelled | 用户否决双地图模型，由 W7F 唯一新版地图管线承接。 |
| [QUALITY-BATTLE-SPRITE-DEMAND-BOUNDARY-1 — 战斗精灵声明帧需求的资源边界](QUALITY-BATTLE-SPRITE-DEMAND-BOUNDARY-1.md) | cancelled | 取消原因与替代项见卡内终态裁决。 |
