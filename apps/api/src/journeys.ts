import {
  HttpError,
  date,
  from,
  nullable,
  number,
  object,
  oneOf,
  optional,
  saveFile,
  string,
  validate,
} from "@koma/framework";
import type { Context } from "@koma/framework";
import { listComments } from "./comments";
import { config } from "./config";
import { database } from "./database";
import { fileUrl, idParam, me, page } from "./helpers";
import { journeyStats, journeyTags, journeys, steps, tags, users } from "./tables";

const SORTS = {
  date: "created_at",
  steps: "journey_stats.step_count",
  comments: "journey_stats.comment_count",
};

const filters = object({
  visibility: optional(oneOf(["public", "private"]), "public"),
  author: optional(string(36, 36, /^[0-9a-f-]{36}$/)),
  q: optional(string(1, 100)),
  sort: optional(oneOf<keyof typeof SORTS>(["date", "steps", "comments"]), "date"),
});

type Filters = ReturnType<typeof filters>;

const v1Shape = {
  id: string(),
  title: string(),
  summary: string(),
  created_at: date(),
  step_count: number(),
};

const v1Row = object(v1Shape);

const v2Row = object({
  ...v1Shape,
  comment_count: number(),
  author_id: string(),
  author_name: string(),
  cover: nullable(string()),
  updated_at: date(),
});

const journeyRow = object({
  id: string(),
  user_id: string(),
  title: string(),
  summary: string(),
  cover: nullable(string()),
  visibility: string(),
  created_at: date(),
  updated_at: date(),
});

const detailRow = object({
  id: string(),
  user_id: string(),
  author_name: string(),
  title: string(),
  summary: string(),
  cover: nullable(string()),
  visibility: string(),
  created_at: date(),
  updated_at: date(),
  comment_count: number(),
});

const stepRow = object({
  id: string(),
  title: string(),
  description: string(),
  photo: nullable(string()),
  position: number(),
  step_date: date(),
});

function filtered(ctx: Context, f: Filters) {
  const query = from(journeys)
    .join(journeyStats, "journey_stats.journey_id", "id")
    .where("visibility", "=", f.visibility);
  if (f.visibility === "private") {
    query.where("user_id", "=", me(ctx));
  }
  if (f.author !== undefined) {
    query.where("user_id", "=", f.author);
  }
  if (f.q !== undefined) {
    query.search(["title", "summary"], f.q);
  }
  return query;
}

async function list(ctx: Context) {
  const f = validate(filters, Object.fromEntries(ctx.query));
  const { limit, offset } = page(ctx);
  const [count] = await database.run(
    filtered(ctx, f).aggregate("count", "id", "total"),
    object({ total: number() }),
  );
  const query = filtered(ctx, f)
    .join(users, "user_id", "users.id")
    .orderBy(SORTS[f.sort ?? "date"], "desc")
    .limit(limit)
    .offset(offset);
  return { query, total: count?.total ?? 0, limit, offset };
}

export async function listV1(ctx: Context) {
  const { query, ...pagination } = await list(ctx);
  const data = await database.run(
    query.select("id", "title", "summary", "created_at", "journey_stats.step_count as step_count"),
    v1Row,
  );
  return { data, ...pagination };
}

export async function listV2(ctx: Context) {
  const { query, ...pagination } = await list(ctx);
  const rows = await database.run(
    query.select(
      "id",
      "title",
      "summary",
      "created_at",
      "journey_stats.step_count as step_count",
      "journey_stats.comment_count as comment_count",
      "users.id as author_id",
      "users.name as author_name",
      "cover",
      "updated_at",
    ),
    v2Row,
  );
  const links = await database.run(
    from(journeyTags)
      .select("journey_id", "tags.name as name")
      .join(tags, "tag_id", "tags.id")
      .where("journey_id", "in", rows.map((row) => row.id)),
    object({ journey_id: string(), name: string() }),
  );
  const data = rows.map((row) => ({
    ...row,
    cover: fileUrl(row.cover),
    tags: links.filter((link) => link.journey_id === row.id).map((link) => link.name),
  }));
  return { data, ...pagination };
}

export async function readable(ctx: Context) {
  const [journey] = await database.run(
    from(journeys)
      .select(
        "id",
        "user_id",
        "users.name as author_name",
        "title",
        "summary",
        "cover",
        "visibility",
        "created_at",
        "updated_at",
        "journey_stats.comment_count as comment_count",
      )
      .join(users, "user_id", "users.id")
      .join(journeyStats, "journey_stats.journey_id", "id")
      .where("id", "=", idParam(ctx, "id")),
    detailRow,
  );
  if (journey === undefined || (journey.visibility === "private" && journey.user_id !== me(ctx))) {
    throw new HttpError(404, "NOT_FOUND", "Carnet introuvable");
  }
  return journey;
}

export async function owned(ctx: Context) {
  const id = idParam(ctx, "id");
  const found = await database.run(
    from(journeys).select("id").where("id", "=", id).where("user_id", "=", me(ctx)),
    object({ id: string() }),
  );
  if (found.length === 0) {
    throw new HttpError(403, "FORBIDDEN", "Accès refusé");
  }
  return id;
}

export async function showV1(ctx: Context) {
  const journey = await readable(ctx);
  const rows = await database.run(
    from(steps)
      .select("id", "title", "description", "photo", "position", "step_date")
      .where("journey_id", "=", journey.id)
      .orderBy("position"),
    stepRow,
  );
  return {
    ...journey,
    cover: fileUrl(journey.cover),
    steps: rows.map((step) => ({ ...step, photo: fileUrl(step.photo) })),
  };
}

export async function showV2(ctx: Context) {
  return { ...(await showV1(ctx)), comments: await listComments(ctx) };
}

function format(journey: ReturnType<typeof journeyRow> | undefined) {
  if (journey === undefined) {
    throw new HttpError(404, "NOT_FOUND", "Carnet introuvable");
  }
  return { ...journey, cover: fileUrl(journey.cover) };
}

export async function create(ctx: Context) {
  const body = validate(
    object({
      title: string(1, 100),
      summary: optional(string(0, 1000), ""),
      visibility: optional(oneOf(["public", "private"]), "private"),
    }),
    ctx.body,
  );
  const [journey] = await database.run(
    from(journeys).insert({ ...body, user_id: me(ctx) }),
    journeyRow,
  );
  return format(journey);
}

export async function update(ctx: Context) {
  const id = await owned(ctx);
  const body = validate(
    object({
      title: optional(string(1, 100)),
      summary: optional(string(0, 1000)),
      visibility: optional(oneOf(["public", "private"])),
    }),
    ctx.body,
  );
  const [journey] = await database.run(
    from(journeys).update({ ...body, updated_at: new Date() }).where("id", "=", id),
    journeyRow,
  );
  return format(journey);
}

export async function uploadCover(ctx: Context) {
  const id = await owned(ctx);
  const cover = await saveFile(config, ctx);
  const [journey] = await database.run(
    from(journeys).update({ cover, updated_at: new Date() }).where("id", "=", id),
    journeyRow,
  );
  return format(journey);
}

export async function remove(ctx: Context) {
  const id = await owned(ctx);
  await database.run(from(journeys).delete().where("id", "=", id), object({ id: string() }));
  return { id };
}
