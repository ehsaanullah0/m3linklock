(function () {
  "use strict";

  // --- Theme Management (Light / Dark) ---
  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    const btn = document.getElementById("m3-theme-toggle");
    if (btn) {
      const isDark = theme === "dark";
      btn.setAttribute("aria-label", isDark ? "Switch to light theme" : "Switch to dark theme");
      btn.innerHTML = isDark
        ? '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>'
        : '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';
    }
  }

  window.initM3Theme = function () {
    const saved = localStorage.getItem("m3-theme");
    const prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
    const initial = saved || (prefersDark ? "dark" : "light");
    applyTheme(initial);

    const btn = document.getElementById("m3-theme-toggle");
    if (btn) {
      btn.addEventListener("click", () => {
        const current = document.documentElement.getAttribute("data-theme") || "light";
        const next = current === "dark" ? "light" : "dark";
        localStorage.setItem("m3-theme", next);
        applyTheme(next);
      });
    }
  };

  // --- Native Android-style Auth Picker (Password / PIN / Pattern) ---
  window.initM3AuthPicker = function (opts) {
    const root = document.getElementById(opts.containerId);
    const targetInput = document.getElementById(opts.inputId);
    const confirmInput = opts.confirmInputId ? document.getElementById(opts.confirmInputId) : null;
    if (!root || !targetInput) return;

    let mode = "password";
    let pinValue = "";
    let patternNodes = [];
    let isDrawing = false;

    const segBtns = root.querySelectorAll(".m3-seg-btn");
    const panels = {
      password: root.querySelector('[data-panel="password"]'),
      pin: root.querySelector('[data-panel="pin"]'),
      pattern: root.querySelector('[data-panel="pattern"]'),
    };

    function syncValue(val) {
      targetInput.value = val;
      if (confirmInput && mode !== "password") {
        confirmInput.value = val;
      }
      targetInput.dispatchEvent(new Event("input", { bubbles: true }));
    }

    function setMode(nextMode) {
      mode = nextMode;
      root.dataset.activeMode = mode;
      segBtns.forEach((b) => b.classList.toggle("active", b.dataset.mode === mode));
      Object.keys(panels).forEach((k) => {
        if (panels[k]) panels[k].style.display = k === mode ? "block" : "none";
      });
      if (confirmInput) {
        const confirmWrap = confirmInput.closest(".m3-field");
        if (confirmWrap) {
          confirmWrap.style.display = mode === "password" ? "flex" : "none";
        }
      }
      if (mode === "password") {
        targetInput.focus();
      } else if (mode === "pin") {
        syncValue(pinValue);
      } else if (mode === "pattern") {
        syncValue(patternNodes.length ? patternNodes.map((i) => i + 1).join("") : "");
      }
    }

    segBtns.forEach((btn) => {
      btn.addEventListener("click", () => setMode(btn.dataset.mode));
    });

    // Eye toggle for password
    const eyeBtn = root.querySelector(".m3-eye-toggle");
    if (eyeBtn) {
      const eyeOpenSvg = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>';
      const eyeOffSvg = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>';
      eyeBtn.addEventListener("click", () => {
        const isPwd = targetInput.type === "password";
        targetInput.type = isPwd ? "text" : "password";
        if (confirmInput) confirmInput.type = isPwd ? "text" : "password";
        eyeBtn.innerHTML = isPwd ? eyeOffSvg : eyeOpenSvg;
        eyeBtn.setAttribute("aria-label", isPwd ? "Hide password" : "Show password");
      });
    }

    // PIN Numpad with Material Expressive shapes & Eye toggle
    const pinDisplay = root.querySelector(".m3-pin-display");
    let showPinText = false;
    const expressiveShapes = [
      '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><circle cx="12" cy="12" r="9"/></svg>',
      '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><rect x="4" y="4" width="16" height="16" rx="5"/></svg>',
      '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><polygon points="12,2 22,12 12,22 2,12"/></svg>',
      '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><polygon points="12,3 21,19 3,19"/></svg>',
      '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><path d="M12 2l2.9 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l7.1-1.01L12 2z"/></svg>',
    ];
    const pinEyeOpen = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>';
    const pinEyeOff = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>';

    function renderPin() {
      if (!pinDisplay) return;
      let content = "";
      if (!pinValue.length) {
        content = '<span class="m3-pin-placeholder">Tap digits to enter PIN</span>';
      } else if (showPinText) {
        content = `<span>${pinValue}</span>`;
      } else {
        content = pinValue
          .split("")
          .map((_, idx) => `<span class="m3-pin-shape">${expressiveShapes[idx % expressiveShapes.length]}</span>`)
          .join("");
      }
      pinDisplay.innerHTML = `${content}<button type="button" class="m3-input-icon-btn m3-pin-eye" aria-label="${showPinText ? "Hide PIN" : "Show PIN"}">${showPinText ? pinEyeOff : pinEyeOpen}</button>`;
      const pinEyeBtn = pinDisplay.querySelector(".m3-pin-eye");
      if (pinEyeBtn) {
        pinEyeBtn.addEventListener("click", () => {
          showPinText = !showPinText;
          renderPin();
        });
      }
      syncValue(pinValue);
    }

    root.querySelectorAll(".m3-num-key").forEach((key) => {
      key.addEventListener("click", () => {
        const val = key.dataset.key;
        if (val === "clear") {
          pinValue = "";
        } else if (val === "back") {
          pinValue = pinValue.slice(0, -1);
        } else if (pinValue.length < 16) {
          pinValue += val;
        }
        renderPin();
      });
    });

    // Pattern Lock
    const patternBox = root.querySelector(".m3-pattern-box");
    const patternSvg = root.querySelector(".m3-pattern-svg");
    const patternStatus = root.querySelector(".m3-pattern-status");
    const patternClear = root.querySelector(".m3-pattern-clear");
    const dots = root.querySelectorAll(".m3-pattern-dot");

    function getDotCenter(idx) {
      const dot = dots[idx];
      if (!dot || !patternBox) return { x: 0, y: 0 };
      const boxRect = patternBox.getBoundingClientRect();
      const dotRect = dot.getBoundingClientRect();
      return {
        x: dotRect.left - boxRect.left + dotRect.width / 2,
        y: dotRect.top - boxRect.top + dotRect.height / 2,
      };
    }

    function renderPattern() {
      dots.forEach((d, i) => d.classList.toggle("active", patternNodes.includes(i)));
      if (patternSvg) {
        if (patternNodes.length >= 2) {
          const pts = patternNodes.map((i) => {
            const c = getDotCenter(i);
            return `${c.x},${c.y}`;
          });
          patternSvg.innerHTML = `<polyline class="m3-pattern-line" points="${pts.join(" ")}" />`;
        } else {
          patternSvg.innerHTML = "";
        }
      }
      if (patternStatus) {
        patternStatus.textContent = patternNodes.length
          ? `${patternNodes.length} dots connected`
          : "Draw a pattern across the dots";
      }
      syncValue(patternNodes.length ? "pattern:" + patternNodes.join("-") : "");
    }

    function hitTest(clientX, clientY) {
      dots.forEach((dot, idx) => {
        const rect = dot.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const dist = Math.hypot(clientX - cx, clientY - cy);
        if (dist <= 26 && !patternNodes.includes(idx)) {
          patternNodes.push(idx);
          renderPattern();
        }
      });
    }

    if (patternBox) {
      patternBox.addEventListener("pointerdown", (e) => {
        isDrawing = true;
        patternNodes = [];
        patternBox.setPointerCapture(e.pointerId);
        hitTest(e.clientX, e.clientY);
      });
      patternBox.addEventListener("pointermove", (e) => {
        if (!isDrawing) return;
        hitTest(e.clientX, e.clientY);
      });
      const stopDraw = () => {
        isDrawing = false;
      };
      patternBox.addEventListener("pointerup", stopDraw);
      patternBox.addEventListener("pointercancel", stopDraw);
    }

    if (patternClear) {
      patternClear.addEventListener("click", () => {
        patternNodes = [];
        renderPattern();
      });
    }

    window.setM3AuthMode = setMode;
    setMode(opts.defaultMode || window.__m3InitialAuthMode || "pin");
  };

  // --- Responsive Nav Placement (below Hero or above Unlock Card on mobile/tablet, inside Topbar on desktop) ---
  function relocateNav() {
    const nav = document.querySelector(".m3-nav-actions");
    const topbarWrap = document.querySelector(".m3-topbar-wrap");
    const hero = document.querySelector(".m3-hero");
    const card = document.querySelector(".m3-main .m3-card");
    if (!nav || !topbarWrap || (!hero && !card)) return;

    if (window.innerWidth <= 859) {
      if (hero) {
        if (hero.nextElementSibling !== nav) {
          hero.insertAdjacentElement("afterend", nav);
        }
      } else if (card) {
        if (card.previousElementSibling !== nav) {
          card.insertAdjacentElement("beforebegin", nav);
        }
      }
    } else {
      if (nav.parentElement !== topbarWrap) {
        topbarWrap.appendChild(nav);
      }
    }
  }

  window.addEventListener("DOMContentLoaded", relocateNav);
  window.addEventListener("load", relocateNav);
  window.addEventListener("resize", relocateNav);

  // --- Auto-hide Topbar on Scroll ---
  let lastScrollY = window.scrollY || 0;
  window.addEventListener(
    "scroll",
    () => {
      const topbar = document.querySelector(".m3-topbar-wrap");
      if (!topbar) return;
      const currentY = window.scrollY || 0;
      if (currentY > 60 && currentY > lastScrollY) {
        topbar.classList.add("m3-topbar-hidden");
      } else {
        topbar.classList.remove("m3-topbar-hidden");
      }
      lastScrollY = currentY;
    },
    { passive: true }
  );
})();
