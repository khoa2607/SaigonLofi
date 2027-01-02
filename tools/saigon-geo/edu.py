# Schools, universities and colleges (run by build.py with its names in scope).
# From OpenStreetMap: outline, name, address, buildings, storeys, gates, trees. Estimated here, and marked so in the output and in docs/saigon/GEODATA.md:
# gates OSM does not have (middle of the frontage on the addressed or nearest street), walls along the outline, flagpole, ball court, yard trees, bicycle shelters, and classroom
# blocks on the few campuses whose buildings nobody has mapped. An institution OSM knows only as a point gets its label at that point and no invented grounds.
import re as _re, unicodedata as _ud
EDU_T = ('school', 'university', 'college')
edu_raw = []; edu_pts = []; edu_gates = []; edu_bldname = {}; edu = []; edu_chunk = []; edu_log = C.Counter(); edu_extra_b = []
# kinds: 0 primary, 1 lower secondary, 2 upper secondary, 3 specialised upper secondary, 4 university or academy, 5 college (cao dang, trung cap), 6 international or private through-school, 7 continuing or special education
# what the buildings look like: 0 corridor school in cream and yellow, 1 the same in blue-green, 2 tiled two-storey school, 3 French Indochina, 4 concrete university of the 1960s to 1990s, 5 glass and white panels, 6 international school
# names and looks given by hand (photographs and school websites; see GEODATA.md): signed OSM id -> name, campus, short label, English name, kind, style
STOREYS = {140703178: 5}     # Education Publishing House, 231 Nguyen Van Cu, beside the gate of Le Hong Phong: no height in OSM; the publisher's premises are described as mostly 2 to 5 storeys (estimate)
EDU_FIX = {
 140703181: ('Trường THPT chuyên Lê Hồng Phong', '', 'Lê Hồng Phong', 'Lê Hồng Phong High School for the Gifted', 3, 3),
 140703186: ('Trường Đại học Khoa học Tự nhiên, ĐHQG-HCM', 'Cơ sở 1', 'ĐH Khoa học Tự nhiên', 'University of Science, VNU-HCM', 4, 4),
 1419105579: ('Trường Đại học Khoa học Tự nhiên, ĐHQG-HCM', 'Cơ sở 2, Khu đô thị ĐHQG', 'ĐH Khoa học Tự nhiên · CS2', 'University of Science, VNU-HCM', 4, 5),
 165420599: ('Trường Đại học Khoa học Xã hội và Nhân văn, ĐHQG-HCM', 'Cơ sở Sài Gòn', 'ĐH KHXH & Nhân văn', 'University of Social Sciences and Humanities, VNU-HCM', 4, 4),
 1419197268: ('Trường Đại học Khoa học Xã hội và Nhân văn, ĐHQG-HCM', 'Cơ sở Linh Xuân, Khu đô thị ĐHQG', 'ĐH KHXH & Nhân văn · Linh Xuân', 'University of Social Sciences and Humanities, VNU-HCM', 4, 4),
 237665212: ('Trường Đại học Bách khoa, ĐHQG-HCM', 'Cơ sở Lý Thường Kiệt', 'ĐH Bách khoa', 'Ho Chi Minh City University of Technology, VNU-HCM', 4, 4),
 1419118309: ('Trường Đại học Bách khoa, ĐHQG-HCM', 'Cơ sở Dĩ An, Khu đô thị ĐHQG', 'ĐH Bách khoa · CS2', 'Ho Chi Minh City University of Technology, VNU-HCM', 4, 5),
 1419109086: ('Trường Đại học Quốc tế, ĐHQG-HCM', '', 'ĐH Quốc tế', 'International University, VNU-HCM', 4, 5),
 1303838982: ('Trường Đại học Công nghệ Thông tin, ĐHQG-HCM', '', 'ĐH Công nghệ Thông tin', 'University of Information Technology, VNU-HCM', 4, 5),
 1024454546: ('Trường Đại học Kinh tế - Luật, ĐHQG-HCM', '', 'ĐH Kinh tế - Luật', 'University of Economics and Law, VNU-HCM', 4, 5),
 1419077157: ('Trường Đại học Khoa học Sức khỏe, ĐHQG-HCM', '', 'ĐH Khoa học Sức khỏe', 'University of Health Sciences, VNU-HCM', 4, 5),
 140703173: ('Trường Đại học Sư phạm TP.HCM', 'Cơ sở chính', 'ĐH Sư phạm', 'Ho Chi Minh City University of Education', 4, 4),
 1085954987: ('Trường Đại học Sư phạm TP.HCM', 'Cơ sở 2', 'ĐH Sư phạm · CS2', 'Ho Chi Minh City University of Education', 4, 4),
 152993734: ('Trường Đại học Sài Gòn', 'Cơ sở chính', 'ĐH Sài Gòn', 'Saigon University', 4, 4),
 1059566394: ('Trường Đại học Sài Gòn', 'Cơ sở 1', 'ĐH Sài Gòn · CS1', 'Saigon University', 4, 4),
 193085693: ('Trường Đại học Sài Gòn', 'Cơ sở 2', 'ĐH Sài Gòn · CS2', 'Saigon University', 4, 4),
 1059566397: ('Trường Đại học Sài Gòn', 'Cơ sở 3', 'ĐH Sài Gòn · CS3', 'Saigon University', 4, 3),
 263170654: ('Đại học Kinh tế TP.HCM (UEH)', 'Cơ sở A', 'UEH · Cơ sở A', 'University of Economics Ho Chi Minh City', 4, 5),
 418922109: ('Đại học Kinh tế TP.HCM (UEH)', 'Cơ sở B', 'UEH · Cơ sở B', 'University of Economics Ho Chi Minh City', 4, 5),
 1169320998: ('Đại học Kinh tế TP.HCM (UEH)', 'Cơ sở C', 'UEH · Cơ sở C', 'University of Economics Ho Chi Minh City', 4, 5),
 1169321000: ('Đại học Kinh tế TP.HCM (UEH)', 'Cơ sở D', 'UEH · Cơ sở D', 'University of Economics Ho Chi Minh City', 4, 5),
 1169321002: ('Đại học Kinh tế TP.HCM (UEH)', 'Cơ sở H', 'UEH · Cơ sở H', 'University of Economics Ho Chi Minh City', 4, 5),
 1098298110: ('Đại học Kinh tế TP.HCM (UEH)', 'Cơ sở N, Nguyễn Văn Linh', 'UEH · Cơ sở N', 'University of Economics Ho Chi Minh City', 4, 5),
 186545014: ('Trường Đại học Kiến trúc TP.HCM', 'Cơ sở chính', 'ĐH Kiến trúc', 'University of Architecture Ho Chi Minh City', 4, 4),
 189067584: ('Đại học Y Dược TP.HCM', 'Cơ sở chính', 'ĐH Y Dược', 'University of Medicine and Pharmacy', 4, 4),
 165420602: ('Đại học Y Dược TP.HCM', 'Trường Dược', 'ĐH Y Dược · Trường Dược', 'University of Medicine and Pharmacy, School of Pharmacy', 4, 4),
 218273808: ('Trường Đại học Công nghệ Kỹ thuật TP.HCM', '', 'ĐH Công nghệ Kỹ thuật', 'HCMC University of Technology and Engineering (formerly Technology and Education)', 4, 4),
 1212036325: ('Trường Đại học Nông Lâm TP.HCM', '', 'ĐH Nông Lâm', 'Nong Lam University', 4, 4),
 290134801: ('Trường Đại học Tôn Đức Thắng', '', 'ĐH Tôn Đức Thắng', 'Ton Duc Thang University', 4, 5),
 227520498: ('Đại học RMIT Việt Nam', '', 'ĐH RMIT', 'RMIT University Vietnam', 4, 5),
 226185751: ('Trường Đại học Giao thông Vận tải TP.HCM', 'Cơ sở chính', 'ĐH Giao thông Vận tải', 'HCMC University of Transport', 4, 4),
 326052098: ('Trường Đại học Công nghiệp TP.HCM', '', 'ĐH Công nghiệp', 'Industrial University of Ho Chi Minh City', 4, 4),
 39622432: ('Trường Đại học Mỹ thuật TP.HCM', '', 'ĐH Mỹ thuật', 'Ho Chi Minh City University of Fine Arts', 4, 3),
 1153751307: ('Trường Đại học Mở TP.HCM', 'Cơ sở Võ Văn Tần', 'ĐH Mở', 'Ho Chi Minh City Open University', 4, 5),
 186274986: ('Trường Cao đẳng Kỹ thuật Cao Thắng', '', 'CĐ Kỹ thuật Cao Thắng', 'Cao Thang Technical College', 5, 3),
 377308554: ('Trường Cao đẳng Lý Tự Trọng', '', 'CĐ Lý Tự Trọng', 'Ly Tu Trong College', 5, 4),
 198123915: ('Đại Chủng viện Thánh Giuse Sài Gòn', '', 'Đại Chủng viện Thánh Giuse', 'Saint Joseph Major Seminary', 5, 3),
 290222665: ('Nhạc viện TP.HCM', '', 'Nhạc viện', 'Conservatory of Ho Chi Minh City', 4, 5),
 1444550269: ('Trường Phổ thông Năng khiếu, ĐHQG-HCM', 'Cơ sở 1', 'PT Năng khiếu', 'VNU-HCM High School for the Gifted', 3, 0),
 290482089: ('Trường Phổ thông Năng khiếu, ĐHQG-HCM', 'Cơ sở 2', 'PT Năng khiếu · CS2', 'VNU-HCM High School for the Gifted', 3, 5),
 186545015: ('Trường THPT Marie Curie', '', 'Marie Curie', 'Marie Curie High School', 2, 3),
 469843391: ('Trường THPT Lê Quý Đôn', '', 'Lê Quý Đôn', 'Lê Quý Đôn High School', 2, 3),
 189165793: ('Trường THPT Nguyễn Thị Minh Khai', '', 'Nguyễn Thị Minh Khai', 'Nguyễn Thị Minh Khai High School', 2, 3),
 801710776: ('Trường THCS và THPT Trần Đại Nghĩa', '', 'Trần Đại Nghĩa', 'Trần Đại Nghĩa School', 2, 3),
 505295904: ('Trường THPT chuyên Trần Đại Nghĩa', '', 'Chuyên Trần Đại Nghĩa', 'Trần Đại Nghĩa High School for the Gifted', 3, 5),
 198123907: ('Trường THPT Trưng Vương', '', 'Trưng Vương', 'Trưng Vương High School', 2, 3),
 1453252514: ('Trường THPT Hùng Vương', '', 'Hùng Vương', 'Hùng Vương High School', 2, 0),
}
_SKIP = _re.compile(r'ngoại ngữ|anh ngữ|nhật ngữ|tiếng (anh|nhật)|anh văn|\bvus\b|\bila\b|arena|kidzone|xuất khẩu|du học|tin học trường|lớp học|mầm non|mẫu giáo|mẩu giáo|early years|montessori|petite école - m|nghệ thuật biểu diễn|bồi dưỡng|huấn luyện bay|học tập cộng đồng|hướng nghiệp|dạy trẻ|quản trị nhà hàng|khoa y tế|nhà văn hóa|tòa nhà|viện nghiên cứu|ký túc xá|shtp training|skillking|bdvh|sports center|nghiệp vụ nhà hàng|hoa ngữ', _re.I)
def _nm(s): return _re.sub(r'\s+', ' ', _ud.normalize('NFC', (s or '').replace('Ð', 'Đ').replace('–', '-'))).strip()
def _low(s): s = _nm(s).lower(); return s
def edu_kind(n, am):
    l = _low(n)
    if _re.search(r'quốc tế|international|song ngữ|vin ?school|american|australia|british|\bbis\b|bvis|canad|sedbergh|nhật bản|hàn quốc|đài loan|schulgel|pathway acad|petite|renaissance|north america|đinh thiện lý|abc ', l) and not _re.search(r'đại học|cao đẳng|học viện|^đh|trung học phổ thông (?!.*quốc tế)', l): return 6
    if _re.search(r'đại học|^đh |trường đh|học viện|universit|nhạc viện|phân viện', l) and not _re.search(r'cao đẳng|dự bị', l): return 4
    if _re.search(r'cao đẳng|trung cấp|\bcđ\b|college|chủng viện|dạy nghề|dự bị đại học|cán bộ|chính sách công|trường đoàn', l): return 5
    if _re.search(r'giáo dục (thường xuyên|nghề|quốc phòng)|chuyên biệt|khuyết tật|đặc biệt|chuyên biệt|hy vọng|chính trị|gdtx', l): return 7
    if _re.search(r'chuyên|năng khiếu', l): return 3
    if _re.search(r'trung học phổ thông|thpt|phổ thông|ptth|trung học thực hành|cấp (2-)?3|ngô thời nhiệm|bc nam sài gòn', l): return 2
    if _re.search(r'trung học cơ sở|thcs|cấp 2|châu văn liêm', l): return 1
    if _re.search(r'tiểu học|cấp 1|bạch đằng', l): return 0
    return {'university': 4, 'college': 5}.get(am, 1)
