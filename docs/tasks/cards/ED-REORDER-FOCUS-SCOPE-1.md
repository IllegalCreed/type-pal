# ED-REORDER-FOCUS-SCOPE-1 — 排序后切换对象的键盘焦点

Status: done
Phase: phase2
Owner: Codex
Coding Owner: Codex
Last reviewed: 2026-12-20
Template: task-card-v1 / 1.0.0

## 目标

排序完成后焦点跟随同一逻辑项。切换对象后不允许上一对象把焦点拉回同名图层。

## 范围

[前批](QUALITY-PAL-SCRIPT-HOSTS-1.md) 的排序组件及图层面板回归。限制于已提交排序后的焦点恢复，不调整图层数据、历史或布局。

## 前提与证据

[设计系统 DS-C.4d](../../phase2/specs/editor-design-system.md) 要求同一逻辑项恢复焦点。App 的地图页沿用 MapMode，点地图目录后按地图编号切换图层作用域。组合库另按模板编号重挂。组件在下一绘制帧查找同名手柄时未校验作用域，切换只清拖动过程。

## 验收

同对象移位后即使中途删去另一项也跟随原键。更换作用域后保留新对象已选控件，旧任务释放。取消、滚动和拒绝排序仍按原合同。

## 状态与交接

### 前批取证时点

reorder-focus-scope 在正式 LayerStackControls 切换两个作用域，两者图层同名，第一张提交一次。第二张聚焦地板，推进一帧后实际跳到物件手柄。仅证明受控帧的面板行为，未证明常规速度点击可触发。实现待裁定。

### 本批执行

用户已裁定。更换地图时保留新地图的焦点。同一地图跟随移动项。Codex 复核调用和隔离证据，build allowed。

定向验收及复验入口见[重导批次的检查器和面板](QUALITY-PAL-REIMPORT-1.md#检查器和面板)。

本次范围已核。统一检查及证据边界见[本批验收](QUALITY-PAL-REIMPORT-1.md#本批验收)。
