#!/usr/bin/env python3
"""OpenStreetMap extract -> compact world data for the Saigon city world (saigon/geo/).

  osmium extract -b 106.595,10.685,106.885,10.895 -s smart vietnam-latest.osm.pbf -o hcm.pbf
  pip install osmium shapely numpy pillow numba
  python tools/saigon-geo/build.py hcm.pbf saigon/geo

Source data (c) OpenStreetMap contributors, ODbL 1.0. The output is a derived database under the same licence (see docs/saigon/GEODATA.md).
Everything here is measured geometry except the "lots" (row houses placed along real streets where OSM has no footprint): those are marked as infill.

World coordinates: metres, x = east, y = SOUTH, origin = Quach Thi Trang square in front of Ben Thanh Market (equirectangular at that latitude;
the scale error over the covered area is under 0.05 %). Chunks are 1024 m squares; numbers inside a chunk are decimetres from its corner.
"""
import sys, os, json, gzip, math, time, collections as C
import osmium, numpy as np, shapely, shapely.wkb, shapely.affinity
from shapely.geometry import Polygon, LineString, box, Point
from shapely.ops import unary_union
from shapely.strtree import STRtree
from PIL import Image, ImageDraw
from numba import njit
Image.MAX_IMAGE_PIXELS = None
SRC, OUT = sys.argv[1], sys.argv[2]
LAT0, LON0 = 10.7719, 106.6983
MX = 111319.49 * math.cos(math.radians(LAT0)) * 1.0022; MY = 110574.3 + 1.8      # metres per degree on the WGS84 ellipsoid here
W, S_, E_, N_ = 106.595, 10.685, 106.885, 10.895
CH = 1024
def P(lon, lat): return ((lon - LON0) * MX, (LAT0 - lat) * MY)
X0, Y0 = P(W, N_); X1, Y1 = P(E_, S_)
CX0, CY0, CX1, CY1 = math.floor(X0 / CH) , math.floor(Y0 / CH), math.floor(X1 / CH), math.floor(Y1 / CH)
t0 = time.time()
def log(*a): print('%6.1fs' % (time.time() - t0), *a, flush=True)

# class: 0 motorway 1 trunk 2 primary 3 secondary 4 tertiary 5 street 6 alley (hem) 7 link 8 living/pedestrian-priority 9 pedestrian (no motor traffic)
CLS = {'motorway': 0, 'trunk': 1, 'primary': 2, 'secondary': 3, 'tertiary': 4, 'residential': 5, 'unclassified': 5, 'road': 5, 'service': 6, 'living_street': 8, 'motorway_link': 7, 'trunk_link': 7,
       'primary_link': 7, 'secondary_link': 7, 'tertiary_link': 7, 'pedestrian': 9, 'busway': 7}
DEFL = [3, 3, 2, 2, 2, 2, 1, 1, 1, 1]                                 # lanes when OSM does not say (one-way ways: per direction)
SIDE = [0, 2.2, 3.6, 3.4, 3.0, 1.8, 0, .6, 1.2, 0]                   # pavement width on the outer side
def num(s, d=None):
    try: return float(str(s).replace('m', '').replace(',', '.').strip())
    except Exception: return d
def width(t, c, oneway):
    w = num(t.get('width'));
    if w and 1.5 < w < 60: return w, max(1, round(w / 3.3))
    l = num(t.get('lanes'))
    if c == 6: return (3.2 if t.get('service') == 'alley' else 4.2), 1
    if c == 5 and not l:
        n = (t.get('name') or '').replace('Ð', 'Đ')
        return (4.2, 1) if 'Hẻm' in n or not n else (7.0, 2)
    if c == 9: return 5.0, 1
    l = int(l) if l else (DEFL[c] if oneway or c > 3 else 4 if c < 3 else 3)
    l = max(1, min(8, l)); return max(l * (3.5 if c < 5 else 3.2) + (.8 if c < 5 else 0), 4.5), l

KINDS = {}                                                            # ground kinds (polygons)
GK = ['water', 'park', 'grass', 'forest', 'cemetery', 'pitch', 'pool', 'sand', 'plaza', 'campus', 'industrial', 'military', 'farm', 'construction', 'parking', 'wetland', 'temple', 'market', 'golf', 'airfield', 'zoo', 'zsand', 'zsavanna', 'zmud', 'zpave', 'zgrass']
GI = {k: i for i, k in enumerate(GK)}
def ground(t):
    n, l, u, a = t.get('natural'), t.get('leisure'), t.get('landuse'), t.get('amenity')
    if n == 'water' or t.get('waterway') in ('riverbank', 'dock') or u in ('reservoir', 'basin', 'aquaculture'): return 'water'
    if l == 'golf_course': return 'golf'
    if l in ('park', 'garden', 'playground', 'recreation_ground', 'common') or u == 'recreation_ground': return 'park'
    if l in ('pitch', 'track'): return 'pitch'
    if l == 'swimming_pool': return 'pool'
    if u in ('grass', 'meadow', 'flowerbed', 'village_green', 'greenfield', 'brownfield') or n in ('grassland', 'heath', 'scrub'): return 'grass'
    if u == 'forest' or n == 'wood': return 'forest'
    if u in ('cemetery', 'churchyard') or a == 'grave_yard': return 'cemetery'
    if n == 'sand': return 'sand'
    if t.get('highway') == 'pedestrian' or t.get('place') == 'square': return 'plaza'
    if a in ('school', 'university', 'college', 'hospital', 'kindergarten'): return 'campus'
    if a == 'place_of_worship' or u == 'religious': return 'temple'
    if a == 'marketplace': return 'market'
    if u in ('industrial', 'port') : return 'industrial'
    if u == 'military': return 'military'
    if t.get('aeroway') in ('runway', 'taxiway', 'apron', 'aerodrome'): return 'airfield'
    if u in ('farmland', 'orchard', 'paddy', 'plant_nursery', 'farmyard'): return 'farm'
    if u == 'construction': return 'construction'
    if a in ('parking', 'motorcycle_parking') and t.get('parking') not in ('underground', 'multi-storey'): return 'parking'
    if n == 'wetland': return 'wetland'
BT = ['house', 'apart', 'office', 'retail', 'industrial', 'school', 'religious', 'civic', 'hotel', 'hospital', 'roof', 'construction']
def btype(t):
    b, a, s = t.get('building'), t.get('amenity'), t.get('tourism')
    if b in ('apartments', 'dormitory'): return 1
    if s == 'hotel' or b == 'hotel': return 8
    if b == 'office' or t.get('office') or a == 'bank': return 2
    if b in ('retail', 'commercial', 'supermarket') or t.get('shop') or a in ('marketplace', 'restaurant', 'cafe'): return 3
    if b in ('industrial', 'warehouse', 'factory', 'hangar', 'manufacture'): return 4
    if b in ('school', 'university', 'college', 'kindergarten') or a in ('school', 'university', 'college', 'kindergarten'): return 5
    if b in ('church', 'temple', 'mosque', 'pagoda', 'chapel', 'cathedral', 'shrine') or a == 'place_of_worship': return 6
    if b in ('civic', 'public', 'government', 'palace', 'train_station', 'transportation') or a in ('townhall', 'theatre', 'police', 'courthouse', 'post_office', 'public_building', 'community_centre') or s == 'museum': return 7
    if b == 'hospital' or a == 'hospital': return 9
    if b in ('roof', 'carport'): return 10
    if b == 'construction': return 11
    return 0
# landmark models drawn by hand in saigon/sg-landmarks.js, keyed by the OSM way
LM = {-2552505: 'binhtay', 1272651080: 'ngochoang', 39514795: 'benthanh', 804073951: 'bitexco', 801950766: 'ducba', 39514793: 'buudien', 39598493: 'dinhdoclap', 801710792: 'nhahat', 341504305: 'ubnd', 60118189: 'tandinh', 622296615: 'landmark81',
      402859385: 'vcb', 165491082: 'timessquare', 802125677: 'saigoncentre', 808022726: 'nharong', 465070593: 'conrua', 193142038: 'majestic', 1218834879: 'thungu', 186249226: 'chungtich', 39598474: 'rex', 263502874: 'continental'}

