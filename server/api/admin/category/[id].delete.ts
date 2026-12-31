import { success, error } from "~~/server/utils/result";
import { deleteCategory } from "~~/server/lib/delete-taxonomy";

export default defineEventHandler(async (event) => {
  try {
    const id = getRouterParam(event, "id");
    if (!id) return error("分类 id 不能为空");

    await deleteCategory({ id });
    return success(null, "删除成功");
  } catch (err: any) {
    return error(err.message || "删除分类失败");
  }
});
