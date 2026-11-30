# EDITOR-PROJECT-FILE-OWNERSHIP-1 — 项目文件集与作者表顺序

Status: done
Phase: phase2
Owner: Codex
Coding Owner: Codex
Last reviewed: 2026-11-30
Template: task-card-v1 / 1.0.0

## 目标

核合法作者项目从加载、编辑投影到保存的文件名和表顺序。逐项用真实输入证实是否应保留作者原值。

## 范围

`project-io.ts` 的导出文件集及增量文件存在判定，和作者表序关联的 Reforge 加载器。改动仅可在独立治理分支内进行。正式工程／存档格式、剧情数据及在飞 E2E 内容维持各自 Owner。

## 前提与证据

第二阶段的 `validateCurrentManifestStartup` 检查内容路径为非空相对字符串，文件源与只写授权管道处理实际目录文件。SDLPal 与第一阶段没有此作者项目格式。三种输入全部经真实 `openLocalProject` 或 `finishOpen` 成功。

1. 同名内置属性的 `__proto__` locale 文件可加载，序列化容器写入时缺失自有文件项。
2. 另一个合法根文件 `constructor` 改名后，新路径已保存，旧文件仍在。增量差异将继承属性误认为实际输出文件。
3. 原角色 ID 顺序 `hero, 10, 2` 经正常加载和未改动的序列化变为 `2, 10, hero`。加载器先按 ID 写进对象，编辑器再取对象值时采用整数属性顺序。

正式红例执行 `project-author-file-data-red` 为 3 个业务断言失败，既有 IO 5 项通过。新增真实 Save As 附属文件反例，并把顺序反例扩展到技能、两类精灵和敌队。修正扩展夹具遗漏的敌人精灵后，`project-author-file-data-complete-red` 的 5 个失败均到达业务断言。

## 验收

在真实绑定保存和另存为入口核对根文件更新、重命名后的删除、附属文件原字节和重开。使用数值形态 ID 核对作者表顺序，同时验证运行时按 ID 查找。边界变更沿用现有工程版本。

## 状态与交接

2026-11-30 用户批准修正实际文件名和保持作者列表顺序。Codex build allowed，持有 `project-io.ts` 与 `project-loader.ts`，五份活跃 E2E 候选没有路径交集。正式原件并入本窗归档。

作者工作副本采用已验证的五类有序数组，运行时仍从原有索引查询。保存文件集在单一容器记录路径归属，以自有条目判断替换、复制和删除。5 项正式回归和 59 项 Editor 定向相邻用例通过，Reforge 加载与试打配置 79 项通过，两包 TypeScript 零诊断。已随本窗通过集中本地质量门。[父卡回执](QUALITY-EDITOR-PROJECT-AUTHORING-1.md#质量门与交接)
