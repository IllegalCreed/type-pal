# ARCH-PAL-RESOURCE-SLIM-1 — PAL 资源维护与作者工程边界

Status: done
Phase: phase2
Owner: Codex
Coding Owner: Codex
Last reviewed: 2026-12-21
Template: task-card-v1 / 1.0.0

## 目标

按用户要求精简 Migrate。保留能从原始输入重建的资源、冲突保护、恢复和对现有作者工程的校验。取消历史剧情副本和对作者内容的回写。

## 范围

[发布流程](../../phase2/guides/content-publication.md)的离线命令、基线、消费者和验收。禁止写入在用的作者工程、原盘和 E2E 工作树。保持现行工程和存档格式。

## 前提与证据

接续[输入核查](QUALITY-PAL-REIMPORT-1.md)与[场景地址核查](QUALITY-PAL-SCENE-INPUTS-1.md)。以 2c6678e54 的 Git 对象保留原件和恢复入口。按[工程质量](../../engineering/guides/code-quality.md)和 document-delivery-acceptance / 1.0.0 验收。

## 验收

先在独立副本执行写入，比较作者工程原始字节，再查重建、拒绝冲突、恢复及空重放。核对全部消费者、历史依据和净删减，检查全仓、覆盖率和 CI 诊断。

## 状态与交接

2026-12-21 Codex 核对活动任务与治理分支，用户授权本轮精简，build allowed。只在隔离副本演练发布。

## 逐文件复验

起点为 `2c6678e54a150f24d2d5c34d460422595ba8b2a9`。可用 `git diff --no-renames 2c6678e54 -- packages/migrate` 定位退役文件，用 `git show 2c6678e54:packages/migrate/baselines/pal/_state.json` 查看旧输入。原[场景逐项核对](QUALITY-PAL-SCENE-INPUTS-1.md)和[来源记录](QUALITY-PAL-REIMPORT-1.md)限于当时的版本。未改作者工程、引擎、编辑器或存档。

- [命令](../../../packages/migrate/scripts/migrate-content.mts)恢复已有事务后读取工程及原盘。[读取器](../../../packages/migrate/src/pal-source-io.ts)保留一条实际读取链。移出无调用的包入口、重复读取包装、场景索引生成器、物品覆盖层和启动清单生成器。启动配置直接取作者文件。两种配方、奖励和失败提示对照原指令，差异交给作者判断。
- [供应](../../../packages/migrate/src/pal-content-supply.ts)仅产生 228 路。原有 315 份、24,775,329 字节缩至 6 份、875,728 字节。223 张地图摘要逐一不变，五份表中只从角色供应基线移出两个自建角色，作者文件仍保留八人。第七店的原始九项和作者八项各自保留。
- [资源计划](../../../packages/migrate/src/pal-resource-plan.ts)双向核路径，缺项、越界和冲突均在物化前停止。[合并](../../../packages/migrate/src/migration-merge.ts)只对角色、商店、瓦片集、地图索引按身份合并。删除场景页等旧分派。保留原子地图、合法 JSON 字段、作者接管、作者顺序和同字段冲突。输入和输出隔离，独立操纵三侧即可反控。
- [工程读取](../../../packages/migrate/src/migration-project-io.ts)保留作者文件供[发布校验](../../../packages/migrate/src/pal-current-publication.ts)核引用。素材物化前后复查快照。[写入计划](../../../packages/migrate/src/migration-write-plan.ts)先地图后索引，目录最后提交。[事务](../../../packages/migrate/src/migration-transaction.ts)限定工程目标，旧日志触及作者路径时拒绝并保留现场。素材逐文件写入，后续事务失败不承诺撤回已物化的素材。
- [作者夹具](../../../packages/migrate/src/__tests__/pal-author-project.ts)独立复制作者输入，防止改供应同时改预期。[四段在队分支](../../../packages/migrate/src/__tests__/pal-party-branches.ts)及[方案标签](../../../packages/migrate/src/pal-item-scheme-labels.pal.test.ts)只留可定位的原值，核四个已退役方案和其余 45 个。精灵地址保留对照，取消替作者改绑定。两份 E2E 专测直接注入错误姿态和时序，不再读取历史场景副本。
- [资源计划专测](../../../packages/migrate/src/pal-resource-plan.test.ts)用缺项、额外路径、作者插入角色及物品效果漂移区别合并和只读校验。[读取专测](../../../packages/migrate/src/pal-source-io.pal.test.ts)用裁剪输入和真实装载路径验证依赖。[写入次序](../../../packages/migrate/src/migration-write-plan.ordering.test.ts)与字节专测共用最小合法地图，顺序和格式预期分别独立。删除只测退役能力的专测。保留恢复、旧日志拒绝、摘要和接管反例。

## 运行结果

