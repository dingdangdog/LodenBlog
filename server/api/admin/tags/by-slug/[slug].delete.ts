import { success, error } from "~~/server/utils/result";
import { deleteTag } from "~~/server/lib/delete-taxonomy";

export default defineEventHandler(async (event) => {
  try {
    const slug = getRouterParam(event, "slug", { decode: true });
    if (!slug) return error("标签 slug 不能为空");

    return success(await deleteTag({ slug }), "删除成功");
  } catch (err: any) {
    return error(err.message || "删除标签失败");
  }
});
