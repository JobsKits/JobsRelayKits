# JobsRelayKits · 构建与发行

![Jobs出品，必属精品](https://picsum.photos/1500/400)

<!-- jobs-toc:start -->
<!-- jobs-toc:source {"v":2,"token":"[toc]"} -->
<details>
<summary>📚 目录（点击展开 / 收起）</summary>

- [🔥 前言](#%E5%89%8D%E8%A8%80)
- [一、选包与触发](#matrix)
- [二、构建与验收](#gates)
- [三、本机编译、调试和离线部署](#local)

</details>
<!-- jobs-toc:end -->

---

## 🔥 <span id="前言">前言</span>

> 当前总行数：19（有效行，不计空行、以 # 开头的行和代码围栏行，代码正文计入）

[CI 工作流](../workflows/CI.yml) · [发布工作流](../workflows/Release.yml) · [制品清单](./assets.json) · [验收工具](../../测试/平台验收/README.md) · [部署说明](../../部署/README.md#commands)

## 一、<span id="matrix">选包与触发</span> <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a>

分支推送、拉取请求及手动 CI 运行三个常规目标。推送版本标签或在 Release 工作流手动指定已有标签后，按同一提交复用 CI，完成全部 11 个目标。手动运行选中的分支或标签必须指向该提交。示例 `v0.1.0` 和 `v0.1.0-rc.1` 均要求两个 Cargo 清单的版本为 0.1.0。

| 产物前缀均为 JobsRelayKits- | 系统与架构 | 运行范围 |
| --- | --- | --- |
| MacOS | arm64、x86_64，ZIP | 常规验 Apple 芯片，发布增加 Intel |
| Windows | x86_64，ZIP | 常规及发布 |
| Ubuntu | x86_64、arm64，tar.gz | 常规验 x86_64，发布增加 arm64 |
| Debian、RockyLinux、AlibabaCloudLinux | 每种 x86_64 和 arm64，tar.gz | 发布，分别在对应架构的 Linux 容器执行 |

[目标选择](./plan.mjs)对照[系统与架构](./targets.mjs)和独立清单。目标主机运行 [**Rust**](https://www.rust-lang.org/) 1.95.0、C++17、[**Node.js**](https://nodejs.org/) 24。容器使用同架构工具链、只读源码和独立临时目录。实际系统和架构必须符合，缺镜像或依赖直接失败。容器共享主机内核，不代表已验证原生系统服务。各压缩包只含两个可执行文件、二进制摘要 `SHA256SUMS` 和带提交及环境信息的 `BUILD.json`。不包含私钥、运行配置、官网或编译环境，未作发行签名或公证。

## 二、<span id="gates">构建与验收</span> <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a>

- [构建程序](./build.mjs)按锁文件执行格式检查、Clippy、常规测试和中继真实计时测试，构建两个程序与路径联调工具。对成品跑平台验收、同机路径切换、回收和 UDP／TCP 压测。普通 CI 每种入口 4 对、各 120 次，发布每种 8 对、各 1,000 次。两端均须完成，残留分配或丢弃阻断交付。
- Ubuntu x86_64 另跑 [WireGuard 参考端](../../代码/项目代码/mesh/tests/WireGuardGo/go.mod)、官网回归及 [Chrome 双节点验收](../../测试/浏览器/README.md#pool)。独立参考端只在这个任务启用。各平台的脱敏验收数据归入 Actions 的 `checks-*`，保留 7 天。
- 所有目标通过后才汇总该次运行的 `packages-*`。核验附件名称、数量、格式与摘要，生成外层压缩包校验清单和更新说明。只创建草稿，上传后再次核对远端摘要。若已有同名草稿或版本，停止并人工核实。发布脚本不会自动创建标签、覆盖附件或公开发布。上传中断可能留下不完整草稿，排查后再决定如何处置。

## 三、<span id="local">本机编译、调试和离线部署</span> <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a>

按[两个程序的构建、校验和离线启动说明](../../部署/README.md#local-build)准备根目录 `发布包/`。新克隆不会包含这个本机目录。

[本地压测证据](../../.项目相关报告/负载与权限回归/README.md)与 [GitHub 托管运行](https://github.com/JobsKits/JobsRelayKits/actions)单列。发布流程的本地演练不会上传文件或代替平台验收。

<a id="🔚" href="#前言" style="font-size:17px; color:green; font-weight:bold;">我是有底线的➤点我回到首页</a>
