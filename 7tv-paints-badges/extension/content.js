(() => {
  "use strict";

  const DATA_BASE = "https://eztripper.github.io/7tv-paints-badges/data/";
  const REFRESH_MS = 5 * 60 * 1000;
  const BADGE_CLASS = "eztripper-custom-badges";
  const STYLE_ID = "eztripper-paint-runtime-style";
  const USERNAME_SELECTORS = [
    '[data-a-target=" chat-line-message-username"]',
    '[data-a-target="chat-message-username"]',
    '.chat-author__display-name',
    '.chat-line__username',
    '[data-a-user]'
  ];

  let catalog = { paints: [], badges: [], users: {} };
  let enabled = true;
  let refreshTimer = null;
  let observer = null;
  const originalStyles = new WeakMap();

  const cleanLogin = value => String(value || "").replace(/^@/, "").trim().toLowerCase();

  async function getEnabled() {
    try {
      const result = await chrome.storage.local.get({ enabled: true });
      return result.enabled !== false;
    } catch {
      return true;
    }
  }

  async function fetchJson(file) {
    const response = await fetch(DATA_BASE + file + "?v=" + Date.now(), {
      cache: "no-store",
      credentials: "omit"
    });
    if (!response.ok) throw new Error(file + ": HTTP " + response.status);
    return response.json();
  }

  async function loadCatalog() {
    const [paintsRaw, badgesRaw, usersRaw] = await Promise.all([
      fetchJson("paints.json"),
      fetchJson("badges.json"),
      fetchJson("users.json")
    ]);

    catalog = {
      paints: Array.isArray(paintsRaw) ? paintsRaw : (paintsRaw.paints || []),
      badges: Array.isArray(badgesRaw) ? badgesRaw : (badgesRaw.badges || []),
      users: usersRaw.users && typeof usersRaw.users === "object" ? usersRaw.users : usersRaw
    };

    renderAll();
  }

  function approvedById(items, id) {
    return items.find(item => item && item.id === id && item.approved === true);
  }

  function getLogin(node) {
    const dataLogin = node.getAttribute("data-a-user");
    if (dataLogin) return cleanLogin(dataLogin);
    const loginNode = node.querySelector?.('[data-a-target="chat-message-username"]');
    const text = (loginNode || node).textContent || "";
    return cleanLogin(text);
  }

  function getUsernameNodes(root = document) {
    const found = new Set();
    for (const selector of USERNAME_SELECTORS) {
      root.querySelectorAll?.(selector).forEach(node => {
        if (node instanceof HTMLElement && !node.closest("." + BADGE_CLASS)) found.add(node);
      });
    }
    return [...found];
  }

  function rememberStyle(node) {
    if (!originalStyles.has(node)) {
      originalStyles.set(node, {
        color: node.style.color,
        backgroundImage: node.style.backgroundImage,
        backgroundClip: node.style.backgroundClip,
        webkitTextFillColor: node.style.webkitTextFillColor,
        textShadow: node.style.textShadow,
        fontWeight: node.style.fontWeight,
        fontStyle: node.style.fontStyle,
        animation: node.style.animation
      });
    }
  }

  function restoreStyle(node) {
    const old = originalStyles.get(node);
    if (!old) return;
    Object.assign(node.style, old);
    originalStyles.delete(node);
  }

  function applyPaint(node, paint) {
    rememberStyle(node);
    const style = paint.style || {};
    node.style.color = style.color || "";
    node.style.backgroundImage = style.backgroundImage || "";
    node.style.backgroundClip = style.backgroundImage ? "text" : "";
    node.style.webkitTextFillColor = style.backgroundImage ? "transparent" : "";
    node.style.textShadow = style.textShadow || "";
    node.style.fontWeight = style.fontWeight || "";
    node.style.fontStyle = style.fontStyle || "";
    node.style.animation = "";
    node.dataset.eztripperPaint = paint.id;
  }

  function renderBadges(node, badgeIds) {
    const parent = node.parentElement;
    if (!parent) return;
    let strip = parent.querySelector(":scope > ." + BADGE_CLASS);

    if (!badgeIds.length) {
      strip?.remove();
      return;
    }

    if (!strip) {
      strip = document.createElement("span");
      strip.className = BADGE_CLASS;
      strip.setAttribute("aria-label", "Пользовательские значки ezTripper");
      parent.insertBefore(strip, node);
    }

    const validBadges = badgeIds
      .map(id => approvedById(catalog.badges, id))
      .filter(badge => badge && badge.image && /^https:\/\//i.test(badge.image.url || ""));

    const signature = validBadges.map(b => b.id).join("|");
    if (strip.dataset.signature === signature) return;
    strip.dataset.signature = signature;
    strip.replaceChildren();

    for (const badge of validBadges) {
      const image = document.createElement("img");
      image.src = badge.image.url;
      image.alt = badge.image.alt || badge.name || "Badge";
      image.title = badge.name || "Badge";
      image.loading = "lazy";
      image.decoding = "async";
      strip.appendChild(image);
    }
    if (!validBadges.length) strip.remove();
  }

  function renderNode(node) {
    if (!enabled || !node.isConnected) return;
    const login = cleanLogin(node.getAttribute("data-a-user") || node.textContent);
    if (!login) return;

    const assignment = catalog.users[login];
    if (!assignment) {
      restoreStyle(node);
      delete node.dataset.eztripperPaint;
      renderBadges(node, []);
      return;
    }

    const paint = assignment.paintId ? approvedById(catalog.paints, assignment.paintId) : null;
    if (paint) applyPaint(node, paint);
    else if (node.dataset.eztripperPaint) {
      restoreStyle(node);
      delete node.dataset.eztripperPaint;
    }

    renderBadges(node, Array.isArray(assignment.badgeIds) ? assignment.badgeIds : []);
  }

  function renderAll() {
    if (!enabled) return;
    getUsernameNodes().forEach(renderNode);
  }

  function injectRuntimeStyle() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = `
      .${BADGE_CLASS} {
        display: inline-flex;
        align-items: center;
        vertical-align: middle;
        gap: 2px;
        margin-inline-end: 4px;
        white-space: nowrap;
      }
      .${BADGE_CLASS} img {
        display: inline-block;
        width: 18px;
        height: 18px;
        object-fit: contain;
        vertical-align: middle;
        border: 0;
        border-radius: 0;
        background: transparent;
      }
    `;
    (document.head || document.documentElement).appendChild(style);
  }

  function startObserver() {
    if (observer) observer.disconnect();
    observer = new MutationObserver(records => {
      for (const record of records) {
        if (record.type === "childList") {
          record.addedNodes.forEach(added => {
            if (!(added instanceof HTMLElement)) return;
            if (added.matches?.(USERNAME_SELECTORS.join(","))) renderNode(added);
            getUsernameNodes(added).forEach(renderNode);
          });
        } else if (record.type === "attributes") {
          const node = record.target;
          if (node instanceof HTMLElement) renderNode(node);
        }
      }
    });

    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["data-a-user"]
    });
  }

  async function refresh() {
    enabled = await getEnabled();
    if (!enabled) {
      observer?.disconnect();
      document.querySelectorAll("[data-eztripper-paint]").forEach(node => {
        restoreStyle(node);
        delete node.dataset.eztripperPaint;
      });
      document.querySelectorAll("." + BADGE_CLASS).forEach(node => node.remove());
      return;
    }

    injectRuntimeStyle();
    try {
      await loadCatalog();
    } catch (error) {
      console.warn("[ezTripper Paints & Badges] Не удалось загрузить каталог:", error);
    }
    startObserver();
    renderAll();
  }

  chrome.storage.onChanged?.addListener((changes, area) => {
    if (area === "local" && changes.enabled) refresh();
  });

  refresh();
  refreshTimer = setInterval(refresh, REFRESH_MS);
  window.addEventListener("pagehide", () => {
    if (refreshTimer) clearInterval(refreshTimer);
    observer?.disconnect();
  }, { once: true });
})();