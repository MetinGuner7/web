(() => {
  "use strict";
  const origin = "https://metinguner7.github.io";
  if (location.origin !== origin || navigator.globalPrivacyControl || navigator.doNotTrack === "1") return;

  const pages = new Map([
    ["photo-to-video", "guide_photo"],
    ["two-portrait-styles", "guide_styles_en"],
    ["iki-portre-stili", "guide_styles_tr"],
    ["credit-calculator", "guide_credits_en"],
    ["kredi-hesaplama", "guide_credits_tr"],
    ["cat-and-pet-videos", "guide_pet"],
    ["birthday-and-basketball", "guide_scene"],
  ]);
  const match = /^\/web\/reeva\/guides\/([a-z-]+)\/$/.exec(location.pathname);
  const page = match && pages.get(match[1]);
  if (!page) return;

  // Classify this page only. Never forward or store referrer, query, or author identity.
  function source() {
    const pilot = new Map([
      ["creator_01", "guide_styles_en"],
      ["creator_02", "guide_pet"],
      ["creator_03", "guide_scene"],
    ]);
    const tags = new URLSearchParams(location.search).getAll("source");
    if (tags.length === 1 && pilot.get(tags[0]) === page) return tags[0];
    if (tags.length) return "other_ref";
    if (!document.referrer) return "guide_direct";
    try {
      const ref = new URL(document.referrer);
      if (ref.origin === origin) return "guide_internal";
      const search = [
        "google.com",
        "www.google.com",
        "www.google.com.tr",
        "www.google.com.ph",
        "www.google.co.id",
        "www.google.com.vn",
        "bing.com",
        "www.bing.com",
        "duckduckgo.com",
        "search.yahoo.com",
      ];
      if (!location.search && ref.protocol === "https:" && search.includes(ref.hostname))
        return "search_ref";
    } catch {
      /* Treat malformed referrers as unknown. */
    }
    return "other_ref";
  }
  const channel = source();
  function count(action) {
    if (navigator.globalPrivacyControl || navigator.doNotTrack === "1") return;
    try {
      fetch("https://bvjtsgrpqdfhnsqbscux.supabase.co/functions/v1/web-count", {
        method: "POST",
        keepalive: true,
        credentials: "omit",
        referrerPolicy: "no-referrer",
        redirect: "error",
        body: [channel, page, action].join("/"),
      }).catch(() => {});
    } catch {
      /* Store links always work without measurement. */
    }
  }
  const stores = new Map([
    ["https://apps.apple.com/app/id6772465303", "ios"],
    ["https://play.google.com/store/apps/details?id=app.mghg.reeva", "android"],
  ]);
  for (const link of document.querySelectorAll(".downloads a[href]")) {
    link.addEventListener("click", (event) => {
      const action = stores.get(link.href);
      if (action && event.isTrusted && !event.defaultPrevented) count(action);
    });
  }
  if (document.prerendering) {
    document.addEventListener("prerenderingchange", () => count("view"), { once: true });
  } else {
    count("view");
  }
})();
