import {
  Kernel,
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

try {
  await app.listen();
} catch (error) {
  if (error instanceof Error) {
    console.error(error.message);
  } else {
    console.error(String(error));
  }
  process.exitCode = 1;
}
