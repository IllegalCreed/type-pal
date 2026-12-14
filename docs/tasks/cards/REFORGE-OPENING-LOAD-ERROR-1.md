# REFORGE-OPENING-LOAD-ERROR-1 — 标题读档IO失败的悬空拒绝

Status: done
Owner: Codex
Coding Owner: Codex
Last reviewed: 2026-12-14
Template: task-card-v1 / 1.0.0

2026-12-05 用户裁决沿用启动错误页。标题菜单在存档目录或缩略图失败时释放本次资源并通知启动壳。初始登记和旧任务边界保留在原文引述。

## 目标

- 核实标题读档入口如何承接真实存储 Promise rejection：真实存储读 Promise 允许拒绝，但标题菜单 `void enterLoad()` 未承接读取 meta/thumb 与缩略图解码异常。目标是失败由菜单生命周期显式承接，不悬空、不误报读档成功。
- 本卡是 2026-10-01 已登记的 D-Q01-1 迁入当前 main 的现行入口摘要，不是 O/P/Q 收口追加的新任务；O/P/Q 测试卡关闭不关闭这个产品缺陷。

## 范围

- 修改标题菜单的存档浏览失败归属与直接回归，复用现有启动壳错误画面。沿用现行存档格式、存储实现、局内读档和现有启动入口。

## 状态与交接

- `build allowed`。用户批准现有错误页后由 Codex 在独立治理树修复。标题活动期间的错误连同原异常返回给启动壳，启动壳继续绘制原错误页。失效的异步读取和解码由旧标题菜单结束。
- 正式反例和相邻启动、正常读档、无图槽、音乐收尾通过定向复验。定向证据见[标题菜单复验](QUALITY-DOC-SOURCE-ADMISSION-1.md#reforge-标题菜单)。

## 前提与证据

- `packages/reforge/src/save/store.ts` 的真实 IndexedDB 读取，`opening-menu.ts` 的 `enterLoad`，`main.ts` 的标题菜单调用，`boot.ts` 的应用启动错误输出。
- 原完整卡、真值矩阵、诊断与交接固定于 `9ae1116e…`（quote 内链接保留）；最强替代解释（非法旧档/坏 PNG）已被原合法输入排除。

## 验收

- 正式入口从两份当前存档读取缩略图，第二份 I/O 拒绝后绘制原错误原因并退出菜单，释放首张位图、键和 RAF。
- 新局选定后的迟到解码失败不得覆盖后续画面。保留正常读档、缺图占位及音乐停止回归。

## 2026-12-05 当前治理树复演

基点 `3fa5113f162df23a3f497cc8d8c06f14054113d6`。从现行标题菜单的真实按键进入 read-only 浏览。用真实 MemorySaveStore 写入当前版本合法档与 PNG，先确认真实缩略图已存在，再让 I/O 端返回指定异常。正式探针同时捕捉外层 Promise 未承接原异常、Vitest 报告一条未处理拒绝。完整原件在 `content/opening-behavior-red.{stdout,stderr,json}`，JSON SHA-256 `edd43b66bdcb0badd709c690a40fd56f73c6440261995ad3d155ba06e44e7a61`，临时探针已清理。

用户选择沿用启动错误页后，`boot.test.ts` 通过真实菜单和 IndexedDB 存储两个合法槽位，只替换第二次缩略图读取。先运行正式反例，已读至第二槽，错误页断言失败，仍有一条未处理拒绝。修复后画面包含错误原因，首张缩略图关闭，菜单键监听和 RAF 已退场。另以独立延迟解码检验新局选择不被后来失败打断。定向 6 文件 37 项通过，stderr 零字节。可复验原件 `opening-startup-error-{red,green}.{json,stdout,stderr}` 保存在窗口复验包的 `content/` 目录。反例 JSON SHA-256 `a79af7f3dc35280dac6cd58e06d30adf3f0672d0fce07c5a241c24a8a9ae8d94`。

2026-12-14 本卡随[集中验收](QUALITY-DOC-SOURCE-ADMISSION-1.md#集中验收)收口。文件名对应[窗口复验包](QUALITY-DOC-SOURCE-ADMISSION-1.md#窗口复验包)内的路径。

## 原文保全

固定 source revision `fb83030c29ad9599c4135950d552d7c75ab3009f`，source SHA `855f682c2c45c3e30e2defd575b922aa3e4b406486739b8584c6569e41d22e20`；下方 quote 可逆回原始 UTF-8 字节。
<!-- original-source-quote:start -->
> # REFORGE-OPENING-LOAD-ERROR-1 — 标题读档IO失败的悬空拒绝
>
> Status: draft
> Phase: phase2
> Capability: runtime-io / opening-load-error
> Coding Owner: Unassigned（Codex后续窄准入）
> Reviewer: Codex
> Visual Verification Owner: Codex
> Visual Verification Timing: dev-functional
>
> ## 原有缺陷登记迁入当前main
>
> 本卡是2026-10-01已登记的D-Q01-1，不是O/P/Q收口追加的新任务。[原完整卡、真值矩阵、诊断与交接](https://github.com/IllegalCreed/type-pal/blob/9ae1116ec01308ef29f0b08c98f29ab1898ad034/docs/ops/tasks/REFORGE-OPENING-LOAD-ERROR-1.md)原样保留；本页是现行入口摘要，不追溯修改原报告。
>
> 前提：真实存储读Promise允许拒绝，但标题菜单的`void enterLoad()`未承接读取meta/thumb、缩略图解码异常。
> primary为`packages/reforge/src/save/store.ts:116-139`的IndexedDB错误分支、`opening-menu.ts:113-121,138`与`main.ts:460-518`真实调用。第一阶段机制/格式N/A；二阶段只核异步错误边界，遵守[READ-FIRST](../../phase2/READ-FIRST.md)。
> 原独立诊断用合法typed存档、m01 meta、有效PNG经真实MemorySaveStore写读，再仅让getThumb外部IO拒绝，结果1断言绿但1未处理拒绝/exit1，不拿reporter success=true当通过。原诊断是当时content20/SAVE8；Kimi的7faa9e7b短审在当前21/10静读，**本次测试收口没有重新运行该产品诊断或实现修复**。
>
> 最强替代解释为非法旧档/坏PNG；原合法输入排除它。若最新真实入口已catch/桥接外层Promise并收尾，或存储接口承诺永不拒绝，则推翻结论；产品开工前必须重新核最新main及Owner。
>
> ## 有限范围与未决项
>
> 目标是失败由菜单生命周期显式承接，不悬空、不误报读档成功。错误通知/画屏/重试与迟到ImageBitmap释放方案仍待独立设计与必要用户取舍。
> 没有产品build准入，不授权修改opening-menu/store、save schema、公共接口、兼容旧开发版本、真实存档/PAL数据、剧情或E2E。
> 原Kimi限额短审是设计/只读证据，不是实现accept；不续派它，不把本页变成新额度任务。
>
> 下一步由Codex单独核当前合法IO反例、生命周期与错误呈现方案，再决定build；先红后绿/零未处理拒绝/正常读档与返回回归/功能UI最小验证/静态零诊断不可省。
> 无下一位产品Agent提示词，保持draft。O/P/Q测试卡关闭不关闭这个产品缺陷，见[冻结交付入口](../../testing/archive/legacy/batches/glm-tenfold-triple/README.md)。
>
<!-- original-source-quote:end -->
