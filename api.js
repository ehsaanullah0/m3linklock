/**
 * M3LinkLock Cryptographic API
 * Hardened v0.0.2 (AES-256-GCM + PBKDF2-HMAC-SHA256 600k + AAD)
 * Legacy v0.0.1 preserved for backward-compatible decryption only.
 */

var LATEST_API_VERSION = "0.0.2";
var MIN_PBKDF2_ITERATIONS = 600000;
var MAX_PBKDF2_ITERATIONS = 2000000;
var DEFAULT_PBKDF2_ITERATIONS = 600000;
var MAX_PAYLOAD_BYTES = 65536;

var apiVersions = {};

function assertWebCrypto() {
  if (
    typeof window === "undefined" ||
    !window.crypto ||
    !window.crypto.subtle ||
    typeof window.crypto.getRandomValues !== "function"
  ) {
    throw new Error("Web Crypto API is unavailable in this browser context.");
  }
}

function encodeUtf8(str) {
  return new TextEncoder().encode(str);
}

function decodeUtf8(buf) {
  return new TextDecoder("utf-8", { fatal: true }).decode(buf);
}

function buildAad(version, iterations) {
  return encodeUtf8(
    JSON.stringify({
      v: version,
      alg: "AES-256-GCM",
      kdf: "PBKDF2-SHA256",
      iter: iterations,
    })
  );
}

/*******************************************************************************
 * API Version 0.0.2 (Hardened)
 ******************************************************************************/
apiVersions["0.0.2"] = {
  alg: "AES-256-GCM",
  kdf: "PBKDF2-SHA256",
  iterations: DEFAULT_PBKDF2_ITERATIONS,

  randomSalt: async function () {
    assertWebCrypto();
    return window.crypto.getRandomValues(new Uint8Array(16));
  },

  randomIv: async function () {
    assertWebCrypto();
    return window.crypto.getRandomValues(new Uint8Array(12));
  },

  validateKdfParams: function (iterations) {
    if (
      typeof iterations !== "number" ||
      !Number.isInteger(iterations) ||
      iterations < MIN_PBKDF2_ITERATIONS ||
      iterations > MAX_PBKDF2_ITERATIONS
    ) {
      throw new Error("Invalid or unsupported KDF iteration count.");
    }
  },

  deriveKey: async function (password, salt, iterations = DEFAULT_PBKDF2_ITERATIONS) {
    assertWebCrypto();
    if (typeof password !== "string" || password.length === 0) {
      throw new Error("Password must be a non-empty string.");
    }
    if (!(salt instanceof Uint8Array) || salt.byteLength !== 16) {
      throw new Error("Salt must be a 16-byte Uint8Array.");
    }
    this.validateKdfParams(iterations);

    const normalized = password.normalize("NFC");
    const rawKey = await window.crypto.subtle.importKey(
      "raw",
      encodeUtf8(normalized),
      { name: "PBKDF2" },
      false,
      ["deriveKey"]
    );

    return window.crypto.subtle.deriveKey(
      {
        name: "PBKDF2",
        salt: salt,
        iterations: iterations,
        hash: "SHA-256",
      },
      rawKey,
      { name: "AES-GCM", length: 256 },
      false,
      ["encrypt", "decrypt"]
    );
  },

  encrypt: async function (text, password, salt, iv, iterations = DEFAULT_PBKDF2_ITERATIONS) {
    assertWebCrypto();
    if (!(iv instanceof Uint8Array) || iv.byteLength !== 12) {
      throw new Error("IV must be a 12-byte Uint8Array.");
    }
    const key = await this.deriveKey(password, salt, iterations);
    const aad = buildAad("0.0.2", iterations);
    return window.crypto.subtle.encrypt(
      {
        name: "AES-GCM",
        iv: iv,
        additionalData: aad,
        tagLength: 128,
      },
      key,
      encodeUtf8(text)
    );
  },

  decrypt: async function (ciphertext, password, salt, iv, iterations = DEFAULT_PBKDF2_ITERATIONS) {
    assertWebCrypto();
    if (!(iv instanceof Uint8Array) || iv.byteLength !== 12) {
      throw new Error("IV must be a 12-byte Uint8Array.");
    }
    const key = await this.deriveKey(password, salt, iterations);
    const aad = buildAad("0.0.2", iterations);
    const decryptedBinary = await window.crypto.subtle.decrypt(
      {
        name: "AES-GCM",
        iv: iv,
        additionalData: aad,
        tagLength: 128,
      },
      key,
      new Uint8Array(ciphertext)
    );
    return decodeUtf8(decryptedBinary);
  },
};

/*******************************************************************************
 * API Version 0.0.1 (Legacy Compatibility — Decryption Only)
 ******************************************************************************/
apiVersions["0.0.1"] = {
  salt: Uint8Array.from([
    236, 231, 167, 249, 207, 95, 201, 235, 164, 98, 246, 26, 176, 174, 72, 249,
  ]),
  iv: Uint8Array.from([255, 237, 148, 105, 6, 255, 123, 202, 115, 130, 16, 116]),

  deriveKey: async function (password, salt = null) {
    assertWebCrypto();
    const rawKey = await window.crypto.subtle.importKey(
      "raw",
      b64.asciiToBinary(password),
      { name: "PBKDF2" },
      false,
      ["deriveBits", "deriveKey"]
    );
    return window.crypto.subtle.deriveKey(
      {
        name: "PBKDF2",
        salt: salt == null ? this.salt : salt,
        iterations: 100000,
        hash: "SHA-256",
      },
      rawKey,
      { name: "AES-GCM", length: 256 },
      false,
      ["encrypt", "decrypt"]
    );
  },

  decrypt: async function (text, password, salt = null, iv = null) {
    assertWebCrypto();
    const key = await this.deriveKey(password, salt);
    const decryptedBinary = await window.crypto.subtle.decrypt(
      {
        name: "AES-GCM",
        iv: iv == null ? this.iv : iv,
      },
      key,
      new Uint8Array(text)
    );
    return b64.binaryToAscii(decryptedBinary);
  },
};
