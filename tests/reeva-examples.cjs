const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const html = fs.readFileSync(__dirname + '/../reeva/examples/index.html', 'utf8');
const code = html.match(/<script>([\s\S]+)<\/script>/)[1];
const origin = 'https://metinguner7.github.io';
function run(source, custom = {}) {
  const events = [], el = {}, handlers = {};
  for (const m of html.matchAll(/id="([^"]+)"([^>]*)>([^<]*)/g)) {
    el[m[1]] = {
      textContent: m[3], href: m[2].match(/href="([^"]+)"/)?.[1],
      removeAttribute(k) { delete this[k]; },
      addEventListener(k, f) { assert.equal(k, 'click'); handlers[m[1]] = f; }
    };
  }
  const location = {origin, search:'?source=' + source + '&fbclid=PRIVATE', hash:''};
  const window = {scrollTo() {}, addEventListener(k,f) { handlers[k] = f; }};
  const document = {getElementById:k => el[k], querySelectorAll:() => []};
  function fetch(url, req) {
    assert.equal(url, 'https://bvjtsgrpqdfhnsqbscux.supabase.co/functions/v1/web-count');
    assert.equal(req.credentials, 'omit');
    assert.equal(req.referrerPolicy, 'no-referrer');
    assert.equal(req.keepalive, true);
    events.push(req.body);
    return Promise.resolve();
  }
  vm.runInNewContext(code, {location,document,window,navigator:{},fetch,URL,URLSearchParams,...custom});
  return {el,events,click:(name, trusted=true)=>handlers[name]({isTrusted:trusted}),
    visit(slug) {location.hash='#'+slug; handlers.hashchange();}};
}
for (const src of ['reels','story','tiktok','shorts','','unknown','x%26pt%3Dother']) {
  const ch = ['reels','story','tiktok','shorts'].includes(src) ? src : 'direct';
  const {el,events,visit,click} = run(src);
  for (const slug of ['pair','booth','editorial','zoom','turn','wide','bad','../','pair?x','pair']) {
    visit(slug);
    const valid = ['pair','booth','editorial','zoom','turn','wide'].includes(slug);
    const android = new URL(el.android.href);
    assert.equal(android.hostname,'play.google.com');
    assert.equal(android.searchParams.get('id'),'app.mghg.reeva');
    assert.equal(el.ios.href,'https://apps.apple.com/app/id6772465303');
    assert.equal(el.open.href,valid ? 'app.mghg.reeva://example/'+slug : undefined);
    assert.equal(android.searchParams.get('utm_source'),valid && ch!=='direct' ? ch : null);
    const campaign = ['zoom','turn','wide'].includes(slug) ? 'reeva_motion_154' : 'reeva_pair_154';
    assert.equal(android.searchParams.get('utm_campaign'),valid && ch!=='direct' ? campaign : null);
    click('ios',false);
    for (const id of ['ios','android','open']) click(id);
    assert.deepEqual(events.splice(0),valid ? ['view','ios','android','open'].map(k=>[ch,slug,k].join('/')) : []);
  }
}
for (const navigator of [{doNotTrack:'1'},{globalPrivacyControl:true}]) {
  const page=run('reels',{navigator});
  page.click('ios');
  assert.deepEqual(page.events,[]);
}
for (const fetch of [undefined,()=>Promise.reject(Error('offline'))]) {
  const page=run('story',{fetch});
  page.visit('turn');
  page.click('open');
  assert.equal(page.el.open.href,'app.mghg.reeva://example/turn');
}
console.log('70 route/source combinations, privacy signals and offline navigation passed');