def edu_tidy(n):
    n = _nm(n)
    for a, b in ((r'trung học cơ sở ?(&|và|-|,) ?trung học phổ thông', 'THCS và THPT'), (r'tiểu học ?, ?trung học cơ sở ?, ?(và )?trung học phổ thông', 'TH, THCS và THPT'), (r'trung học phổ thông', 'THPT'), (r'trung học cơ sở', 'THCS'), (r'tiểu học', 'Tiểu học'), (r'thành phố hồ chí minh', 'TP.HCM'), (r'đại học quốc gia', 'ĐHQG'), (r'trường (?=[a-zđ])', 'Trường '), (r'giáo dục nghề nghiệp ?- ?giáo dục thường xuyên', 'GDNN-GDTX'), (r'giáo dục thường xuyên', 'GDTX')): n = _re.sub(a, b, n, flags=_re.I)
    n = _re.sub(r'\)\)+$', ')', n); return n[:1].upper() + n[1:]
def edu_split(n):                                                      # "... (co so 2)" -> name, campus
    m = _re.search(r'\s*[-–(,]\s*((?:cơ sở|cs|khu|phân hiệu|bộ môn)\b[^)]*)\)?$', n, _re.I)
    return (n[:m.start()].strip(), m.group(1)[:1].upper() + m.group(1)[1:]) if m and m.start() > 8 else (n, '')
