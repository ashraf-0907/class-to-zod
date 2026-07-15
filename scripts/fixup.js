// Writes a `package.json` into each build folder declaring its module system,
// so Node treats dist/cjs as CommonJS and dist/esm as ES modules regardless of
// the root package's own "type". Runs after both tsc builds.
const fs = require("fs");
const path = require("path");

const targets = [
    { dir: "dist/cjs", type: "commonjs" },
    { dir: "dist/esm", type: "module" },
];

for (const { dir, type } of targets) {
    const abs = path.resolve(__dirname, "..", dir);
    fs.mkdirSync(abs, { recursive: true });
    fs.writeFileSync(
        path.join(abs, "package.json"),
        JSON.stringify({ type }, null, 2) + "\n",
    );
    console.log(`wrote ${dir}/package.json  ("type": "${type}")`);
}
