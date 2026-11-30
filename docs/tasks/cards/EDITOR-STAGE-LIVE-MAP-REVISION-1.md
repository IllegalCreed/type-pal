# EDITOR-STAGE-LIVE-MAP-REVISION-1 — 场景舞台就绪时采用当前地图

Status: done
Phase: phase2
Owner: Codex
Coding Owner: Codex
Last reviewed: 2026-11-30
Template: task-card-v1 / 1.0.0
Visual Verification Timing: functional

## 目标

让场景画布和静态氛围预览在素材读完时采用已经提交的地图编辑。区分可重用素材与当前作者文档。

## 范围

审核 `useSceneAssets` 的地图发布次序及直接消费者。改变瓦片集登记时仍遵循真实资产失效边界。复用现有异步归属和字节替换合同，由[父卡](QUALITY-EDITOR-MAP-WORKSPACES-1.md)统一归档。编辑命令、共享脚本、项目写盘格式和资源管线归原路径。

## 前提与证据

在真实空白工程的瓦片集字节读取门停住舞台，期间经 `ApplyProjectMapPatchCommand` 把第一层第一格高度更新为 `9`。读取完成后作者文档已有 `9`，`useSceneAssets` 却发布不含该高度槽的旧文档。原因为修改引用的 effect 在素材准备期间看到空 `loadedRef`，迟到闭包发布时仍携带第一版地图。`SceneCanvas` 和 `AmbienceScenePreview` 消费该发布值。正式失败执行名为 `scene-stage-live-map-red`，同文件四条已有工作流通过。

## 验收

在派发真实修改及释放素材读取后，首个 ready 快照即为新地图，同资源只读一次。保全跨项目／地图迟到结果、真实记录替换、磁盘失败及正常回退。核消费画布实际使用首个 ready 地图。

## 状态与交接

2026-11-30 首次留审时，Codex 固定正式失败反例并登记裁决边界。

2026-11-30 首次就绪读取当前地图，同素材请求可复用。定向和视图回归 34 项通过。 [后继定向回执](QUALITY-EDITOR-PROJECT-AUTHORING-1.md#留审验收)。
