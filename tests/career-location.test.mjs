import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolveCareerLocation } from '../lib/careerLocation.mjs';

test('resolves full state names, abbreviations, and city/state combinations', async () => {
  const tennessee = { fips: 47, area: 'Tennessee' };
  for (const location of ['Tennessee', 'tn', 'Memphis, TN', 'Memphis Tennessee']) {
    assert.deepEqual(await resolveCareerLocation(location), tennessee);
  }
  assert.deepEqual(await resolveCareerLocation('Portland, Oregon'), { fips: 41, area: 'Oregon' });
  assert.deepEqual(await resolveCareerLocation('Charleston West Virginia'), { fips: 54, area: 'West Virginia' });
});

test('resolves a city in one state and prompts for a state for shared city names', async () => {
  assert.deepEqual(await resolveCareerLocation('San Francisco'), { fips: 6, area: 'California' });
  assert.match((await resolveCareerLocation('Springfield')).error, /multiple states/);
  assert.match((await resolveCareerLocation('Atlantis Island')).error, /Location not found/);
});

test('continues to resolve ZIP codes including leading zeros and ZIP+4', async () => {
  const zipLookup = async (url) => {
    assert.equal(url, 'https://api.zippopotam.us/us/02108');
    return Response.json({ places: [{ 'state abbreviation': 'MA' }] });
  };
  assert.deepEqual(await resolveCareerLocation('02108-1234', zipLookup), { fips: 25, area: 'Massachusetts' });
  assert.match((await resolveCareerLocation('00000', async () => new Response(null, { status: 404 }))).error, /ZIP code not found/);
});
