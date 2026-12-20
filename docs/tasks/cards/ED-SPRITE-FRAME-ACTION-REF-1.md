# ED-SPRITE-FRAME-ACTION-REF-1 — 删除源帧时保留动作引用

Status: done
Phase: phase2
Owner: Codex
Coding Owner: Codex
Last reviewed: 2026-12-20
Template: task-card-v1 / 1.0.0

## 目标

删除大世界精灵的源帧时避免让场景或脚本继续指向消失的动作。

## 范围

[前批](QUALITY-PAL-SCRIPT-HOSTS-1.md) 的大世界精灵源帧查看器、替换命令和删除引用保护。未授权自动改写实体页、脚本、资源格式和战斗用帧。

## 前提与证据

已有用途编辑在 UpdateSpriteCommand 提交时核对实时引用。查看器另走 planWorldSpriteFrameDeletion 与 ReplaceSpriteAssetCommand。删去动作唯一帧时，后者只检查帧数、旧版本和共享定义快照。[工程编辑约束](../../phase2/specs/editor-architecture.md) 要求使用当前引用保护删除操作。

## 验收

已引用动作不消失，旧字节、定义和历史不变。重做也需检查最新引用，已解除引用的动作仍可随最后一步删除。余下步骤的帧重排与撤销不变。

## 状态与交接

### 前批取证时点

viewer-deleted-action-red 在可打开且可保存的三帧工程中经实际查看器删除第 1 帧，界面报成功。viewer-deleted-action-save 对同一操作再核，动作已消失，实体页仍引用 open，正式保存校验报精灵 gate 不存在动作 open。普通 PAL 作者操作未核，处理方式待裁定。

### 本批执行

用户已裁定。最后一帧若仍有引用，提示先解除绑定并保留图片。Codex 复核调用和隔离证据，build allowed。

定向验收及复验入口见[重导批次的帧引用与编辑](QUALITY-PAL-REIMPORT-1.md#帧引用与编辑)。

本次范围已核。统一检查及证据边界见[本批验收](QUALITY-PAL-REIMPORT-1.md#本批验收)。
