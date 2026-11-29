# EDITOR-MAP-DOCUMENT-LOOKUP-1 — 作者地图查表与原字节复制

Status: review
Phase: phase2
Owner: Codex
Coding Owner: Codex
Last reviewed: 2026-11-29
Template: task-card-v1 / 1.0.0

## 目标

让地图登记、懒加载、地图工作区及保存准备按真实作者地图查找。已登记但未加载的地图走原文件复制。

## 范围

当前 Editor 的地图资产命令、工作副本、懒加载和保存准备、工作区的临时选择，以及对应专测。沿[现行地图合同](../../phase2/specs/editor-architecture.md#地图资源与可撤销编辑)。两份共享夹具、场景预览宿主和 PAL 工程文件由各自现有入口持有。

## 前提与证据

`validateMapIndex` 接受 `constructor`。四条正式反例在修复前的 `79df97c3c` 复现，空白项目经现行 Reforge reader 加载。登记命令把对象继承项当成已登记，重开懒读把函数当成现有地图，原字节复制在序列化时失败。地图工作区的独立字典对相同 ID 缺默认选择。

## 验收

真实项目可登记和撤销合法 ID，实际未加载项能读取正文，未打开的内容按原字节复制。工作区默认选择、按 ID 独立编辑及移除可复验。相邻地图历史、写入所有权及 UI 核回归。

## 状态与交接

2026-11-29 用户批准一起修复登记、读取和保存准备并验证字节复制。Codex build allowed。沿现有写入和资源生命周期推进。

候选 `311179bd2` 让作者工作副本的地图正文查找表只含已加载的真实项。地图 UI 临时选择字典单独按其真实定义查找。四条正式失败全部转绿，Editor 相邻 7 套 138 项通过。原件与后续验证见[地图命令治理](QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#定向验收与下一片)。
