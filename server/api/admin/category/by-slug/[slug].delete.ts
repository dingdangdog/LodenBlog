import { success, error } from "~~/server/utils/result";
import { deleteCategory } from "~~/server/lib/delete-taxonomy";

export default defineEventHandler(async (event) => {
  try {
    const slug = getRouterParam(event, "slug", { decode: true });
    if (!slug) return error("分类 slug 不能为空");

    return success(await deleteCategory({ slug }), "删除成功");
  } catch (err: any) {
    return error(err.message || "删除分类失败");
  }
});
