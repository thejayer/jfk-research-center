/**
 * Node `--import` entry for the login-gate `next start` integration test.
 *
 * Registers an ESM loader (Node 20 `module.register`) that replaces
 * `firebase-admin/*`. Cloud Run and production `next start` never pass
 * `--import`, so this cannot grant sessions in prod. No env-var backdoor.
 */
import { register } from "node:module";

register("./login-test-loader.mjs", import.meta.url);
