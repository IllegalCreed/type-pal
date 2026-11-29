# 地图指针会话的源码来源绑定

Status: recorded
Owner: Codex
Last reviewed: 2026-11-29
Template: evidence-receipt-v1 / 1.0.0

## 证据身份

基点 `c08133c30f8e3aa5d991ddd1af9ec445f2381885`，固定候选 `cb1e537056e2d069ed6e5ab9db0ada1a202783dd`。来源由实际地图画布、会话和紧邻专测绑定。

## 来源与输入

| 现行源码范围 | SHA-256 |
| --- | --- |
| `packages/editor/src/ui/MapMode.tsx:403-420` | `219d4cb9e753e1cf787ddf01074a186c1304ada8afcd96032ab17c72bf9769c6` |
| `packages/editor/src/ui/map-pointer-gesture-session.ts:41-61` | `c676de3e4169e4fcfdcce79eaab29ce2e1492b350ebecba2a6a5baaee5a7a898` |
| `packages/editor/src/ui/map-pointer-gesture-session.test.tsx:33-50` | `af5274356e2894837db9cec381056f6a1d621b021a5a6ac755724bd8f722ecbd` |

## 断言与业务 oracle

画布组装片段逐字节一致。指针会话把各手势交给唯一发起指针，画布取消和丢失捕获都走同一所有权检查。已刊测试仍验证画布只使用一份会话及同一格点只产生最终编辑。

## 结果

测试目录、报告和机器证据追加同一来源履历。原运行版本、判据及结论可从旧 Git 对象恢复。本轮真实画布的红例和修后结果归入导航与地图留审收口。

## 限制与复核

源码桥只承接表中三个固定路径和具体范围。通过型验证与原始反例见[指针任务](../cards/EDITOR-MAP-POINTER-OWNERSHIP-1.md)，历史地图证据仍以原执行范围为准。
