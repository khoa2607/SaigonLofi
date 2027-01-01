# Geographic data and licence

**© OpenStreetMap contributors**, available under the [Open Database License (ODbL) 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The attribution with a link is always visible in the world and must stay. The files in `saigon/geo/` are a derived database and are offered under the same licence.

- Source: the Geofabrik Vietnam extract, OpenStreetMap data of 2026-07-03, taken from the public mirror `NoeFlandre/osm-geofabrik-raw-pbf-extracts` on Hugging Face because the original host was not reachable from the build machine.
- `vietnam-latest.osm.pbf`, 325,207,959 bytes, SHA-256 `e493948def080e81492d8689a8d5829be436416bf46ddf27488499338ee07535`.
- Area: 106.595 to 106.885 E, 10.685 to 10.895 N.
- No Google Maps, Google Earth or other proprietary imagery or data was used.

**From the map**: roads with class, width, lanes, direction, names, bridges and tunnels; signals, crossings, bus stops and route numbers; water, parks and land use; building outlines; trees; railway, metro, ferry; historical district outlines.

**Added by the build**: row houses along real streets where the map has none; missing heights and widths estimated from type; trees along main streets and in parks; signal timing.

**Estimated, not surveyed** (the build adds these; do not read them as facts):

| What | How many | Rule |
|---|---|---|
| Row houses, front and back rows | 1,795,204 | along real streets and lanes, where the map has no building |
| Villas among them | 1 to 40 per 1000 houses | Districts 2, 3, 7 and 9 mainly; none in 4, 5, 8 |
| Canal houses on posts | 4,061 | short rows on real canal banks of Districts 4, 7 and 8 where no road or building takes the bank. Individual houses are invented |
| Yards (sheds, motorbikes, washing, small trees) | about 1.03 million points | the roomiest spot of each 16 m cell of open ground |
| Field plots on open land more than 6.5 km from the centre | drawn, not stored | only where the map has nothing and hardly any building; the plots are invented |
| Lantern garlands in Chợ Lớn | 4 streets | real streets known for lanterns and herbs; the garlands themselves are decoration |
| Halls on mapped grounds of worship without a building | 84 | on the real ground, size estimated |
| Thiên Hậu Temple (106.66122, 10.75322), Cha Tam Church (106.65385, 10.75200) | 2 | the map has no outline; placed by their published addresses, size and heading estimated |

Building families (church, pagoda, assembly hall, Hindu temple, mosque, Cao Đài, market, metro, mall, school, sport) come from the map's own tags and names.

**Rebuild** (Python with osmium, shapely, numpy, scipy, numba, pillow; about a minute): clip the extract to the area, then `python tools/saigon-geo/build.py hcm.pbf out` and copy `out` to `saigon/geo`.
The far view (zoom 0 to 3) is the painted city itself, shrunk: run `tools/saigon-geo/overview.mjs` and then `overview.py` after a change of the map or the art (commands at the top of `overview.py`, about two minutes).
