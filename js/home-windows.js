function syncBodyModalLock() {
  const hasOpenModal = Boolean(document.querySelector(".tafsir-modal-overlay.open, .member-canvas-window.open"));
  document.body.style.overflow = hasOpenModal ? "hidden" : "";
}

function openMemberCanvasWindow(targetSelector, titleText = "", subText = "", windowStyle = "") {
  const modal = qs("#memberCanvasWindow");
  const mount = qs("#memberCanvasWindowMount");
  const title = qs("#memberCanvasWindowTitle");
  const sub = qs("#memberCanvasWindowSub");
  const target = qs(targetSelector);

  if (!modal || !mount || !target) return;

  closeMemberCanvasWindow();
  const normalizedWindowStyle = String(windowStyle || "").trim();
  if (normalizedWindowStyle) {
    modal.dataset.windowStyle = normalizedWindowStyle;
  } else {
    delete modal.dataset.windowStyle;
  }

  CANVAS_WINDOW_STATE.activeNode = target;
  CANVAS_WINDOW_STATE.originalParent = target.parentNode;
  CANVAS_WINDOW_STATE.originalNextSibling = target.nextSibling;
  CANVAS_WINDOW_STATE.originalHidden = target.hidden;

  target.hidden = false;
  target.classList.add("member-canvas-window-mounted");
  mount.appendChild(target);

  if (title) title.textContent = String(titleText || "").trim() || "نافذة";
  if (sub) sub.textContent = String(subText || "").trim() || "—";

  modal.classList.add("open");
  modal.setAttribute("aria-hidden", "false");
  if (targetSelector === "#memberCanvasQa" && typeof openQaCanvasCategories === "function") {
    openQaCanvasCategories();
  }
  if (targetSelector === "#memberCanvasAzkar" && typeof openAzkarCanvasChoices === "function") {
    openAzkarCanvasChoices();
  }
  syncBodyModalLock();
}

function closeMemberCanvasWindow() {
  const modal = qs("#memberCanvasWindow");
  const mount = qs("#memberCanvasWindowMount");

  if (CANVAS_WINDOW_STATE.activeNode && CANVAS_WINDOW_STATE.originalParent) {
    const node = CANVAS_WINDOW_STATE.activeNode;
    const parent = CANVAS_WINDOW_STATE.originalParent;
    const nextSibling = CANVAS_WINDOW_STATE.originalNextSibling;

    node.classList.remove("member-canvas-window-mounted");
    node.hidden = Boolean(CANVAS_WINDOW_STATE.originalHidden);

    if (nextSibling && nextSibling.parentNode === parent) {
      parent.insertBefore(node, nextSibling);
    } else {
      parent.appendChild(node);
    }
  }

  CANVAS_WINDOW_STATE.activeNode = null;
  CANVAS_WINDOW_STATE.originalParent = null;
  CANVAS_WINDOW_STATE.originalNextSibling = null;
  CANVAS_WINDOW_STATE.originalHidden = false;

  if (mount) mount.innerHTML = "";
  if (modal) {
    modal.classList.remove("open");
    modal.setAttribute("aria-hidden", "true");
    delete modal.dataset.windowStyle;
  }
  const back = qs("#memberCanvasWindowBack");
  if (back) {
    back.hidden = true;
    back.textContent = "→";
    back.setAttribute("aria-label", "العودة");
    back.removeAttribute("title");
  }

  syncBodyModalLock();
}

function getStandaloneView() {
    const url=new URL(location.href),view=(url.searchParams.get('view')||'').toLowerCase();
    if(['feelings','rescue','forms'].includes(view)||['#feelings','#rescue','#memberCanvasForms'].includes(url.hash)){
      url.searchParams.delete('view');url.hash='';history.replaceState(null,'',url);return '';
    }
    return view;
  }

function getStandalonePageUrl(viewKey) {
  const url = new URL(window.location.href);
  url.pathname = /index\.html$/i.test(url.pathname) ? url.pathname : `${url.pathname.replace(/\/?$/, "/")}index.html`;
  url.search = "";
  url.hash = "";
  url.searchParams.set("view", String(viewKey || "").trim().toLowerCase());
  if (typeof previewModeEnabled === "function" && previewModeEnabled()) {
    url.searchParams.set("preview", "1");
  }
  return `${url.pathname}${url.search}`;
}