def edu_short(n, k, cam):
    s = _re.sub(r'^(Trường|Phân hiệu Trường|Phân hiệu)\s+(?=\S)', '', n); s = _re.sub(r'\s*(TP\.HCM|tại TP\.HCM|, ĐHQG.*)$', '', s)
    for a, b in (('Đại học', 'ĐH'), ('Cao đẳng', 'CĐ'), ('Trung cấp', 'TC'), ('Tiểu học', 'TH'), ('Trung tâm', 'TT')): s = s.replace(a, b)
    m = _re.search(r'(?:cơ sở|cs)\s*([\w]{1,3})$', cam, _re.I); return s + (' · CS' + m.group(1) if m else '')
def edu_en(n, k):
    b = _re.sub(r'^(Trường\s+)?(TH, THCS và THPT|THCS và THPT|Tiểu học|THCS|THPT|Trung học thực hành|Quốc tế)\s+', '', n)
    return b + {0: ' Primary School', 1: ' Secondary School', 2: ' High School', 3: ' High School'}[k] if k < 4 and b != n else n
def _key(n): l = _low(edu_tidy(n)); l = _re.sub(r'trường|thpt|thcs|tiểu học|đại học|\bđh\b|cao đẳng|tp\.hcm|đhqg.*|tại|cơ sở.*|cs\d?.*|khoa học|&|và|\W', ' ', l); return _re.sub(r'\s+', '', l)
def edu_area(t, g, oid):
    if g is None or g.is_empty: return
    edu_raw.append((oid, {k: v for k, v in dict(t).items()}, g))
