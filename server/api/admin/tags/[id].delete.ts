import { success, error } from "~~/server/utils/result";
import { deleteTag } from "~~/server/lib/delete-taxonomy";

export default defineEventHandler(async (event) => {
  try {
    const id = getRouterParam(event, "id");
    if (!id) return error("标签 id 不能为空");

    await deleteTag({ id });
    return success(null, "删除成功");
  } catch (err: any) {
    return error(err.message || "删除标签失败");
  }
});
