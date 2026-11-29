---
testingSchema: 2
id: editor-map-workspace-sessions
evidence: domains/editor/map/map-workspace-sessions/evidence.json
---

<!-- testing-meta
{"schemaVersion":2,"id":"editor-map-workspace-sessions","sourceRefs":[{"path":"packages/editor/src/ui/MapMode.tsx","lines":"387-404","anchor":"} = useMapPointerGestureSession({","role":"caller","sha256":"9dbe359440f501fc72882cd12c546ea8f09024dc92c32452297a9c89ec3ca8a7"},{"path":"packages/editor/src/ui/map-pointer-gesture-session.ts","lines":"41-61","anchor":"export class MapPointerGestureSession","role":"contract","sha256":"c676de3e4169e4fcfdcce79eaab29ce2e1492b350ebecba2a6a5baaee5a7a898"},{"path":"packages/editor/src/ui/map-pointer-gesture-session.test.tsx","lines":"33-50","anchor":"describe('map pointer gesture session ownership'","role":"oracle","sha256":"af5274356e2894837db9cec381056f6a1d621b021a5a6ac755724bd8f722ecbd"},{"path":"packages/editor/src/ui/map-transform-session.test.ts","lines":"61-78","anchor":"describe('map transform session ownership'","role":"oracle","sha256":"98c6081e835fea43d0f4ad65627e40013a67b92f28522ce2aefc004dba2a9f4c"},{"path":"packages/editor/src/ui/map-workspace-view-session.test.tsx","lines":"36-53","anchor":"describe('map workspace view session ownership'","role":"oracle","sha256":"e3971a0649df27a6999c8f90a5b2bfc3efc32a0d2ae9845377b8cc95aa417901"},{"path":"packages/content/src/character.ts","lines":"169-171","anchor":"export const CONTENT_VERSION =","role":"version","sha256":"3c71fb776c4f926a910406f777d26581dd890de176b9552e213b188f4878b6ea"}],"publicCallers":["MapMode → pointer gesture session","MapMode → transform/view/stamp sessions → reducered command dispatch"],"legalInputs":["current MapMode project/map revision","trusted pointer session and pointerId","typed map command plan with revision guard"],"businessOracle":{"type":"editor-map-workspace-sessions","assertions":["pointer cancel/lost capture has zero command writes","clipboard/session state respects map and EditSession identity","stale structure confirmation cannot commit"]},"dedupe":{"result":"source-review-no-new-test-credit","against":["docs/testing/archive/legacy/ops/testing-records/architecture-continuation-integration.md","domains/editor/map/map-workspace-sessions/history/report.md"],"notes":"B2 report/evidence covers owner separation; pointer/transform/view tools remain legacy until their UI runner/cwd and temporary tree lifecycle are separately audited."},"revision":{"currentSha":"2aed1f0dbbbed8ce01cb3511315745ab1ccdf159","contentVersion":22,"minimumSaveVersion":11,"history":[{"revision":"2aed1f0dbbbed8ce01cb3511315745ab1ccdf159","date":"2026-10-04","action":"source-and-publication-audit","notRun":["runtime","E2E","coverage"]},{"action":"content23-acquisition-source-rebinding","base":"0973c2c25795fd2aacf78daedebb8d8f2a5113fc","date":"2026-11-07","evidence":"docs/tasks/evidence/N6B-ITEM-FLOWS-1-source-applicability.md","previousSourceRefs":[{"path":"packages/content/src/character.ts","lines":"168-170","anchor":"export const CONTENT_VERSION =","role":"version","sha256":"8d3d592d75e78c9559986b5747e7b2395aaac010bf8dde9d6ea5f164bba29a93"}],"scope":"核 content23、四类取物及其真实 caller 的来源适用性；保留原执行版本、候选、状态、断言与附件，不把历史录制改记为本轮通过。本轮运行与编辑器验证独立见 N6B-ITEM-FLOWS-1。"},{"action":"q2-project-victory-version-source-rebinding","base":"31cfe5387c5d555b05b05dc1987e7ed31022f3a3","date":"2026-11-14","evidence":"docs/tasks/evidence/E2E-Q2-1-battle-session-source-applicability.md","previousSourceRefs":[{"path":"packages/content/src/character.ts","lines":"168-170","anchor":"export const CONTENT_VERSION =","role":"version","sha256":"0a67777ed9a2ee576a292cb7281936e4f5183542877fbb170be8c82d19249259"}],"scope":"工程明雷胜利默认值只新增类型引用和可选字段。内容与存档版本声明逐字节一致，已刊主张和执行照原记录。"},{"action":"content-version-source-rebinding","base":"778928d199dc74768d0499d7a42081098bb2390d","date":"2026-11-19","evidence":"docs/tasks/cards/CONTENT-ACTOR-WORLD-INITIAL-SKILLS-1.md","previousSourceRefs":[{"path":"packages/content/src/character.ts","lines":"169-171","anchor":"export const CONTENT_VERSION =","role":"version","sha256":"b3137cdeeb8077ab7d8bf8f352ce1661e8173fbd17e316399e11148dfaf0c432"}],"scope":"仅更新未变的内容与存档版本声明指纹，沿用原执行、输入和结论。"},{"action":"editor-map-workspace-oracle-rebinding","base":"95cb39abefbc8a5caef6d9d0ba986f37b75157b5","date":"2026-11-29","evidence":"docs/tasks/evidence/QUALITY-EDITOR-CATALOG-RECIPES-1-map-sources.md","previousSourceRefs":[{"path":"packages/editor/src/ui/map-pointer-gesture-session.test.tsx","lines":"31-48","anchor":"describe('map pointer gesture session ownership'","role":"oracle","sha256":"0c6fc2f314bc9095f43fcd72aeed698b1db1627d3ef722430e4fbb8a3550f227"},{"path":"packages/editor/src/ui/map-transform-session.test.ts","lines":"37-54","anchor":"describe('map transform session ownership'","role":"oracle","sha256":"c340d78c5656124ccd73fd5220e5d09c6e3048451ddb264fb80929892ced4df3"},{"path":"packages/editor/src/ui/map-workspace-view-session.test.tsx","lines":"30-47","anchor":"describe('map workspace view session ownership'","role":"oracle","sha256":"8ec0b5e77923d806c5647f0971ead8810c22e0b42a1f92e79ee75000b0cf708f"}],"scope":"三处专测的现行源码坐标只随原片段移动。保全已刊历史执行、候选、断言和证据状态。"},{"action":"editor-map-pointer-owner-source-rebinding","base":"c08133c30f8e3aa5d991ddd1af9ec445f2381885","date":"2026-11-29","evidence":"docs/tasks/evidence/EDITOR-MAP-POINTER-OWNERSHIP-1-source-binding.md","previousSourceRefs":[{"path":"packages/editor/src/ui/MapMode.tsx","lines":"403-420","anchor":"} = useMapPointerGestureSession({","role":"caller","sha256":"a0f2dbdac3c4643cd68f8c6634b20989621860decfb83c561ec9339125ac4926"},{"path":"packages/editor/src/ui/map-pointer-gesture-session.ts","lines":"36-59","anchor":"export class MapPointerGestureSession","role":"contract","sha256":"15cbbf02f5c8001dae025a71d6e829228582f0dddb77578f7ef415db77f5925b"},{"path":"packages/editor/src/ui/map-pointer-gesture-session.test.tsx","lines":"33-50","anchor":"describe('map pointer gesture session ownership'","role":"oracle","sha256":"3eae838658f42fc09dda7d2221e54ecd7b2773bee62c47221fe77228ccb3f7bb"}],"scope":"现行引用绑定单指针画布会话及对应专测。原报告的业务判据、历史执行及版本仍取当时记录。"},{"action":"editor-map-workspace-picking-source-rebinding","base":"d9a4bd9001c370b4ffd7e24f4b8af26fd092113d","date":"2026-11-30","evidence":"docs/tasks/evidence/QUALITY-EDITOR-MAP-WORKSPACES-1-source-binding.md","previousSourceRefs":[{"path":"packages/editor/src/ui/MapMode.tsx","lines":"403-420","anchor":"} = useMapPointerGestureSession({","role":"caller","sha256":"219d4cb9e753e1cf787ddf01074a186c1304ada8afcd96032ab17c72bf9769c6"}],"scope":"仅重绑逐字节一致的地图工作台指针调用片段。历史执行、候选、业务判据和版本沿用原记录。"}]},"evidence":"domains/editor/map/map-workspace-sessions/evidence.json"}
-->

