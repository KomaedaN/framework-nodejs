import {
  HttpError,
  date,
  from,
  nullable,
  number,
  object,
  optional,
  saveFile,
  string,
  validate,
} from "@koma/framework";
import type { Context } from "@koma/framework";
import { config } from "./config";
import { database } from "./database";
import { fileUrl, idParam } from "./helpers";
import { owned } from "./journeys";
import { steps } from "./tables";

const stepRow = object({
  id: string(),
  title: string(),
  description: string(),
  photo: nullable(string()),
  position: number(),
  step_date: date(),
});

function format(step: ReturnType<typeof stepRow> | undefined) {
  if (step === undefined) {
    throw new HttpError(404, "NOT_FOUND", "Étape introuvable");
  }
  return { ...step, photo: fileUrl(step.photo) };
}

export async function addStep(ctx: Context) {
  const journeyId = await owned(ctx);
  const body = validate(
    object({
      title: string(1, 100),
      description: optional(string(0, 2000), ""),
      position: number(1, 10000, true),
      step_date: string(10, 10, /^\d{4}-\d{2}-\d{2}$/),
    }),
    ctx.body,
  );
  const [step] = await database.run(
    from(steps).insert({ ...body, journey_id: journeyId }),
    stepRow,
  );
  return format(step);
}

export async function uploadPhoto(ctx: Context) {
  const journeyId = await owned(ctx);
  const stepId = idParam(ctx, "stepId");
  const photo = await saveFile(config, ctx);
  const [step] = await database.run(
    from(steps).update({ photo }).where("id", "=", stepId).where("journey_id", "=", journeyId),
    stepRow,
  );
  return format(step);
}

export async function moveStep(ctx: Context) {
  const journeyId = await owned(ctx);
  const stepId = idParam(ctx, "stepId");
  const body = validate(object({ position: number(1, 10000, true) }), ctx.body);
  return database.transaction(async (session) => {
    const rows = await session.run(
      from(steps).select("id").where("journey_id", "=", journeyId).orderBy("position"),
      object({ id: string() }),
    );
    const ids = rows.map((row) => row.id).filter((id) => id !== stepId);
    if (ids.length === rows.length) {
      throw new HttpError(404, "NOT_FOUND", "Étape introuvable");
    }
    ids.splice(body.position - 1, 0, stepId);
    for (const [index, id] of ids.entries()) {
      await session.run(
        from(steps).update({ position: index + 1 }).where("id", "=", id),
        object({ id: string() }),
      );
    }
    return ids.map((id, index) => ({ id, position: index + 1 }));
  });
}