# what a building is beyond its type: decides which hand-modelled family draws it
SUB = {}                                                              # oid -> (family, name)
def family(t):
    import re
    n = (t.get('name') or '').replace('Ð', 'Đ'); l = n.lower(); r = t.get('religion') or ''; b = t.get('building') or ''; a = t.get('amenity') or ''
    holy = a == 'place_of_worship' or b in ('church', 'cathedral', 'chapel', 'temple', 'pagoda', 'mosque', 'shrine', 'monastery') or t.get('landuse') == 'religious' or re.match(r'(nhà thờ|chùa|giáo xứ|đình |miếu|hội quán|thánh thất|tịnh xá|đền )', l)
    if holy:
        if r == 'muslim' or b == 'mosque' or 'masjid' in l or 'thánh đường hồi' in l: return 'mosque'
        if r == 'hindu' or 'sri ' in l or 'subramaniam' in l: return 'hindu'
        if r == 'caodaism' or 'thánh thất' in l or 'thánh tịnh' in l: return 'caodai'
        if r == 'christian' or b in ('church', 'cathedral', 'chapel') or re.search(r'nhà thờ|giáo xứ|giáo họ', l): return 'church'
        if r in ('chinese_folk', 'taoist', 'confucian') or re.search(r'hội quán|miếu|đình |đền ', l): return 'hall'
        return 'pagoda'
    if a == 'marketplace' or l.startswith('chợ '): return 'market'
    if re.match(r'ga (bến thành|ba son|công viên văn thánh|tân cảng|thảo điền|an phú|rạch chiếc|phước long|bình thái|thủ đức|khu công nghệ cao|đại học quốc gia|suối tiên|bến xe suối tiên)', l) and t.get('name:en') != 'x' and b: return 'metro'
    if t.get('shop') in ('mall', 'department_store') or re.search(r'\bmall\b|trung tâm thương mại|vivocity|vincom', l): return 'mall'
    if a in ('school', 'university', 'college'): return 'school'
    if t.get('leisure') in ('sports_centre', 'sports_hall', 'stadium') or 'nhà thi đấu' in l: return 'sport'
    return ''
# well-known places OpenStreetMap has no outline for: placed at their published address, size estimated (GEODATA.md lists them). lon, lat, family, model, name, width, depth, heading of the front in map degrees
EXTRA = [(106.66122, 10.75322, 'hall', 'thienhau', 'Miếu Thiên Hậu (Hội quán Tuệ Thành)', 24, 38, 79), (106.65385, 10.75200, 'church', 'chatam', 'Nhà thờ Cha Tam', 18, 42, 95)]
sites = []; holynodes = []                                             # grounds of worship without a mapped building; single points

# ------------------------------------------------------------ pass 0: relations (bus routes)
busref = C.defaultdict(set)
for o in osmium.FileProcessor(SRC, osmium.osm.RELATION):
    if o.tags.get('route') == 'bus':
        r = (o.tags.get('ref') or '').strip()
        for m in o.members:
            if m.type == 'w': busref[m.ref].add(r)
log('bus ways', len(busref))
# ------------------------------------------------------------ pass 1: everything
ways = []; polys = []; blds = []; trees = []; stops = []; signals = set(); cross = set(); wlines = []; rails = []; ferries = []; foot = []; dist = []; lmk = []; parts = []; piers = []; pois = []
fab = osmium.geom.WKBFactory()
HIST = {'Quận 1': 'Q1', 'Quận 3': 'Q3', 'Quận 4': 'Q4', 'Quận 5': 'Q5', 'Quận 6': 'Q6', 'Quận 7': 'Q7', 'Quận 8': 'Q8', 'Quận 10': 'Q10', 'Quận 11': 'Q11', 'Quận Bình Thạnh': 'BT', 'Quận Phú Nhuận': 'PN', 'Quận Tân Bình': 'TB', 'Quận Tân Phú': 'TP', 'Quận Gò Vấp': 'GV', 'Quận Bình Tân': 'BTa', 'Quận 12': 'Q12', 'Huyện Nhà Bè': 'NB', 'Huyện Bình Chánh': 'BC', 'Huyện Hóc Môn': 'HM'}
WARD = {'Phường An Khánh': 'Q2', 'Phường Bình Trưng': 'Q2', 'Phường Cát Lái': 'Q2', 'Phường Long Bình': 'Q9', 'Phường Long Phước': 'Q9', 'Phường Long Trường': 'Q9', 'Phường Phước Long': 'Q9', 'Phường Tăng Nhơn Phú': 'Q9', 'Phường Thủ Đức': 'TD', 'Phường Hiệp Bình': 'TD', 'Phường Tam Bình': 'TD', 'Phường Linh Xuân': 'TD'}
wardpoly = C.defaultdict(list)
def topoly(o):
    try: g = shapely.wkb.loads(fab.create_multipolygon(o), hex=True)
    except Exception: return None
    g = shapely.transform(g, lambda a: np.column_stack(((a[:, 0] - LON0) * MX, (LAT0 - a[:, 1]) * MY)))
    return g if g.is_valid else g.buffer(0)
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'zoo.py')).read())                                   # Thao Cam Vien: what is taken from the map, what is estimated
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'edu.py')).read())                                   # schools, universities, colleges
for o in osmium.FileProcessor(SRC).with_locations().with_areas():
    t = o.tags; k = o.type_str()
    if k == 'n':
        h = t.get('highway'); p = None
        if h == 'bus_stop': stops.append(P(o.location.lon, o.location.lat) + ((t.get('name') or '').replace('Ð', 'Đ'),))
        elif h and 'traffic_signals' in h: signals.add(o.id)
        if h and 'crossing' in h: cross.add(o.id)
        if t.get('natural') == 'tree': trees.append(P(o.location.lon, o.location.lat))
        a = t.get('amenity')
        if a == 'place_of_worship': holynodes.append(P(o.location.lon, o.location.lat) + (family(t), (t.get('name') or '').replace('Ð', 'Đ')))
        if a in EDU_T: edu_node(t, *P(o.location.lon, o.location.lat), o.id)
        if t.get('barrier') in ('gate', 'lift_gate') or t.get('entrance') in ('main', 'yes'): edu_gates.append((Point(P(o.location.lon, o.location.lat)), 'gate' if t.get('barrier') else 'entrance'))
        if a in ('cafe', 'restaurant', 'fast_food', 'bar') or t.get('shop'): pois.append(P(o.location.lon, o.location.lat) + (1 if a in ('cafe', 'bar') else 2 if a else 3,))
    elif k == 'w':
        h = t.get('highway'); ns = None
        if h or t.get('waterway') or t.get('railway') or t.get('route') == 'ferry' or t.get('man_made') == 'pier':
            try: ns = [(n.ref,) + P(n.location.lon, n.location.lat) for n in o.nodes if n.location.valid()]
            except Exception: continue
            if len(ns) < 2: continue
        if h in CLS and t.get('area') != 'yes' and t.get('access') != 'no' and not (h == 'service' and t.get('service') in ('parking_aisle', 'drive-through')):
            c = CLS[h]; ow = 1 if t.get('oneway') in ('yes', '1', 'true') or t.get('junction') == 'roundabout' or h in ('motorway', 'motorway_link') else -1 if t.get('oneway') == '-1' else 0
            if t.get('tunnel') in ('yes', 'building_passage') and c > 4: continue
            w, l = width(t, c, ow); nm = (t.get('name') or '').replace('Ð', 'Đ')
            ways.append(dict(id=o.id, ns=ns if ow >= 0 else ns[::-1], c=c, ow=1 if ow else 0, w=w, l=l, nm=nm, br=1 if t.get('bridge') not in (None, 'no') else 0, tn=1 if t.get('tunnel') == 'yes' else 0, ly=int(num(t.get('layer'), 0) or 0), rb=1 if t.get('junction') == 'roundabout' else 0, bus=sorted(busref.get(o.id, ())), trunk=t.get('motorcycle') == 'no'))
        elif h in ('footway', 'path', 'cycleway', 'steps', 'track') and t.get('area') != 'yes' and not t.get('tunnel'):
            foot.append(([(a, b) for _, a, b in ns], 1 if t.get('bridge') else 0, 1 if h == 'track' else 0, (t.get('name') or '').replace('Ð', 'Đ'), 0))
        if t.get('waterway') in ('river', 'canal', 'stream', 'drain', 'ditch', 'tidal_channel') and t.get('tunnel') is None: wlines.append(([(a, b) for _, a, b in ns], t['waterway'], (t.get('name') or '').replace('Ð', 'Đ'), num(t.get('width'))))
        if t.get('railway') in ('subway', 'rail', 'light_rail'): rails.append(([(a, b) for _, a, b in ns], t['railway'], 1 if t.get('bridge') else 0, 1 if t.get('tunnel') else 0, t.get('service') or ''))
        if t.get('route') == 'ferry': ferries.append(([(a, b) for _, a, b in ns], (t.get('name') or '').replace('Ð', 'Đ')))
        if t.get('man_made') == 'pier' and not o.is_closed(): piers.append(LineString([(a, b) for _, a, b in ns]).buffer(num(t.get('width'), 3) / 2, cap_style='flat'))
    elif k == 'a':
        if t.get('boundary') in ('historic', 'administrative') and t.get('name') in (HIST if t.get('boundary') == 'historic' else WARD):
            g = topoly(o)
            if g is not None: (dist.append((HIST[t['name']], g)) if t['boundary'] == 'historic' else wardpoly[WARD[t['name']]].append(g))
            continue
        b = t.get('building')
        if (b and b != 'no') or 'building:part' in t:
            g = topoly(o)
            if g is None or g.area < 8: continue
            if t.get('amenity') in EDU_T: edu_area(t, g, o.orig_id() if o.from_way() else -o.orig_id())
            lv = num(t.get('building:levels')); ht = num(t.get('height')); fm = family(t); bid = o.orig_id() if o.from_way() else -o.orig_id()
            if bid in STOREYS and not lv and not ht: lv = STOREYS[bid]
            if fm: SUB[bid] = (fm, (t.get('name') or '').replace('Ð', 'Đ'))
            if 'building:part' in t and not b: parts.append((g, lv, ht)); continue
            blds.append((g, btype(t), lv, ht, o.orig_id() if o.from_way() else -o.orig_id(), (t.get('name') or '').replace('Ð', 'Đ'))); continue
        if t.get('man_made') == 'pier':
            g = topoly(o)
            if g is not None: piers.append(g)
            continue
        if o.from_way() and o.orig_id() in LM:
            g = topoly(o); blds.append((g, 7, None, None, o.orig_id(), (t.get('name') or '').replace('Ð', 'Đ')))
        if o.from_way() and o.orig_id() in ZOO_A: zarea[o.orig_id()] = topoly(o)
        if o.from_way() and o.orig_id() == ZOO_ID: zarea[ZOO_ID] = topoly(o); continue
        kd = ground(t)
        if kd:
            g = topoly(o)
            if t.get('amenity') in EDU_T: edu_area(t, g, o.orig_id() if o.from_way() else -o.orig_id())
            if kd == 'temple' and g is not None and 220 < g.area < 60000: sites.append((g, family(t) or 'pagoda', (t.get('name') or '').replace('Ð', 'Đ'), o.orig_id() if o.from_way() else -o.orig_id()))
            if g is not None and g.area > 12: polys.append((GI[kd], g, (t.get('name') or '').replace('Ð', 'Đ')))
