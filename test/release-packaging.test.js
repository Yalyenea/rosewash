import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cp, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));

test("release scripts support paths with spaces and stage the license in every package", async (t) => {
  await mkdir(join(root, ".tmp"), { recursive: true });
  const checkout = await mkdtemp(join(root, ".tmp", "release package "));
  t.after(() => rm(checkout, { recursive: true, force: true }));
  for (const file of ["LICENSE", "icons", "manifest.json", "options.html", "package.json", "popup.html", "scripts", "src"]) {
    await cp(join(root, file), join(checkout, file), { recursive: true });
  }
  await writeFile(join(checkout, "changelog.md"), "## 1.2.3\n\nTest release notes\n");

  function run(script, ...args) {
    const result = spawnSync(process.execPath, [join("scripts", script), ...args], { cwd: checkout, encoding: "utf8" });
    assert.ifError(result.error);
    assert.equal(result.status, 0, result.stderr);
    return result.stdout;
  }

  assert.match(run("validate.mjs"), /firefox manifest ok/);
  assert.match(run("release-notes.mjs", "v1.2.3"), /Test release notes/);

  const license = await readFile(join(checkout, "LICENSE"), "utf8");
  for (const [browser, dist] of [["chrome", "dist"], ["edge", "dist-edge"], ["firefox", "dist-firefox"]]) {
    run("dist.mjs", browser);
    assert.equal(await readFile(join(checkout, dist, "LICENSE"), "utf8"), license);
  }

  run("themes.mjs");
  const themesDirectory = join(checkout, "dist-themes");
  const themeDirectories = await readdir(themesDirectory);
  assert.notEqual(themeDirectories.length, 0);
  for (const theme of themeDirectories) {
    assert.equal(await readFile(join(themesDirectory, theme, "LICENSE"), "utf8"), license);
  }
});
