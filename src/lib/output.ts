/**
 * Output-path rules shared by the tools that write files (split, merge, pages,
 * to_images, extract_images).
 *
 * This server runs as a local stdio process for the user's own MCP client, with
 * the user's own file permissions, and it writes wherever that client asks: an
 * absolute `outputDir` or `outputPath` anywhere the user can write is the
 * intended use, not something these rules restrict. What they do guarantee:
 *
 * 1. A call that fails on its input leaves nothing behind. Every tool reads and
 *    validates its source PDF(s) and arguments first, and creates an output
 *    directory only when it is about to write into it.
 * 2. Generated files land in the directory the caller named. `basename` is a
 *    file-name stem, so it may not carry a path; each generated path is checked
 *    to sit directly inside its output directory.
 */
import { basename as pathBasename, dirname, join, resolve } from "node:path";

/** Validates a caller-supplied file-name stem (`basename`). Returns it unchanged, or throws. */
export function checkStem(stem: string): string {
  if (stem.includes("/") || stem.includes("\\")) {
    throw new Error(
      `basename "${stem}" must be a file name, not a path: it may not contain "/" or "\\". ` +
        "Use outputDir to choose the directory.",
    );
  }
  if (stem.includes("\0")) {
    throw new Error("basename may not contain a NUL character.");
  }
  return stem;
}

/**
 * The path of a generated file `name` inside `outDir` (already resolved).
 * Throws if the result would not sit directly inside `outDir`.
 */
export function outputFile(outDir: string, name: string): string {
  const path = resolve(join(outDir, name));
  if (dirname(path) !== outDir || pathBasename(path) !== name) {
    throw new Error(`Refusing to write "${name}" outside ${outDir}.`);
  }
  return path;
}
