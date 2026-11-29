"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {
  isRecordError,
  parseCliArgs,
  parseServerIds,
  parseVpsInfo,
  resolveBatchPaths,
} = require("../vpsInfo");

test("parseCliArgs handles --key value, --key=value, boolean flags, and positionals", () => {
  assert.deepEqual(
    parseCliArgs([
      "upload",
      "--date",
      "2026-11-12",
      "--platform=amazon-india",
      "--dry-run",
    ]),
    {
      _: ["upload"],
      date: "2026-11-12",
      platform: "amazon-india",
      "dry-run": true,
    },
  );
});

test("parseServerIds expands ranges and deduplicates IDs", () => {
  assert.deepEqual(parseServerIds("3-5, 5, 9"), ["3", "4", "5", "9"]);
  assert.deepEqual(parseServerIds(""), []);
});

test("parseVpsInfo extracts valid VPS entries from markdown", () => {
  const sample = `
## VPS 3
- IP: 10.0.0.3
- PASSWORD: \`secret3\`

## VPS 6
- IP: 999.0.0.1
- PASSWORD: bad
`;
  assert.deepEqual(parseVpsInfo(sample), [
    { id: "3", name: "VPS 3", ip: "10.0.0.3", password: "secret3" },
  ]);
});

test("isRecordError flags error records and passes valid ones", () => {
  assert.equal(isRecordError({ title: "Error" }), true);
  assert.equal(isRecordError({ stock_status: "In Stock", title: "Dune" }), false);
  assert.equal(isRecordError({ stock_status: "Network Error" }), true);
});

test("resolveBatchPaths computes standard and enhanced batch paths", () => {
  const std = resolveBatchPaths({
    root: "/repo",
    platform: "amazon-india",
    date: "2026-11-12",
  });
  assert.equal(std.inputFile, "/repo/input-data/amazon-india/isbns/2026-11-12/input.txt");
  assert.equal(std.nestedOutputFile, null);

  const enh = resolveBatchPaths({
    root: "/repo",
    platform: "amazon-isbn-enchanced",
    date: "2026-11-07",
  });
  assert.equal(
    enh.nestedOutputFile,
    "/repo/output/amazon-isbn-enchanced/amazon-isbn-enchanced/isbns/2026-11-07/input.json",
  );
});