def edu_node(t, x, y, oid): edu_pts.append((oid, dict(t), Point(x, y)))
def edu_layout():
    """inventory: one record per institution and campus, no doubles; the buildings on a campus become school buildings"""
    R = []; tree = STRtree([b[0] for b in blds]); byid = {b[4]: i for i, b in enumerate(blds)}
    zone = zarea.get(ZOO_ID)
    for oid, t, g in sorted(edu_raw, key=lambda r: -r[2].area):
        n = _nm(t.get('name'))
        if n and _SKIP.search(n): edu_log['skipped area'] += 1; continue
        c = g.representative_point()
        for r in R:                                                    # a second outline of the same school inside or beside the first
            if r['g'].intersection(g).area > .6 * g.area and (not n or not r['name'] or _key(n) == _key(r['name']) or oid in byid): edu_log['double area'] += 1; r['tags'].setdefault('addr:street', t.get('addr:street')) if t.get('addr:street') else 0; break
        else: R.append(dict(oid=oid, tags=dict(t), g=g, name=n, src='outline' if oid not in byid else 'building', am=t.get('amenity')))
    rt = STRtree([r['g'] for r in R]); pts = []
    for oid, t, p in edu_pts:
        n = _nm(t.get('name'))
        if n and _SKIP.search(n): edu_log['skipped point'] += 1; continue
        if not n: edu_log['unnamed point'] += 1; continue
        hit = None
        for i in rt.query(p.buffer(260)):
            r = R[i]; d = r['g'].distance(p)
            if d < 14 or _key(r['name']) and _key(r['name']) == _key(n): hit = r; break
        if hit:
            edu_log['point joined'] += 1
            if not hit['name']: hit['name'] = n
            for k in ('addr:housenumber', 'addr:street', 'website'):
                if t.get(k) and not hit['tags'].get(k): hit['tags'][k] = t[k]
            continue
        if any(_key(q['name']) == _key(n) and q['g'].distance(p) < 300 for q in pts): edu_log['double point'] += 1; continue
        b = [i for i in tree.query(p, predicate='within') if 150 < blds[i][0].area < 9000 and blds[i][4] not in LM and blds[i][1] not in (6, 8) and blds[i][4] not in SUB]
        pts.append(dict(oid='n%d' % oid, tags=t, g=blds[b[0]][0] if b else p, name=n, src='building of a point' if b else 'point', am=t.get('amenity'), bi=b[0] if b else None))
    R += pts
    for r in R:
        fx = EDU_FIX.get(r['oid']); nm = edu_tidy(r['name']) if r['name'] else ''
        if fx: r.update(name=fx[0], campus=fx[1], short=fx[2], en=fx[3], k=fx[4], st=fx[5])
        else:
            r['k'] = edu_kind(nm, r['am']); a, cam = edu_split(nm); r.update(name=a, campus=cam, short=edu_short(a, r['k'], cam) if a else '', en=edu_en(a, r['k']))
            h = abs(hash_(str(r['oid']))) % 100; A = r['g'].area
            r['st'] = 6 if r['k'] == 6 else (4 if h < 60 else 5) if r['k'] in (4, 5) else (0 if h < 46 else 1 if h < 76 else 2) if r['k'] in (0, 1) else (0 if h < 60 else 1 if h < 84 else 2)
        if not r['name']: edu_log['unnamed campus'] += 1
        r['alone'] = r['src'] == 'point'
    seen = C.defaultdict(list)                                         # universities: every further outline of the same name without a campus label says which street it is on
    for r in R: seen[r['name'], r['campus']].append(r)
    for (n, cam), l in seen.items():
        if n and len(l) > 1: [r.__setitem__('campus', (cam + ', ' if cam else '') + 'đường ' + _re.sub(r'^Đường ', '', _nm(r['tags'].get('addr:street')))) for r in l if r['tags'].get('addr:street')]
    # buildings: everything on a campus that is not something else becomes a school building in the campus' look
    for q, r in enumerate(R):
        r['b'] = []; r['i'] = q
        if r['alone'] or zone is not None and r['g'].intersects(zone): continue
        for i in ([r['bi']] if r.get('bi') is not None else [byid[r['oid']]] if r['oid'] in byid else tree.query(r['g'])):
            i = int(i); b = blds[i]
            if b[4] in LM and b[4] != -16007682 or b[0].intersection(r['g']).area < .6 * b[0].area or b[4] in edu_bldname: continue
            if b[1] in (1, 6, 8, 9, 10, 11) and r['src'] == 'outline' and not (b[1] == 10): continue          # dormitories, chapels and hospitals keep their own look
            if b[4] in SUB and SUB[b[4]][0] not in ('school', '', 'mall'): continue
            r['b'].append(b[4]); edu_bldname[b[4]] = q
            if b[1] == 10: continue
            g, ty, lv, ht, oid, nm = b; h = abs(hash_('%s' % oid)) % 100 / 100; a = g.area
            if lv is None and ht is None: lv = 1 if a < 130 else (2 if h < .3 else 3 if h < .8 else 4) if r['k'] in (0, 1, 7) else (3 if h < .45 else 4) if r['k'] in (2, 3) else (3 + int(h * 3)) if r['k'] == 6 else (3 + int(h * 4) if a > 300 else 2)
            if r['st'] == 2 and b[2] is None and b[3] is None: lv = min(lv, 2)
            blds[i] = (g, 5, lv, ht, oid, nm)
            if oid not in LM: SUB[oid] = ('edu', r['name'] or nm)
    area = {b[4]: b[0].area for b in blds}
    for r in R:
        if r['b']: r['main'] = max(r['b'], key=lambda o: area[o])
    edu.extend(R); edu_log['institutions'] = len(R); log('education', dict(edu_log), 'kinds', sorted(C.Counter(r['k'] for r in R).items()), 'from', C.Counter(r['src'] for r in R).most_common())
def hash_(s):
    h = 2166136261
    for c in s.encode(): h = (h ^ c) * 16777619 & 0xffffffff
    return (h ^ h >> 15) & 0x7fffffff
