// Place names are from the 2025 U.S. Census National Places Gazetteer.
// https://www.census.gov/geographies/reference-files/time-series/geo/gazetteer-files.2025.html
import places from './usCensusPlaces.json' with { type: 'json' };

const states = {
  AL: [1, 'Alabama'], AK: [2, 'Alaska'], AZ: [4, 'Arizona'], AR: [5, 'Arkansas'],
  CA: [6, 'California'], CO: [8, 'Colorado'], CT: [9, 'Connecticut'],
  DE: [10, 'Delaware'], DC: [11, 'District of Columbia'], FL: [12, 'Florida'],
  GA: [13, 'Georgia'], HI: [15, 'Hawaii'], ID: [16, 'Idaho'], IL: [17, 'Illinois'],
  IN: [18, 'Indiana'], IA: [19, 'Iowa'], KS: [20, 'Kansas'], KY: [21, 'Kentucky'],
  LA: [22, 'Louisiana'], ME: [23, 'Maine'], MD: [24, 'Maryland'],
  MA: [25, 'Massachusetts'], MI: [26, 'Michigan'], MN: [27, 'Minnesota'],
  MS: [28, 'Mississippi'], MO: [29, 'Missouri'], MT: [30, 'Montana'],
  NE: [31, 'Nebraska'], NV: [32, 'Nevada'], NH: [33, 'New Hampshire'],
  NJ: [34, 'New Jersey'], NM: [35, 'New Mexico'], NY: [36, 'New York'],
  NC: [37, 'North Carolina'], ND: [38, 'North Dakota'], OH: [39, 'Ohio'],
  OK: [40, 'Oklahoma'], OR: [41, 'Oregon'], PA: [42, 'Pennsylvania'],
  RI: [44, 'Rhode Island'], SC: [45, 'South Carolina'], SD: [46, 'South Dakota'],
  TN: [47, 'Tennessee'], TX: [48, 'Texas'], UT: [49, 'Utah'], VT: [50, 'Vermont'],
  VA: [51, 'Virginia'], WA: [53, 'Washington'], WV: [54, 'West Virginia'],
  WI: [55, 'Wisconsin'], WY: [56, 'Wyoming'],
};

const normalize = (value) => value.normalize('NFD').replace(/\p{M}|['’]/gu, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

const stateAliases = Object.entries(states).flatMap(([abbr, [, name]]) => [
  [abbr.toLowerCase(), abbr], [normalize(name), abbr],
]).sort(([a], [b]) => b.length - a.length);
const stateByAlias = new Map(stateAliases);
const statesByPlace = new Map();

for (const [abbr, names] of Object.entries(places)) {
  for (const name of names) {
    const key = normalize(name);
    if (!statesByPlace.has(key)) statesByPlace.set(key, new Set());
    statesByPlace.get(key).add(abbr);
  }
}

function stateResult(abbr) {
  const [fips, area] = states[abbr];
  return { fips, area };
}

export async function resolveCareerLocation(location, fetchZip = fetch) {
  const zip = location.match(/\b\d{5}\b/)?.[0];
  if (zip) {
    const response = await fetchZip(`https://api.zippopotam.us/us/${zip}`, {
      next: { revalidate: 2592000 },
    });
    if (response.ok) {
      const data = await response.json();
      const abbr = data?.places?.[0]?.['state abbreviation'];
      if (Object.hasOwn(states, abbr)) return stateResult(abbr);
    } else if (response.status !== 404) {
      throw new Error('ZIP lookup failed');
    }
    return { error: 'ZIP code not found. Try another ZIP code or enter a city and state.' };
  }

  const key = normalize(location);
  if (stateByAlias.has(key)) return stateResult(stateByAlias.get(key));

  // A comma makes the state explicit even for places outside the Census list.
  const comma = location.lastIndexOf(',');
  if (comma !== -1) {
    const abbr = stateByAlias.get(normalize(location.slice(comma + 1)));
    if (abbr) return stateResult(abbr);
  }

  const matches = [...(statesByPlace.get(key) || [])];
  if (matches.length === 1) return stateResult(matches[0]);
  if (matches.length > 1) {
    return { error: `This city name appears in multiple states. Add a state (${matches.join(', ')}) or enter a ZIP code.` };
  }

  const suffix = stateAliases.find(([alias]) => key.endsWith(` ${alias}`));
  if (suffix) return stateResult(suffix[1]);

  return { error: 'Location not found. Enter a U.S. city and state, a state name, or a 5-digit ZIP code.' };
}