function getHomePageUrl() {
  const url = new URL(window.location.href);
  url.pathname = /index\.html$/i.test(url.pathname) ? url.pathname : `${url.pathname.replace(/\/?$/, "/")}index.html`;
  url.search = "";
  url.hash = "";
  url.searchParams.set("resume", "1");
  if (typeof previewModeEnabled === "function" && previewModeEnabled()) {
    url.searchParams.set("preview", "1");
  }
  return `${url.pathname}${url.search}`;
}

function openStandalonePage(viewKey) {
  const nextUrl = getStandalonePageUrl(viewKey);
  window.location.assign(nextUrl);
}

function mountStandalonePageTopbar() {
  const topbar = qs("#standalonePageTopbar");
  const homeBtn = qs("#standaloneBackHomeBtn");
  if (homeBtn) {
    homeBtn.setAttribute("href", getHomePageUrl());
  }
  if (getStandaloneView()) {
    topbar?.removeAttribute("hidden");
  }
}

function mountAhdStandaloneExtras() {
  const countdownSlot = qs("#ahdStandaloneCountdownSlot");
  const countdownSection = qs("#countdown");

  if (getStandaloneView() !== "ahd") return;

  countdownSlot?.removeAttribute("hidden");

  if (countdownSlot && countdownSection) {
    countdownSlot.appendChild(countdownSection);
    countdownSection.classList.add("ahd-embedded-countdown");
  }
}

function applyStandaloneViewMode() {
  const view = getStandaloneView();
  if (!view) return;

  document.body.classList.add("member-standalone-view");

  mountStandalonePageTopbar();

  const standaloneTargets = {
    ahd: "#ahd",
    feelings: "#feelings",
    quran: "#qa",
    qa: "#qa",
    rescue: "#rescue",
  };
  const target = qs(standaloneTargets[view] || "");
  if (target) {
    target.classList.add("member-standalone-active");
  }

  if (view === "ahd") {
    mountAhdStandaloneExtras();
  }
}

function wireMemberCanvasWindows() {
  if (CANVAS_WINDOW_STATE.wired) return;
  CANVAS_WINDOW_STATE.wired = true;

  qsa("[data-canvas-window]").forEach((btn) => {
    btn.addEventListener("click", () => {
      openMemberCanvasWindow(
        btn.getAttribute("data-canvas-window") || "",
        btn.getAttribute("data-window-title") || "",
        btn.getAttribute("data-window-sub") || "",
        btn.getAttribute("data-window-style") || ""
      );
    });
  });

  const canvasBack = qs("#memberCanvasWindowBack");
  if (canvasBack) {
    canvasBack.addEventListener("click", () => {
      if (canvasBack.hidden) return;
      if (typeof qaCanvasIsOpen === "function" && qaCanvasIsOpen() && typeof goBackInQaCanvas === "function") {
        goBackInQaCanvas();
      } else if (typeof azkarCanvasIsOpen === "function" && azkarCanvasIsOpen() && typeof goBackInAzkarCanvas === "function") {
        goBackInAzkarCanvas();
      }
    });
  }

  qsa("[data-canvas-scroll]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = qs(btn.getAttribute("data-canvas-scroll") || "");
      if (!target) return;
      try {
        target.scrollIntoView({ behavior: "smooth", block: "start" });
      } catch {
        target.scrollIntoView();
      }
    });
  });

  qsa("[data-canvas-page]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const viewKey = String(btn.getAttribute("data-canvas-page") || "").trim();
      if (!viewKey) return;
      openStandalonePage(viewKey);
    });
  });

  qs("#closeMemberCanvasWindow")?.addEventListener("click", closeMemberCanvasWindow);
  qs("#closeMemberCanvasWindow2")?.addEventListener("click", closeMemberCanvasWindow);

  qs("#memberCanvasWindow")?.addEventListener("click", (e) => {
    if (e.target === e.currentTarget) closeMemberCanvasWindow();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && qs("#memberCanvasWindow")?.classList.contains("open")) {
      closeMemberCanvasWindow();
    }
  });
}