[正式 CLI 专测](../../../packages/migrate/src/pal-resource-cli.pal.test.ts)初次搭建副本缺音源，补齐只读输入后，旧命令报告空重放但实际改写 `manifest.json` 的战败过渡。另一反例在更新角色数值时暴露排序变化。修复后正式 PAL 17 文件 59 项、单元 79 文件 677 项、相邻工具 14 项、包类型检查和 `pnpm check:content` 通过。补强地图顺序后重跑四份写入计划专测 28 项通过。

独立副本移去李逍遥头像，首次写回一张，第二次 1,934 张零写入。把李逍遥体力共同版本设为 149、作者设为 148、原盘为 150，命令退出 1 并精确报告体力冲突，工程与基线逐字节不动。改作者值为 149 后只更新一份角色表和两份基线文件，重放零差异。两组成功结果各自回到起点 2,476 路文件摘要，原工程另核。相对路径排序、每行 SHA-256 加空格和路径后换行，清单摘要 `5d8659d52e0af62dc5ed4e46c3c670e2fa9ba50933432af0bcc67ab262bcc59b`。

内容闭包 294 场景、223 地图、1,934 素材，引用警告零。既有 181 条未引用素材提示保留，不授权删除作者可选素材。地图审计 6 处原始字差异，语义差异零。上述内容观察和工具静态诊断分开记录。未复跑剧情通关。

## 覆盖率归因

精简后的 Migrate 快测清单从 744 项变为 669 项。五份整文件退役与六份保留测试的计数下降分别按实际删除路径和[精确测试身份](../../../scripts/coverage/approved-test-retirements.mjs)核对。旧场景层、作者模板和生成器不再受发布器管理，现行只读边界由上述真实命令、资源计划和事务反例覆盖。未降低静态规则或扩展排除。

初次文档检查发现包说明漏写 content 版本，按工程清单补回。首次全仓检查在退役数量自检失败，单独锁定计划专测 15→9→3 两轮身份，保留历史快照，批准范围按文件摘要校验。首轮覆盖率因移出五份实现和新增一份资源计划失败。补测清单指定非默认场景目录、拒绝重定向供应路径、同一属性两侧冲突。最后 Migrate 快测 672 项。

用户允许合理精简后按实测重算。本次[精确归因](../../../scripts/coverage/approved-baseline-adjustments.mjs)只对原基线和 16 份指定源文件的当前字节生效。Migrate 语句 2361/2605 → 2115/2347，分支 1658/1820 → 1453/1605，函数 403/423 → 355/374，行 2063/2273 → 1851/2048。四项未覆盖数分别减少 12、10、1、13。未从统计中排除存续文件。

保护轮首次失败于[同名动作草稿测试](../../../packages/editor/src/ui/WorldSpriteLibrary.action-navigation.test.tsx)。DsDialog 下一帧才移动初始焦点，输入抢先会触发 blur 写历史。临时探针在输入后走完该帧，原断言实得 1、期望 0。两次打开改用已有 waitForActionDialog，增加焦点和草稿值断言。原历史、跨用途隔离断言保留，同探针转绿，相邻 3 份 14 项及编辑器类型检查通过。仅改这份专测，产品实现和用例身份不动。

## 集中验收

- 集中执行 `pnpm check`。代码树 `1da2eb891670` 的 2,160 项工具测试、七包类型检查和 1,634 套 16,964 项测试通过。lint-zero 在 7,627 个文件中报告错误、警告、信息各零。迁移侧随后补两份专测和精确结构计数记录，复跑迁移包类型与 96 套 739 项测试及 271 项覆盖率工具测试。
- `pnpm coverage:ratchet --allow-scope-removal` 与 `pnpm coverage:fast` 各运行 271 项覆盖率工具测试。保护轮按主线 `2c6678e54a15` 比较。两次测得 941 份源码、1,564 份专测和 16,557 项测试。除运行时间戳外，完整结果一致。逐文件执行范围、身份、配置及分子分母另按原始清单和七包逐文件报告复算。语句 91.94%（76,733/83,464）、分支 85.65%（55,913/65,278）、函数 91.82%（14,508/15,801）、行 93.90%（68,503/72,950）。
- 以上验收轮的退出码与标准错误字节数均为零。逐行扫描确认未留下诊断。文档终态、来源绑定及其后的静态检查结果在提交前另核。全量本地执行原件、运行树还原索引和后续远端结果在完成复核后归入工作树上一级的 `pal-resource-slim-2c6678e54-20261221.tar.gz`，不随仓复制。按 gates 下执行名查输出和退出记录，以 gate-sources 中的差异和摘要还原各轮输入。

2026-12-21 本地验收完成。按包内路径统计，移出 322 路、新增 6 路，含两处更名，净减 316 个文件、23,985,389 字节。现行账本 4,263 个文件，review 和 pending 各零。合并及远端检查以本批 PR 记录为准。
