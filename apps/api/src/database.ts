import { Database } from "@koma/framework";
import { config } from "./config";

export const database = new Database(config);
