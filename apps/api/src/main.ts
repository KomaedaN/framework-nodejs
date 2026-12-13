import {
  HttpError,
  Kernel,
  Route,
  auth,
  bodyParser,
  compression,
  cors,
  logger,
  metrics,
  rateLimit,
  readMetrics,
  role,
  securityHeaders,
  sendFile,
} from "@koma/framework";
import { addComment, listComments, removeComment } from "./comments";
import { config } from "./config";
import { database } from "./database";
import {
  create,
  listV1,
  listV2,
  remove,
  showV1,
  showV2,
  update,
  uploadCover,
} from "./journeys";
import { addStep, moveStep, uploadPhoto } from "./steps";
import {
  listUsers,
  login,
  profile,
  register,
  updateProfile,
  uploadAvatar,
} from "./users";

export const app = new Kernel(config);
app.onClose(() => database.close());

app.use(logger());
app.use(metrics());
app.use(securityHeaders(config));
app.use(cors(config));
app.use(rateLimit(config));
app.use(compression());
app.use(bodyParser(config));

Route.get("/status", async () => {
  if (!(await database.ping())) {
    throw new HttpError(503, "DATABASE_UNAVAILABLE", "Base injoignable");
  }
  return { status: "ok" };
});
Route.get("/metrics", async () => readMetrics());
Route.get("/files/{name}", (ctx) =>
  sendFile(config, ctx, String(ctx.params["name"])),
).name("files.show");

Route.group({ prefix: "/auth" }, () => {
  Route.post("/register", register);
  Route.post("/login", login);
});

Route.group({ middlewares: [auth(config)] }, () => {
  Route.get("/me", profile);
  Route.patch("/me", updateProfile);
  Route.post("/me/avatar", uploadAvatar);
  Route.get("/users", listUsers, role("admin"));

  Route.group({ prefix: "/journeys" }, () => {
    Route.get("", listV1);
    Route.post("", create);
    Route.get("/{id}", showV1);
    Route.patch("/{id}", update);
    Route.delete("/{id}", remove);
    Route.post("/{id}/cover", uploadCover);
    Route.post("/{id}/steps", addStep);
    Route.patch("/{id}/steps/{stepId}", moveStep);
    Route.post("/{id}/steps/{stepId}/photo", uploadPhoto);
    Route.get("/{id}/comments", listComments);
    Route.post("/{id}/comments", addComment);
    Route.delete("/{id}/comments/{commentId}", removeComment);
  });

  Route.group({ prefix: "/journeys", version: "v2" }, () => {
    Route.get("", listV2);
    Route.get("/{id}", showV2);
  });
});

await app.listen();
