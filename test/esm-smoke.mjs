// Smoke test for the ESM build: verifies `import` resolves the ES-module
// output, reflect-metadata interops, and the inference code path runs — all
// without a compile step. (Full behavior is covered by run.ts against dist/cjs.)
import "reflect-metadata";
import { Model, Field, getZodSchema } from "../dist/esm/index.js";

class U {}
Model()(U);
// Simulate what `emitDecoratorMetadata` emits for `name: string`, then let
// the argument-less @Field() infer the Zod type from it.
Reflect.defineMetadata("design:type", String, U.prototype, "name");
Field()(U.prototype, "name");

const s = getZodSchema(U);
const ok = s.safeParse({ name: "x" }).success && !s.safeParse({ name: 1 }).success;

console.log(ok ? "  ✔ ESM build: import + inference OK" : "  ✘ ESM build FAILED");
process.exit(ok ? 0 : 1);
