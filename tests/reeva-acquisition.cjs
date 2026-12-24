const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const assert = require("node:assert/strict");
const root = path.join(__dirname, "../reeva");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
const js = read("assets/guide-counts.js");
const base = "https://metinguner7.github.io/web/reeva/guides/";
const routes = {
  "photo-to-video": "guide_photo",
  "two-portrait-styles": "guide_styles_en",
  "iki-portre-stili": "guide_styles_tr",
  "credit-calculator": "guide_credits_en",
  "kredi-hesaplama": "guide_credits_tr",
  "cat-and-pet-videos": "guide_pet",
  "birthday-and-basketball": "guide_scene",
};
function visit(
  slug,
  { query = "", referrer = "", navigator = {}, url = base + slug + "/" + query, fail = false } = {},
) {
  const html = read("guides/" + slug + "/index.html");
  assert.equal(html.match(/src="..\/..\/assets\/guide-counts.js"/g)?.length, 1);
  const section = html.split('class="container downloads">')[1].split("</section>")[0];
  const calls = [],
    links = [...section.matchAll(/href="([^"]+)"/g)].map(([, href]) => ({
      href,
      addEventListener(name, fn) {
        assert.equal(name, "click");
        this.click = fn;
      },
    }));
  assert.equal(links.length, 2);
  vm.runInNewContext(js, {
    URL,
    URLSearchParams,
    navigator,
    location: new URL(url),
    document: {
      referrer,
      querySelectorAll(css) {
        assert.equal(css, ".downloads a[href]");
        return links;
      },
    },
    fetch(endpoint, opts) {
      if (fail) throw Error("offline");
      calls.push([endpoint, opts]);
      return Promise.resolve();
    },
  });
  for (const link of links) {
    link.click?.({ isTrusted: false });
    link.click?.({ isTrusted: true, defaultPrevented: true });
    link.click?.({ isTrusted: true });
    link.href = "https://invalid.example/";
    link.click?.({ isTrusted: true });
  }
  for (const [url, opts] of calls) {
    assert.equal(url, "https://bvjtsgrpqdfhnsqbscux.supabase.co/functions/v1/web-count");
    assert.equal(opts.referrerPolicy, "no-referrer");
    assert.equal(opts.credentials, "omit");
    assert.equal(opts.redirect, "error");
    assert.equal(opts.method, "POST");
    assert.equal(opts.keepalive, true);
  }
  return calls.map(([, opts]) => opts.body);
}
function check(slug, source, options) {
  assert.deepEqual(
    visit(slug, options),
    ["view", "ios", "android"].map((action) => [source, routes[slug], action].join("/")),
  );
}
for (const slug of Object.keys(routes)) {
  check(slug, "guide_direct");
  check(slug, "guide_internal", { referrer: base + "private" });
  check(slug, "search_ref", { referrer: "https://www.google.com/search?q=private" });
  check(slug, "other_ref", { referrer: "https://www.google.com.evil.test/?private" });
  check(slug, "other_ref", { referrer: "https://www.google.com/", query: "?gclid=private" });
  check(slug, "other_ref", { query: "?source=private" });
}
["two-portrait-styles", "cat-and-pet-videos", "birthday-and-basketball"].forEach((slug, i) => {
  const tag = "creator_0" + (i + 1);
  check(slug, tag, { query: "?source=" + tag + "&extra=private#basketball" });
  check(slug, "other_ref", { query: "?source=" + tag + "&source=" + tag });
  check("photo-to-video", "other_ref", { query: "?source=" + tag });
});
for (const options of [
  { navigator: { doNotTrack: "1" } },
  { navigator: { globalPrivacyControl: true } },
  { url: "https://example.org/web/reeva/guides/photo-to-video/" },
  { url: base + "unknown/" },
  { fail: true },
]) {
  assert.deepEqual(visit("photo-to-video", options), []);
}
// The counting note must be in the page's own language.
for (const slug of Object.keys(routes)) {
  const html = read("guides/" + slug + "/index.html");
  const tr = html.includes('<html lang="tr">');
  assert.equal(html.includes("çerez kullanmadan"), tr, slug);
  assert.equal(html.includes("We count page views"), !tr, slug);
}
// The privacy policy must not deny the counters these pages run.
const policy = read("privacy-policy/index.html");
assert.ok(!policy.includes("does not run any analytics"));
assert.ok(policy.includes("we count page views and taps on app or store links"));
console.log("7 guides count views and store clicks; notes and privacy policy match.");
