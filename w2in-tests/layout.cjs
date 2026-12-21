const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try {
  const page=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:870,height:365}});
  page.setDefaultTimeout(2200);
  page.on('pageerror',e=>{throw e});
  const box=id=>page.locator('#'+id).boundingBox();
  const tap=id=>page.tap('#'+id);
  await page.goto(require('node:url').pathToFileURL(process.cwd()+'/godan-w2in/content/index.html').href);
  for(const [width,height] of [[870,365],[390,844],[320,302],[870,184]]){
   await page.setViewportSize({width,height});
   await page.waitForTimeout(130);
   const corners=await page.evaluate(()=>{
    const panel=document.querySelector('#panel').getBoundingClientRect();
    const key=(x,y)=>document.elementFromPoint(x,y).closest('button')?.dataset.key;
    return [key(5,panel.top+5),key(5,panel.bottom-5),key(panel.right-5,panel.top+5),key(panel.right-5,panel.bottom-5)];
   });
   assert.deepEqual(corners,width>height ? ['Ctrl','Shift','→','Enter'] : ['Shift','Space','Backspace','Enter']);
   const before=await box('vowels');
   await tap('gear');
   await page.fill('[name=letters]','85');
   await page.uncheck('[name=scrollOn]');
   await page.uncheck('[name=zoomOn]');
   await page.tap('footer button:last-child');
   await page.reload();
   assert.equal(await box('strip'),null);
   assert.equal(await box('zoom'),null);
   const v=await box('vowels'),pad=await box('pad'),c=await box('consonants');
   assert(v.width<before.width && v.x+v.width<=pad.x && pad.x+pad.width<=c.x && c.x+c.width<=width);
   await tap('gear');
   await tap('reset');
   await tap('dismiss');
   assert.equal(await box('zoom'),null);
   await tap('gear');
   await tap('reset');
   await page.tap('footer button:last-child');
   assert(await box('zoom') && await box('strip'));
   console.log(width,height,'OK');
  }
 }finally{await browser.close()}
})();
