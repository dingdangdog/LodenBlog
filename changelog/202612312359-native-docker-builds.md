# Docker 发布改用原生 AMD64 和 ARM64 构建

## 问题

[v2.0.5 的发布任务](https://github.com/dingdangdog/LodenBlog/actions/runs/52897461660/job/163763929257) 超过 6 小时，被 GitHub Actions 取消。AMD64 镜像已完成构建，借助 QEMU 运行的 ARM64 构建停在 Vite 转换客户端模块的阶段。两个架构都输出了 Browserslist 数据过期警告。

## 变更

- 两个架构分别使用原生运行器和独立缓存，每个构建限时 30 分钟。
- 按镜像摘要拉取并检查两个架构的 `NUXT_PUBLIC_VERSION`。两者通过后才合并镜像清单，发布版本标签和 `latest`。
- 镜像发布成功后再创建 GitHub Release 和同步 `package.json` 版本。

## 验证

- `actionlint` 检查通过。用模拟 Docker 命令验证了标签格式、两个架构的版本校验、缺少摘要时中止发布，以及生成的多架构发布命令。
- 真实双架构构建和 Docker Hub 发布仍需在包含此变更的版本标签上验证。
