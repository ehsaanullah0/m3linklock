const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { webcrypto } = require("crypto");

// Load b64.js and api.js into a sandboxed browser-like context
const sandbox = {
  window: { crypto: webcrypto },
  TextEncoder,
  TextDecoder,
  Uint8Array,
  JSON,
  Error,
  Number,
  atob: (s) => Buffer.from(s, "base64").toString("binary"),
  btoa: (s) => Buffer.from(s, "binary").toString("base64"),
};
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(__dirname, "../b64.js"), "utf8"), sandbox);
vm.runInContext(fs.readFileSync(path.join(__dirname, "../api.js"), "utf8"), sandbox);

const { apiVersions, LATEST_API_VERSION } = sandbox;

async function runTests() {
  let passed = 0;
  async function test(name, fn) {
    await fn();
    passed++;
    console.log(`PASS: ${name}`);
  }

  await test("LATEST_API_VERSION is 0.0.2", async () => {
    assert.strictEqual(LATEST_API_VERSION, "0.0.2");
  });

  await test("v0.0.2 encrypt & decrypt with Unicode password", async () => {
    const api = apiVersions["0.0.2"];
    const salt = await api.randomSalt();
    const iv = await api.randomIv();
    const url = "https://example.com/secret?q=1";
    const pwd = "p@ssw0rd-🔐-日本語";
    const ct = await api.encrypt(url, pwd, salt, iv);
    const pt = await api.decrypt(ct, pwd, salt, iv);
    assert.strictEqual(pt, url);
  });

  await test("v0.0.2 wrong password & 1-char change fail", async () => {
    const api = apiVersions["0.0.2"];
    const salt = await api.randomSalt();
    const iv = await api.randomIv();
    const ct = await api.encrypt("https://example.com", "CorrectHorse1!", salt, iv);
    await assert.rejects(() => api.decrypt(ct, "WrongPassword", salt, iv));
    await assert.rejects(() => api.decrypt(ct, "CorrectHorse1?", salt, iv));
  });

  await test("v0.0.2 tampered ciphertext, IV, salt, or iterations fail", async () => {
    const api = apiVersions["0.0.2"];
    const salt = await api.randomSalt();
    const iv = await api.randomIv();
    const ct = new Uint8Array(await api.encrypt("https://example.com", "Secret123", salt, iv));

    const badCt = new Uint8Array(ct);
    badCt[0] ^= 0xff;
    await assert.rejects(() => api.decrypt(badCt, "Secret123", salt, iv));

    const badIv = new Uint8Array(iv);
    badIv[0] ^= 0xff;
    await assert.rejects(() => api.decrypt(ct, "Secret123", salt, badIv));

    const badSalt = new Uint8Array(salt);
    badSalt[0] ^= 0xff;
    await assert.rejects(() => api.decrypt(ct, "Secret123", badSalt, iv));

    await assert.rejects(() => api.decrypt(ct, "Secret123", salt, iv, 600001));
  });

  await test("v0.0.2 rejects KDF downgrade & DoS iteration counts", async () => {
    const api = apiVersions["0.0.2"];
    assert.throws(() => api.validateKdfParams(100000));
    assert.throws(() => api.validateKdfParams(5000000));
    assert.throws(() => api.validateKdfParams("600000"));
  });

  await test("randomSalt and randomIv produce independent values", async () => {
    const api = apiVersions["0.0.2"];
    const s1 = Buffer.from(await api.randomSalt()).toString("hex");
    const s2 = Buffer.from(await api.randomSalt()).toString("hex");
    const i1 = Buffer.from(await api.randomIv()).toString("hex");
    const i2 = Buffer.from(await api.randomIv()).toString("hex");
    assert.notStrictEqual(s1, s2);
    assert.notStrictEqual(i1, i2);
  });

  await test("v0.0.1 legacy decryption compatibility", async () => {
    const api001 = apiVersions["0.0.1"];
    assert.strictEqual(typeof api001.decrypt, "function");
    assert.strictEqual(api001.encrypt, undefined);
  });

  console.log(`\nAll ${passed} security tests passed.`);
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
