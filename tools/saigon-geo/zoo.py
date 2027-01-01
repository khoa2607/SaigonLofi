# Thao Cam Vien Sai Gon (Saigon Zoo and Botanical Gardens). Run by build.py with its names in scope.
# From OpenStreetMap: the perimeter, the three gates, every path and bridge, the lakes and ditches, the buildings, the statues and the outlines or points of the enclosures.
# Estimated (docs/saigon/GEODATA.md): which animal lives in the enclosures the map leaves unnamed, the outlines of those it only marks with a point, the enclosures marked 'est', all pools inside enclosures.
ZOO_ID = 32735038; zarea = {}
ZOO_BLD = {-17758150: 'zmuseum', 263505858: 'ztemple', 1265945863: 'zorchid', 1276531155: 'zhall', 77183579: 'zquan', 77183580: 'zcafe', 1265945861: 'zgiraffe'}
LM.update(ZOO_BLD)
# outline: way id, or (x, y, half length, half width, heading) cut back to the free ground between the paths. src: map = outline and animal mapped, out = outline mapped, pt = point mapped, est = estimated
ZOO_E = [            # 'sign': the animal and its place come from the zoo's own painted visitor map, fitted to thirteen known points (about 30 m), its outline is estimated
    ('monkey', 77183584, 'map', 'zgrass', None), ('flamingo', 1275969816, 'map', 'zgrass', (.62, .5)), ('butterfly', 1265945865, 'map', 'zgrass', None), ('giraffe', 1265945875, 'map', 'zsavanna', None),
    ('elephant', (985, -1849, 34, 22, .75), 'pt', 'zsand', (.34, .3)), ('crocodile', (1119, -1583, 15, 11, -1.15), 'pt', 'zsand', (.6, .55)), ('reptile', (835, -2016, 15, 12, 0), 'pt', 'zsand', None),
    ('lion', (1058, -1640, 20, 14, .9), 'sign', 'zsavanna', None), ('tiger', (1072, -1529, 19, 13, 1.1), 'sign', 'zgrass', (.3, .3)), ('bear', (1018, -1628, 15, 10, .9), 'sign', 'zmud', None), ('leopard', (874, -1944, 15, 10, .8), 'sign', 'zgrass', None),
    ('hippo', (1020, -1770, 30, 11, .66), 'sign', 'zmud', (.62, .58)), ('rhino', (1000, -1488, 26, 15, .62), 'sign', 'zmud', (.3, .3)), ('deer', (975, -1985, 32, 17, .85), 'sign', 'zgrass', None), ('zebra', (770, -1888, 24, 14, .7), 'sign', 'zsavanna', None), ('bird', (894, -1545, 18, 11, .7), 'sign', 'zgrass', (.3, .25)),
    ('antelope', 1276531157, 'out', 'zsavanna', None),
    ('capybara', (1085, -1716, 17, 9, .1), 'est', 'zgrass', (.45, .4)), ('peafowl', (959, -1804, 15, 10, .75), 'est', 'zgrass', None), ('otter', (893, -1900, 13, 9, .75), 'est', 'zgrass', (.5, .45))]
