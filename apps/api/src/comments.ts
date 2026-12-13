import { HttpError, date, from, object, string, validate } from "@koma/framework";
import type { Context } from "@koma/framework";
import { database } from "./database";
import { idParam, me, page } from "./helpers";
import { readable } from "./journeys";
import { comments, users } from "./tables";

const commentRow = object({
  id: string(),
  author_name: string(),
  content: string(),
  created_at: date(),
});

export async function listComments(ctx: Context) {
  const journey = await readable(ctx);
  const { limit, offset } = page(ctx);
  const data = await database.run(
    from(comments)
      .select("id", "users.name as author_name", "content", "created_at")
      .join(users, "user_id", "users.id")
      .where("journey_id", "=", journey.id)
      .where("deleted_at", "=", null)
      .orderBy("created_at")
      .limit(limit)
      .offset(offset),
    commentRow,
  );
  return { data, limit, offset };
}

export async function addComment(ctx: Context) {
  const journey = await readable(ctx);
  const body = validate(object({ content: string(1, 2000) }), ctx.body);
  const [comment] = await database.run(
    from(comments).insert({ journey_id: journey.id, user_id: me(ctx), content: body.content }),
    object({ id: string(), content: string(), created_at: date() }),
  );
  return comment;
}

export async function removeComment(ctx: Context) {
  const journeyId = idParam(ctx, "id");
  const commentId = idParam(ctx, "commentId");
  const deleted = await database.run(
    from(comments)
      .update({ deleted_at: new Date() })
      .where("id", "=", commentId)
      .where("journey_id", "=", journeyId)
      .where("user_id", "=", me(ctx))
      .where("deleted_at", "=", null),
    object({ id: string() }),
  );
  if (deleted.length === 0) {
    throw new HttpError(403, "FORBIDDEN", "Accès refusé");
  }
  return { id: commentId };
}