LM[-16007682] = 'lehongphong'
GREEN_MIN = 30000
nopave = []
def edu_front(dr):
    """before the filler houses are placed: none of them between a campus and the street it opens on"""
    rd = [e for e in edges if not e['tn'] and not e['br'] and 0 < e['c'] < 7 and not e.get('zoo')]; lines = [LineString([p[1:] for p in e['pt']]) for e in rd]; rt = STRtree(lines); n = 0
    for r in edu:
        g = r['g']
        if r['alone'] or not g.area: continue
        street = _low(_re.sub(r'^(Đường|đường)\s+', '', _nm(r['tags'].get('addr:street')))).split(',')[0]; near = [int(i) for i in rt.query(g.buffer(30)) if lines[int(i)].distance(g) < 30]
        if not near: continue
        nm_ = lambda i: _low(_re.sub(r'^Đường\s+', '', _nm(rd[i]['nm']))); named = [i for i in near if street and (nm_(i) == street or len(street) > 5 and street in nm_(i))]; use = named or near; kerb = lambda i, p: lines[i].distance(p) - rd[i]['w'] / 2; m = min(kerb(i, g) for i in use); e = g.exterior if g.geom_type == 'Polygon' else max(g.geoms, key=lambda z: z.area).exterior
        for q in range(int(e.length / 1.5)):
            p = e.interpolate(q * 1.5); i = min(use, key=lambda i: kerb(i, p)); d = kerb(i, p)
            if d > m + 4 or d < 1: continue
            a = lines[i].interpolate(lines[i].project(p)); dr.line([(p.x - RX, p.y - RY), (a.x - RX, a.y - RY)], fill=1, width=3); n += 1
    log('school frontages kept clear (m)', round(n * 1.5))