log('ways', len(ways), 'polys', len(polys), 'buildings', len(blds), 'parts', len(parts), 'foot', len(foot), 'signals', len(signals), 'trees', len(trees))
zoo_layout()
edu_layout()
# a hall on every ground of worship that has none mapped: a third of the ground at most, along its longer side, clear of other buildings
def oriented(g):
    r = g.minimum_rotated_rectangle; c = list(r.exterior.coords); a = max(range(4), key=lambda i: math.dist(c[i], c[i + 1])); l = math.dist(c[a], c[a + 1]); w = r.area / max(l, .1); return math.atan2(c[a + 1][1] - c[a][1], c[a + 1][0] - c[a][0]), l, w
def rectat(x, y, an, l, w): u, v = math.cos(an), math.sin(an); return Polygon([(x + u * a * l / 2 - v * b * w / 2, y + v * a * l / 2 + u * b * w / 2) for a, b in ((1, 1), (-1, 1), (-1, -1), (1, -1))])
bt = STRtree([b[0] for b in blds]); added = 0
for x, y, fm, nm in holynodes:                                         # the named point of a temple standing in a mapped but unnamed building
    for i in bt.query(Point(x, y), predicate='within'):
        b = blds[i]
        if 120 < b[0].area < 4000 and b[4] not in SUB and b[4] not in LM: SUB[b[4]] = (fm, nm); blds[i] = (b[0], 6, *b[2:])
for g, fm, nm, oid in sites:
    hit = [i for i in bt.query(g) if blds[i][0].intersection(g).area > 60]
    if any(blds[i][4] in SUB or blds[i][1] == 6 for i in hit):
        continue
    big = [i for i in hit if blds[i][0].area > 200 and blds[i][0].intersection(g).area > .6 * blds[i][0].area]
    if big:                                                            # the largest building on the ground is its hall
        i = max(big, key=lambda i: blds[i][0].area); b = blds[i]
        if b[4] not in LM: SUB[b[4]] = (fm, nm); blds[i] = (b[0], 6, *b[2:])
        continue
    an, l, w = oriented(g); k = min(1, math.sqrt(900 / max(1, l * w * .42))); p = shapely.maximum_inscribed_circle(g).coords[0]
    for f in (.72, .58, .45, .34):
        r = rectat(p[0], p[1], an, max(9, l * f * k), max(7, w * f * k * .9))
        if r.within(g.buffer(1)) and not any(blds[i][0].intersects(r) for i in bt.query(r)): nid0 = 10 ** 12 + abs(oid); SUB[nid0] = (fm, nm); blds.append((r, 6, None, None, nid0, nm)); added += 1; break
for lo, la, fm, md, nm, w, d, hd in EXTRA:
    x, y = P(lo, la); nid0 = 2 * 10 ** 12 + len(LM); g = rectat(x, y, math.radians(hd), d, w); blds = [b for b in blds if not b[0].intersects(g)]; blds.append((g, 6, None, None, nid0, nm)); LM[nid0] = md; polys.append((GI['temple'], rectat(x, y, math.radians(hd), d + 9, w + 5), nm))
log('families', C.Counter(v[0] for v in SUB.values()), 'halls added', added)
# one historical "Quan 2 / Quan 9 / Thu Duc" outline each from the 2025 wards that replaced them (OSM keeps no polygon of the old ones)
for k, v in wardpoly.items(): dist.append((k, unary_union(v)))

# ------------------------------------------------------------ road graph
use = C.Counter(); xy = {}
for w in ways:
    for i, n in enumerate(w['ns']): use[n[0]] += 2 if i in (0, len(w['ns']) - 1) else 1; xy[n[0]] = n[1:]
edges = []; adj = C.defaultdict(list)
for w in ways:
    ns = w['ns']; st = 0
    for i in range(1, len(ns)):
        if i == len(ns) - 1 or use[ns[i][0]] > 1:
            pt = ns[st:i + 1]; L = sum(math.dist(pt[j][1:], pt[j + 1][1:]) for j in range(len(pt) - 1))
            if L > .5:
                e = dict(w, pt=pt, a=pt[0][0], b=pt[-1][0], L=L, i=len(edges)); edges.append(e); adj[e['a']].append((e['i'], 0)); adj[e['b']].append((e['i'], 1))
            st = i
# largest connected component only (private stubs that touch nothing would strand traffic)
for l in adj.values(): l[:] = [q for q in l if not edges[q[0]].get('zoo')]      # avenues of the zoo keep their number (so nothing else in the city moves) but are no streets
adj = C.defaultdict(list, {n: l for n, l in adj.items() if l})
par = list(range(len(edges)))
def find(a):
    while par[a] != a: par[a] = par[par[a]]; a = par[a]
    return a
for n, l in adj.items():
    for e, _ in l[1:]: par[find(e)] = find(l[0][0])
