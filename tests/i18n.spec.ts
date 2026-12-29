import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { counted, registerTranslations, translate } from '../src/i18n/translate';
import catalog from '../src/i18n/catalog.json' with {type:'json'};
import { calendarText } from '../src/atlas/calendar';
import { fixtures, venues } from '../src/data/atlas';
import { MODES } from '../src/counter/engine';
import hidden from '../src/hidden/catalog.json' with {type:'json'};
const key='pk-normal-language-v1';
registerTranslations(catalog);
test('translation catalogue and calendar exports preserve data and placeholders',()=>{
 // "X01" is trade talk for 301, 501 and so on: visitors read the numbers.
 expect(Object.entries(catalog).flatMap(([source,entry])=>[source,...Object.values(entry)]).filter(text=>text.includes('X01'))).toEqual([]);
 for(const [source,entry] of Object.entries({...hidden,...catalog}))for(const language of ['en','de'] as const){
  expect(entry[language].trim(),source).not.toBe('');
  expect((entry[language].match(/\{\w+\}/g)||[]).sort(),source).toEqual((source.match(/\{\w+\}/g)||[]).sort());
 }
 expect(translate('Pomakni {name} gore','de',{name:'Tin Grgić'})).toBe('Tin Grgić nach oben verschieben');
 expect(translate('Tin Grgić','en')).toBe('Tin Grgić');
 expect(translate(' Otvori kartu ','en')).toBe(' Open map ');
 // Keep unknown-location coverage even when every live fixture has a verified venue.
 const unknown={...fixtures[0],venueId:null};
 for(const [language,label] of [['en','Venue awaiting confirmation'],['de','Spielort noch unbestätigt']] as const){
  const calendar=calendarText([unknown],language).replace(/\r\n /g,'');
  expect(calendar).toContain('LOCATION:'+label);expect(calendar).toContain(unknown.id+'@pk-normal-calendar');expect(calendar).toContain(unknown.source);
 }
});
test('language covers the page, the menu, the tools, metadata and refresh',async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('https://tiles.openfreemap.org/**',r=>r.abort());
 await page.setViewportSize({width:390,height:844});await page.emulateMedia({reducedMotion:'reduce'});
 const choose=async(open:string,language:string)=>{await page.getByRole('button',{name:open,exact:true}).click();await page.getByRole('dialog').getByRole('button',{name:language,exact:true}).click();await page.keyboard.press('Escape');};
 await page.goto('/');await choose('Izbornik','English');
 await expect(page.locator('html')).toHaveAttribute('lang','en');await expect(page).toHaveTitle('Normal Darts Club, Zagreb');
 await expect(page.locator('#utakmice h2')).toHaveText('Matches');await expect(page.locator('#sponzori')).toContainText('looking for a sponsor');
 await page.reload();await expect(page.locator('html')).toHaveAttribute('lang','en');
 for(const [route,selector,english,german] of [['#brojac','.counter','Game rules','Spielregeln'],['#karta','.venue-map','Our matches here','Unsere Spiele hier']]){
  await page.goto('/'+route);await expect(page.locator(selector)).toContainText(english);
  await choose('Menu','Deutsch');await expect(page.locator(selector)).toContainText(german);await expect(page.locator('html')).toHaveAttribute('lang','de');
  await choose('Menü','English');
 }
 expect(errors).toEqual([]);
});
test('texts chosen at run time are in the catalogue too',()=>{
 const messages=catalog as Record<string,unknown>;
 for(const text of ['doma','u gostima','kup','Pobjeda','Poraz','Neriješeno',...MODES.flatMap(m=>[m.subtitle,m.rule]),...venues.map(v=>v.name).filter(n=>/Igralište/.test(n))])expect(messages[text],text).toBeDefined();
 expect([1,2,5,11,21,22,101].map(n=>counted(n,'dart','hr'))).toEqual(['1 strelica','2 strelice','5 strelica','11 strelica','21 strelica','22 strelice','101 strelica']);
 expect([1,3,60].map(n=>counted(n,'point','hr'))).toEqual(['1 bod','3 boda','60 bodova']);expect(counted(1,'point','en')).toBe('1 point');
});
test('no Croatian sentence is left behind in English or German',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});
 for(const language of ['English','Deutsch']){
  await page.goto('/');await page.locator('.header-languages').getByRole('button',{name:language,exact:true}).click();
  await expect(page.locator('html')).toHaveAttribute('lang',language==='English'?'en':'de');
  const text=await page.locator('body').innerText();
  for(const word of ['doma','gostima','Poraz','Utakmic','Sljedeć','Domać','Klub traži','igramo','Otvori','Rezultat na','sezona','karti'])expect(text,language).not.toContain(word);
 }
});
test('counter language switch preserves names, entered darts, rules and saved session',async({page})=>{
 await page.goto('/#brojac');await page.locator('.header-languages').getByRole('button',{name:'English',exact:true}).click();
 await expect(page.getByLabel('Player name 1',{exact:true})).toHaveValue('Player 1');
 await page.getByLabel('Player name 1',{exact:true}).fill('Tin Grgić');
 await page.getByRole('button',{name:'Set the order'}).click();await page.getByRole('button',{name:'Start game'}).click();
 await page.locator('.number-pad button').filter({hasText:/^20$/}).click();
 await expect(page.locator('.current-total strong')).toHaveText('481');
 await page.getByRole('button',{name:'Deutsch',exact:true}).click();
 await expect(page.locator('.current-total strong')).toHaveText('481');await expect(page.locator('.current-player h2')).toHaveText('Tin Grgić');
 await expect(page.locator('.score-list')).toContainText('Spieler 2');
 await page.locator('.counter-rules').first().locator('summary').click();await expect(page.locator('.counter-rules').first()).toContainText('Überwerfen');
 await page.reload();await page.getByRole('button',{name:'Spiel fortsetzen'}).click();await expect(page.locator('.current-total strong')).toHaveText('481');
 await page.getByRole('button',{name:'Hrvatski',exact:true}).click();await expect(page.locator('.current-player h2')).toHaveText('Tin Grgić');await expect(page.locator('.score-list')).toContainText('Igrač 2');
});
test('blocked preference storage leaves language selection functional',async({page})=>{
 await page.addInitScript(()=>{Storage.prototype.getItem=()=>{throw new Error('blocked');};Storage.prototype.setItem=()=>{throw new Error('blocked');};});
 await page.goto('/');await page.getByRole('button',{name:'Deutsch',exact:true}).click();await expect(page.locator('html')).toHaveAttribute('lang','de');await expect(page.locator('#utakmice h2')).toHaveText('Spiele');
});
for(const language of ['en','de'] as const)test(`all translated views: nine viewports and accessibility ${language}`,async({page})=>{
 await page.addInitScript(({key,language})=>localStorage.setItem(key,language),{key,language});await page.emulateMedia({reducedMotion:'reduce'});
 await page.route('https://tiles.openfreemap.org/**',r=>r.abort());
 for(const route of ['','#brojac','#karta']){
  await page.goto('/'+route);await expect(page.locator('html')).toHaveAttribute('lang',language);
  if(route)await expect(page.locator({'#brojac':'.counter','#karta':'.venue-map'}[route]!)).toBeVisible();
  for(const [width,height] of [[390,844],[430,932],[844,390],[932,430],[768,1024],[1024,768],[1366,768],[1440,900],[1920,1080]]){
   await page.setViewportSize({width,height});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`${route} ${width}`).toBe(true);
  }
  await page.setViewportSize({width:390,height:844});expect((await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze()).violations,route).toEqual([]);
 }
});
