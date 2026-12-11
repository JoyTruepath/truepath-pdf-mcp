// Output-path rules for the tools that write files (see src/lib/output.ts).
// Runs against the built dist/: `npm test` builds first.
//
// 1. A call that fails on its input creates no directory and writes no file.
// 2. `basename` is a file-name stem: a path in it is refused, and every
//    generated file lands directly inside the output directory.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, readdir, rm, stat } from "node:fs/promises";
import { existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { PDFDocument } from "pdf-lib";

import { handleToImages } from "../dist/tools/to-images.js";
import { handleExtractImages } from "../dist/tools/extract-images.js";
import { handleSplit } from "../dist/tools/split.js";
import { handleMerge } from "../dist/tools/merge.js";
import { handlePages } from "../dist/tools/pages.js";

let root, goodPdf, notAPdf;

before(async () => {
  root = await mkdtemp(join(tmpdir(), "tpmcp-paths-"));
  const doc = await PDFDocument.create();
  doc.addPage([200, 200]);
  doc.addPage([200, 200]);
  goodPdf = join(root, "good.pdf");
  await writeFile(goodPdf, await doc.save());
  notAPdf = join(root, "not-a.pdf");
  await writeFile(notAPdf, "this is not a PDF\n");
});

after(async () => {
  await rm(root, { recursive: true, force: true });
});

const json = (res) => JSON.parse(res.content[0].text);

/** A fresh directory path under root that does not exist yet (nested, so recursive mkdir would show). */
let n = 0;
function absentDir() {
  const dir = join(root, `out-${++n}`, "nested");
  assert.equal(existsSync(dirname(dir)), false);
  return dir;
}

async function assertNothingCreated(dir) {
  assert.equal(existsSync(dirname(dir)), false, `${dirname(dir)} should not have been created`);
}

// ---- 1. failing calls create nothing ---------------------------------------

test("to_images: an invalid source PDF creates no output directory", async () => {
  const dir = absentDir();
  await assert.rejects(handleToImages({ path: notAPdf, outputDir: dir }));
  await assertNothingCreated(dir);
});

test("to_images: a missing source PDF creates no output directory", async () => {
  const dir = absentDir();
  await assert.rejects(handleToImages({ path: join(root, "missing.pdf"), outputDir: dir }), /ENOENT/);
  await assertNothingCreated(dir);
});

test("to_images: an invalid page range creates no output directory", async () => {
  const dir = absentDir();
  await assert.rejects(handleToImages({ path: goodPdf, outputDir: dir, pages: "x" }), /Invalid page token/);
  await assertNothingCreated(dir);
});

test("extract_images: an invalid source PDF creates no output directory", async () => {
  const dir = absentDir();
  await assert.rejects(handleExtractImages({ path: notAPdf, outputDir: dir }));
  await assertNothingCreated(dir);
});

test("split: an invalid source PDF creates no output directory", async () => {
  const dir = absentDir();
  await assert.rejects(handleSplit({ path: notAPdf, ranges: ["1"], outputDir: dir }));
  await assertNothingCreated(dir);
});

test("split: one bad range in the list creates no directory and no files", async () => {
  const dir = absentDir();
  await assert.rejects(handleSplit({ path: goodPdf, ranges: ["1", "9"], outputDir: dir }), /past last page/);
  await assertNothingCreated(dir);
});

test("merge: an invalid input creates no output directory", async () => {
  const dir = absentDir();
  await assert.rejects(handleMerge({ paths: [goodPdf, notAPdf], outputPath: join(dir, "m.pdf") }));
  await assertNothingCreated(dir);
});

test("pages: an invalid source PDF creates no output directory", async () => {
  const dir = absentDir();
  await assert.rejects(handlePages({ path: notAPdf, outputPath: join(dir, "p.pdf") }));
  await assertNothingCreated(dir);
});

test("pages: an invalid reorder creates no output directory", async () => {
  const dir = absentDir();
  await assert.rejects(handlePages({ path: goodPdf, outputPath: join(dir, "p.pdf"), reorder: [1, 1] }), /permutation/);
  await assertNothingCreated(dir);
});

// ---- 2. basename names a file, never a path ----------------------------------

for (const stem of ["../escape", "sub/escape", "..\\escape", "/abs/escape"]) {
  test(`to_images: basename ${JSON.stringify(stem)} is refused and writes nothing`, async () => {
    const dir = absentDir();
    await assert.rejects(handleToImages({ path: goodPdf, outputDir: dir, basename: stem }), /must be a file name, not a path/);
    await assertNothingCreated(dir);
  });

  test(`extract_images: basename ${JSON.stringify(stem)} is refused and writes nothing`, async () => {
    const dir = absentDir();
    await assert.rejects(handleExtractImages({ path: goodPdf, outputDir: dir, basename: stem }), /must be a file name, not a path/);
    await assertNothingCreated(dir);
  });

  test(`split: basename ${JSON.stringify(stem)} is refused and writes nothing`, async () => {
    const dir = absentDir();
    await assert.rejects(handleSplit({ path: goodPdf, ranges: ["1"], outputDir: dir, basename: stem }), /must be a file name, not a path/);
    await assertNothingCreated(dir);
  });
}

test("no refused basename left a file anywhere under the test root", async () => {
  const all = await readdir(root, { recursive: true });
  assert.deepEqual(all.filter((f) => f.split(/[\\/]/).pop().startsWith("escape")), []);
});

// ---- 3. the intended uses still work -----------------------------------------

test("to_images writes into a new nested outputDir, with a plain basename", async () => {
  const dir = absentDir();
  const { outputs } = json(await handleToImages({ path: goodPdf, outputDir: dir, basename: "page", dpi: 36 }));
  assert.equal(outputs.length, 2);
  for (const o of outputs) {
    assert.equal(dirname(o.outputPath), dir);
    assert.ok((await stat(o.outputPath)).size > 0);
  }
  assert.deepEqual((await readdir(dir)).sort(), ["page-001.png", "page-002.png"]);
});

test("a basename of dots is a file name, not a path, and stays inside outputDir", async () => {
  const dir = absentDir();
  const { outputs } = json(await handleToImages({ path: goodPdf, outputDir: dir, basename: "..", pages: "1", dpi: 36 }));
  assert.equal(dirname(outputs[0].outputPath), dir);
  assert.deepEqual(await readdir(dir), ["..-001.png"]);
});

test("split, merge and pages write into new nested directories", async () => {
  const splitDir = absentDir();
  const split = json(await handleSplit({ path: goodPdf, ranges: ["1", "2"], outputDir: splitDir }));
  assert.equal(split.outputs.length, 2);
  for (const o of split.outputs) assert.equal(dirname(o.outputPath), splitDir);

  const mergeOut = join(absentDir(), "merged.pdf");
  const merged = json(await handleMerge({ paths: [goodPdf, goodPdf], outputPath: mergeOut }));
  assert.equal(merged.totalPages, 4);
  assert.ok(existsSync(mergeOut));

  const pagesOut = join(absentDir(), "edited.pdf");
  const edited = json(await handlePages({ path: goodPdf, outputPath: pagesOut, reorder: [2, 1] }));
  assert.equal(edited.finalPageCount, 2);
  assert.ok(existsSync(pagesOut));
});