def edu_ground():
    """after the houses are placed (so that nothing in the city around moves): gates, walls, yards and planting"""
    rd = [e for e in edges if not e['tn'] and not e.get('zoo')]; lines = [LineString([p[1:] for p in e['pt']]) for e in rd]; rt = STRtree(lines); gt = STRtree([p for p, _ in edu_gates]) if edu_gates else None
    bt3 = STRtree([b[0] for b in blds]); pt3 = STRtree([g for k, g, _ in polys]); treesT = STRtree([Point(a) for a in trees]); ft = STRtree([LineString(f[0]) for f in foot]); wallsdone = []; newpoly = []
    onmap = box(X0, Y0, X1, Y1)
    for r in edu:
        g = r['g']; A = g.area; r['A'] = round(A); c = g.representative_point() if A else g; r['gate'] = None; street = _low(_re.sub(r'^(Đường|đường)\s+', '', _nm(r['tags'].get('addr:street')))).split(',')[0]
        near = [int(i) for i in rt.query(g.buffer(60)) if lines[int(i)].distance(g) < 60]
        def dstreet(e): return _low(_re.sub(r'^Đường\s+', '', _nm(e['nm'])))
        named = [i for i in near if street and (dstreet(rd[i]) == street or street in dstreet(rd[i]) and len(street) > 5) and rd[i]['c'] < 9]
        r['stmatch'] = bool(named)
        if r['alone']:
            if not r['tags'].get('addr:street') and near: r['near'] = _nm(rd[min((i for i in near if rd[i]['nm']), key=lambda i: lines[i].distance(g), default=near[0])]['nm'])
            continue
        cw_ = C.defaultdict(list)                                       # one street is many short lines: joined before they are widened, or the boundary would have notches at the joints
        for i in near:
            if rd[i]['c'] < 6 and not rd[i]['br'] and lines[i].distance(g) < 25 and not lines[i].intersection(g).length > 60: cw_[rd[i]['w'] / 2 + SIDE[rd[i]['c']] * .8].append(lines[i])
        cut = [shapely.line_merge(unary_union(v)).buffer(h_, cap_style='flat') for h_, v in cw_.items()]
        in_ = g.difference(unary_union(cut)) if cut else g
        if in_.is_empty: continue
        in_ = max(getattr(in_, 'geoms', [in_]), key=lambda z: z.area); in_ = Polygon(in_.exterior).simplify(.4)
        if in_.geom_type != 'Polygon' or in_.area < 60: continue
        bs = [blds[i][0] for i in bt3.query(in_)]; B = unary_union([b.buffer(.4) for b in bs]) if bs else Polygon()
        ring = in_.exterior; L = ring.length; whole = r['src'] != 'outline'
        # ---- the gate: mapped, else the middle of the open frontage on its street
        cand = [(edu_gates[i][0], edu_gates[i][1]) for i in gt.query(in_.buffer(7)) if in_.boundary.distance(edu_gates[i][0]) < 7] if gt is not None else []
        def road(p, l=near): return min(((lines[i].distance(p) - rd[i]['w'] / 2 + (0 if rd[i]['c'] < 6 else 5), i) for i in l if not rd[i]['br'] and rd[i]['c'] != 0), default=(99, -1))
        best = None
        if cand:
            p, kd = min(cand, key=lambda q: (road(q[0], named or near)[0] + (0 if q[1] == 'gate' else 3))); best = (ring.interpolate(ring.project(p)), 1)
        else:
            n = max(8, int(L / 3)); sc = []
            for i in range(n):
                p = ring.interpolate((i + .5) / n, normalized=True); d, e = road(p, named or near); sc.append((d + (0 if whole or B.distance(p) > 4 else 7), i, p, e))
            m = min(s[0] for s in sc)
            if m < 45:
                ok_ = [s[0] < m + 3.5 for s in sc]; run = []; cur = []                 # longest stretch along the street
                for j in range(2 * n):
                    if ok_[j % n]: cur.append(j % n)
                    else: run.append(cur); cur = []
                run.append(cur); q = max(run, key=lambda u: len(set(u))); best = (sc[q[len(q) // 2]][2], 0)
        pinch = None
        if best:
            p, ok_ = best; d, e = road(p, named or near); s = ring.project(p); a, b = ring.interpolate((s - 1.5) % L), ring.interpolate((s + 1.5) % L); tx, ty = b.x - a.x, b.y - a.y; l = math.hypot(tx, ty) or 1; nx, ny = ty / l, -tx / l
            if in_.contains(Point(p.x + nx * 1.2, p.y + ny * 1.2)): nx, ny = -nx, -ny
            kb = d - (0 if e < 0 or rd[e]['c'] < 6 else 5)
            if e >= 0: z_ = lines[e].project(p); u_, v_ = lines[e].interpolate(max(0, z_ - 2)), lines[e].interpolate(z_ + 2); along = abs((v_.x - u_.x) * tx + (v_.y - u_.y) * ty) / l / (math.dist((u_.x, u_.y), (v_.x, v_.y)) or 1)      # a lane that runs in through the gate is its drive, not its street
            if e >= 0 and kb < .4 and along > .6: p = Point(p.x - nx * min(4, .4 - kb), p.y - ny * min(4, .4 - kb))      # an outline drawn over its alley: the gate steps back to the edge
            w = 4.2 if whole or A < 900 else 5.6 if A < 4000 else 7.2 if A < 30000 else 10
            q = lines[e].interpolate(lines[e].project(p)) if e >= 0 else Point(p.x + nx * 5, p.y + ny * 5)
            r['gate'] = (p.x, p.y, math.atan2(ny, nx), w, ok_, rd[e]['i'] if e >= 0 else -1, q.x, q.y); pinch = p.buffer(w / 2 + (.9 if not whole else 0))
            if not r['tags'].get('addr:street') and e >= 0: r['near'] = _nm(rd[e]['nm']) or next((_nm(rd[i]['nm']) for i in sorted(near, key=lambda i: lines[i].distance(p)) if rd[i]['nm']), '')
        k = key(c.x, c.y); it = []; r['items'] = it
        if whole: continue
        # ---- blocks for a campus whose buildings nobody has mapped
        big = [b for b in bs if b.area > 90 and b.intersection(in_).area > .5 * b.area]
        if not big and 500 < A < 60000 and best:
            an, l1, w1 = oriented(in_); gx, gy = r['gate'][:2]; cx, cy = in_.centroid.x, in_.centroid.y; D = 9.6; made = []
            for sh in (3.2, 5):
                room = in_.buffer(-sh); made = []
                if room.is_empty: continue
                mr = in_.minimum_rotated_rectangle.centroid; u, v = (math.cos(an), math.sin(an)), (-math.sin(an), math.cos(an)); S4 = [(u, v, l1, w1), ((-u[0], -u[1]), v, l1, w1), (v, u, w1, l1), ((-v[0], -v[1]), u, w1, l1)]
                S4.sort(key=lambda q: (gx - mr.x) * q[0][0] + (gy - mr.y) * q[0][1])         # the side across from the gate first
                for q, (o, t, lo, lt) in enumerate(S4[:3 if A > 1600 else 2 if A > 900 else 1]):
                    if sum(z.area for z in made) > .34 * A: break
                    for f in (.94, .8, .64, .48, .34):
                        done = 0
                        for back in (0, 3, 7, 12):
                            x, y = mr.x + o[0] * (lo / 2 - sh - D / 2 - back), mr.y + o[1] * (lo / 2 - sh - D / 2 - back); z = rectat(x, y, math.atan2(t[1], t[0]), min(64, lt * f - 2 * sh), D)
                            if z.area > 110 and z.within(room) and not any(z.distance(m) < 3 for m in made) and z.distance(Point(gx, gy)) > 9: made.append(z); done = 1; break
                        if done: break
                if made: break
            for j, z in enumerate(made):
                o2 = 3 * 10 ** 12 + r['i'] * 10 + j; lv = (2 if A < 1500 else 3) if r['k'] in (0, 1, 7) else 4; SUB[o2] = ('edu', r['name']); edu_bldname[o2] = r['i']; r['b'].append(o2); blds.append((z, 5, lv, None, o2, r['name'])); edu_log['estimated block'] += 1
            if made: r['made'] = 1; bs += made; B = unary_union([b.buffer(.4) for b in bs])
        # ---- walls
        own = in_.buffer(-.35); own = max(getattr(own, 'geoms', [own]), key=lambda z: z.area, default=None) if not own.is_empty else None
        if own is not None and own.geom_type == 'Polygon' and not (r['k'] == 4 and A > 200000):
            line = own.exterior; block = [B.buffer(.3)] + [lines[i].buffer(rd[i]['w'] / 2 + (1 if rd[i]['c'] < 6 else .3)) for i in near if not rd[i]['br'] and lines[i].distance(in_) < 1]
            if pinch is not None: block.append(pinch)
            block += [w.buffer(.9) for w in wallsdone[-400:] if w.distance(own) < 1]
            for l in waterp_near(own): block.append(l)
            line = line.difference(unary_union(block))
            for z in getattr(line, 'geoms', [line]):
                if z.geom_type != 'LineString' or z.length < 1.6: continue
                z = z.simplify(.25); wallsdone.append(z); m = max(1, math.ceil(z.length / 26))
                for j in range(m): it.append((0, shapely.ops.substring(z, j / m, (j + 1) / m, normalized=True)))
        # ---- the yard
        sport = [polys[i][1] for i in pt3.query(in_) if GK[polys[i][0]] in ('pitch', 'pool', 'water') and polys[i][1].area < .8 * A]; roads = [lines[i].buffer(rd[i]['w'] / 2 + .6) for i in near if lines[i].intersects(in_)]
        free = in_.buffer(-.8).difference(unary_union([b.buffer(1.6) for b in bs] + sport + roads)) if True else None; free = max(getattr(free, 'geoms', [free]), key=lambda z: z.area) if not free.is_empty else None; taken = []
        own_trees = [int(i) for i in treesT.query(in_, predicate='contains')]; r['ntree'] = len(own_trees)
        if free is not None and free.geom_type == 'Polygon' and free.area > 50:
            mic = shapely.maximum_inscribed_circle(free); yx, yy = mic.coords[0]; rad = mic.length; an = oriented(in_)[0]
            r['yard'] = (yx, yy, rad)
            if rad > 4 and r['k'] != 5 and best:                         # flagpole: on the far side of the yard, seen from the gate
                gx, gy = r['gate'][:2]; d = math.hypot(yx - gx, yy - gy) or 1; fx, fy = yx + (yx - gx) / d * rad * .55, yy + (yy - gy) / d * rad * .55; it.append((2, fx, fy, math.atan2(gy - yy, gx - yx))); taken.append(Point(fx, fy).buffer(2.4)); r['flag'] = (fx, fy)
            if not sport and r['k'] < 8 and r['k'] not in (4,) and A < 60000:
                for cl_, cw in ((28, 15), (22, 12), (15, 8), (13.4, 6.1)):
                    done = 0
                    for a_ in (an, an + math.pi / 2):
                        for dx, dy in ((0, 0), (4, 0), (-4, 0), (0, 4), (0, -4)):
                            z = rectat(yx + dx, yy + dy, a_, cl_ + 2, cw + 2)
                            if z.within(free) and not any(z.intersects(t) for t in taken): it.append((3, yx + dx, yy + dy, a_, cl_, cw, 0 if cl_ > 20 else 1)); taken.append(z); done = 1; break
                        if done: break
                    if done: break
            # trees along the walls and round the yard, if the map has none here
            if len(own_trees) < max(3, A / 900):
                inner = free.buffer(-1.5); T_ = []; col = unary_union(taken) if taken else Polygon(); rg = [inner.exterior] if not inner.is_empty and inner.geom_type == 'Polygon' else [q.exterior for q in getattr(inner, 'geoms', [])]
                for e in rg:
                    st_ = 8.5 if A < 20000 else 11; nT = int(e.length / st_)
                    for j in range(nT):
                        q = e.interpolate((j + .5) * st_)
                        if pinch is not None and q.distance(pinch) < 4 or col.distance(q) < 1.2 or hash_('%d.%d' % (r['i'], j)) % 100 < (22 if r['k'] < 4 else 34): continue
                        if any(q.distance(trees_pt(i)) < 6 for i in own_trees): continue
                        T_.append(q)
                if A > GREEN_MIN:                                     # wide campuses: groves on what is open, no street trees on lawns already planted by the map
                    x0, y0, x1, y1 = free.bounds
                    for j in range(int(free.area / 260)):
                        h = hash_('%d g %d' % (r['i'], j)); q = Point(x0 + (h & 4095) / 4095 * (x1 - x0), y0 + (h >> 12 & 4095) / 4095 * (y1 - y0))
                        if inner.contains(q) and col.distance(q) > 2 and all(q.distance(o) > 6 for o in T_[-60:]): T_.append(q)
                for q in T_[:900]: it.append((4, q.x, q.y, (hash_('%.0f %.0f' % (q.x, q.y)) % 10)))
                edu_log['estimated trees'] += min(900, len(T_))
            if A > GREEN_MIN:                                           # lawns between the buildings of a large campus
                lw = free.buffer(-3.4).buffer(-2).buffer(2); paths = unary_union([LineString(foot[i][0]).buffer(1.6) for i in ft.query(in_)]) if len(ft.query(in_)) else Polygon(); lw = lw.difference(paths).buffer(-.5)
                for z in getattr(lw, 'geoms', [lw]):
                    if z.geom_type == 'Polygon' and z.area > 120: newpoly.append((GI['grass'], z, '')); edu_log['lawns'] += 1
            # a roofed bicycle stand against the wall near the gate
            if best and r['k'] < 4 and A > 1400:
                e = own.exterior if own is not None else in_.exterior; s0 = e.project(Point(*r['gate'][:2]))
                for off in (14, -14, 22, -22, 32, -32, 45, -45):
                    a, b = e.interpolate((s0 + off - 5) % e.length), e.interpolate((s0 + off + 5) % e.length); l = math.dist((a.x, a.y), (b.x, b.y))
                    if l < 9.7: continue
                    a_ = math.atan2(b.y - a.y, b.x - a.x); mx, my = (a.x + b.x) / 2, (a.y + b.y) / 2; sg = 1 if in_.contains(Point(mx - math.sin(a_) * 2, my + math.cos(a_) * 2)) else -1; z = rectat(mx - math.sin(a_) * 1.9 * sg, my + math.cos(a_) * 1.9 * sg, a_, 10, 2.8)
                    if not z.within(in_) or any(z.intersects(b_) for b_ in bs) or any(z.intersects(t) for t in taken): continue
                    it.append((5, z.centroid.x, z.centroid.y, a_ + (0 if sg > 0 else math.pi), 10)); it[:] = [q for q in it if q[0] != 4 or z.distance(Point(q[1], q[2])) > 2]; break
        if r['gate']:                                                    # and how much room there is round it, for the people who come and go: pavement, left, right, inwards
            gx, gy, ga, w, ok_ = r['gate'][:5]; cx_, sx_ = math.cos(ga), math.sin(ga); D, e = road(Point(gx, gy), named or near); D = max(0, D - (0 if e < 0 or rd[e]['c'] < 6 else 5)); lp = max(.8, min(1.7, D * .5)); bb = shapely.prepared.prep(unary_union([blds[i][0].buffer(.5) for i in bt3.query(Point(gx, gy).buffer(46))] + [b.buffer(.5) for b in bs])); rr = [(lines[i], rd[i]['w'] / 2 - .2) for i in near if rd[i]['c'] < 6 and not rd[i]['br'] and lines[i].distance(Point(gx, gy)) < 50]
            def free_(x, y, out):
                q = Point(x, y); v = occ[int(y - RY), int(x - RX)] if 0 <= int(y - RY) < occ.shape[0] and 0 <= int(x - RX) < occ.shape[1] else 1
                return v != 3 and not bb.contains(q) and (not in_.buffer(-.3).contains(q) and all(l.distance(q) > h for l, h in rr) if out else in_.contains(q))
            def reach(f, n, out):
                m = 0
                for i in range(1, n):
                    if not free_(*f(i), out): break
                    m = i
                return m
            sd = [reach(lambda i: (gx + cx_ * lp + sx_ * g * i, gy + sx_ * lp - cx_ * g * i), 40, 1) for g in (1, -1)]; inn = reach(lambda i: (gx - cx_ * (i + .6), gy - sx_ * (i + .6)), 26, 0); r['room'] = (round(min(D, 9) * 10), sd[0], sd[1], inn)
            if r['room'][1] + r['room'][2] == 0 and r['room'][0] > 15: x, y = gx + cx_ * lp + sx_ * 1, gy + sx_ * lp - cx_; q = Point(x, y); nopave.append((r['oid'], r['name'][:40], int(occ[int(y - RY), int(x - RX)]), bb.contains(q), in_.contains(q), [round(l.distance(q) - h, 1) for l, h in rr if l.distance(q) <= h]))
            it.append((1, gx - cx_ * .35, gy - sx_ * .35, ga, w, r['st'], r['k'], r['name'] or 'Trường học', r['oid'] == 140703181, r['gate'][5], r['room'], round(min(99, math.sqrt(A) / 4)), [round(v, 1) for v in r['yard']] if r.get('yard') else None))
    polys.extend(newpoly); polys.sort(key=lambda p: (ORDER[GK[p[0]]], -p[1].area))
    log('campuses laid out', dict(edu_log)); log('gates without pavement', len(nopave), nopave[:12])
def trees_pt(i): return Point(trees[i])
def waterp_near(g): return [waterp[i] for i in wt.query(g) if waterp[i].intersects(g)]
def edu_chunks():
    for r in edu:
        for q in r.get('items', ()):
            if q[0] == 0:
                m = q[1].interpolate(.5, normalized=True); k = key(m.x, m.y)
                if ok(k): chunks[k].setdefault('u', []).append([0, r['st'], r['k'], delta(list(q[1].coords), k[0] * CH, k[1] * CH)])
                continue
            k = key(q[1], q[2])
            if not ok(k): continue
            x, y = round((q[1] - k[0] * CH) * 10), round((q[2] - k[1] * CH) * 10); u = chunks[k].setdefault('u', [])
            if q[0] == 1: u.append([1, x, y, round(q[3] * 1000), round(q[4] * 10), q[5], q[6], nid(q[7]), 1 if q[8] else 0, q[9], *q[10], q[11]] + ([round((q[12][0] - k[0] * CH) * 10), round((q[12][1] - k[1] * CH) * 10), round(q[12][2] * 10)] if q[12] else []))
            elif q[0] == 2: u.append([2, x, y, round(q[3] * 1000)])
            elif q[0] == 3: u.append([3, x, y, round(q[3] * 1000), round(q[4] * 10), round(q[5] * 10), q[6]])
            elif q[0] == 4: u.append([4, x, y, q[3]])
            elif q[0] == 5: u.append([5, x, y, round(q[3] * 1000), round(q[4] * 10)])
def edu_out():
    """for the page: everything with a name. id, name, campus, short label, English, kind, label point, area, gate (x, y, heading, road, 1 mapped / 0 estimated), how it was found"""
    o = []
    for r in edu:
        if not r['name'] or not (X0 < r['g'].centroid.x < X1 and Y0 < r['g'].centroid.y < Y1): continue
        c = r['g'].representative_point() if r['A'] else r['g']; c = r['g'].centroid if r['A'] and r['g'].contains(r['g'].centroid) else c; g = r['gate']; t = r['tags']
        ad = ' '.join(x for x in (t.get('addr:housenumber'), _re.sub(r'^Đường\s+', '', _nm(t.get('addr:street')))) if x)
        o.append([str(r['oid']), r['name'], r['campus'], r['short'], r['en'], r['k'], round(c.x), round(c.y), r['A'], [round(g[0], 1), round(g[1], 1), round(g[2], 2), g[5], g[4]] if g else 0, {'outline': 0, 'building': 1, 'building of a point': 2, 'point': 3}[r['src']], ad, r.get('near', '') if not ad else '', distof(c.x, c.y), 1 if r.get('made') else 0, r['st'], len(r['b']), r.get('ntree', 0)])
    return o
