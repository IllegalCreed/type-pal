# QUALITY-FAST-TEST-IDENTITIES-1 — 覆盖率基线与同名用例的判别力

Status: done
Phase: cross-phase
Owner: Codex
Coding Owner: Codex
Last reviewed: 2026-12-21
Template: task-card-v1 / 1.0.0

## 目标

验证七包的 [fast 基线](../../../scripts/coverage/baseline.fast.json)确实描述提交版本。对照运行清单中重名用例的输入和断言，使每项失败能定位到业务条件。核查[测试治理](../../testing/governance.md)和[质量规范](../../engineering/guides/code-quality.md)的适用范围。

## 范围

只给基线本身记一个原待核路径。四份专测和一处配置注释另记复核增量。Codex 已核上游和看板归属，build allowed。采用 document-delivery-acceptance / 1.0.0。仅通过官方命令更新基线。保留实际工作负载、并发度、覆盖范围和规则。

## 前提与证据

以 `94aabce08` 的正式保护轮原件复算。七包 931 份源码、1,568 份专测、16,501 项。10 组同文件、同项目、同全名用例依靠 occurrence 区分。运行清单没有漏计，但位置序号不能解释发生故障的输入。一组是[商店合并](../../../packages/migrate/src/shop-author-merge.test.ts)，已随[重导批次](QUALITY-PAL-REIMPORT-1.md)按货单和增店条件区分。其余九组在下述四份专测中，共 104 条原用例、92 种完整名称。初次查验和单点反控用独立副本，交付时再核源码、执行及归属。

## 验收

按 [fast 执行器](../../../scripts/coverage/run.mjs)、[范围差异](../../../scripts/coverage/inventory.mjs)、[指标](../../../scripts/coverage/metrics.mjs)和[受保护基线](../../../scripts/coverage/protected-baseline.mjs)核对生成约束。快检保留失败身份、实际断言、输出和旧新对照。完整门在整批末尾运行。

## 状态与交接

### 逐文件核对

**覆盖率基线**。A 按 Git 跟踪路径和七包执行范围逐项核实，复算源码清单、配置、用例摘要与各个指标。B 无手写注释，版本和生成时间保留执行器实值。C 汇总归执行器，PR 比较使用独立主线提交。D 同一清单服务 ratchet 和保护轮，不能把本次候选当作主线。E 对照每个包的原始 Vitest 清单、逐文件报告与正式工具的反向用例。F 包名、文件、项目、完整用例名是复验入口。G 只存紧凑范围和计数，不另抄全量身份。H 可以按包重新聚合，区分测试更名、文件退出和分母变化。

**[覆盖率配置](../../../scripts/coverage/config.mjs)**。A 编辑器并发仍为 2，七包按默认顺序运行。B 旧注释把显式开启的并行方式误写成 CI 默认值，现已说明两种执行采用同一限制。C 选择归配置，包调度归执行器。D 原样复用范围和版本。E 对照 config 专测与两轮实测的执行摘要。F 文件与导出按配置职责组织。G 只改失实说明。H 配置摘要和逐包来源都能独立复算。

**[地图格位](../../../packages/editor/src/core/map-lattice-transform.test.ts)**。A 剪贴和指令微移都经过同一奇偶行位移。B 标题写明方向、起点或相对位置。C [会话](../../../packages/editor/src/ui/map-transform-session.ts)持有选择，专测只管坐标。D 保留八种方向起点与两种平移。E 两种起点跨行后应落在第 4 行第 3 列与第 5 行第 2 列，另按世界像素验证相对形状。把横向改成原始列差时旧新各两红。F 用格位而非用例序号区分。G 同一表内无重复输入。H 纯函数，独立期望值能定位奇偶误差。

**[预览移动](../../../packages/editor/src/core/playback.motion.test.ts)**。A 正式 Playback 首步区分触点、布局、位置和先设姿势，再看等待后的第二步。B 说明 32×16 菱形像素单位。C 时间由预览推进，原场景和脚本不持有游标。D 共用现行场景夹具，分开触碰续步与普通动作。E 四个同为 2 到 1 的结果分别缺触点、异位、四帧、显式姿势。只漏掉十像素横移时旧版仍过，现有八条在实际落点失败。F 按场景条件命名。G 去掉只能表明移动过的断言。H 手动推进和停止，核位置、高度与还原。

**[作者保存凭据](../../../packages/editor/src/core/author-save-store.test.ts)**。A [存储入口](../../../packages/editor/src/core/author-save-store.ts)读、查、写都解析凭据。B 注释说明非零进度和已发写入的合法阶段。C 解析与事务测试分开，IDB 夹具只模拟事件。D 复用合法凭据和现有签名。E 十五处单字段破坏先验合法对照，再验明确原因。staging 自己要求零进度和未发写入，旧例因此漏检负游标或非布尔值。空计划也曾遮住未知阶段。改用有封存计划的 applying 后，放行未来阶段、负游标、错误 issued 类型或混淆身份表的错误原因分别只红一条。F 标题同时含字段和值。G 同键不同值不能去重。H 每条新建凭据，数据库替身逐例还原。

**[实体触发](../../../packages/reforge/src/run-entity-trigger.test.ts)**。A [运行宿主](../../../packages/reforge/src/runtime-script-project.ts)在子活动观察与派发前都核同场会话。B 旧标题声称覆盖最终派发，原等待可早于观察。C 活动和游标由实际调度器持有，测试只换会话。D 沿用等待和实体场景夹具。E 交叉检查写标志和条件分支、观察前和派发前两个时机。分别移除第一道检查和最终派发前的检查，旧例两轮都绿，修订后各两红。另验父入口已派发、父尾与子副作用均未发生、原信号未取消、目标游标未提交和锁已释放。F 失败名包含时机和指令。G 原两项保留，新增两项对应另一处真实等待。H finally 解开受控等待并接住执行结果，避免断言失败残留任务。

### 复验入口

[独立记录](../evidence/QUALITY-FAST-TEST-IDENTITIES-1.tar.gz)按执行名存入口、输入摘要、退出及流，并按内容摘要复用同份字节。初版副本未带 PAL 工程数据、编辑器工具和已有测试依赖，类型检查失败，保留 tsc-editor.log 与 tsc-reforge.log。补齐原件后两包检查通过。前后版按 initial、final、root-restored 和交付版 delivery 识别。old 和 new 为反控，子调用最终观察按 root 的两份反控验收。重复跑的副本不计入新增用例。

在交付版本的根目录读回反控结果。第二条复算要求本机已有本次 fast 原始报告。运行另一版后应先核版本，不能混读。

```sh
bundle=docs/tasks/evidence/QUALITY-FAST-TEST-IDENTITIES-1.tar.gz
tar -xOzf "$bundle" witness.py | python3 - "$bundle"
tar -xOzf "$bundle" inspect.mjs | node --input-type=module - 0
```

### 本批验收

交付树四份专测为 106 项，106 个完整名称。七包正式 fast 清单的重名组归零。原有覆盖率工具、文件和配置没有退出。八个单点改动按对应业务断言失败。正式门原件和新基线统计见[同批验收](QUALITY-PAL-SCENE-INPUTS-1.md#s240-至-s293)。基线是运行生成物，不为非代码文件创建第二份指标表。
