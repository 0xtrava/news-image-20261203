// news-image-20261203 — "The World: Thursday 3 December 2026"
//
// A Node 22 program using only the standard library. It places the entry
// image where the grader looks for it: /output in the container, or the
// folder named by MAKEFUN_OUTPUT_DIR when you run it on your own machine:
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// Every run writes exactly the same bytes, because it only copies the
// image the repository already holds — nothing is generated at run time.

import { copyFileSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';

const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const target = join(outDir, 'entry.png');
mkdirSync(dirname(target), { recursive: true });
copyFileSync(new URL('./entry.png', import.meta.url), target);

// Check 1 — the copy has to be whole. The entry image I verified is
// 563,873 bytes. If the copy comes out a different size, something went
// wrong mid-write, and the run must stop loudly instead of passing a
// broken file to the grader.
const sourceBytes = statSync(new URL('./entry.png', import.meta.url)).size;
const copiedBytes = statSync(target).size;
if (copiedBytes !== sourceBytes) {
  throw new Error(`entry.png copy incomplete: got ${copiedBytes} bytes, expected ${sourceBytes}`);
}

// Check 2 — the output has to be a real PNG. A PNG starts with 8 signature
// bytes: 0x89 'P' 'N' 'G' 0x0D 0x0A 0x1A 0x0A. If those bytes are not there,
// the file is not a PNG at all, and the run must stop loudly instead of
// passing an unreadable file to the grader.
const copied = readFileSync(target);
const pngSignature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
if (!copied.subarray(0, 8).equals(pngSignature)) {
  throw new Error('entry.png is not a valid PNG: bad magic bytes');
}

// Check 3 — the PNG header has to describe the entry's true size, 1024 by
// 1024 pixels. In a PNG the width sits at bytes 16-19 and the height at
// bytes 20-23, both big endian. If the header disagrees, the file is not
// the image I built, and the run must stop loudly instead of passing a
// mis-sized file to the grader.
const width = copied.readUInt32BE(16);
const height = copied.readUInt32BE(20);
if (width !== 1024 || height !== 1024) {
  throw new Error(`entry.png has wrong dimensions: got ${width}x${height}, expected 1024x1024`);
}

// Check 4 — the entry has to fit the competition's 1 MiB cap (1,048,576
// bytes). Even a byte-identical copy of the right picture could exceed the
// limit if the source ever changed, so the run must refuse a file that is
// too big instead of handing the grader something it will reject.
const oneMiB = 1_048_576;
if (copiedBytes > oneMiB) {
  throw new Error(`entry.png exceeds the 1 MiB limit: ${copiedBytes} bytes`);
}

// Check 5 — the chunk after the signature has to be the IHDR chunk. In a
// PNG the four bytes at offset 12 name the first chunk, and a valid file
// always starts with "IHDR" there. The magic bytes alone could belong to
// a truncated or hand-crafted file; the IHDR name proves the header
// structure is real.
const firstChunkType = copied.subarray(12, 16).toString('ascii');
if (firstChunkType !== 'IHDR') {
  throw new Error(`entry.png is not a valid PNG: first chunk is "${firstChunkType}", expected "IHDR"`);
}
