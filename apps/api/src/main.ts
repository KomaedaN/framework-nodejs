import { Kernel } from "@koma/framework";
import { config } from "./config";

const app = new Kernel(config);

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
