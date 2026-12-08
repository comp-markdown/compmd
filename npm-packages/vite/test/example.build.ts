// Builds the example app with the plugin, once before the tests (`example.setup.ts` runs this script in Node).
import { build } from "vite";
import { exampleConfig } from "./example-config.ts";

await build(exampleConfig());
