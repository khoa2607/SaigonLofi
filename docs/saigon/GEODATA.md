# Geographic data and licence

**© OpenStreetMap contributors**, available under the [Open Database License (ODbL) 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The attribution with a link is always visible in the world and must stay. The files in `saigon/geo/` are a derived database and are offered under the same licence.

- Source: the Geofabrik Vietnam extract, OpenStreetMap data of 2026-07-03, taken from the public mirror `NoeFlandre/osm-geofabrik-raw-pbf-extracts` on Hugging Face because the original host was not reachable from the build machine.
- `vietnam-latest.osm.pbf`, 325,207,959 bytes, SHA-256 `e493948def080e81492d8689a8d5829be436416bf46ddf27488499338ee07535`.
- Area: 106.595 to 106.885 E, 10.685 to 10.895 N.
- No Google Maps, Google Earth or other proprietary imagery or data was used.

**From the map**: roads with class, width, lanes, direction, names, bridges and tunnels; signals, crossings, bus stops and route numbers; water, parks and land use; building outlines; trees; railway, metro, ferry; historical district outlines.

**Added by the build**: row houses along real streets where the map has none; missing heights and widths estimated from type; trees along main streets and in parks; signal timing.

**Rebuild** (Python with osmium, shapely, numpy, scipy, numba, pillow; about a minute): clip the extract to the area, then `python tools/saigon-geo/build.py hcm.pbf out` and copy `out` to `saigon/geo`.
