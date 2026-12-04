# PHASE2-DEV-ASSET-STREAM-LIFECYCLE-1 — 二阶段本地素材读取与响应清理

Status: done
Phase: phase2
Owner: Codex
Coding Owner: Codex
Last reviewed: 2026-12-02
Template: task-card-v1 / 1.0.0

## 目标

核实 Editor 与 Reforge 开发和预览中间件读素材失败后的 HTTP 响应、文件流归属及后续请求。归入[当前代码治理](QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md)集中验收。

## 范围

真实入口是两包 Vite 的 `serve-extracted` 与 `serve-projects` 中间件。候选借用 Game 已验证的原生流清理合同。候选范围只覆盖本地 HTTP 传输，工程内容、资源字节、缓存及类型响应策略沿现行合同。 [Game 来源卡](GAME-ASSET-SERVER-READ-FAILURE-1.md)

## 前提与证据

在隔离子进程使用 `loadConfigFromFile` 捕获真实入口。原生 `stat` 查询用本轮拥有的临时文件，实际打开使用唯一不存在的路径。六条定向中四条成功。两端正常读取及 Game 正控通过。Editor 和 Reforge 的正式失败用例分别因 `ReadStream` 未处理 `ENOENT` 使子进程退出。读取未写 `data/extracted`。

## 验收

头已发送前交错误给 HTTP 请求。头已发送后结束当前响应和流。客户端中途断开时释放在途原生读，后续请求继续可用。两个 Vite hook 都走真实 HTTP 验证，并复验项目保存状态及附属 JSON 头策略。

## 状态与交接

2026-12-02 已保留正式失败原件，等待用户对两端行为修复裁决。实现和账本状态尚未更动。活跃 E2E 维持原 Owner。

2026-12-02 用户批准沿用 Game 的处理。Codex build allowed。在三端共同的 HTTP 流边界复用已验证的清理逻辑，项目元数据与 MIME 的各端合同继续独立。暂未放宽文件定位和作者工程规则。

## 定向验证

三端实际开发和预览钩子 12 项通过，覆盖正常素材字节、发头前失败、客户端断连、发送部分正文后读失败，并逐次验证后续请求。Editor 与 Reforge 的项目状态及编辑附属 JSON 48 项通过，改用实际 HTTP 状态、缓存头和正文断言。严格检查三份 Vite 配置、文件流帮助函数和元数据专测的类型通过。三个验证运行未出现诊断。原始失败仍保留。源码导入使用实际 TypeScript 扩展名，经 Node 原生配置和三端真实 HTTP 联合验证共 17 项通过。集中门与回执见[父窗口](QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#集中门与下一步)。