cc = C.Counter(find(i) for i in range(len(edges))); main = cc.most_common(1)[0]
for e in edges: e['main'] = find(e['i']) == main[0]
log('edges', len(edges), 'nodes', len(adj), 'in main component', main[1])
# direction of an edge leaving a node
def leave(e, end):
    p = e['pt'] if end == 0 else e['pt'][::-1]; x, y = p[0][1:]; q = p[-1]
    for c in p[1:]:
        if math.dist((x, y), c[1:]) > 6: q = c; break
    return math.atan2(q[2] - y, q[1] - x)
# trims: how far the other carriageways reach into this edge (stop lines, corners)
for n, l in adj.items():
    D = [(ei, end, leave(edges[ei], end)) for ei, end in l]
    for ei, end, a in D:
        tr = 0
        if len(D) > 2:
            for ej, _, b in D:
                if ej == ei: continue
                d = abs((a - b + math.pi) % (2 * math.pi) - math.pi)
                if .5 < d < 2.65: tr = max(tr, edges[ej]['w'] / 2 / math.sin(max(.6, min(d, math.pi - d) if d > 1.57 else d)) + .6)
        edges[ei]['t' + 'ab'[end]] = min(tr, 22, edges[ei]['L'] * .45)
# signals: real traffic_signals nodes pulled onto junctions, junctions closer than 38 m share one controller, two phases by axis
sigxy = [xy[n] for n in signals if n in xy]
jn = [n for n, l in adj.items() if len(l) > 2 and sum(edges[e]['c'] < 6 for e, _ in l) > 2]
tr = STRtree([Point(xy[n]) for n in jn]); hit = set()
for p in sigxy:
    for i in tr.query(Point(p).buffer(26)): hit.add(jn[i])
hit = sorted(hit); tr = STRtree([Point(xy[n]) for n in hit]); par = list(range(len(hit)))
for i, n in enumerate(hit):
    for j in tr.query(Point(xy[n]).buffer(34)):
        if math.dist(xy[hit[j]], xy[n]) < 34: par[find(i)] = find(int(j))
clus = {}; cn = {}
for i, n in enumerate(hit): clus.setdefault(find(i), len(clus)); cn[n] = clus[find(i)]
axis = {}
for n in hit:
    for ei, end in adj[n]:
        e = edges[ei]; c = cn[n]
        if cn.get(e['b' if end == 0 else 'a']) == c: continue
        w = e['w'] * (4 - min(3, e['c'] / 2)); a = leave(e, end)
        if c not in axis or w > axis[c][0]: axis[c] = (w, a)
for e in edges: e['sa'] = e['sb'] = None
for n in hit:
    for ei, end in adj[n]:
        e = edges[ei]; c = cn[n]
        if cn.get(e['b' if end == 0 else 'a']) == c: continue
        d = (leave(e, end) - axis.get(c, (0, 0))[1]) % math.pi; e['s' + 'ab'[end]] = c * 2 + (0 if d < math.pi / 4 or d > 3 * math.pi / 4 else 1)
log('signal clusters', len(clus))
# deck heights: shortest distance to solid ground over connected bridge edges, 4.6 % ramps with soft ends
import heapq
bedges = [e for e in edges if e['br']]; bad = C.defaultdict(list)
for e in bedges: bad[e['a']].append(e); bad[e['b']].append(e)
dst = {}; q = []
for n, l in bad.items():
    if any(not edges[ei]['br'] for ei, _ in adj[n]) or len(adj[n]) == 1: dst[n] = 0; heapq.heappush(q, (0, n))
while q:
    d, n = heapq.heappop(q)
    if d > dst.get(n, 1e9): continue
    for e in bad[n]:
        m = e['b'] if e['a'] == n else e['a']; nd = d + e['L']
        if nd < dst.get(m, 1e9): dst[m] = nd; heapq.heappush(q, (nd, m))
CAP = lambda e: 40 if 'Phú Mỹ' in e['nm'] else 13 if e['nm'] in ('Cầu Sài Gòn', 'Cầu Sài Gòn 2', 'Cầu Thủ Thiêm', 'Cầu Ba Son', 'Cầu Bình Lợi', 'Cầu Bình Triệu', 'Cầu Bình Phước') else 6.5 + 2.5 * max(0, e['ly'] - 1)
def deck(d, cap): z = d * .046; z = z * z / 1.6 if z < .8 else z - .4; return cap - math.log1p(math.exp((cap - z) * 1.2)) / 1.2 * 1 if z > cap - 3 else z
def deckz(d, cap):
    z = d * .046; z = z * z / 1.6 if z < .8 else z - .4
    return min(z, cap) if z < cap - 1.5 else cap - .75 * math.exp(-(z - cap + 1.5) / .75) * 2 if z < cap + 6 else cap
for e in bedges:
    da, db = dst.get(e['a'], 0), dst.get(e['b'], 0); cap = CAP(e); e['z'] = []; s = 0; pts = []; L = e['L']
    for j in range(len(e['pt']) - 1):                                    # a vertex every 12 m so ramps are smooth
        a, b = e['pt'][j], e['pt'][j + 1]; l = math.dist(a[1:], b[1:]); n = max(1, math.ceil(l / 12))
        for k in range(n): f = k / n; pts.append((a[0] if k == 0 else 0, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f)); e['z'].append(max(0, deckz(min(da + s + l * f, db + L - s - l * f), cap)))
        s += l
    pts.append(e['pt'][-1]); e['z'].append(max(0, deckz(min(da + L, db), cap))); e['pt'] = pts

# ------------------------------------------------------------ ground polygons
waterp = [g for k, g, _ in polys if k == 0]; wt = STRtree(waterp)
def inwater(x, y): p = Point(x, y); return any(waterp[i].contains(p) for i in wt.query(p))
for pts, kind, nm, w in wlines:
    w = w or {'river': 9, 'canal': 8, 'stream': 4, 'tidal_channel': 5, 'drain': 2.4, 'ditch': 1.6}[kind]; l = LineString(pts); m = l.interpolate(.5, normalized=True)
    if not inwater(m.x, m.y): polys.append((0, l.buffer(w / 2, quad_segs=2), ''))
ORDER = {k: i for i, k in enumerate(['military', 'airfield', 'industrial', 'farm', 'construction', 'golf', 'campus', 'temple', 'market', 'wetland', 'forest', 'grass', 'park', 'zoo', 'cemetery', 'plaza', 'zpave', 'zgrass', 'zsavanna', 'zmud', 'zsand', 'parking', 'sand', 'pitch', 'pool', 'water'])}
polys.sort(key=lambda p: (ORDER[GK[p[0]]], -p[1].area))

# ------------------------------------------------------------ occupancy raster (1 m) for infill
RX, RY = math.floor(X0) - 20, math.floor(Y0) - 20; RW, RH = math.ceil(X1 - X0) + 40, math.ceil(Y1 - Y0) + 40
im = Image.new('L', (RW, RH), 0); dr = ImageDraw.Draw(im)
def fillp(g, v):
    for q in getattr(g, 'geoms', [g]):
        if q.geom_type != 'Polygon' or q.is_empty: continue
        if q.interiors:
            x0, y0, x1, y1 = map(int, q.bounds); x0 = max(x0, RX); y0 = max(y0, RY); x1 = min(x1 + 1, RX + RW); y1 = min(y1 + 1, RY + RH)
            if x1 <= x0 or y1 <= y0: continue
            m = Image.new('1', (x1 - x0 + 1, y1 - y0 + 1), 0); d = ImageDraw.Draw(m); d.polygon([(a - x0, b - y0) for a, b in q.exterior.coords], fill=1, outline=1)
            for r in q.interiors: d.polygon([(a - x0, b - y0) for a, b in r.coords], fill=0)
            im.paste(v, (x0 - RX, y0 - RY), m)
        else: dr.polygon([(a - RX, b - RY) for a, b in q.exterior.coords], fill=v, outline=v)
