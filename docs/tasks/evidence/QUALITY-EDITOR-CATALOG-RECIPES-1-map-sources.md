# 编辑器地图工作区的测试来源回绑

Status: recorded
Owner: Codex
Last reviewed: 2026-11-29
Template: evidence-receipt-v1 / 1.0.0

## 证据身份

基点 `95cb39abefbc8a5caef6d9d0ba986f37b75157b5`，源码候选 `758f49b6c6717a45993885f4a05dbddec2db7b44`。本记录绑定三个现行测试入口，与原测试目录、报告及证据成对使用。

## 来源与输入

| 旧源码 → 新范围 | 固定文件 SHA-256 |
|---|---|
| `packages/editor/src/ui/map-pointer-gesture-session.test.tsx:31-48` → 33-50 | `0c6fc2f314bc9095f43fcd72aeed698b1db1627d3ef722430e4fbb8a3550f227` → `3eae838658f42fc09dda7d2221e54ecd7b2773bee62c47221fe77228ccb3f7bb` |
| `packages/editor/src/ui/map-transform-session.test.ts:37-54` → 61-78 | `c340d78c5656124ccd73fd5220e5d09c6e3048451ddb264fb80929892ced4df3` → `98c6081e835fea43d0f4ad65627e40013a67b92f28522ce2aefc004dba2a9f4c` |
| `packages/editor/src/ui/map-workspace-view-session.test.tsx:30-47` → 36-53 | `8ec0b5e77923d806c5647f0971ead8810c22e0b42a1f92e79ee75000b0cf708f` → `e3971a0649df27a6999c8f90a5b2bfc3efc32a0d2ae9845377b8cc95aa417901` |

## 断言与业务 oracle

三个已刊代码片段逐字节一致。生产 MapMode 及指针会话的源码引用仍取原锚点。来源的三个测试文件分别补足窗口失焦、合法剪贴板与确定的移动坐标、重置时关闭草稿入口；各自的本轮验证见原治理卡。

## 结果

三份现行载体只更新源码地址和一次来源履历。历史的运行、版本、候选与业务判据保持其原有含义。

## 限制与复核

`pnpm check:testing-docs` 检查实际来源。文档位置门另复算固定新旧片段和元数据，位移一行的负例必须被拒绝。复验原件归[原治理窗口](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md)。
