import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright-core');
process.env.VITE_DEV_AUTH='true';
process.env.VITE_API_BASE='/api';
const vite=await createServer({server:{host:'127.0.0.1',port:5186,strictPort:true}});
await vite.listen();
let browser;
try{
 browser=await chromium.launch({channel:'msedge'});
 for(const width of [360,1280]){
  const page=await browser.newPage({viewport:{width,height:850}});
  page.setDefaultTimeout(10000);page.on('pageerror',console.error);
  const png=await page.evaluate(()=>{
   const c=document.createElement('canvas'),ctx=c.getContext('2d');
   ctx.moveTo(10,10);ctx.lineTo(10,130);ctx.lineTo(220,130);ctx.closePath();ctx.stroke();
   return c.toDataURL().split(',')[1];
  });
  const group={id:'g',title:'Reading',passages:[{text:'First page'},{text:'Second page'}]};
  const items=[{questionId:'q1',contentVersion:2,readingGroup:group,selectedIndex:null,
   text:'\\(\\frac{1}{2}\\) \\[\\sqrt{9}+'+'x+'.repeat(80)+'1\\]\n| Heading | Value |\n| Row | '+'wide'.repeat(80)+' |\n<img src="https://invalid.example"> \\(\\href{https://invalid.example}{x}\\) \\(\\badcommand\\)',
   options:['Plain','![Triangle](asset:00000000-0000-4000-8000-000000000000)']},
   {questionId:'q2',readingGroup:{...group,id:'h',title:'Next passage'},text:'Legacy\\ntext',options:['One','Two'],selectedIndex:null}];
  let saved=false,missing=true,role='STUDENT';
  await page.route('**/api/**',async route=>{
   const path=new URL(route.request().url()).pathname;
   if(path.endsWith('/me'))return route.fulfill({json:{user:{id:'u',role,displayName:'Tester'}}});
   if(path.endsWith('/preview'))return route.fulfill({json:{title:'Demo',contentVersion:2,readingGroup:group,passage:'First page',questions:[items[0]]}});
   if(path.endsWith('/papers/demo'))return route.fulfill({json:{id:'demo',revision:1,title:'Demo',subject:'reading',questions:[],passage:'',sourceType:'MANUAL',status:'DRAFT'}});
   if(path.endsWith('/submit'))return route.fulfill({json:{id:'a',status:'SUBMITTED',total:2,score:1,
    items:[{...items[0],selectedIndex:1,correctIndex:1,isCorrect:true,explanation:'Worked '+items[0].text},items[1]]}});
   if(path.endsWith('/start'))return route.fulfill({json:{id:'a',items,status:'IN_PROGRESS',deadlineAt:new Date(Date.now()+300000)}});
   if(path.includes('/figures/'))return route.fulfill(missing?{status:404}:{contentType:'image/png',body:Buffer.from(png,'base64')});
   if(path.endsWith('/answers')){
    saved=route.request().postDataJSON().selectedIndex===1;
    return route.fulfill({json:{}});
   }
   return route.abort();
  });
  await page.goto('http://127.0.0.1:5186/tasks/demo/reading/CUSTOM',{waitUntil:'domcontentloaded',timeout:20000});
  const button=name=>page.getByRole('button',{name,exact:true});
  await button('Enter development account').click();
  await button('Start / resume practice').click();
  await button('Retry image').waitFor();missing=false;
  await button('Retry image').press('Enter');
  await button('Zoom image').press('Enter');
  await page.getByAltText('Triangle').waitFor();
  assert.equal(await page.locator('.question input:checked,.question a,.question img:not([src^="blob:"])').count(),0);
  assert.ok(await page.locator('.katex').count()>=2);
  assert.ok(await page.locator('.question .error').count()>=1);
  assert.match(await page.locator('section').first().innerText(),/First page[\s\S]*Second page/);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.ok(await page.locator('.contentScroll').evaluateAll(nodes=>nodes.filter(n=>n.scrollWidth>n.clientWidth).length>=2));
  await page.getByRole('radio').last().press('Space');
  await button('Next').click();
  assert.ok(saved);
  assert.equal(await page.locator('.question>.prompt').innerText(),'Legacy\ntext');
  await button('Previous').click();
  assert.ok(await page.getByRole('radio').last().isChecked());
  page.once('dialog',dialog=>dialog.accept());
  await button('Submit test').click();
  await page.locator('.review img').first().waitFor();
  assert.ok(await page.locator('.review .muted .katex').count()>=2);
  role='TEACHER';
  await page.goto('http://127.0.0.1:5186/papers/demo',{waitUntil:'domcontentloaded'});
  await button('Enter development account').click();
  await button('Student preview').click();
  await page.getByAltText('Triangle').waitFor();
  assert.equal(await page.getByRole('radio').count(),2);
  assert.ok(await page.locator('.katex').count()>=2);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  console.log('PASS',width);
  await page.close();
 }
}finally{await browser?.close();await vite.close()}
