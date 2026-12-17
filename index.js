function error(text) {
  document.querySelector(".form").style.display = "none";
  document.querySelector(".error").style.display = "inherit";
  document.querySelector("#errortext").innerText = `Error: ${text}`;
}

// Run when the <body> loads
function main() {
  if (window.location.hash) {
    document.querySelector(".form").style.display = "inherit";
    document.querySelector("#password").value = "";
    document.querySelector("#password").focus();
    document.querySelector(".error").style.display = "none";
    document.querySelector("#errortext").innerText = "";

    // Fail if the b64 library or API was not loaded
    if (!("b64" in window)) {
      error("Base64 library not loaded.");
      return;
    }
    if (!("apiVersions" in window)) {
      error("API library not loaded.");
      return;
    }

    // Try to get page data from the URL if possible
    const hash = window.location.hash.slice(1);
    if (hash.length > MAX_PAYLOAD_BYTES) {
      error("The link payload exceeds the maximum allowed size.");
      return;
    }
    let params;
    try {
      params = JSON.parse(b64.decode(hash));
    } catch {
      error("The link appears corrupted.");
      return;
    }

    if (!params || typeof params !== "object" || Array.isArray(params)) {
      error("The link appears corrupted.");
      return;
    }

    // Check that all required parameters encoded in the URL are present
    if (!("v" in params && "e" in params) || typeof params["v"] !== "string" || typeof params["e"] !== "string") {
      error("The link appears corrupted. The encoded URL is missing necessary parameters.");
      return;
    }

    // Check that the version in the parameters is valid
    if (!(params["v"] in apiVersions)) {
      error("Unsupported API version. The link may be corrupted.");
      return;
    }

    const api = apiVersions[params["v"]];

    // Get values for decryption
    let encrypted, salt, iv, iterations;
    try {
      encrypted = b64.base64ToBinary(params["e"]);
      salt = "s" in params ? b64.base64ToBinary(params["s"]) : null;
      iv = "i" in params ? b64.base64ToBinary(params["i"]) : null;
      if (params["v"] === "0.0.2") {
        if (params["alg"] !== "AES-256-GCM" || params["kdf"] !== "PBKDF2-SHA256") {
          error("Unsupported or tampered encryption algorithm.");
          return;
        }
        iterations = params["iter"];
        api.validateKdfParams(iterations);
        if (!(salt instanceof Uint8Array) || salt.byteLength !== 16 || !(iv instanceof Uint8Array) || iv.byteLength !== 12) {
          error("Invalid salt or initialization vector.");
          return;
        }
      }
    } catch {
      error("The link appears corrupted or has invalid cryptographic parameters.");
      return;
    }

    let hint, password;
    if ("h" in params) {
      hint = params["h"];
      document.querySelector("#hint").innerText = "Hint: " + hint;
    }
    if ("m" in params && ["password", "pin", "pattern"].includes(params["m"])) {
      window.__m3InitialAuthMode = params["m"];
      if (typeof window.setM3AuthMode === "function") {
        window.setM3AuthMode(params["m"]);
      }
    }

    const unlockButton = document.querySelector("#unlockbutton");
    const passwordPrompt = document.querySelector("#password");
    passwordPrompt.addEventListener("keypress", (e) => {
      if (e.key === "Enter") {
        unlockButton.click();
      }
    });
    unlockButton.addEventListener("click", async () => {
      password = passwordPrompt.value;

      // Decrypt and redirect if possible
      let url;
      try {
        url = params["v"] === "0.0.2"
          ? await api.decrypt(encrypted, password, salt, iv, iterations)
          : await api.decrypt(encrypted, password, salt, iv);
      } catch {
        // Password is incorrect or authentication failed.
        error("Unable to decrypt. Check your key or link integrity.");

        // Set the "decrypt without redirect" URL appropriately
        document.querySelector("#no-redirect").href = `./decrypt/#${hash}`;
        return;
      }

      try {
        if (url.startsWith("{")) {
          const inner = JSON.parse(url);
          if (inner && typeof inner === "object" && typeof inner.u === "string") {
            if (typeof inner.exp === "number" && Date.now() > inner.exp) {
              error("This link has expired and is no longer usable.");
              return;
            }
            url = inner.u;
          }
        }
        if (/[\x00-\x1f\x7f]/.test(url)) {
          error("The decrypted URL contains invalid control characters.");
          return;
        }
        let urlObj = new URL(url);

        if (!(urlObj.protocol == "http:" || urlObj.protocol == "https:")) {
          error(`The link uses a non-hypertext protocol, which is not allowed. `
              + `The URL begins with "${urlObj.protocol}" and may be malicious.`);
          return;
        }

        // IMPORTANT NOTE: must use window.location.href instead of window.location.replace
        // to avoid Chrome updating bookmark favicons to the unlocked destination.
        window.location.href = url;
      } catch {
        error("A corrupted URL was encrypted. Cannot redirect.");
        return;
      }
    });
  } else {
    // Otherwise redirect to the creator
    window.location.replace("./create");
  }
}
