const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const assert = require("node:assert/strict");

const root = path.join(__dirname, "../reeva");
const base = "https://metinguner7.github.io/web/reeva/";
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
const routes = fs
  .readdirSync(path.join(root, "guides"), { withFileTypes: true })
  .filter((dir) => dir.isDirectory())
  .map((dir) => "guides/" + dir.name + "/");
const locs = [...read("sitemap.xml").matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
const entries = ["", "support/", "examples/"];
assert.equal(routes.length, 7);
assert.deepEqual(locs.sort(), [...entries, ...routes].map((r) => base + r).sort());
const titles = new Set(),
  descriptions = new Set(),
  linked = new Set();
const targets = new Map();
for (const route of [...entries, ...routes]) {
  const html = read(route + "index.html").replace(/\s+/g, " ");
  assert.ok(html.includes('rel="canonical" href="' + base + route + '"'), route);
  const links = [...html.matchAll(/\b(?:src|href)="([^"]+)"/g)].map((m) => m[1]);
  for (const href of links) {
    if (/^(https?:|mailto:|app\.mghg\.reeva:)/.test(href)) continue;
    const resolved = new URL(href, base + route).href.split("#")[0];
    assert.ok(resolved.startsWith(base), href);
    const dest = resolved.slice(base.length);
    assert.ok(
      fs.existsSync(path.join(root, dest, dest.endsWith("/") || dest === "" ? "index.html" : "")),
      href,
    );
    if (dest.startsWith("guides/") && dest !== route) linked.add(dest);
  }
  if (!routes.includes(route)) continue;
  assert.equal((html.match(/<h1>/g) || []).length, 1);
  assert.doesNotMatch(
    html,
    /noindex|localhost|output[s]\/|web-count|<video|\.mp4|Local draft|Yerel taslak/i,
  );
  titles.add(html.match(/<title>(.+)<\/title>/)[1]);
  descriptions.add(html.match(/name="description"\s+content="([^"]+)"/)[1]);
  assert.ok(html.includes('property="og:url" content="' + base + route + '"'));
  const og = html.match(/property="og:image"\s+content="([^"]+)"/)[1];
  assert.ok(og.startsWith(base) && fs.existsSync(path.join(root, og.slice(base.length))));
  assert.ok(links.includes("https://apps.apple.com/app/id6772465303"));
  assert.ok(links.includes("https://play.google.com/store/apps/details?id=app.mghg.reeva"));
  const alts = [...html.matchAll(/rel="alternate"\s+hreflang="([^"]+)"\s+href="([^"]+)"/g)].map((m) => [
    m[1],
    m[2],
  ]);
  if (alts.length) {
    const map = Object.fromEntries(alts);
    assert.equal(map["x-default"], map.en);
    assert.equal(map[html.match(/<html lang="(\w+)"/)[1]], base + route);
    targets.set(base + route, map);
  }
}
assert.equal(targets.size, 4);
for (const map of targets.values())
  for (const url of Object.values(map)) assert.deepEqual(targets.get(url), map);
assert.equal(titles.size, 7);
assert.equal(descriptions.size, 7);
assert.deepEqual([...linked].sort(), routes.sort());

const js = read("assets/credits.js");
let cases = 0;
for (const [lang, slug] of [
  ["en", "credit-calculator"],
  ["tr", "kredi-hesaplama"],
]) {
  const page = read("guides/" + slug + "/index.html");
  const elements = {};
  for (const id of ["balance", "a", "b", "result"]) {
    elements[id] = {
      dataset: {},
      addEventListener(name, fn) {
        assert.equal(name, "input");
        this.update = fn;
      },
      setAttribute(k, v) {
        this[k] = v;
      },
      removeAttribute(k) {
        delete this[k];
      },
    };
  }
  for (const id of ["a", "b"]) {
    const group = page.split('<select id="' + id + '">')[1].split("</select>")[0];
    const options = [...group.matchAll(/<option (selected="" )?value="(\d+)">/g)];
    const costs = [50, 50, 50, 80, 80, 80, 80, 150];
    assert.deepEqual(
      options.map((m) => +m[2]),
      id === "a" ? costs : [0, ...costs],
    );
    elements[id].value = options.find((m) => m[1])[2];
  }
  elements.balance.value = page.match(/id="balance"[^>]*value="(\d+)"/)[1];
  const window = {
    addEventListener(name, fn) {
      assert.equal(name, "pageshow");
      this.restore = fn;
    },
  };
  vm.runInNewContext(js, {
    window,
    document: { documentElement: { lang }, getElementById: (id) => elements[id] },
  });
  assert.equal(
    elements.result.textContent,
    lang === "tr" ? "100 kredi gerekir · 0 kredi kalır" : "100 credits needed · 0 left",
  );
  for (const first of [50, 80, 150])
    for (const second of [0, 50, 80, 150])
      for (const amount of [0, 49, 50, 100, 150, 300]) {
        elements.a.value = String(first);
        elements.b.value = String(second);
        elements.balance.value = String(amount);
        elements.balance.update();
        const total = first + second,
          left = amount - total;
        assert.equal(elements.result.dataset.state, left < 0 ? "short" : "covered");
        assert.deepEqual(elements.result.textContent.match(/\d+/g).map(Number), [total, Math.abs(left)]);
        cases++;
      }
  for (const bad of ["", "-1", "2.3", "Infinity", "not-a-number", "9007199254740992"]) {
    elements.balance.value = bad;
    elements.balance.update();
    assert.equal(elements.balance["aria-invalid"], "true");
  }
  elements.balance.value = "50";
  window.restore();
  assert.equal(elements.balance["aria-invalid"], undefined);
}
console.log("7 guides, 10 sitemap entries, 4 bilingual URLs and " + cases + " credit calculations passed.");