FREE = {'industrial': 2, 'temple': 0, 'market': 0}                     # value painted: 0 free, 1 blocked, 2 industrial sheds allowed
for k, g, _ in polys: fillp(g, FREE.get(GK[k], 1))
bm = Image.new('L', (RW // 64 + 2, RH // 64 + 2)); bsum = np.zeros((RH // 64 + 2, RW // 64 + 2), np.float32); hsum = bsum.copy(); rlen = bsum.copy(); rma = bsum.copy(); cent = []
for g, ty, lv, ht, oid, nm in blds:
    fillp(g.buffer(.8, quad_segs=1, join_style='mitre'), 1); c = g.centroid; i, j = int(c.y - RY) // 64, int(c.x - RX) // 64
    if 0 <= i < bsum.shape[0] and 0 <= j < bsum.shape[1]: bsum[i, j] += g.area; hsum[i, j] += g.area * (ht or (lv or 2.5) * 3.4)
for pts, br, tk, nm, fw in foot: dr.line([(a - RX, b - RY) for a, b in pts], fill=1, width=3)
for pts, kd, br, tn, sv in rails:
    if not tn: dr.line([(a - RX, b - RY) for a, b in pts], fill=1, width=10)
for e in edges:
    if e['tn']: continue
    sw = SIDE[e['c']]; wd = e['w'] + 2 * sw + (6 if e['br'] else 0); dr.line([(p[1] - RX, p[2] - RY) for p in e['pt']], fill=1, width=max(2, round(wd)), joint='curve' if wd > 6 else None)
    if e['c'] in (2, 3):
        m = e['pt'][len(e['pt']) // 2]; i, j = int(m[2] - RY) // 64, int(m[1] - RX) // 64
        if 0 <= i < rma.shape[0] and 0 <= j < rma.shape[1]: rma[i, j] += e['L']
    if e['c'] in (5, 6, 8, 4):
        m = e['pt'][len(e['pt']) // 2]; i, j = int(m[2] - RY) // 64, int(m[1] - RX) // 64
        if 0 <= i < rlen.shape[0] and 0 <= j < rlen.shape[1]: rlen[i, j] += e['L']
# never houses between the carriageways of one street, on the market square, or on the cleared Thu Thiem redevelopment land
ows = [e for e in edges if e['ow'] and e['c'] < 6 and e['nm'] and not e['br'] and not e['tn']]; mids = [LineString([p[1:] for p in e['pt']]).interpolate(.5, normalized=True) for e in ows]; ot = STRtree(mids)
byname = C.defaultdict(list)
for e in ows: byname[e['nm']].append(LineString([p[1:] for p in e['pt']]))
byname = {k: STRtree(v) for k, v in byname.items()}
for e, m in zip(ows, mids):
    l = LineString([p[1:] for p in e['pt']]); t = byname[e['nm']]
    for s in np.arange(4, max(5, l.length), 8):
        a = l.interpolate(min(s, l.length)); b = l.interpolate(min(s + 1, l.length)); dx, dy = b.x - a.x, b.y - a.y; n = math.hypot(dx, dy)
        if n < .1: continue
        for g in (1, -1):
            r = LineString([(a.x - dy / n * g * 4, a.y + dx / n * g * 4), (a.x - dy / n * g * 75, a.y + dx / n * g * 75)]); best = 99
            for i in t.query(r, predicate='intersects'):
                q = r.intersection(t.geometries[i]); best = min(best, a.distance(q))
            if best < 78: dr.line([(a.x - RX, a.y - RY), (a.x - dy / n * g * best - RX, a.y + dx / n * g * best - RY)], fill=1, width=10)
for x, y, r in ((0, 30, 62), (700, -330, 20)): dr.ellipse([x - RX - r, y - RY - r, x - RX + r, y - RY + r], fill=1)
TT = [P(*q) for q in ((106.7075, 10.7668), (106.7075, 10.7795), (106.7125, 10.7845), (106.7185, 10.7850), (106.7265, 10.7815), (106.7290, 10.7745), (106.7265, 10.7655), (106.7170, 10.7590), (106.7120, 10.7610))]
dr.polygon([(a - RX, b - RY) for a, b in TT], fill=1)
# the block of the Independence Palace is a garden: only mapped buildings stand there
dr.polygon([(a - RX, b - RY) for a, b in ((-363, -849), (-35, -542), (-236, -323), (-576, -617))], fill=1)
# outside the covered box nothing is placed
edu_front(dr)
occ = np.array(im); del im, dr
def blur(a, n):
    for _ in range(n): a = (a + np.roll(a, 1, 0) + np.roll(a, -1, 0) + np.roll(a, 1, 1) + np.roll(a, -1, 1)) / 5
    return a
dens = blur(rlen, 4) / (64 * 64) * 1000                                 # km of small streets per km2
cover = blur(bsum, 3) / (64 * 64)                                      # mapped building coverage
rmaj = blur(rma, 4) / (64 * 64) * 1000
prob = np.clip((dens - 6) / 11, 0, 1) * np.clip(1.15 - cover * 2.2, .25, 1)
CITY = unary_union([g.simplify(20) for k, g in dist if k not in ('BC', 'HM', 'NB')]); shapely.prepare(CITY)      # thinner outside the urban districts (Dong Nai bank, rural edges)
ii, jj = np.mgrid[0:prob.shape[0], 0:prob.shape[1]]; prob *= np.where(shapely.contains_xy(CITY, jj.ravel() * 64. + RX + 32, ii.ravel() * 64. + RY + 32).reshape(prob.shape), 1, .3)
OLD = unary_union([g for k, g in dist if k in ('Q1', 'Q3', 'Q4', 'Q5', 'Q6', 'Q8', 'Q10', 'Q11', 'PN', 'BT')]); shapely.prepare(OLD)      # the dense old districts: blocks are built up to their middle
probi = prob.copy(); C0 = shapely.contains_xy(OLD, jj.ravel() * 64. + RX + 32, ii.ravel() * 64. + RY + 32).reshape(prob.shape); prob = np.where(C0 & (dens + rmaj > 2), np.maximum(prob, .82), prob); probi = np.where(C0 & (dens + rmaj > 2), np.maximum(probi, .9), np.minimum(probi * 1.35, .9))
log('occupancy', occ.shape, 'mean infill probability', float(prob.mean()))
@njit(cache=True)
def place(occ, px, py, ux, uy, L, side, off, c, ind, vil, prob, RX, RY, seed, storey, out, n0):
    """walk one side of a segment and put row houses where the raster is free; out rows: x, y (front-left corner), width, depth, floors"""
    nx, ny = -uy * side, ux * side; s = 0.4; n = n0; H, W = occ.shape; r = seed
    while s < L - 3:
        r = (r * 1103515245 + 12345) & 0x7fffffff; a = ((r >> 8) & 1023) / 1023; r = (r * 1103515245 + 12345) & 0x7fffffff; b = ((r >> 8) & 1023) / 1023; r = (r * 1103515245 + 12345) & 0x7fffffff; k = ((r >> 8) & 1023) / 1023
        r = (r * 1103515245 + 12345) & 0x7fffffff; k2 = ((r >> 8) & 1023) / 1023
        w = 3.5 + a * a * 3.0; d = (11 + b * 8) if c < 5 else (9 + b * 7) if c == 5 else (7 + b * 6)
        if n >= out.shape[0]: return n
        cx = px + ux * (s + w / 2) + nx * (off + 3); cy = py + uy * (s + w / 2) + ny * (off + 3); i = int(cy - RY); j = int(cx - RX)
        if i < 30 or j < 30 or i >= H - 30 or j >= W - 30: s += w; continue
        v = occ[i, j]; r = (r * 1103515245 + 12345) & 0x7fffffff; vq = ((r >> 8) & 1023) / 1023 < vil and v == 0
        if v == 2: w = 16 + a * 14; d = 24 + b * 22
        if vq: w = 9 + a * 4.5; d = 14 + b * 4; k *= .8
        if vq and s + w > L - .4: vq = False; w = 3.5 + a * a * 3.0; d = 9 + b * 7
        if s + w > L - .4: w = L - .4 - s
        if w < 3.2: break
        if k > prob[i // 64, j // 64]: s += w; continue
        ok = 0; base = v; dd = 2.0                                        # longest free depth, at least 5.5 m
        while dd <= d:
            good = True; m = max(2, int(w)); 
            for q in range(m + 1):
                t = s + .3 + (w - .6) * q / m; x = px + ux * t + nx * (off + dd); y = py + uy * t + ny * (off + dd); o = occ[int(y - RY), int(x - RX)]
                if o == 1 or o == 3: good = False; break
            if not good: break
            ok = dd; dd += .8
        if ok < 5.5: s += 2.0; continue
        if vq and ok < 11.5: w = 4 + a * 2; vq = False; d = 12
        d = min(ok, d)
        fl = int(1 + storey * (.35 + k2 * 1.1)) if v != 2 else 1
        if vq: fl = 2 if k2 < .62 else 3 if k2 < .85 else 1; v = 4
        out[n, 0] = px + ux * s + nx * off; out[n, 1] = py + uy * s + ny * off; out[n, 2] = w; out[n, 3] = d; out[n, 4] = fl; out[n, 5] = v; n += 1
        t = .2
        while t < w:
            z = .5
            while z < d + .9:
                x = px + ux * (s + t) + nx * (off + z); y = py + uy * (s + t) + ny * (off + z); occ[int(y - RY), int(x - RX)] = 3; z += .7
            t += .7
        s += w
    return n
# storeys: taller on main streets and in the old centre
ctr = P(106.690, 10.768)
VIL = {'Q2': .5, 'Q7': .36, 'Q3': .24, 'Q9': .2, 'TD': .12, 'PN': .16, 'BT': .06, 'Q1': .05, 'TB': .05, 'NB': .12}; dt = STRtree([g for _, g in dist])
def distof(x, y):
    for i in dt.query(Point(x, y), predicate='within'): return dist[i][0]
    return ''
rows = []                                                              # (x, y, angle, side, class, [(w, d, fl, ind)])
buf = np.zeros((4000, 6), np.float64); total = 0
for e in sorted((e for e in edges if not e['br'] and not e['tn'] and e['c'] in (1, 2, 3, 4, 5, 6, 8)), key=lambda e: e['c'] if e['c'] != 8 else 5):
    c = e['c']; off = e['w'] / 2 + SIDE[c] + (.4 if c < 6 else .25); m = e['pt'][len(e['pt']) // 2]; vil = VIL.get(distof(m[1], m[2]), 0) if c in (5, 8) else VIL.get(distof(m[1], m[2]), 0) * .5 if c == 6 else 0
    for side in (1, -1):
        if e['ow'] and c < 5 and e['l'] > 1 and False: continue
        s0 = e['ta'] if c > 4 else max(e['ta'], 2)
        for j in range(len(e['pt']) - 1):
            a, b = e['pt'][j], e['pt'][j + 1]; L = math.dist(a[1:], b[1:])
            if L < 4: continue
            ux, uy = (b[1] - a[1]) / L, (b[2] - a[2]) / L; lo = s0 if j == 0 else 0; hi = L - (e['tb'] if j == len(e['pt']) - 2 else 0)
            if hi - lo < 4: continue
            dc = math.dist(a[1:], ctr) / 1000; st = (4.2 if c < 5 else 3.1 if c == 5 else 2.5) * (1.1 if dc < 3.5 else .95 if dc < 7 else .75 if dc < 11 else .55)
            for back in ((0, 15.5) if c > 5 and dc < 9 else (0,) if c > 5 else (0, 19.5, 37.5, 55, 72) if dc < 9 else (0, 19.5, 37.5)):    # behind the street front: the houses of the block's inner lanes
                n = place(occ, a[1] + ux * lo, a[2] + uy * lo, ux, uy, hi - lo, side, off + back, c if not back else 6, 0, vil if not back else 0, prob if not back else probi, RX, RY, (e['i'] * 7919 + j * 104729 + (side + 1) * 31 + 7 + int(back)) & 0x7fffffff, st if not back else min(st, 3), buf, 0)
                if n: rows.append((math.atan2(uy, ux), side, c if not back else 6, buf[:n].copy())); total += n
from scipy.spatial import cKDTree                                       # a lone house on a traffic island or a park edge is a raster leftover, not a street front
_c = np.array([(h[0], h[1]) for r in rows for h in r[3]]); _n = np.array([len(q) for q in cKDTree(_c).query_ball_point(_c, 13, workers=2)]); _k = 0; _r = []
for an, side, c, a in rows:
    keep = (_n[_k:_k + len(a)] >= 3) | (a[:, 5] == 2) | (a[:, 5] == 4); _k += len(a)
    if keep.any(): _r.append((an, side, c, a[keep]))
rows = _r; total = sum(len(r[3]) for r in rows)
log('infill houses', total, 'rows', len(rows))

# houses on posts along the canal banks of Districts 4, 7 and 8, where no road or building takes the bank: estimated, in short rows with gaps
stilts = []; bt2 = STRtree([LineString([p[1:] for p in e['pt']]).buffer(e['w'] / 2 + 5) for e in edges if not e['tn']]); BAD = {GI[k] for k in ('park', 'grass', 'plaza', 'golf', 'campus', 'temple', 'military')}; gt = STRtree([g for k, g, _ in polys if k in BAD])
for g in waterp:
    c = g.representative_point()
    for z in getattr(g, 'geoms', [g]):
        if z.geom_type != 'Polygon' or z.area < 3000: continue
        r = list(z.exterior.coords); sg = 1 if z.exterior.is_ccw else -1; run = 0
        for i in range(len(r) - 1):
            (ax, ay), (bx, by) = r[i], r[i + 1]; l = math.dist(r[i], r[i + 1])
            if l < 5 or not (X0 < ax < X1 and Y0 < ay < Y1) or distof((ax + bx) / 2, (ay + by) / 2) not in ('Q4', 'Q8', 'Q7'): continue
            ux, uy = (bx - ax) / l, (by - ay) / l; nx, ny = -uy * sg, ux * sg; s = .5      # n points into the water
            while s + 3.4 < l:
                h = (int((ax + ux * s) * 7.3) * 73856093 ^ int((ay + uy * s) * 7.3) * 19349663) & 0xffff; w = 3.4 + (h & 7) * .22; d = 5.5 + (h >> 3 & 7) * .45; x, y = ax + ux * (s + w / 2), ay + uy * (s + w / 2); s += w + .15
                if s > l: break
                if math.sin(x * .021) + math.sin(y * .017 + 1) < .75 or prob[int(y - RY) // 64, int(x - RX) // 64] < .3: continue
                lx, ly = x - nx * 2.2, y - ny * 2.2; q = Point(x + nx * d * .5, y + ny * d * .5)
                if occ[int(ly - RY), int(lx - RX)] != 0 or not z.contains(Point(x + nx * (d + 7), y + ny * (d + 7))): continue
                if len(bt2.query(q, predicate='within')) or len(gt.query(Point(lx, ly), predicate='within')): continue
                stilts.append((x, y, math.atan2(-ny, -nx), w, d))
log('stilt houses', len(stilts))

# what is still open inside the built-up blocks: the roomiest metre of every 16 m cell, with its clearance (yards, trees, sheds)
from scipy.ndimage import distance_transform_cdt
yards = []; BU = np.where(prob > .16, 1, 0)
for ty in range(0, occ.shape[0] - 16, 1024):
    for tx in range(0, occ.shape[1] - 16, 1024):
        m = BU[ty // 64:(ty + 1024) // 64, tx // 64:(tx + 1024) // 64]
        if not m.any(): continue
        y0, x0 = max(0, ty - 16), max(0, tx - 16); a = occ[y0:ty + 1040, x0:tx + 1040] == 0; q = np.minimum(distance_transform_cdt(a, 'chessboard'), 15)[ty - y0:ty - y0 + 1024, tx - x0:tx - x0 + 1024]
        h, w = q.shape[0] // 16, q.shape[1] // 16; q = q[:h * 16, :w * 16].reshape(h, 16, w, 16).transpose(0, 2, 1, 3).reshape(h, w, 256); k = q.argmax(2); v = q.max(2)
        for i, j in zip(*np.nonzero(v >= 3)):
            if BU[(ty + i * 16) // 64, (tx + j * 16) // 64]: yards.append((tx + j * 16 + int(k[i, j]) % 16 + RX + .5, ty + i * 16 + int(k[i, j]) // 16 + RY + .5, int(v[i, j])))
log('yard points', len(yards))

# ------------------------------------------------------------ chunks
def key(x, y): return (math.floor(x / CH), math.floor(y / CH))
edu_ground()
chunks = C.defaultdict(lambda: dict(e=[], g=[], b=[], h=[], t=[], s=[], f=[], r=[], p=[]))
def ok(k): return CX0 <= k[0] <= CX1 and CY0 <= k[1] <= CY1
def delta(pts, ox, oy):                                                # flat, delta coded decimetres
    o = []; lx = ly = 0
    for x, y in pts: a, b = round((x - ox) * 10), round((y - oy) * 10); o += [a - lx, b - ly]; lx, ly = a, b
    return o
names = ['']; nix = {'': 0}
def nid(s):
    s = s.strip()
    if s not in nix: nix[s] = len(names); names.append(s)
    return nix[s]
nodeid = {}
def nodei(n): return nodeid.setdefault(n, len(nodeid))
refs = []; rix = {}
for e in edges:
    p = [q[1:] for q in e['pt']]; xs = [q[0] for q in p]; ys = [q[1] for q in p]; m = 12
    cs = [(i, j) for i in range(math.floor((min(xs) - m) / CH), math.floor((max(xs) + m) / CH) + 1) for j in range(math.floor((min(ys) - m) / CH), math.floor((max(ys) + m) / CH) + 1)]
    s = 0; cr = []
    for k in range(len(e['pt'])):
        if k: s += math.dist(p[k - 1], p[k])
        if e['pt'][k][0] in cross and 4 < s < e['L'] - 2 and e['c'] < 6: cr.append(round(s))
    br = []
    for r in e['bus']:
        if r and r not in rix: rix[r] = len(refs); refs.append(r)
        if r: br.append(rix[r])
    fl = e['ow'] | e['br'] << 1 | e['tn'] << 2 | e['rb'] << 3 | (1 if e['bus'] else 0) << 4 | (1 if e['main'] else 0) << 5
    if e.get('zoo'): [(nodei(e['a']), nodei(e['b']), nid(e['nm'])) for k in cs if ok(k)]; continue
    for k in cs:
        if not ok(k): continue
        r = [e['i'], nodei(e['a']), nodei(e['b']), e['c'], fl, e['l'], round(e['w'] * 10), nid(e['nm']), round(e['ta'] * 10), round(e['tb'] * 10), -1 if e['sa'] is None else e['sa'], -1 if e['sb'] is None else e['sb'], delta(p, k[0] * CH, k[1] * CH)]
        ex = [[round(z * 10) for z in e['z']] if e['br'] else 0, cr or 0, br[:4] or 0]
        while ex and ex[-1] == 0: ex.pop()
        chunks[k]['e'].append(r + ex)
for kd, g, nm in polys:
    g = g.simplify(.6 if g.area < 2e5 else 1.2); x0, y0, x1, y1 = g.bounds
    for i in range(math.floor(x0 / CH), math.floor(x1 / CH) + 1):
        for j in range(math.floor(y0 / CH), math.floor(y1 / CH) + 1):
            if not ok((i, j)): continue
            q = g.intersection(box(i * CH - 1, j * CH - 1, (i + 1) * CH + 1, (j + 1) * CH + 1)) if not (i * CH <= x0 and x1 <= (i + 1) * CH and j * CH <= y0 and y1 <= (j + 1) * CH) else g
            for z in getattr(q, 'geoms', [q]):
                if z.geom_type == 'Polygon' and z.area > 4: chunks[i, j]['g'].append([kd] + [delta(list(r.coords)[:-1], i * CH, j * CH) for r in [z.exterior, *z.interiors]])
for g in piers:
    c = g.centroid; k = key(c.x, c.y)
    if ok(k):
        for z in getattr(g, 'geoms', [g]): chunks[k]['p'].append(delta(list(z.exterior.coords)[:-1], k[0] * CH, k[1] * CH))
pt = STRtree([g for g, _, _ in parts]); nb = 0
for g, ty, lv, ht, oid, nm in blds:
    if g.is_empty: continue
    if oid not in LM and lv is None and ht is None:                       # a footprint without a height takes its tallest part's, else a typical one for its size and use
        for i in pt.query(g):
            if parts[i][0].intersection(g).area > .3 * parts[i][0].area: lv = max(lv or 0, parts[i][1] or 0) or lv; ht = max(ht or 0, parts[i][2] or 0) or ht
    for z in getattr(g, 'geoms', [g]):
        if z.geom_type != 'Polygon' or z.area < 8: continue
        c = z.centroid; k = key(c.x, c.y)
        if not ok(k): continue
        z = z.simplify(.35); h = ht or (lv * (3.4 if ty != 2 else 3.9) + .6 if lv else 0)
        r = [ty, round(h * 10), delta(list(z.exterior.coords)[:-1], k[0] * CH, k[1] * CH)]; inn = [delta(list(q.coords)[:-1], k[0] * CH, k[1] * CH) for q in z.interiors if Polygon(q).area > 20]
        sb = SUB.get(oid)
        if oid in ZOO_BLD and sb and z.area > 90: nid(sb[1])
        if oid in LM: r += [inn or 0, LM[oid]]
        elif sb and sb[0] == 'edu': r += [inn or 0, 0, 'edu', nid(sb[1]), edu[edu_bldname[oid]]['st'], edu[edu_bldname[oid]]['k'] | (16 if edu[edu_bldname[oid]].get('main') == oid else 0)]
        elif sb and z.area > 90: r += [inn or 0, 0, sb[0], nid(sb[1])]
        elif inn: r.append(inn)
        chunks[k]['b'].append(r); nb += 1
A62 = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ-_'
for an, side, c, a in rows:                                             # houses: three characters each (width, depth, floors); a row breaks at gaps and chunk borders
    ux, uy = math.cos(an), math.sin(an); cur = None; ex = ey = 0
    for x, y, w, d, fl, v in a:
        k = key(x, y); fg = c | (16 if v == 2 else 32 if v == 4 else 0)
        if cur is None or abs(x - ex) > .35 or abs(y - ey) > .35 or cur[0] != k or cur[1][3] != fg:
            cur = (k, [round((x - k[0] * CH) * 10), round((y - k[1] * CH) * 10), round(an * 1000) * (1), fg, side, '']); ex, ey = x, y
            if ok(k): chunks[k]['h'].append(cur[1])
        if v == 2: wi = min(63, round((w - 3) / .5)); di = min(63, round((d - 5) / .75)); ww = 3 + wi * .5
        elif v == 4: wi = min(63, round((w - 6) / .15)); di = min(63, round((d - 5) / .25)); ww = 6 + wi * .15
        else: wi = min(63, round((w - 3) / .1)); di = min(63, round((d - 5) / .25)); ww = 3 + wi * .1
        cur[1][5] += A62[wi] + A62[di] + A62[int(fl)]; ex += ux * ww; ey += uy * ww
edu_chunks()
for x, y in trees:
    k = key(x, y)
    if ok(k): chunks[k]['t'] += [round((x - k[0] * CH) * 10), round((y - k[1] * CH) * 10)]
for x, y, v in yards:
    k = key(x, y)
    if ok(k): a = chunks[k].setdefault('y', []); n = (math.floor(y - k[1] * CH) * CH + math.floor(x - k[0] * CH)) * 16 + v; a.append(n)
for x, y, a, w, d in stilts:
    k = key(x, y)
    if ok(k): chunks[k].setdefault('q', []).extend([round((x - k[0] * CH) * 10), round((y - k[1] * CH) * 10), round(a * 1000), round(w * 10), round(d * 10)])
for c in chunks.values():
    if 'y' in c: a = sorted(c['y']); c['y'] = [a[0]] + [a[i] - a[i - 1] for i in range(1, len(a))]
for x, y, n in stops:
    k = key(x, y)
    if ok(k): chunks[k]['s'].append([round((x - k[0] * CH) * 10), round((y - k[1] * CH) * 10), nid(n)])
for x, y, kd in pois:
    k = key(x, y)
    if ok(k): chunks[k].setdefault('o', []).extend([round((x - k[0] * CH) * 10), round((y - k[1] * CH) * 10), kd])
for lst, tag in ((foot, 'f'),):
    for pts, br, tk, nm, fw in lst:
        k = key(*pts[len(pts) // 2])
        if ok(k): chunks[k]['f'].append([br | tk << 1, delta(pts, k[0] * CH, k[1] * CH)] + ([round(fw * 10)] if fw else []))
for pts, kd, br, tn, sv in rails:
    if tn: continue
    l = LineString(pts); n = max(1, math.ceil(l.length / 400)); cs = [l.interpolate(i / n, normalized=True) for i in range(n + 1)]
    for i in range(n):
        q = shapely.ops.substring(l, i / n, (i + 1) / n, normalized=True); k = key(*q.coords[len(q.coords) // 2])
        if ok(k): chunks[k]['r'].append([0 if kd == 'rail' else 1, br, 1 if sv else 0, delta(q.coords, k[0] * CH, k[1] * CH)])
tall = C.defaultdict(lambda: 30.)                                      # tallest thing per chunk: tells the renderer how far below a tile it has to look
for k, c in chunks.items():
    for b in c['b']: tall[k] = max(tall[k], b[1] / 10 + 6, 470 if len(b) > 4 and b[4] == 'landmark81' else 275 if len(b) > 4 and b[4] else 0)
    for e in c['e']:
        if e[4] & 2: tall[k] = max(tall[k], 60, 150 if 'Phú Mỹ' in names[e[7]] or 'Ba Son' in names[e[7]] else 0)
os.makedirs(OUT + '/c', exist_ok=True)
for f in os.listdir(OUT + '/c'): os.remove(OUT + '/c/' + f)
tot = 0; idx = []
for k, c in sorted(chunks.items()):
    c = {a: b for a, b in c.items() if b}; s = gzip.compress(json.dumps(c, separators=(',', ':')).encode(), 9, mtime=0); open(OUT + '/c/%d_%d.gz' % k, 'wb').write(s); tot += len(s); idx.append([*k, round(tall[k])])
log('chunks', len(idx), 'bytes', tot, 'mapped buildings', nb)

# ------------------------------------------------------------ overview: what the far zoom levels draw
ov = dict(w=[], g=[], r=[], d=[], ferry=[], lanes=[], metro=[], rail=[])
wu = unary_union([g.simplify(3) for g in waterp if g.area > 2500]).simplify(4)
def rings(g, mn): return [[delta(list(r.coords)[:-1], 0, 0) for r in [z.exterior, *[q for q in z.interiors if Polygon(q).area > mn]]] for z in getattr(g, 'geoms', [g]) if z.geom_type == 'Polygon' and z.area > mn]
def r10(v): return [[[round(q / 10) for q in r] for r in p] for p in v]
def mdelta(pts):                                                       # metres for the overview
    o = []; lx = ly = 0
    for x, y in pts: a, b = round(x), round(y); o += [a - lx, b - ly]; lx, ly = a, b
    return o
def mrings(g, mn): return [[mdelta(list(r.coords)[:-1]) for r in [z.exterior, *[q for q in z.interiors if Polygon(q).area > mn]]] for z in getattr(g, 'geoms', [g]) if z.geom_type == 'Polygon' and z.area > mn]
BX = box(X0, Y0, X1, Y1)
ov['w'] = mrings(wu.intersection(BX), 2500)
for kd in ('farm', 'wetland', 'forest', 'military', 'airfield', 'industrial', 'golf', 'grass', 'cemetery', 'park'):
    g = unary_union([g for k, g, _ in polys if (GK[k] == kd or GK[k] == 'zoo' and kd == 'park') and g.area > 6000]).intersection(BX).simplify(6)
    for z in mrings(g, 6000): ov['g'].append([GI[kd], *z])
from shapely.ops import linemerge
for c in (0, 1, 2, 3, 4):
    for br in (0, 1):
        ls = [LineString([p[1:] for p in e['pt']]) for e in edges if e['c'] == c and e['br'] == br and not e['tn']]
        if not ls: continue
        m = linemerge(ls)
        for l in getattr(m, 'geoms', [m]):
            l = l.simplify(4)
            if l.length > 20: ov['r'].append([c, br, mdelta(l.coords)])
CELL = 64; gw = math.ceil((X1 - X0) / CELL) + 1; gh = math.ceil((Y1 - Y0) / CELL) + 1; dc = np.zeros((gh, gw)); dh = np.zeros((gh, gw))
for an, side, c, a in rows:
    for x, y, w, d, fl, v in a:
        i, j = int((y - Y0) / CELL), int((x - X0) / CELL)
        if 0 <= i < gh and 0 <= j < gw: dc[i, j] += w * d; dh[i, j] += w * d * (fl * 3.4 if v != 2 else 9)
for g, ty, lv, ht, oid, nm in blds:
    c = g.centroid; i, j = int((c.y - Y0) / CELL), int((c.x - X0) / CELL)
    if 0 <= i < gh and 0 <= j < gw: dc[i, j] += g.area; dh[i, j] += g.area * (ht or (lv or (3 if ty in (0, 3, 10) else 5)) * 3.4)
mh = np.where(dc > 0, dh / np.maximum(dc, 1), 0)
ov['grid'] = [round(X0), round(Y0), CELL, gw, gh]; ov['cov'] = ''.join(A62[min(63, int(v / CELL / CELL * 80))] for v in dc.ravel()); ov['hgt'] = ''.join(A62[min(63, int(v / 3))] for v in mh.ravel())
for nm, g in sorted(dist):
    g = g.intersection(BX).simplify(12)
    if g.is_empty: continue
    big = max(getattr(g, 'geoms', [g]), key=lambda z: z.area); p = shapely.maximum_inscribed_circle(big).coords[0]
    ov['d'].append([nm, round(p[0]), round(p[1]), *[mdelta(list(z.exterior.coords)[:-1]) for z in getattr(g, 'geoms', [g]) if z.geom_type == 'Polygon' and z.area > 2e4]])
for pts, nm in ferries: ov['ferry'].append([nm, mdelta(pts)])
wb = STRtree([g.boundary for g in waterp])
def merge_named(items):
    by = C.defaultdict(list)
    for pts, nm in items: by[nm].append(LineString(pts))
    for nm, ls in by.items():
        m = linemerge(ls)
        for l in getattr(m, 'geoms', [m]): yield nm, l
for nm, l in merge_named([(p, n) for p, k, n, w in wlines if k in ('river', 'canal')]):
    l = l.intersection(BX)
    for q in getattr(l, 'geoms', [l]):
        if q.geom_type != 'LineString' or q.length < 600: continue
        n = max(2, round(q.length / 60)); pts = [q.interpolate(i / n, normalized=True) for i in range(n + 1)]; hw = []
        for p in pts: hw.append(round(min([waterp[i].boundary.distance(p) for i in wt.query(p) if waterp[i].contains(p)] or [0])))
        if sum(h > 9 for h in hw) > len(hw) * .7: ov['lanes'].append([nm, mdelta([(p.x, p.y) for p in pts]), hw])
m = linemerge([LineString(p) for p, k, b, t, s in rails if k == 'subway' and not s]); ov['metro'] = [mdelta(l.simplify(1).coords) for l in getattr(m, 'geoms', [m]) if l.length > 1500]
ov['metrotunnel'] = [mdelta(p) for p, k, b, t, s in rails if k == 'subway' and t and not s]
m = linemerge([LineString(p) for p, k, b, t, s in rails if k == 'rail' and not s]); ov['rail'] = [mdelta(l.simplify(1).coords) for l in getattr(m, 'geoms', [m]) if l.length > 500]
for g, ty, lv, ht, oid, nm in blds:
    if oid in LM: c = g.centroid; lmk.append([LM[oid], nm, round(c.x), round(c.y)])
ov['zoo'] = zoo_out(delta); ov['edu'] = edu_out(); ov['lm'] = lmk; ov['names'] = names; ov['refs'] = refs; ov['chunks'] = idx; ov['signals'] = len(clus); ov['origin'] = [LAT0, LON0, MX, MY]
ov['bounds'] = [round(X0), round(Y0), round(X1), round(Y1)]
ov['stats'] = dict(edges=len(edges), nodes=len(adj), mapped=nb, infill=total, signals=len(clus), crossings=len(cross), busRefs=len(refs), stops=len(stops), trees=len(trees), bridges=len(bedges), mainComponent=main[1])
s = json.dumps(ov, separators=(',', ':'), ensure_ascii=False); open(OUT + '/overview.gz', 'wb').write(gzip.compress(s.encode(), 9, mtime=0)); log('overview', len(s), ov['stats'])
