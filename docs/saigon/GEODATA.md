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

## Schools and universities

998 institutions with their real names and places: outlines, mapped buildings and mapped gates from OpenStreetMap; estimated gates, walls, yards and planting are laid out by rule inside the real outlines (`tools/saigon-geo/edu.py`). What is measured and what is estimated, per institution: [`SCHOOLS.md`](SCHOOLS.md) and [`schools.csv`](schools.csv). Filler houses are no longer placed between a campus and its street (about 440 fewer than before).

## Thảo Cầm Viên (Saigon Zoo and Botanical Gardens)

The garden is its own piece of the map (`tools/saigon-geo/zoo.py`, stored as `zoo` in `overview.gz`). The ways inside that the map calls service roads are footpaths here: they are not in the traffic network and no vehicle has a route in.

| Part | Source |
|---|---|
| Perimeter (17.8 ha), position between Nguyễn Bỉnh Khiêm, Nguyễn Thị Minh Khai, Nguyễn Hữu Cảnh and the Thị Nghè creek | mapped (OpenStreetMap way 32735038) |
| The three gates, all paths and avenues, the two footbridges, lakes and creek ponds, the round place, big wheel, carousel, bronze elephant, bust of J. B. L. Pierre, water park pool | mapped. Widths of the paths are estimated |
| History Museum, Hùng Kings Temple, orchid house, animal-world hall, two cafés, giraffe shelter | outlines mapped; museum drawn from its published description (1929, octagonal two-tier tower); temple drawn after photographs (terrace, stair with two dragons, two tiers of roofs, round red emblems) |
| Monkeys, flamingos, butterflies, giraffes | **mapped**: outline and animal |
| Lions, tigers, bears, leopards, hippos, rhinos, deer, zebras, parrots and hornbills | animal and place read from **the zoo's own painted visitor map** (photographed in 2014), fitted to thirteen points that are also on OpenStreetMap. Checked by leaving each point out in turn, it is typically 2 to 55 m off (flamingos 125 m: that drawing is out of place on the board); a pen that did not fit was moved to free ground up to 36 m away. **Outlines are estimated**, and the animals may have moved since 2014 |
| Elephants, crocodiles, reptiles | place mapped as a point, **outline estimated** |
| Antelopes | outline mapped, **which animal lives in it is estimated** |
| Capybaras, peafowl, otters | **estimated**: on free ground clear of mapped paths |
| Main gate | place mapped; drawn after photographs of 1990 and the 2000s: openwork iron piers with lanterns, crest with the initials TCV, letters on an arch, in the green of the later photograph. **Sizes, the side gates' details and the ticket booths are estimated** |
| Trees (1,717 of 13 kinds), planting, benches, lamps, kiosks, signs, pools inside pens | invented within what is documented (about 2,000 trees of some 260 species, orchids, old shade trees) |
| Numbers of animals, visitors, opening hours (about 7:00 to 17:30) | 31 flamingos are documented; the other numbers are plausible |

To keep the main gate in view from the map's fixed direction, the office tower across the street is drawn at most 30 m tall and filled-in houses and street trees right in front of the gate are left out.

Photographs looked at on Wikimedia Commons (nothing of them is copied into the repository; all art is drawn by code): [main gate, 1990](https://commons.wikimedia.org/wiki/File:Entrance_to_the_Saigon_Zoo.jpg) by Dainis Matisons (CC BY 2.0), [main gate from the street](https://commons.wikimedia.org/wiki/File:Vietnam-Ho-Chi-Minh-City-Thao-Cam-Vien-Saigon.JPG), [the zoo's visitor map, 2014](https://commons.wikimedia.org/wiki/File:Map_of_the_Zoo_-_panoramio.jpg) by Fox Travels (CC BY-SA 3.0), [temple, 2008](https://commons.wikimedia.org/wiki/File:Den_Tho_Vua_Hung.jpg) by Jorge Láscar (CC BY-SA 2.0).

Other sources, known only through search summaries because the sites could not be opened from the build machine: [VnExpress, 160 years in pictures](https://vnexpress.net/thao-cam-vien-sai-gon-160-nam-qua-anh-tu-lieu-4724059.html), [Wikipedia, Saigon Zoo and Botanical Gardens](https://en.wikipedia.org/wiki/Saigon_Zoo_and_Botanical_Gardens), and articles in Nhân Dân, Tiền Phong, Tuổi Trẻ and Thanh Niên.

**Rebuild** (Python with osmium, shapely, numpy, scipy, numba, pillow; about a minute): clip the extract to the area, then `python tools/saigon-geo/build.py hcm.pbf out` and copy `out` to `saigon/geo`.
The far view (zoom 0 to 3) is the painted city itself, shrunk: run `tools/saigon-geo/overview.mjs` and then `overview.py` after a change of the map or the art (commands at the top of `overview.py`, about two minutes).
