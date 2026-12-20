# GAME-RIX-BUILD-OUTPUT-1 — DOS 音源重建保护

Status: done
Phase: phase1
Owner: Codex
Coding Owner: Codex
Last reviewed: 2026-12-20
Template: task-card-v1 / 1.0.0

## 目标

保护重建前的可用音源和其它目录中的文件，保持既有编译版本和游戏加载接口。

## 范围

[重建脚本](../../../scripts/audio/build-rix.mjs)及定向回归。不编辑第三方源码、现有二进制或游戏播放逻辑。

## 前提与证据

[前批](QUALITY-PAL-SCRIPT-HOSTS-1.md)的 rix-probe 在七个临时目录运行原命令，以可控的编译器替身分别提供版本和输出。版本 4.0.230 误匹配。链接文件及链接目录均覆盖外部哨兵。编译中断和无效字节导致非零退出但旧件已被覆盖。仅含文件头的空模块无导入却缺少[播放入口](../../../packages/game/src/shell/rix/kernel.ts)，命令也返回成功。探针成功代表已采集，保留逐项的子进程退出与字节结果。

## 验收

按[编译约定](../../../packages/game/vendor/rix/README.md)核对版本和只读输入。拒绝输出路径上的链接，独立新文件通过模块与接口检查后才置换。用成功、编译失败、校验失败和异树哨兵证明实际结果。原生样本和 Worklet 继续通过。

## 状态与交接

### 前批取证时点

生成物写入边界待裁定。当前受管内核摘要仍等于[历史发布](../evidence/game-rix-music-1/README.md)的 40c1a1df2abc0f8d5a4518a50abe281edc219afb937f5e3eb64c3dd4c6815c13。本机历史临时 SDK 路径已不存在，未声称重新编译。

### 本批执行

用户已裁定。保护可用旧文件，拒绝链接，只在版本和编译结果校验后替换。Codex 复核调用和隔离证据，build allowed。

定向验收及复验入口见[重导批次的音源重建](QUALITY-PAL-REIMPORT-1.md#音源重建)。

本次范围已核。统一检查及证据边界见[本批验收](QUALITY-PAL-REIMPORT-1.md#本批验收)。
