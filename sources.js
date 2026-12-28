// Finds a mountain by country and name. Each country has its own small file, so nothing loads the whole world list.
// A place is { name, map, report }: map is its file in maps/resorts, report is its id at LiftRadar. Either can be missing.
const COUNTRY_FILES = {};
const countryPlaces = country => COUNTRY_FILES[country] ??= fetch(`maps/places/${country.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z]+/g, "-")}.json`)
  .then(r => r.ok ? r.json() : r.status === 404 ? {} : Promise.reject(new Error(`places: ${r.status}`)))
  .catch(problem => { delete COUNTRY_FILES[country]; throw problem; });
async function findPlace(name, country) {
  if (!name || !country || country === "Somewhere else") return null;
  const places = await countryPlaces(country);
  if (!Object.hasOwn(places, name)) return null;
  const [map, report] = places[name];
  // Votes and shared data need one steady id. "xm" is a code no country uses, so it can't clash with a report's id.
  return { name, map: map || null, report: report || null, id: report || `xm/${map}` };
}
