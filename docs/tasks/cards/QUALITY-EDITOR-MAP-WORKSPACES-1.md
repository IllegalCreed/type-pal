# QUALITY-EDITOR-MAP-WORKSPACES-1 — 编辑器地图和场景工作台治理

Status: review
Phase: phase2
Owner: Codex
Coding Owner: Codex
Last reviewed: 2026-11-30
Template: task-card-v1 / 1.0.0

## 目标

按工作台的选取、呈现、作者命令和资源生命周期核对地图与相邻场景实现。分离只读投影、交互状态和持久作者编辑，按实际职责组织测试及夹具。

## 范围

从 `d9a4bd9001c370b4ffd7e24f4b8af26fd092113d` 接续 `codex/code-quality-94-102`。先收口[原留审夹具](QUALITY-EDITOR-NAVIGATION-MAP-REVIEWS-1.md#两份共用夹具的后继裁定)。首个 pending 切片核地图宿主和测试，再核画布呈现以及同一素材通道的场景宿主与专测。跨工作台或涉及更复杂交互时缩小切片。

## 前提与证据

按[地图资源与可撤销编辑合同](../../phase2/specs/editor-architecture.md#地图资源与可撤销编辑)核真实 `App` 与作者会话接线。[上轮地图编辑命令](QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md)的变换、选择和图章证据按实际适用范围引用。已有 012／013 候选及当前初态、公共脚本活动卡的产品路径保持既有 Owner。入手前逐切片复核相邻活动差异。

## 验收

逐文件写明八维及行级事实、命名和组织裁定、原判据与实际执行。旧模型或卡号命名按生产职责合并、拆分或重命名。可证缺陷先红后绿，必要的用户取舍单独核证；只改接线时测试保持其账本状态。按约百个实际完成的原 pending 文件集中运行官方重型门，全部诊断为零后发布。

## 状态与交接

2026-11-30 Codex build allowed。首片写入范围为地图工作台与对应测试，按真实职责必要的新模块同片审核。场景台和共享渲染扩围先验当前 Owner。基点 3,845 tracked／2,205 closed／2 review／1,638 pending，两夹具退役后单独对账。

## 分片执行记录

- 原留审夹具按职责改为直接引用，原入口退役，52 个测试文件的导入迁移沿用原账本状态。地图工作台提取命中和选区呈现；旧通用专测按目录、图层、选择、图章与布局职责拆分。资源及地图准备合同由独立用例验证。
- 场景删除撤销的红例证实已加载地图会丢失。修复后现场只恢复场景和目录，保持后来加载的地图及 revision。其他场景命令测试改用已通过正式装载与保存校验的工程，旧 AI 后缀测试迁到命令准入和实际场景生命周期。
- 存档恢复、连接租约、并发读取、打开身份与 ZIP 验证各属独立边界。使用真实作者目录、独立磁盘前缀、独立 ZIP 校验和与真实 Vite 路由装配。氛围组件将颜色草稿与作者会话写入分开；测试分别核真实作者历史、正式引用、预览交接与实际视图输入。
- 已留正式反例的后续产品裁决分别见[场景触点提交](EDITOR-SCENE-CANVAS-POINTER-OWNERSHIP-1.md)、[舞台初载版本](EDITOR-STAGE-LIVE-MAP-REVISION-1.md)和[最近项目数据库连接](EDITOR-WORKSPACE-RECENT-CONNECTION-1.md)。这些产品调整各自待裁决，其余模块继续。
- 逐文件判据、路径归属和执行身份随本卡归档。集中门从本窗的固定候选运行。

## 逐文件验收

基点为 d9a4bd900，产品与测试候选为 84fa7749。按基点 live 表和候选 Git 路径逐一核对，原 pending 中 69 个验证保留、29 个按职责退役，共完成 98 个。44 个后继路径独立取证。13 个历史 closed 路径本次补读，另有一处历史关闭撤回。原两处共用夹具的 review 均按旧入口退役收口。52 个测试文件及 4 个间接夹具的导入迁移沿用既有状态。

[单一执行归档](../evidence/QUALITY-EDITOR-MAP-WORKSPACES-1.tar.gz)包含 path-index.json、五份逐文件八维记录、用例去向、通过及失败原件、反控补丁与独立复验入口。首次圈复杂度与重复读路径定位见索引的范围说明。包内合计新增 44 个路径、移除 31 个旧路径，生产、测试与测试配置的净字节变化为 -82,871。旧字节由基点 Git 对象恢复。

- 真实场景删除红例显示撤销覆盖较新地图，后继只恢复本命令拥有的场景与目录。合法工程的场景生命周期及相邻测试已通过。
- 地图命中职责从工作台宿主抽出，单次手势只计算一次命中。选区临时绘制和缓存独立，实际作者提交由原会话持有。启动入口、色彩草稿、克隆库存、连接测试和写入的 author 路径分别整理。
- 画布、相机、素材、叠加和静态投影各自采用真实调用。26 套末片定向测试共 204 项通过，无诊断。移去旧发布保护的两个反控分别覆盖不同 mapId 和同 mapId 换 sourceKey，两例只红在实读 16 格旧图；恢复后完成原回归。
- 当前作者历史及保存投影使用实际 loader 和正式重开，区分脚本正文所有者、主会话结构及事务提交。传输进度以实测目标字节为判据。拒绝路径和目录身份均保留原始结果。

## 留审处置

九项进入 live review。三项有精确业务红例，等待对应产品取舍。SceneCanvas 的第二触点错误提交见[触点归属](EDITOR-SCENE-CANVAS-POINTER-OWNERSHIP-1.md)。舞台首次发布旧地图见[地图就绪版本](EDITOR-STAGE-LIVE-MAP-REVISION-1.md)，MapMode 的适应视图与 AmbienceScenePreview 的地图读取继续核消费者。最近项目的 IDB 读取与 abort 结束均漏关本次连接，见[连接所有权](EDITOR-WORKSPACE-RECENT-CONNECTION-1.md)。

startup-entries 的 requireDefaultEntry 与 editor-asset-reader 的 urlFor 缺生产消费者，需要接口处置。use-scene-workspace-session 的空场景返回类型需和活跃 App Owner 交接。script-editor-projection 的只壳实体含页时可形成不闭合作者结构，正式编辑可达性未证实；同文件另有无仓内消费者的投影包装。继续核真实命令发出的 shell 与保存诊断时点。

## 集中质量门

合并前按同一治理分支的最终候选执行 pnpm check、官方覆盖率 ratchet、protected fast、lint-zero 和账本，配对[地图指针装配来源回执](../evidence/QUALITY-EDITOR-MAP-WORKSPACES-1-source-binding.md)。候选记录和每门原件随集中执行落定。历史门禁沿用原始结果。
