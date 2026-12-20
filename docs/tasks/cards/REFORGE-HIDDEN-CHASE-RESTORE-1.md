# REFORGE-HIDDEN-CHASE-RESTORE-1 — 隐藏中的跨实体追逐恢复

Status: done
Phase: phase2
Owner: Codex
Coding Owner: Codex
Last reviewed: 2026-12-20
Template: task-card-v1 / 1.0.0

## 目标

隐藏中的 NPC 没有活跃接触，读档后仍保持这一状态。再次出现时按现有续跑规则处理。沿用 SAVE12，不变更工程与存档格式。

## 范围

[前批](QUALITY-PAL-SCRIPT-HOSTS-1.md) 起点 84e65b5c5 的 Reforge 主壳和自动追逐保存回归。实际剧情可达性和玩家可见后果未知。保留暂停、共享脚本与跨指令等待的已有接触优先级。

## 前提与证据

[存档合同](../../phase2/specs/save-system.md) 要求记录已提交的活跃接触。脚本在 a/owner 上以 a/npc 为 self，追逐落步后隐藏 a/npc。refreshLifecycleProjection 已删除接触，首次 F5 的 chaseClaims 为空。F9 通过 preflight，startAutoRunners 不从空表恢复接触，接着 runChaseStep 的 continuation 在检查目标生命周期之前又登记了它。对照仅暂停时仍需登记。

## 验收

按真实按键完成两次写入，中间读回同场景，核自动游标和原始槽内容，覆盖隐藏发起者、隐藏目标、暂停、正常自身与跨叶等待。重现后继续核指令执行和旧状态释放。使用真实重开与相邻的预检反例。

## 状态与交接

### 前批取证时点

本批原件 auto-save-split 单红为读档现场 pendingChase 多出 npc。hidden-chase-slot 四绿一红，确认第二次提交 savedTimes 为 2，实际槽多出 owner → npc 的 chase 记录。当前只留正式反例，未改主壳。

### 本批执行

用户已裁定。隐藏期间不恢复接触，保留原进度至重新出现。Codex 复核调用和隔离证据，build allowed。

定向验收及复验入口见[重导批次的剧情交互和进度恢复](QUALITY-PAL-REIMPORT-1.md#剧情交互和进度恢复)。

本次范围已核。统一检查及证据边界见[本批验收](QUALITY-PAL-REIMPORT-1.md#本批验收)。
