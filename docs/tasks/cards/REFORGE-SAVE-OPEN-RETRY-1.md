# REFORGE-SAVE-OPEN-RETRY-1 — 存档数据库打开失败后的再次访问

Status: done
Phase: phase2
Owner: Codex
Coding Owner: Codex
Last reviewed: 2026-12-14
Template: task-card-v1 / 1.0.0

## 目标

让临时打开失败后的下一次主动存档操作使用新的连接申请。

## 范围

`IndexedDbSaveStore.open` 的失败归属及现有主动读写入口。

## 前提与证据

运行时每次启动持有一个 `IndexedDbSaveStore`。修复前首个打开请求失败时，`open` 把已拒绝的 Promise 留在实例内，局内后续保存或读取也收到这次异常。现有调用方为各次操作分别报告完成或失败。

基点 `3fa5113f162df23a3f497cc8d8c06f14054113d6`。通过正式 `putSlot`、`listMeta` 以及相同实例的下一次 `listMeta` 复演。测试模拟第一次浏览器打开抛出 `UnknownError`，底层 IndexedDB 在之后已可用。两条并行请求均收到原异常，第三条仍失败。指定断言一红、相邻十八项通过。真实工程何时触发暂时不可用尚未证实。

## 验收

2026-12-05 用户批准在下一次主动操作时重试。 `build allowed`，Codex 单一写入。打开失败时释放连接申请，下次显式访问重新打开。并行等待继续共享同一次申请，正常已打开的连接继续复用，保存仍通过三表事务。

复验使用合法当前版本 payload，在失败后核空目录，再经同一实例写入并读回元数据、世界状态及缩略图。沿用既有独立项目、存档隔离和事务回滚专测。

## 状态与交接

复验 7 文件 73 项通过，stderr 零字节，Reforge typecheck 无诊断。原件与失败差异在窗口复验包 `content/` 下的 `save-open-recovery-{red,final}.{stdout,stderr,json}` 和 `save-open-recovery-test.patch`。红、绿 JSON SHA-256 分别为 `cc999afab8321fccf43e4bcda9bcaddc6c8c391f8405856483cca777d7de7d21`、`d7ef577628fd055f8c7edd31b6ad3ef5b317eb486f92e343eab55821d451c78c`。

2026-12-14 本卡随[集中验收](QUALITY-DOC-SOURCE-ADMISSION-1.md#集中验收)收口。文件名对应[窗口复验包](QUALITY-DOC-SOURCE-ADMISSION-1.md#窗口复验包)内的路径。