# 编辑器地图工作区会话所有权

Owner: Codex
Status: current（source/publication scope；无新运行验收）
Last reviewed: 2026-10-15
Template: test-domain-report-v1 / 1.1.0

## Domain scope

本报告范围为 phase2/editor。MapMode → pointer/transform/view/stamp sessions；EditSession 与 map revision 是不同身份门。
本次按实际正文与 caller 核类型；catalog已纠正阶段/引擎分类，原候选、版本、日期和执行结论不改。

### 复核范围与结论

Historical browser path was a minimum functional check only; native clipboard and full visual matrix remain explicitly unverified. This source audit preserves that limit.

本轮结论为当前源码接线与历史出版记录已核读。没有重跑运行时、旧反控、浏览器或覆盖率；历史证据不可因文档治理升级为当前动态验证。

2026-10-11 E2E 合入核读：sourceRefs 绑定当前 content22 / minimumSave12 源文件；candidateSha、versions、history、runtimeExecution 和历史计数保持原批次含义，不晋升为 SAVE12 运行时或 E2E 通过。

## Claim matrix

下表是待由相应业务执行验证的合同义务，原配对 evidence 的 source-backed 不因本次排版变为 runtime-backed。

| 合同义务 | 原证据范围 | 本次停止线 |
|---|---|---|
| cancel/lost capture 不产生 command 写入 | 原 sourceRefs / 历史报告和配对 evidence | 本次未重新执行 |
| clipboard/session 尊重 map 与 EditSession 身份 | 原 sourceRefs / 历史报告和配对 evidence | 本次未重新执行 |
| 过期 structure confirmation 不提交 | 原 sourceRefs / 历史报告和配对 evidence | 本次未重新执行 |

