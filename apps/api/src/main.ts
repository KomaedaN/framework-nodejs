import {
  Database,
  HttpError,
  Kernel,
  Route,
  bodyParser,
  compression,
  cors,
  logger,
  metrics,
  rateLimit,
  readMetrics,
  securityHeaders,
} from "@koma/framework";
import { config } from "./config";

const app = new Kernel(config);
const database = new Database(config);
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

await app.listen();