ZOO_A = {e[1] for e in ZOO_E if isinstance(e[1], int)} | {1125163239, 1276342070, 469596256}
ZOO_GATES = [('thongnhat', 743, -1707), ('nguyendu', 802, -1651), ('thinghe', 794, -2062)]
zoo_enc = []; zoo_path = []
def zoo_layout():
    Z = max(getattr(zarea[ZOO_ID], 'geoms', [zarea[ZOO_ID]]), key=lambda g: g.area); zarea['z'] = Z; polys.append((GI['zoo'], Z, 'Thảo Cầm Viên Sài Gòn')); near = Z.buffer(4); n = 0
    for w in ways:                                                     # its service ways are closed to traffic (access=permit): avenues for people, not streets
        l = LineString([p[1:] for p in w['ns']])
        if w['c'] == 6 and l.intersection(near).length > .5 * l.length: foot.append(([p[1:] for p in w['ns']], w['br'], 2, w['nm'], 7. if min(l.distance(Point(x, y)) for _, x, y in ZOO_GATES) < 4 else 5.)); w.update(zoo=1, tn=1, br=0); n += 1
    log('zoo: ways turned into avenues', n)
    for i, (pts, br, tk, nm, fw) in enumerate(foot):
        l = LineString(pts)
        if l.intersection(near).length > .6 * l.length:
            if tk != 2: foot[i] = (pts, br, 3, nm, 2.6)
            zoo_path.append(foot[i])
    solid = unary_union([b[0].buffer(2.5) for b in blds if b[0].intersects(Z)] + [g.buffer(2) for k, g, _ in polys if k in (GI['water'], GI['pool']) and g.intersects(Z)] + [LineString(p[0]).buffer(p[4] / 2 + 2.6) for p in zoo_path] + [LineString(l[0]).buffer(3) for l in wlines if LineString(l[0]).intersects(Z)])
    free = Z.buffer(-5).difference(solid)
    done = []
    for name, o, src, gk, pool in sorted(ZOO_E, key=lambda e: not isinstance(e[1], int)):
        if isinstance(o, int): g = max(getattr(zarea[o], 'geoms', [zarea[o]]), key=lambda q: q.area)
        else:
            x, y, a, b, an = o; c, s = math.cos(an), math.sin(an); f = lambda t: (abs(math.cos(t)) ** .7 * math.copysign(a, math.cos(t)), abs(math.sin(t)) ** .7 * math.copysign(b, math.sin(t)))
            full = Polygon([(x + u * c - v * s, y + u * s + v * c) for u, v in (f(i * math.tau / 28) for i in range(28))]); room = free.difference(unary_union([d.buffer(3) for d in done]))
            def cut(du, dv): q = shapely.affinity.translate(full, du, dv).intersection(room).buffer(-2.5).buffer(2.5); return max(getattr(q, 'geoms', [q]), key=lambda t: t.area)
            g = cut(0, 0)
            if src == 'sign' and g.area < .8 * full.area:                # the painted map is good to about 30 m: the nearest free ground within that
                for du, dv in sorted(((i * 4, j * 4) for i in range(-9, 10) for j in range(-9, 10)), key=lambda t: t[0] ** 2 + t[1] ** 2):
                    if du * du + dv * dv > 36 ** 2: break
                    q = cut(du, dv)
                    if q.area > g.area * 1.12: g = q
                    if g.area > .8 * full.area: break
            g = g.simplify(.25)
        g = Polygon(g.exterior); done.append(g); polys.append((GI[gk], g, ''))
        w = None
        if pool:
            r = g.minimum_rotated_rectangle; an, l, d = zoo_or(r); c = g.representative_point() if name != 'flamingo' else g.centroid; c, s, q = math.cos(an), math.sin(an), shapely.maximum_inscribed_circle(g).coords[0]
            w = Polygon([(q[0] + c * u - s * v, q[1] + s * u + c * v) for u, v in ((l / 2 * pool[0] * math.cos(t) * (1 + .12 * math.sin(3 * t)), d / 2 * pool[1] * math.sin(t) * (1 + .15 * math.cos(2 * t))) for t in (i * math.tau / 24 for i in range(24)))]).intersection(g.buffer(-2)); w = max(getattr(w, 'geoms', [w]), key=lambda q: q.area); polys.append((0, w, ''))
        zoo_enc.append((name, src, gk, g, w)); log('zoo enclosure', name, src, round(g.area), 'm2', [round(v) for v in g.centroid.coords[0]])
    r = zarea.get(1125163239)
    if r is not None: polys.append((GI['zpave'], r, ''))
    gx, gy = ZOO_GATES[0][1:]; u, v = math.cos(.752), math.sin(.752)        # paved forecourt inside the main gate
    polys.append((GI['zpave'], Polygon([(gx + u * a + v * b, gy + v * a - u * b) for a, b in ((-15, -12), (15, -12), (15, 9), (7, 20), (-7, 20), (-15, 9))]), ''))
def zoo_or(r): c = list(r.exterior.coords); a = max(range(4), key=lambda i: math.dist(c[i], c[i + 1])); l = math.dist(c[a], c[a + 1]); return math.atan2(c[a + 1][1] - c[a][1], c[a + 1][0] - c[a][0]), l, r.area / max(l, .1)
def zoo_out(delta):
    D = lambda g: delta(list(g.exterior.coords)[:-1], 0, 0)
    Z = zarea['z']; solid = [[1, D(q)] for b in blds if b[0].intersects(Z) for q in getattr(b[0], 'geoms', [b[0]])] + [[2, D(q)] for k, g, _ in polys if k in (0, GI['pool']) and g.intersects(Z) for q in getattr(g.intersection(Z.buffer(30)).simplify(.3), 'geoms', [g.intersection(Z.buffer(30)).simplify(.3)]) if q.geom_type == 'Polygon' and q.area > 8]
    return dict(solid=solid, ring=D(Z), gates=[[n, x, y] for n, x, y in ZOO_GATES], paths=[[round(w * 10), br, delta(p, 0, 0)] for p, br, tk, nm, w in zoo_path], enc=[[n, s, GI[k], D(g), D(w) if w else 0] for n, s, k, g, w in zoo_enc])
