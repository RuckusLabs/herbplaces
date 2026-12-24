import test from 'node:test';
import assert from 'node:assert/strict';
import { directoryPath, mapSuggestions, searchDirectory } from '../utilities/directorySearch.js';
import { filterPlaces, normalizeSearchText } from '../utilities/placeFilters.js';

const places = Array.from({ length: 7 }, (_, i) => ({ name: 'Herb Shop ' + i, city: 'Tucson', urlSlug: 'shop-' + i }));
const maker = { name: 'Wild Herbs', slug: 'wild-herbs', products: [{ name: 'Café Mint', description: 'Spearmint' }] };
const directory = { places, makers: [maker] };

test('suggestions keep both result types available and prioritize a direct title match', () => {
  const mixed = searchDirectory(directory, 'herb');
  assert.equal(mixed.options.length, 5);
  assert.equal(mixed.options.filter(item => item.kind === 'Maker').length, 1);
  assert.equal(mixed.topPlaces.length, 3);
  assert.equal(mixed.placeCount, 7);
  assert.equal(mixed.topMakers[0].maker, maker);
  assert.equal(directoryPath('herb', mixed), '/search?q=herb');
  assert.equal(searchDirectory(directory, 'herb shop 4').options[0].name, 'Herb Shop 4');
  assert.deepEqual(searchDirectory(directory, '  ').options, []);
});

test('place and product searches reach the appropriate directory without exposing hidden products', () => {
  assert.equal(directoryPath(' Tucson ', searchDirectory(directory, 'Tucson')), '/map?view=map&q=Tucson');
  const match = searchDirectory(directory, 'cafe mint');
  assert.equal(match.options[0].detail, 'Café Mint');
  assert.equal(match.options[0].path, '/makers/wild-herbs');
  assert.equal(directoryPath('cafe mint', match), '/makers?q=cafe%20mint');
  assert.equal(directoryPath('cafe mint', match, true), '/search?q=cafe%20mint');
  assert.equal(searchDirectory({ places, makers: [{ ...maker, products: [] }] }, 'mint').makerCount, 0);
  assert.equal(directoryPath('absent', searchDirectory(directory, 'absent')), '/search?q=absent');
});

const shops = [
  { name: 'Sage & Fern', city: 'Denver', state: 'CO', urlSlug: 'sage-fern', category_ids: ['shops'] },
  { name: 'Fern Garden', city: 'Denver', state: 'CO', urlSlug: 'fern-garden', category_ids: ['gardens'] },
  { name: 'Mountain Tea', city: 'Denver', state: 'NC', urlSlug: 'mountain-tea', category_ids: ['shops'] },
  { name: 'Café Mint', city: 'San José', state: 'CA', urlSlug: 'cafe-mint', category_ids: ['shops'] },
];

test('map suggestions group cities by state and count only the filtered places', () => {
  const options = mapSuggestions(shops, 'Den');
  assert.equal(options.length, 5);
  assert.deepEqual(options.slice(0, 2).map(({ kind, name, detail }) => [kind, name, detail]), [
    ['City', 'Denver, CO', '2 places'], ['City', 'Denver, NC', '1 place'],
  ]);
  assert.equal(new Set(options.map(item => item.path)).size, 5);
  const filtered = filterPlaces(shops, 'den', 'shops');
  const city = mapSuggestions(filtered, 'Denver')[0];
  assert.equal(city.detail, '1 place');
  assert.equal(city.path, options[0].path);
  assert.deepEqual(mapSuggestions(shops.slice(1, 2), 'den').map(item => item.name), ['Denver, CO', 'Fern Garden']);
  assert.deepEqual(mapSuggestions(shops, 'co').map(item => item.kind), ['State', 'Place', 'Place']);
  assert.equal(mapSuggestions(shops, 'co')[0].name, 'CO');
  assert.equal(mapSuggestions(shops, 'co')[0].detail, '2 places');
  assert.equal(mapSuggestions([{ ...shops[0], state: 'Colorado' }], 'Col')[0].name, 'Colorado');
});

test('map suggestions favor an equally strong place name match and keep a stable top five', () => {
  const rows = [...shops, { ...shops[1], name: 'A Garden', city: 'Sagebrush', urlSlug: 'a-garden' }];
  assert.deepEqual(mapSuggestions(rows, 'Sage')[0], {
    kind: 'Place', name: 'Sage & Fern', detail: 'Denver, CO', place: shops[0], path: '/place/sage-fern',
  });
  const exact = { ...shops[0], name: 'Den', urlSlug: 'den' };
  assert.equal(mapSuggestions([...shops, exact], 'Den')[0].place, exact);
  const options = mapSuggestions(places, 'Tucson');
  assert.equal(options.length, 5);
  assert.equal(options[0].name, 'Tucson');
  assert.equal(options[0].detail, '7 places');
  assert.deepEqual(options, mapSuggestions([...places].reverse(), 'Tucson'));
  assert.ok(searchDirectory(directory, 'Tucson').options.every(item => item.kind === 'Place'));
});

test('filters and map options agree on accents, case, separators and combined city and state labels', () => {
  assert.equal(normalizeSearchText('  San   José, CA '), 'san jose ca');
  for (const query of ['san jose', 'SAN JOSÉ, CA', 'San Jose,ca', ' San Jose  CA ']) {
    const results = filterPlaces(shops, query);
    assert.deepEqual(results, [shops[3]]);
    assert.deepEqual(mapSuggestions(results, query).map(item => item.name), ['San José, CA', 'Café Mint']);
  }
  assert.deepEqual(filterPlaces(shops, 'Denver, CO'), shops.slice(0, 2));
  assert.deepEqual(filterPlaces(shops, 'cafe shops jose', 'shops'), [shops[3]]);
  assert.equal(mapSuggestions(shops, 'cafe')[0].place, shops[3]);
  assert.equal(searchDirectory({ places: shops, makers: [] }, 'San Jose').topPlaces[0], shops[3]);
});

test('map suggestions skip missing labels, blank searches and unrelated locations', () => {
  assert.deepEqual(mapSuggestions(shops, ' ,  '), []);
  assert.deepEqual(mapSuggestions(shops, 'Atlantis'), []);
  assert.deepEqual(mapSuggestions([], 'sage'), []);
  const partial = [{ city: '  ', state: 'AZ', name: null }, { name: '  ', city: null, state: null }];
  const options = mapSuggestions(partial, 'AZ');
  assert.deepEqual(options.map(item => [item.kind, item.name, item.detail]), [['State', 'AZ', '1 place']]);
});
