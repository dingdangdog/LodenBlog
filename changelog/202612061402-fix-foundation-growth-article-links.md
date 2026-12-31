# 修正《成长的地基》文内旧 Markdown 链接

## 问题

导入连载时保留了源 Markdown 的相对路径，例如 `../05-4-5岁/05-好问题值得留下来.md`。站点按文章地址解析后，会打开不存在的 `.md` 路径。

## 变更

- 用源文件标题对应到 `foundation-growth-001` 至 `foundation-growth-138`，把文内连载链接改成 `https://www.lodenhu.com/post/{slug}`。
- `foundation-growth-135` 替换 18 处，`foundation-growth-136` 替换 1 处，`foundation-growth-137` 替换 41 处。
- 示例：`../05-4-5岁/05-好问题值得留下来.md` 现为 `https://www.lodenhu.com/post/foundation-growth-036`。

## 范围

- 只更新了上述 3 篇中文正文。信息页、专栏描述和其他文章没有连载 `.md` 链接。
- 技术文章里作为示例出现的 `README.md`、`CLAUDE.md` 等文件名未改。
- 未改表结构，未生成 Prisma migration。

## 验证

- 数据库中连载文章已无指向 `.md` 或年龄目录的 Markdown 链接。
- 线上页面 `foundation-growth-135`、`136`、`137` 分别返回 18、1、41 个 `/post/foundation-growth-*` 链接，旧年龄目录路径为 0。
