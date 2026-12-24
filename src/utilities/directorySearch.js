import { filterPlaces, normalizeSearchText } from './placeFilters.js';
import { makerMatches, makerPath } from './makers.js';

function score(value, term) {
  const field = normalizeSearchText(value);
  if (field === term) return 4;
  if (field.startsWith(term)) return 3;
  if (field.includes(' ' + term)) return 2;
  return field.includes(term) ? 1 : 0;
}

const byRelevance = (a, b) => b.score - a.score || a.name.localeCompare(b.name, 'en');
const locationLabel = fields => fields.map(value => value?.trim()).filter(Boolean).join(', ');

function rankPlace(place, term) {
  const { city, state } = place;
  const detail = locationLabel([city, state]);
  // Match the whole label for “Denver, CO”, without suggesting every city for “CO”.
  const cityScore = city && term.startsWith(normalizeSearchText(city) + ' ') ? score(detail, term) : score(city, term);
  const stateScore = score(state, term);
  return {
    option: { kind: 'Place', place, name: place.name, detail, path: '/place/' + place.urlSlug },
    score: Math.max(score(place.name, term), cityScore * .9, stateScore * .8),
    cityScore, stateScore,
  };
}

const mapPriority = { Place: 0, City: 1, State: 2 };

export function mapSuggestions(filteredPlaces, query) {
  const term = normalizeSearchText(query);
  if (!term) return [];
  const ranked = [];
  const locations = new Map();
  function addLocation(kind, relevance, fields) {
    if (!relevance) return;
    const path = kind + ':' + fields.map(normalizeSearchText).join(',');
    const entry = locations.get(path);
    if (entry) entry.count++;
    else locations.set(path, { option: { kind, name: locationLabel(fields), path }, score: relevance, count: 1 });
  }

  for (const place of filteredPlaces) {
    const result = rankPlace(place, term);
    addLocation('City', result.cityScore, [place.city, place.state]);
    addLocation('State', result.stateScore, [place.state]);
    if (result.score && place.name?.trim() && place.urlSlug) ranked.push(result);
  }
  for (const entry of locations.values()) {
    entry.option.detail = entry.count + (entry.count === 1 ? ' place' : ' places');
    ranked.push(entry);
  }
  return ranked.sort((a, b) => b.score - a.score || mapPriority[a.option.kind] - mapPriority[b.option.kind]
    || a.option.name.localeCompare(b.option.name, 'en') || a.option.path.localeCompare(b.option.path, 'en'))
    .slice(0, 5).map(item => item.option);
}

export function searchDirectory({ places, makers }, query) {
  const term = normalizeSearchText(query);
  if (!term) return { options: [], placeCount: places.length, makerCount: makers.length, topPlaces: places.slice(0, 3), topMakers: makerMatches(makers.slice(0, 3), '') };
  const physical = filterPlaces(places, query).map(place => {
    const { option, score } = rankPlace(place, term);
    return { ...option, score };
  }).sort(byRelevance);
  const online = makerMatches(makers, query).map(({ maker, matches }) => {
    const product = matches[0];
    const nameScore = score(maker.name, term);
    const productScore = score(product?.name, term);
    return {
      maker, matches, kind: 'Maker', name: maker.name, path: makerPath(maker),
      detail: product && productScore >= nameScore ? product.name : maker.tagline,
      score: Math.max(nameScore, productScore * .9),
    };
  }).sort(byRelevance);
  // Reserve space for both kinds, even for broad terms like “herb”.
  const take = 5;
  const options = [
    ...physical.slice(0, take - Math.min(online.length, 1)),
    ...online.slice(0, take - Math.min(physical.length, 1)),
  ].sort(byRelevance).slice(0, take);
  return {
    options, placeCount: physical.length, makerCount: online.length,
    topPlaces: physical.slice(0, 3).map(item => item.place),
    topMakers: online.slice(0, 3).map(({ maker, matches }) => ({ maker, matches })),
  };
}

export function directoryPath(query, { placeCount, makerCount }, incomplete) {
  const q = encodeURIComponent(query.trim());
  if (!q) return '/map?view=map';
  if (!incomplete && makerCount && !placeCount) return '/makers?q=' + q;
  if (!incomplete && placeCount && !makerCount) return '/map?view=map&q=' + q;
  return '/search?q=' + q;
}
