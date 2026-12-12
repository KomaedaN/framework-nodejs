import {
  Kernel,
  Route,
  bodyParser,
  compression,
  cors,
  logger,
  rateLimit,
  securityHeaders,
} from "@koma/framework";
import { config } from "./config";

const app = new Kernel(config);
app.use(logger());
app.use(securityHeaders(config));
app.use(cors(config));
app.use(rateLimit(config));
app.use(compression());
app.use(bodyParser(config));

Route.get("/status", async () => ({ status: "ok" }));

await app.listen();
