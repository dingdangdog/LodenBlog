import prisma from "~~/lib/prisma";

type Target = { id: string } | { slug: string };

export function deleteCategory(where: Target) {
  return prisma.$transaction(async (tx) => {
    const rows = await tx.category.findMany({
      where,
      select: { id: true, slug: true },
    });
    if (!rows.length) throw new Error("分类不存在");

    const ids = rows.map((row) => row.id);
    await tx.category.updateMany({
      where: { parentId: { in: ids } },
      data: { parentId: null },
    });
    const { count } = await tx.category.deleteMany({ where: { id: { in: ids } } });

    // 文章按 slug 关联，只有最后一个语言版本删除后才解除关联。
    const slug = rows[0]!.slug;
    if (!(await tx.category.count({ where: { slug } }))) {
      await tx.articleBase.updateMany({
        where: { categorySlug: slug },
        data: { categorySlug: null },
      });
    }
    return { deleted: count };
  }, { isolationLevel: "Serializable" });
}

export function deleteTag(where: Target) {
  return prisma.$transaction(async (tx) => {
    const tag = await tx.tag.findFirst({ where, select: { slug: true } });
    if (!tag) throw new Error("标签不存在");

    const { slug } = tag;
    const { count } = await tx.tag.deleteMany({ where });
    if (await tx.tag.count({ where: { slug } })) return { deleted: count };

    // tags 是 JSON 文本。按原始值分组，避免对每篇文章单独写入。
    const values = await tx.articleBase.findMany({
      distinct: ["tags"],
      select: { tags: true },
      where: { tags: { not: null } },
    });
    for (const { tags } of values) {
      if (!tags) continue;
      let slugs: unknown;
      try {
        slugs = JSON.parse(tags);
      } catch {
        continue;
      }
      if (!Array.isArray(slugs) || !slugs.includes(slug)) continue;
      const remaining = slugs.filter((value) => value !== slug);
      await tx.articleBase.updateMany({
        where: { tags },
        data: { tags: remaining.length ? JSON.stringify(remaining) : null },
      });
    }
    return { deleted: count };
  }, { isolationLevel: "Serializable", timeout: 30000 });
}
