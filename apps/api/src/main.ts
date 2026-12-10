import { Kernel, bodyParser, cors, securityHeaders } from "@koma/framework";
import { config } from "./config";

const app = new Kernel(config);
app.use(securityHeaders(config));
app.use(cors(config));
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
