import {test,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
test('scorer and map open inside the page and an active game survives',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});await page.route('https://tiles.openfreemap.org/**',r=>r.abort());
 await page.goto('/');const origin=await page.evaluate(()=>performance.timeOrigin);
 await page.getByRole('link',{name:'Otvori brojač'}).click();await expect(page.locator('#brojac')).toBeFocused();
 await page.getByRole('button',{name:'Dogovori redoslijed'}).click();await page.getByRole('button',{name:'Počni igru'}).click();
 await page.getByRole('button',{name:'20',exact:true}).click();await expect(page.locator('.current-total strong')).toHaveText('481');
 await page.getByRole('link',{name:'Otvori kartu'}).click();await expect(page.locator('.venue-map')).toBeVisible();
 await expect(page.locator('main')).toHaveCount(1);await expect(page.locator('h1')).toHaveCount(1);
 await page.locator('.header-nav a[href="#brojac"]').click();await expect(page.locator('.current-total strong')).toHaveText('481');
 await expect.poll(()=>page.locator('#brojac').evaluate(el=>Math.abs(el.getBoundingClientRect().top))).toBeLessThan(60);
 await page.getByRole('button',{name:'Zatvori brojač'}).click();await expect(page.locator('.counter')).toHaveCount(0);await expect(page).not.toHaveURL(/#brojac/);
 await page.getByRole('link',{name:'Otvori brojač'}).click();await expect(page.locator('.current-total strong')).toHaveText('481');
 expect(await page.evaluate(()=>performance.timeOrigin)).toBe(origin);
});
test('the board adds up three darts and starts over with the fourth',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});await page.goto('/');
 const svg=page.locator('.board svg');await svg.scrollIntoViewIfNeeded();
 const box=(await svg.boundingBox())!,mm=box.width/460;const at=(x:number,y:number)=>page.mouse.click(box.x+box.width/2+x*mm,box.y+box.height/2+y*mm);
 await at(0,-103);await expect(page.locator('.board-score')).toHaveText('T20 = 60');
 await at(0,0);await at(0,166);await expect(page.locator('.board-score')).toHaveText('T20 + 50 + D3 = 116');
 await at(0,-215);await expect(page.locator('.board-score')).toHaveText('0 = 0');
});
test('quick clicks on the board each count as a dart and select nothing',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});await page.goto('/');
 const svg=page.locator('.board svg');await svg.scrollIntoViewIfNeeded();
 const box=(await svg.boundingBox())!,mm=box.width/460;const selection=()=>page.evaluate(()=>getSelection()!.type);
 const quick=(x:number,y:number,clickCount:number)=>page.mouse.click(box.x+box.width/2+x*mm,box.y+box.height/2+y*mm,{clickCount});
 await quick(0,-103,2);await expect(page.locator('.board-score')).toHaveText('T20 + T20 = 120');expect(await selection()).not.toBe('Range');
 await quick(0,0,1);await quick(0,-103,3);await expect(page.locator('.board-score')).toHaveText('T20 + T20 + T20 = 180');expect(await selection()).not.toBe('Range');
 await quick(-225,-225,2);expect(await selection()).not.toBe('Range');
});
test('X01 winning modal, visit table, averages, undo and keyboard focus',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});await page.goto('/#brojac');
 await page.getByLabel('Početni rezultat').selectOption('301');await page.getByRole('button',{name:'Ukloni igrača 2'}).click();
 await page.getByRole('button',{name:'Počni igru'}).click();
 const hit=async(n:number,m=1)=>{if(m>1)await page.getByRole('button',{name:m===3?'Triple ×3':'Double ×2'}).click();await page.getByRole('button',{name:(m===3?'T':m===2?'D':'')+n,exact:true}).click();};
 await hit(20,3);await hit(20,3);await hit(20,3);await page.locator('.next-player').click();await hit(20,3);await hit(19);await hit(2);await page.locator('.next-player').click();await hit(20,2);
 const dialog=page.locator('.counter-summary');await expect(dialog).toBeVisible();await expect(dialog).toContainText('129');await expect(dialog).toContainText('1/1');await expect(page.locator('.counter-table-scroll tbody tr')).toHaveCount(3);
 // Contrast counts once the window has finished fading in.
 await dialog.evaluate(async element=>{await Promise.allSettled(document.getAnimations().filter(animation=>element.contains((animation.effect as KeyframeEffect|null)?.target??null)).map(animation=>animation.finished));});
 await expect(dialog).toHaveCSS('opacity','1');
 expect((await new AxeBuilder({page}).analyze()).violations).toEqual([]);
 await page.keyboard.press('Escape');await expect(dialog).not.toBeVisible();await page.getByRole('button',{name:'Poništi zadnji unos'}).click();await expect(page.locator('.score-name')).toContainText('6 strelica');
 await page.getByRole('button',{name:'Statistika partije'}).click();await expect(dialog).toContainText('0/0');
});

test('mobile menu opens the scorer in place and closing returns to its introduction',async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.emulateMedia({reducedMotion:'reduce'});await page.goto('/');
 await page.getByRole('button',{name:'Izbornik'}).click();await page.getByRole('dialog').getByRole('link',{name:'Brojač'}).click();
 await expect(page.locator('.counter-heading h2')).toBeInViewport();
 await page.getByRole('button',{name:'Zatvori brojač'}).click();await expect(page.locator('.scorer-intro')).toBeInViewport();
});

for(const [hash,link,panel] of [['#karta','Otvori kartu','.venue-map'],['#brojac','Otvori brojač','.counter']])test(`the browser's Back closes ${hash} and the title follows`,async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});await page.route('https://tiles.openfreemap.org/**',r=>r.abort());
 await page.goto('/');const title=await page.title();
 await page.getByRole('link',{name:link}).click();await expect(page.locator(panel)).toBeVisible();
 if(hash==='#brojac')await expect(page).toHaveTitle('Brojač pikada | PK Normal');
 await page.goBack();await expect(page.locator(panel)).toHaveCount(0);await expect(page).toHaveTitle(title);
 await expect(page.getByRole('link',{name:link})).toBeInViewport();
 await page.goForward();await expect(page.locator(panel)).toBeVisible();
 await page.getByRole('button',{name:/^Zatvori/}).first().click();await expect(page.locator(panel)).toHaveCount(0);await expect(page).toHaveTitle(title);
 // Leaving through the menu lands on the chosen section, not where it was before the panel folded.
 await page.getByRole('link',{name:link}).click();await expect(page.locator(panel)).toBeVisible();
 await page.locator('.header-nav a[href="#kontakt"]').click();await expect(page.locator(panel)).toHaveCount(0);
 await expect(page.locator('#kontakt')).toBeInViewport();
});
