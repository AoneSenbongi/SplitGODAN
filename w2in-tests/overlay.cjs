const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const sdk = require('node:child_process').execFileSync('git', ['-C', process.argv[2], 'show',
  'e0b5547:app/src/main/kotlin/dev/swingrdp/w2in/extensions/SWingExtensionSdk.kt'],
  {encoding:'utf8'}).split('"""')[1];
(async () => {
  const browser = await chromium.launch({channel:'chrome'});
  try {
    const page = await browser.newPage({viewport:{width:870,height:365}, deviceScaleFactor:2, hasTouch:true});
    page.setDefaultTimeout(2500);
    page.on('pageerror', e => { throw e; });

    await page.addInitScript(() => {
      window.calls = [];
      window.host = {active:true,userEnabled:true,hinge:false,
        inputBoundsPx:{left:0,top:0,right:1740,bottom:730},
        displayBoundsPx:{left:191,top:80,right:1427,bottom:650}};
      window.notify = () => SWingAPI._event(JSON.stringify({type:'layout',state:host}));
      window.SWingNative = {post(raw) {
        const {method,params} = JSON.parse(raw);
        const ok = result => JSON.stringify({ok:true,result});
        if (method === 'describe') return ok({permissions:{approved:location.search ? [] : ['swingrdp.display.overlay']}});
        if (method === 'display.overlay.getState') return ok(host);
        if (method !== 'display.overlay.requestLayout') throw Error(method);
        calls.push(params);
        const i = params.preferredInsetsCss;
        host.displayBoundsPx.left = Math.max(191, Math.round(i.left*2));
        host.displayBoundsPx.right = 1740-Math.max(313, Math.round(i.right*2));
        setTimeout(notify, 5);
        return ok({status:'accepted'});
      }};
      window.W2IN = {__sdk:true, viewport:{orientation:'landscape'}, on(event,fn) {
        if (event === 'ready') setTimeout(()=>fn({transport:{state:'connected'}}),0);
        if (event === 'viewport') window.rotate = fn;
      }};
    });
    const url = require('node:url').pathToFileURL(process.cwd()+'/godan-w2in/content/index.html').href;
    await page.addInitScript({content:sdk});
    await page.goto(url);
    await page.waitForFunction(()=>calls.length === 1);
    const first = await page.evaluate(()=>calls[0]);
    assert.equal(first.devicePixelRatio,2);
    assert.equal(first.mode,'overlay');
    await page.tap('#gear');
    await page.fill('[name=letters]','135');
    await page.tap('footer button:last-child');
    await page.waitForFunction(()=>calls.length === 2);
    const wide = await page.evaluate(()=>calls[1].preferredInsetsCss);
    assert(wide.left > first.preferredInsetsCss.left && wide.right > first.preferredInsetsCss.right);
    await page.tap('#gear');
    await page.uncheck('[name=zoomOn]');
    await page.tap('footer button:last-child');
    await page.waitForFunction(()=>calls.length === 3);
    const narrow = await page.evaluate(()=>calls[2].preferredInsetsCss);
    assert(narrow.right < wide.right && narrow.left === wide.left);
    await page.waitForTimeout(100);
    const pad = await page.locator('#pad').boundingBox();
    assert(Math.abs(pad.x - narrow.left) < 1 && Math.abs(870 - pad.x - pad.width - narrow.right) < 1);
    await page.evaluate(()=>{host.active=false;notify()});
    await page.waitForTimeout(100);
    assert.equal(await page.evaluate(()=>calls.length),3);
    await page.evaluate(()=>{host.active=true;notify()});
    await page.waitForFunction(()=>calls.length === 4);
    await page.evaluate(()=>rotate({orientation:'portrait'}));
    await page.waitForTimeout(120);
    assert.equal(await page.evaluate(()=>calls.length),4);
    await page.goto(url+'?denied');
    await page.waitForTimeout(180);
    assert.equal(await page.evaluate(()=>calls.length),0);
    console.log({initial:first.preferredInsetsCss,wide,narrow});
  } finally { await browser.close(); }
})();
