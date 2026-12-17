/**
 * Created by Jacob Strieb
 * May 2020
 */



/*******************************************************************************
 * Helper Functions
 ******************************************************************************/

// Highlight the text in an input with a given id
function highlight(id) {
  let output = document.querySelector("#" + id);
  output.focus();
  output.select()
  output.setSelectionRange(0, output.value.length + 1);
  return output;
}


// Validate all inputs, and display an error if necessary
function validateInputs() {
  var inputs = document.querySelectorAll(".form .labeled-input input");
  for (let i = 0; i < inputs.length; i++) {
    let input = inputs[i];
    input.reportValidity = input.reportValidity || (() => true);
    if (!input.reportValidity()) {
      return false;
    }
  }

  // Extra check for older browsers for URL input. Not sure if necessary, since
  // older browsers without built-in HTML5 validation may fail elsewhere.
  const url = document.querySelector("#url");
  let urlObj;
  try {
    urlObj = new URL(url.value);
  } catch {
    if (!("reportValidity" in url)) {
      alert("URL invalid. Make sure to include 'http://' or 'https://' at the "
          + "beginning.");
    }
    return false;
  }

  // Check for non-HTTP protocols and control characters
  if (/[\x00-\x1f\x7f]/.test(url.value)) {
    url.setCustomValidity("The URL contains invalid control characters.");
    url.reportValidity();
    return false;
  }
  if (!(urlObj.protocol == "http:" || urlObj.protocol == "https:")) {
    url.setCustomValidity("Only http:// and https:// URLs are allowed.");
    url.reportValidity();
    return false;
  }

  return true;
}


// Perform encryption based on parameters, and return a base64-encoded JSON
// object containing all of the relevant data for use in the URL fragment.
async function generateFragment(url, passwd, hint, expiryMs) {
  const api = apiVersions[LATEST_API_VERSION];
  const salt = await api.randomSalt();
  const iv = await api.randomIv();
  const iterations = api.iterations;
  const plaintext = expiryMs ? JSON.stringify({ u: url, exp: expiryMs }) : url;
  const encrypted = await api.encrypt(plaintext, passwd, salt, iv, iterations);
  const authPicker = document.getElementById("auth-picker");
  const authMode = authPicker && authPicker.dataset.activeMode ? authPicker.dataset.activeMode : "pin";
  const output = {
    v: LATEST_API_VERSION,
    alg: api.alg,
    kdf: api.kdf,
    iter: iterations,
    m: authMode,
    s: b64.binaryToBase64(salt),
    i: b64.binaryToBase64(iv),
    e: b64.binaryToBase64(new Uint8Array(encrypted)),
  };

  if (hint != "") {
    output["h"] = hint;
  }

  return b64.encode(JSON.stringify(output));
}



/*******************************************************************************
 * Main UI Functions
 ******************************************************************************/

// Activated when the "Encrypt" button is pressed
async function onEncrypt() {
  if (!validateInputs()) {
    return;
  }

  // Check that password is successfully confirmed
  const password = document.querySelector("#password").value;
  const confirmPassword = document.querySelector("#confirm-password")
  const confirmation = confirmPassword.value;
  if (password != confirmation) {
    confirmPassword.setCustomValidity("Passwords do not match");
    confirmPassword.reportValidity();
    return;
  }

  // Initialize values for encryption
  const url = document.querySelector("#url").value;
  const hint = document.querySelector("#hint").value;
  const expiryInput = document.querySelector("#expiry");
  let expiryMs = null;
  if (expiryInput && expiryInput.value) {
    expiryMs = Date.parse(expiryInput.value);
    if (Number.isNaN(expiryMs) || expiryMs <= Date.now()) {
      expiryInput.setCustomValidity("Please choose a future expiry date and time.");
      expiryInput.reportValidity();
      return;
    }
    expiryInput.setCustomValidity("");
  }

  const encrypted = await generateFragment(url, password, hint, expiryMs);
  const output = new URL(`../#${encrypted}`, window.location.href).href;

  document.querySelector("#output").value = output;
  highlight("output");

  // Adjust "Open in New Tab" link
  document.querySelector("#open").href = output;

  // Adjust "Get TinyURL" button
  // document.querySelector("#tinyurl").value = output;

  // Scroll to the bottom so the user sees where the bookmark was created
  window.scrollTo({
    top: document.body.scrollHeight,
    behavior: "smooth",
  });
}


// Activated when the "Copy" button is pressed
function onCopy(id) {
  // Select and copy
  const output = highlight(id);
  document.execCommand("copy");

  // Alert the user that the text was successfully copied
  const alertArea = document.querySelector(".alert");
  alertArea.innerText = `Copied ${output.value.length} characters`;
  alertArea.style.opacity = "1";
  setTimeout(() => { alertArea.style.opacity = 0; }, 3000);

  // Deselect
  output.selectionEnd = output.selectionStart;
  output.blur();
}


// Activated when a user tries to disable randomization of the IV -- adds a
// scary warning that will frighten off anyone with common sense, unless they
// desperately need the URL to be a few characters shorter.
function onIvCheck(checkbox) {
  if (!checkbox.checked) {
    checkbox.checked = !confirm("Please only disable initialization vector "
        + "randomization if you know what you are doing. Disabling this is "
        + "detrimental to the security of your encrypted link, and it only "
        + "saves 20-25 characters in the URL length.\n\nPress \"Cancel\" unless "
        + "you are very sure you know what you are doing.");
  }
}