## Inputs and fixtures

合法输入为 当前 project/map revision、可信 pointerId 与 typed map command plan。损坏记录或内部突变反控不冒充产品合法输入；报告不新造fixture或测试数量。

### 真实 caller、输入与业务 oracle

- `packages/editor/src/ui/MapMode.tsx:387-404`（caller；anchor `} = useMapPointerGestureSession({`）
- `packages/editor/src/ui/map-pointer-gesture-session.ts:41-61`（contract；anchor `export class MapPointerGestureSession`）
- `packages/editor/src/ui/map-pointer-gesture-session.test.tsx:33-50`（oracle；anchor `describe('map pointer gesture session ownership'`）
- `packages/editor/src/ui/map-transform-session.test.ts:61-78`（oracle；anchor `describe('map transform session ownership'`）
- `packages/editor/src/ui/map-workspace-view-session.test.tsx:36-53`（oracle；anchor `describe('map workspace view session ownership'`）

公开调用链：MapMode → pointer gesture session；MapMode → transform/view/stamp sessions → reducered command dispatch。合法输入：current MapMode project/map revision；trusted pointer session and pointerId；typed map command plan with revision guard。

业务判据：pointer cancel/lost capture has zero command writes；clipboard/session state respects map and EditSession identity；stale structure confirmation cannot commit。这里是对既有测试合同的核读，不是新增测试或历史运行真实性再认证。

## Results and gaps

旧最小浏览器验证不覆盖原生剪贴板或完整视觉矩阵；本次没有操作地图。
下方原“当前内容22/保存11”描述2026-10-04出版审计revision；现行二阶段源常量为content22/minimumSave12，
不因此更新旧candidate/versions或授予新通过。D1的一阶段合同另有其GameState/原版轴，不从该出版元数据推导存档兼容。
原工具“remain legacy”说明按其审计日期读取，今天的位置/清理状态须查迁移账与实际caller，不能从旧叙述自动继承。

### 排重和处理理由

B2 report/evidence covers owner separation; pointer/transform/view tools remain legacy until their UI runner/cwd and temporary tree lifecycle are separately audited.

工具逐项核对见 [wave2 tool audit](/docs/testing/archive/migrations/testing-domains-20261004-wave2-tool-audit.json)：pointer/session mutants 的 `packages/editor` cwd、coverage environment import、临时 loader 和公开 runner 已核；工具保留 legacy，待临时树生命周期单独迁移。

保留唯一历史 report/evidence；当前索引与报告 supersede 原平面材料的导航和当前状态口径，原失败、warnings、计数和候选 SHA 均由 [历史报告](history/report.md) 和 [原始机账](history/evidence.json) 保留。


### 证据与 revision

[配对文档核读证据](evidence.json)记录 source hashes。原始材料迁移前 hash 在 [迁移计划](/docs/testing/archive/migrations/testing-domains-20261004-wave2.json)；当前内容22/保存11，历史内容20/保存8不升级。

2026-10-04：基线 2aed1f0dbbbed8ce01cb3511315745ab1ccdf159，迁移+source audit；未重新执行产品，原作者验收与历史 counter 按旧记录保留。

## Quality gate

本次仅运行文档结构、链接、配对 publication consumer、source/after SHA 与全仓静态门；不改产品、旧测试或coverage。
缺当前runtime/UI/E2E/视觉/覆盖证据继续保留为限制，不以静态绿色关闭原历史counter或提升catalog状态。
