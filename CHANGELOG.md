# Changelog

## 1.1.1

**Dual CommonJS + ESM package.**

- Ships both a CommonJS build (`dist/cjs`) and an ES module build (`dist/esm`) from the same source. `require("class-to-zod")` resolves to CJS; `import` resolves to ESM.
- `exports` map uses per-condition type declarations (`.d.ts` for each of `import` / `require`).
- Added an ESM smoke test to `npm test` alongside the CommonJS suite.

## 1.1.0

**Type inference + build and correctness fixes.**

### Added
- **Type inference:** `@Field()` with no argument now infers the Zod schema from the property's TypeScript type — `string → z.string()`, `number → z.number()`, `boolean → z.boolean()`, `Date → z.date()`, `bigint → z.bigint()`, and nested `@Model` classes. Powered by `reflect-metadata` + `emitDecoratorMetadata`. When a type can't be inferred, `@Field()` throws a clear error instead of silently using `z.any()`.
- **Lazy thunks** (`() => Class`) for circular and self-referential models.
- End-to-end test suite (`npm test`) and expanded README.

### Fixed
- Emit a real **ESM** build (previous release shipped CommonJS despite declaring `"type": "module"`, which broke `import` in Node).
- Emit **`.d.ts` type declarations** (the advertised `types` field previously pointed at nothing).
- `Optional()` / `Nullable()` typings so they can be nested and wrap thunks.

### Changed
- Moved `tsc-watch` to `devDependencies`; added `reflect-metadata` as a dependency.
