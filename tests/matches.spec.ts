import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { atlasMeta, fixtures, venues, ground, isAhead, localTime, nextFixture, venueFor } from '../src/data/atlas';
import addresses from '../src/data/club-addresses.json' with { type: 'json' };
import { calendarText } from '../src/atlas/calendar';

test('verified fixture integrity and timezone-correct, folded calendar export',()=>{
 expect(fixtures).toHaveLength(22);
 expect(new Set(fixtures.map(f=>f.id)).size).toBe(fixtures.length);
 expect(fixtures.filter(f=>f.kind==='league')).toHaveLength(20);
 expect(fixtures.filter(f=>f.kind==='cup')).toHaveLength(2);
 for(const f of fixtures){expect(/^202[67]-/.test(f.startsAt)).toBe(true);expect([f.home,f.away]).toContain('NORMAL');expect(f.source.startsWith('https://psgz.hr/')).toBe(true);if(f.venueId)expect(venueFor(f)).toBeDefined();}
 expect(fixtures.filter(f=>!f.venueId)).toEqual([]);
 expect(ground(fixtures.find(f=>f.kind==='cup')!)).toBe('neutral');
 expect(localTime(fixtures.find(f=>f.id==='xgjjijwm')!)).toBe('19:00');
 const calendar=calendarText(fixtures);
 expect(calendar).toContain('DTSTART:20260918T170000Z');
 expect(calendar).toContain('DTSTART:20261106T180000Z');
 expect(calendar).toContain('DTSTART:20261011T080000Z');
 expect(calendar.match(/BEGIN:VEVENT/g)).toHaveLength(22);
 expect(calendar).not.toContain('DTEND:');
 for(const line of calendar.split('\r\n'))expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
 for(const v of venues){expect(v.coordinates[0]).toBeGreaterThan(15.8);expect(v.coordinates[0]).toBeLessThan(16.2);expect(v.coordinates[1]).toBeGreaterThan(45.7);expect(v.coordinates[1]).toBeLessThan(45.9);}
});

test('every opponent has dated federation evidence and home fixtures use the host ground', () => {
 // A cup opponent met on neutral ground needs no address of its own; every league host does.
 const opponents = new Set(fixtures.filter(f => f.kind === 'league').map(f => f.home === 'NORMAL' ? f.away : f.home));
 expect(opponents.size).toBe(10);
 for (const name of opponents) {
  const record = addresses.find(a => a.name === name);
  expect(record, name).toBeDefined();
  expect(record!.checked).toBe('2026-10-16');
  expect(['https://hps-dart.hr/hps-crews','https://hps-dart.hr/hps-clubs']).toContain(record!.manualSource);
 }
 for (const fixture of fixtures.filter(f => f.kind === 'league')) {
  const host = addresses.find(a => a.name === fixture.home)!;
  expect(host).toBeDefined();
  const venue = venueFor(fixture);
  if (host.address) {
   expect(venue?.source).toBe(host.source);
   expect(venue?.checked).toBe(host.checked);
  } else expect(venue).toBeUndefined();
 }
 for (const cup of fixtures.filter(f => f.kind === 'cup')) expect(venueFor(cup)?.id).toBe('pivana');
});

test('only matches played by the check date carry a score', () => {
 for (const f of fixtures.filter(f => f.result)) expect(f.startsAt.slice(0, 10) <= atlasMeta.checked, f.home + ' - ' + f.away).toBe(true);
});

// The weekly job adds results by itself, so the days below follow the data: the eve of the next open match, and next summer.
const open = fixtures.filter(f => !f.result).sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
const eve = new Date(Date.parse(open[0]?.startsAt ?? '2027-03-13T19:00:00+01:00') - 86400000);
test('the next match follows the clock and ends with the season', () => {
 test.skip(!open.length, 'the season is over');
 expect(nextFixture(eve.getTime())?.id).toBe(open[0].id);
 const last = open.at(-1)!;
 expect(nextFixture(Date.parse(last.startsAt) - 1000)?.id).toBe(last.id);
 expect(isAhead(last, Date.parse(last.startsAt) + 86400000)).toBe(false);
 expect(nextFixture(Date.parse(last.startsAt) + 86400000)).toBeUndefined();
});
for (const [name, moment, ahead] of [['in season', eve, open.length], ['after the season', new Date('2027-08-01T10:00:00Z'), 0]] as const) {
 test(`a visitor ${name} sees the schedule for that day, not for the day of the build`, async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => m.type() === 'error' && errors.push(m.text()));
  await page.clock.install({ time: moment });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  if (ahead) {
   await expect(page.locator('.next-teams')).toHaveText(`${open[0].home} – ${open[0].away}`);
   await expect(page.locator('.matches-lists h3').first()).toHaveText('Slijedi');
   await expect(page.locator('.matches-lists ul').first().locator('li')).toHaveCount(ahead);
  } else {
   await expect(page.locator('.next-match')).toContainText('je odigrana');
   await expect(page.locator('.matches-lists h3')).toHaveText(['Odigrano']);
  }
  await page.getByRole('button', { name: /Prikaži svih/ }).click();
  await expect(page.locator('.matches-past li')).toHaveCount(fixtures.length - ahead);
  await expect(page.locator('.matches-past .match-end b', { hasText: '0:0' })).toHaveCount(0);
  expect(errors).toEqual([]);
 });
}
test('calendar downloads: the next match and the rest of the season', async ({ page }) => {
 test.skip(!open.length, 'the season is over');
 await page.clock.install({ time: eve });
 await page.emulateMedia({ reducedMotion: 'reduce' });
 await page.goto('/');
 const save = async (name: string) => {
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name }).click()]);
  return { name: file.suggestedFilename(), text: (await (await file.createReadStream()).toArray()).join('') };
 };
 const one = await save('Dodaj u kalendar');
 expect(one.name).toMatch(/\.ics$/); expect(one.text.match(/BEGIN:VEVENT/g)).toHaveLength(1); expect(one.text).toContain('DTSTART:' + new Date(open[0].startsAt).toISOString().replace(/[-:]|\.\d+/g, ''));
 const all = await save('Preuzmi sve u kalendar');
 expect(all.name).toBe('pk-normal-raspored.ics'); expect(all.text.match(/BEGIN:VEVENT/g)).toHaveLength(open.length);
});
test('venue map: addresses, directions and matches work without map tiles', async ({ page }) => {
 const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
 await page.emulateMedia({ reducedMotion: 'reduce' });
 await page.route('https://tiles.openfreemap.org/**', route => route.abort());
 await page.goto('/#karta');
 await expect(page.getByText('Karta trenutačno nije dostupna.')).toBeVisible();
 const picker = page.getByLabel('Igralište');
 await expect(picker.locator('option')).toHaveCount(venues.length);
 for (const venue of venues) {
  await picker.selectOption(venue.id);
  await expect(page.locator('.venue-address')).toHaveText(venue.address);
  await expect(page.getByRole('link', { name: 'Upute za dolazak' }).first()).toHaveAttribute('href', new RegExp(encodeURIComponent(venue.address.split(',')[0]).replace(/[()]/g, '.')));
  await expect(page.locator('.venue-panel li')).toHaveCount(fixtures.filter(f => f.venueId === venue.id).length);
 }
 await page.setViewportSize({ width: 390, height: 844 });
 expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
 await page.getByRole('button', { name: 'Zatvori kartu' }).click();
 await expect(page.getByRole('link', { name: 'Otvori kartu' })).toBeInViewport();
 expect(errors).toEqual([]);
});
