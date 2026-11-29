import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadEnvironment } from "../env.js";

test("environment loads repository .env with local and process overrides", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "enigma-env-"));
  const directory = path.join(root, "nodejs");
  const keys = ["ENIGMA_TEST_ROOT", "ENIGMA_TEST_LOCAL", "ENIGMA_TEST_PROCESS"];
  const previous = keys.map((key) => process.env[key]);
  try {
    fs.mkdirSync(directory);
    fs.writeFileSync(path.join(root, ".env"), "ENIGMA_TEST_ROOT=repository\nENIGMA_TEST_LOCAL=repository\nENIGMA_TEST_PROCESS=repository\n");
    fs.writeFileSync(path.join(directory, ".env"), "ENIGMA_TEST_LOCAL=local\nENIGMA_TEST_PROCESS=local\n");
    for (const key of keys) delete process.env[key];
    process.env.ENIGMA_TEST_PROCESS = "external";
    loadEnvironment(directory);
    assert.equal(process.env.ENIGMA_TEST_ROOT, "repository");
    assert.equal(process.env.ENIGMA_TEST_LOCAL, "local");
    assert.equal(process.env.ENIGMA_TEST_PROCESS, "external");
    fs.unlinkSync(path.join(directory, ".env"));
    delete process.env.ENIGMA_TEST_ROOT;
    loadEnvironment(directory);
    assert.equal(process.env.ENIGMA_TEST_ROOT, "repository");
  } finally {
    keys.forEach((key, i) => { if (previous[i] === undefined) delete process.env[key]; else process.env[key] = previous[i]; });
    fs.rmSync(root, { recursive: true, force: true });
  }
});
