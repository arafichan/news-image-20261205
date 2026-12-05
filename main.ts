// news-image-20261205 — entry program (Node 22, standard library only).
//
// What this program does: it takes the finished dashboard image that sits
// next to this file (entry.png) and writes it to the grader's output
// directory as /output/entry.png. The image itself was drawn ahead of time
// by render.py (Pillow, deterministic) from stories.json — 38 verified
// stories from Saturday 5 December 2026, laid out as a visual dashboard:
// a giant date headline, a strip of six big numbers, a UTC timeline,
// three large illustrated panels, a procedural world map with numbered
// pins, ten smaller illustrated panels, a numbered "ALSO ON" list,
// region chips, a DATE CHECK box and a HOW SURE legend. Every scene in
// the image is drawn procedurally; there are no photos, no external
// images and no network calls anywhere in this entry.
//
// Why a copy instead of a draw: the grader runs this program twice with
// no network, in a fresh container, and both runs must write the same
// bytes. Copying a fixed file is the simplest way to guarantee that, and
// the checks below make a partial or corrupted copy fail loudly instead
// of silently producing a bad entry.
//
// Verification after the copy (all three must hold, or the program throws):
//   1. the destination has exactly the same byte size as the source;
//   2. the sha256 digest of the destination matches the source;
//   3. the copied bytes are a real PNG, 1024 by 1024 pixels, as the
//      competition gate requires (signature + IHDR width/height).
//
// Local run (outside the grader's container):
//   MAKEFUN_OUTPUT_DIR=out node main.ts
// The program creates the output directory when it does not exist yet.

import { copyFileSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";

const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
const ENTRY_NAME = "entry.png";
const EXPECTED_WIDTH = 1024;
const EXPECTED_HEIGHT = 1024;
// Digest of entry.png as rendered at build time (deterministic Pillow
// render from stories.json, verified by two identical renders). Checking
// the source against it means a corrupted or swapped-in image in the
// repository fails loudly here instead of being copied through as if
// it were the verified entry.
const EXPECTED_SHA256 =
  "efa8bac5e42b4d4a20b3a027acb40df50a31543b0651420a50223732bcac7502";

function sha256Hex(path: string): string {
  return createHash("sha256").update(readFileSync(path)).digest("hex");
}

function fail(message: string): never {
  throw new Error(`news-image-20261205: ${message}`);
}

// Locate the image that ships with this repository: it lives beside
// this file, so the program works no matter where the repo is checked out.
const sourcePath = new URL(`./${ENTRY_NAME}`, import.meta.url).pathname;
const destDir = OUTPUT_DIR;
mkdirSync(destDir, { recursive: true });
const destPath = join(destDir, ENTRY_NAME);

// 0. The source must be the exact image rendered at build time: a
// corrupted or replaced entry.png is refused before anything is copied.
if (sha256Hex(sourcePath) !== EXPECTED_SHA256) {
  fail("source image digest mismatch: entry.png is not the verified render");
}

// The copy itself.
copyFileSync(sourcePath, destPath);

// 1. Same size, or the write was cut short.
const sourceSize = statSync(sourcePath).size;
const destSize = statSync(destPath).size;
if (destSize !== sourceSize) {
  fail(`copy incomplete: wrote ${destSize} of ${sourceSize} bytes`);
}

// 2. Same digest, so a same-length corruption cannot slip through.
if (sha256Hex(destPath) !== sha256Hex(sourcePath)) {
  fail("copy corrupted: sha256 mismatch after copy");
}

// 3. A real 1024x1024 PNG: check the 8-byte signature, the IHDR chunk
// tag, and the width/height stored in the IHDR (bytes 16..23).
const header = readFileSync(destPath).subarray(0, 33);
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
if (!header.subarray(0, 8).equals(PNG_SIGNATURE)) {
  fail("not a PNG file: bad signature");
}
if (header.toString("ascii", 12, 16) !== "IHDR") {
  fail("not a PNG file: missing IHDR chunk");
}
const width = header.readUInt32BE(16);
const height = header.readUInt32BE(20);
if (width !== EXPECTED_WIDTH || height !== EXPECTED_HEIGHT) {
  fail(`wrong size: ${width}x${height}, expected ${EXPECTED_WIDTH}x${EXPECTED_HEIGHT}`);
}
