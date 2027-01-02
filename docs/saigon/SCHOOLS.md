# Schools and universities

Every school, college and university of the map that has a name in OpenStreetMap, at its real place. The full list (name, campus, address, district, coordinates, source object, what is estimated) is [`schools.csv`](schools.csv); the map is [`screenshots/30-schools-map.png`](screenshots/30-schools-map.png).

Pictures: [Lê Hồng Phong](screenshots/31-le-hong-phong.png) from four distances, [six universities and schools](screenshots/32-universities.png).

Nothing is invented: where OpenStreetMap has no school, none is drawn. Schools it lacks are missing here too.

## What is measured and what is estimated

| | Measured (OpenStreetMap) | Estimated |
|---|---|---|
| Place, name, kind | outline or point and its tags; campuses of the large universities named by hand in `tools/saigon-geo/edu.py` (`EDU_FIX`) | – |
| Address | `addr:*` tags; otherwise "near" the street of the gate | – |
| Buildings | outlines; storeys where tagged | storeys where not tagged; classroom blocks on campuses without any mapped building |
| Gate | `barrier=gate`, `lift_gate`, `entrance` on the outline | otherwise the middle of the longest open front on the street of the address |
| Walls, flagpole, court, bicycle stand, most trees | trees where mapped | placed by rule inside the real outline |
| Looks | the institutions listed below follow photographs | all others: one of seven styles by kind, age and size |

**Point only**: the map knows the school but not its ground, and no building fits. It has a name on the map and in the list, but no campus is drawn.

Filler houses are kept off the strip between a campus and its street.

## Lê Hồng Phong (235 Nguyễn Văn Cừ)

- Measured: the outline of the main building with its court (relation 16007682), blocks B, C and D, hall and canteen, the gate on Nguyễn Văn Cừ, 17 trees, two storeys.
- From photographs: one-storey arcade with a porch and square clock tower in the middle of the front, two-storey arcaded wings, tiled hipped roofs, pavilions at the ends, cream walls with white trim, blue board, tall gate pillars with the name on the beam.
- Estimated: heights in metres, garden beds, flagpole and court, bicycle stand.
- A liberty: the camera looks from the court side, so the board and the clock are also shown on the court side of the tower. A photograph of the 1920s shows an ornament there, not clearly a clock.
- The neighbour at 231 (Education Publishing House) has no height in the map; it is drawn with five storeys, an estimate.

## Looks that follow photographs

Lê Hồng Phong, Marie Curie, Nguyễn Thị Minh Khai (clock tower), Lê Quý Đôn, Trần Đại Nghĩa, University of Education (grey mansard, columns), Sài Gòn University (clock tower), Social Sciences and Humanities, Technology (Bách khoa), UEH. Only the colours, roofs and main features follow the photographs, not each façade. The other names in the table `LK` of `saigon/sx-edu.js` have colours chosen by hand without a photograph.

Photographs looked at on Wikimedia Commons (none is copied or stored here): PV0008286, PV0008287, PV0008288, PV0015839 and two postcards of about 1930 (public domain); "trungydang" (CC BY 3.0); "Thuydaonguyen" (CC BY-SA 3.0); further files in the categories of the institutions above. Official websites and news pages could not be opened from the build machine.

## Known faults

- Six of 871 gates stand partly in a lane, where the outline is drawn across it. About thirty have no room for a pavement, so pupils there only go straight in and out.
- 23 of the 521 that can be compared open on another street than their address.
- Campuses over 200,000 m² have no wall.

## School hours

`saigon/sg-edu.js` decides who is at the gates: pupils on foot and by bicycle, parents waiting on motorbikes where the pavement is wide enough, breaks in the yard, games on the court. Primary schools open about 6:45–7:25 and close 16:15–17:05; lower and upper secondary 6:20–7:05, a noon change, and about 16:45–17:40; universities have a light flow all day with small peaks. These are typical hours, not each school's own. There are no weekends or holidays. Streets with a gate carry up to 60% more traffic at those hours.

<!-- tables: node tools/saigon-geo/schools.mjs -->
| | Institutions | Campus outline | Building | Point only | Gate mapped | Gate estimated |
|---|---|---|---|---|---|---|
| Primary | 358 | 328 | 10 | 20 | 92 | 242 |
| THCS (lower secondary) | 226 | 203 | 5 | 18 | 61 | 147 |
| THPT (upper secondary) | 151 | 117 | 2 | 32 | 36 | 81 |
| Specialised THPT | 6 | 6 | 0 | 0 | 3 | 3 |
| University | 122 | 104 | 6 | 12 | 48 | 62 |
| College | 66 | 49 | 5 | 12 | 19 | 35 |
| International / private | 47 | 38 | 2 | 7 | 9 | 30 |
| Continuing / special | 22 | 19 | 2 | 1 | 4 | 17 |
| **All** | 998 | 864 | 32 | 102 | 272 | 617 |

On 197 campuses nobody has mapped the buildings; the classroom blocks there are estimated.

### Universities and specialised schools

| Institution | Campus | Address | District | Source | Gate |
|---|---|---|---|---|---|
| Trường THPT Năng Khiếu Thể Dục Thể Thao |  | near Điện Biên Phủ | District 1 | [OSM campus outline](https://www.openstreetmap.org/way/1042866408) | estimated |
| Trường THPT chuyên Trần Đại Nghĩa |  | near Đường Tinh Thiều | District 2 | [OSM campus outline](https://www.openstreetmap.org/way/505295904) | mapped |
| Trường Phổ thông Năng khiếu, ĐHQG-HCM | Cơ sở 1 | 153 Nguyễn Chí Thanh | District 5 | [OSM campus outline](https://www.openstreetmap.org/way/1444550269) | estimated |
| Trường THPT chuyên Lê Hồng Phong |  | 235 Nguyễn Văn Cừ | District 5 | [OSM campus outline](https://www.openstreetmap.org/way/140703181) | mapped |
| Trường THPT Chuyên năng khiếu TDTT Nguyễn Thị Định |  | 215 Hoàng Ngân | District 8 | [OSM campus outline](https://www.openstreetmap.org/way/1169321006) | mapped |
| Trường Phổ thông Năng khiếu, ĐHQG-HCM | Cơ sở 2 | số 4 | outside the 17 districts | [OSM campus outline](https://www.openstreetmap.org/way/290482089) | estimated |
| Đại học Tôn Đức Thắng |  | 98 Ngô Tất Tố | Bình Thạnh | [OSM campus outline](https://www.openstreetmap.org/way/192512338) | estimated |
| Học viện Cán bộ TP.HCM |  | 324 Chu Văn An | Bình Thạnh | [OSM campus outline](https://www.openstreetmap.org/way/289042058) | mapped |
| Phân hiệu Trường Đại học Ngoại thương tại TP.HCM |  | 25 D5 | Bình Thạnh | [OSM campus outline](https://www.openstreetmap.org/way/318679201) | estimated |
| Trường Đại học Công nghệ TP.HCM |  | 475 Điện Biên Phủ | Bình Thạnh | [OSM campus outline](https://www.openstreetmap.org/way/192512382) | estimated |
| Trường Đại học Công nghệ TP.HCM | Cơ sở Ung Văn Khiêm | 36 Hẻm 31 Ung Văn Khiêm | Bình Thạnh | [OSM campus outline](https://www.openstreetmap.org/way/1057874323) | estimated |
| Trường Đại học Giao thông Vận tải TP.HCM | Cơ sở chính | 2 Võ Oanh | Bình Thạnh | [OSM campus outline](https://www.openstreetmap.org/way/226185751) | estimated |
| Trường Đại học Mỹ thuật TP.HCM |  | 5 Phan Đăng Lưu | Bình Thạnh | [OSM campus outline](https://www.openstreetmap.org/way/39622432) | estimated |
| Trường Đại Học Quốc Tế Hồng Bàng |  | 215 Điện Biên Phủ | Bình Thạnh | [OSM campus outline](https://www.openstreetmap.org/way/289042052) | estimated |
| Trường Đại học Thuỷ Lợi | Cơ sở 2 | Trường Sa | Bình Thạnh | [OSM campus outline](https://www.openstreetmap.org/way/1085965818) | estimated |
| UEF - Đại học Kinh Tế Tài Chính |  | 276 Điện Biên Phủ | Bình Thạnh | [OSM campus outline](https://www.openstreetmap.org/way/537669583) | estimated |
| Phân hiệu Học viện Hành chính và Quản trị công tại TP.HCM | đường Lê Đức Thọ | 17 Lê Đức Thọ | Gò Vấp | [OSM campus outline](https://www.openstreetmap.org/way/377269812) | estimated |
| Trường Đại học Công nghiệp TP.HCM |  | 12 Nguyễn Văn Bảo | Gò Vấp | [OSM campus outline](https://www.openstreetmap.org/way/326052098) | mapped |
| Trường Đại học Gia Định | Cơ sở Nguyễn Kiệm | near Hẻm 477 Nguyễn Văn Công | Gò Vấp | [OSM campus outline](https://www.openstreetmap.org/way/1057874333) | estimated |
| Trường Đại học Văn Lang |  | near Hẻm 41F Đặng Thùy Trâm | Gò Vấp | [OSM campus outline](https://www.openstreetmap.org/way/493157641) | mapped |
| Đại học Kinh tế TP.HCM (UEH) | Cơ sở H | 1A Hoàng Diệu | Phú Nhuận | [OSM campus outline](https://www.openstreetmap.org/way/1169321002) | estimated |
| Học viện Hàng không Việt Nam |  | near Nguyễn Văn Trỗi | Phú Nhuận | [OSM campus outline](https://www.openstreetmap.org/way/1087513306) | estimated |
| Trường Đại học Gia Định |  | 185-187 Hoàng Văn Thụ | Phú Nhuận | [OSM campus outline](https://www.openstreetmap.org/way/1057874326) | estimated |
| Trường Đại học Tài chính - Marketing |  | near Hẻm 780 Nguyễn Kiệm | Phú Nhuận | [OSM campus outline](https://www.openstreetmap.org/way/125586360) | mapped |
| Đại học Kinh tế TP.HCM (UEH) | Cơ sở D | 196 Trần Quang Khải | District 1 | [OSM campus outline](https://www.openstreetmap.org/way/1169321000) | estimated |
| Đại học Văn Lang |  | 45 Nguyễn Khắc Nhu | District 1 | [OSM building](https://www.openstreetmap.org/way/807577739) | estimated |
| Đại học Y Dược TP.HCM | Trường Dược | 41 Tôn Đức Thắng | District 1 | [OSM campus outline](https://www.openstreetmap.org/way/165420602) | estimated |
| Nhạc viện TP.HCM |  | 112 Nguyễn Du | District 1 | [OSM campus outline](https://www.openstreetmap.org/way/290222665) | estimated |
| Trường Đại học Khoa học Xã hội và Nhân văn, ĐHQG-HCM | Cơ sở Sài Gòn | 10-12 Đinh Tiên Hoàng | District 1 | [OSM campus outline](https://www.openstreetmap.org/way/165420599) | mapped |
| Trường Đại học Mở TP.HCM |  | near Hồ Hảo Hớn | District 1 | [OSM campus outline](https://www.openstreetmap.org/way/1085962671) | estimated |
| Trường Đại học Ngân hàng TP.HCM | đường Tôn Thất Đạm | 39 Tôn Thất Đạm | District 1 | [OSM building](https://www.openstreetmap.org/way/263506611) | estimated |
| Trường Đại học Sài Gòn | Cơ sở 2 | near Tôn Đức Thắng | District 1 | [OSM campus outline](https://www.openstreetmap.org/way/193085693) | mapped |
| Trường Đại học Sân khấu - Điện ảnh TP.HCM |  | 125 Cống Quỳnh | District 1 | [OSM campus outline](https://www.openstreetmap.org/way/464019312) | estimated |
| Trường ĐH Công nghệ |  | near Võ Văn Kiệt | District 1 | [OSM campus outline](https://www.openstreetmap.org/way/465581443) | mapped |
| Trường Đại học Văn hóa TP.HCM |  | 51 Quốc Hương | District 2 | [OSM campus outline](https://www.openstreetmap.org/way/1023330892) | estimated |
| Đại học Kinh tế TP.HCM (UEH) | Cơ sở A | Nguyễn Đình Chiểu | District 3 | [OSM campus outline](https://www.openstreetmap.org/way/263170654) | estimated |
| Trường Đại học Hoa Sen | Cơ sở Cao Thắng | 93 Cao Thắng | District 3 | [OSM building holding the school's point](https://www.openstreetmap.org/node/9722560649) | estimated |
| Trường Đại học Kiến trúc TP.HCM | Cơ sở chính | 196 Pasteur | District 3 | [OSM campus outline](https://www.openstreetmap.org/way/186545014) | estimated |
| Trường Đại học Mở TP.HCM | Cơ sở Võ Văn Tần | 97 Võ Văn Tần | District 3 | [OSM campus outline](https://www.openstreetmap.org/way/1153751307) | estimated |
| Trường Đại học Sài Gòn | Cơ sở 3 | 20 Ngô Thời Nhiệm | District 3 | [OSM campus outline](https://www.openstreetmap.org/way/1059566397) | mapped |
| Trường Đại học Sài Gòn | Cơ sở 1 | 105 Bà Huyện Thanh Quan | District 3 | [OSM campus outline](https://www.openstreetmap.org/way/1059566394) | estimated |
| Trường Đại học Sư phạm TP.HCM | Cơ sở 2 | 222 Lê Văn Sỹ | District 3 | [OSM campus outline](https://www.openstreetmap.org/way/1085954987) | estimated |
| Trường Đại học Luật TP.HCM |  | 2 Nguyễn Tất Thành | District 4 | [OSM campus outline](https://www.openstreetmap.org/way/1169331602) | estimated |
| Trường Đại học Nguyễn Tất Thành |  | 300A Nguyễn Tất Thành | District 4 | [OSM campus outline](https://www.openstreetmap.org/relation/9487536) | mapped |
| Trường ĐH Văn Hiến |  | near Tôn Thất Thuyết | District 4 | [OSM campus outline](https://www.openstreetmap.org/way/226522664) | estimated |
| Đại học Y Dược TP.HCM | Cơ sở chính | 217 Hồng Bàng | District 5 | [OSM campus outline](https://www.openstreetmap.org/way/189067584) | mapped |
| Đại học Y Dược TP.HCM | Bộ môn Xét nghiệm | 131 Nguyễn Chí Thanh | District 5 | [OSM campus outline](https://www.openstreetmap.org/way/1444550444) | mapped |
| Trường Đại học Hùng Vương TP.HCM | Cơ sở 2 | 736 Nguyễn Trãi | District 5 | [OSM campus outline](https://www.openstreetmap.org/way/1497050825) | mapped |
| Trường Đại học Khoa học Tự nhiên, ĐHQG-HCM | Cơ sở 1 | 227 Nguyễn Văn Cừ | District 5 | [OSM campus outline](https://www.openstreetmap.org/way/140703186) | mapped |
| Trường Đại học Sài Gòn | Cơ sở chính | 273 An Dương Vương | District 5 | [OSM campus outline](https://www.openstreetmap.org/way/152993734) | mapped |
| Trường Đại học Sư phạm Thể dục Thể thao TP.HCM |  | 639 Nguyễn Trãi | District 5 | [OSM campus outline](https://www.openstreetmap.org/way/1468659862) | mapped |
| Trường Đại học Sư phạm TP.HCM | Cơ sở chính | 280 An Dương Vương | District 5 | [OSM campus outline](https://www.openstreetmap.org/way/140703173) | estimated |
| University of Green |  | near Đường Phạm Phú Thứ | District 6 | [OSM building](https://www.openstreetmap.org/way/715582247) | estimated |
| Đại học RMIT Việt Nam |  | 702 Nguyễn Văn Linh | District 7 | [OSM campus outline](https://www.openstreetmap.org/way/227520498) | mapped |
| Fulbright University Vietnam |  | 105 Ton Dat Tien | District 7 | [OSM building holding the school's point](https://www.openstreetmap.org/node/10866889817) | estimated |
| Trường Đại học Cảnh sát Nhân dân |  | Nguyễn Hữu Thọ | District 7 | [OSM campus outline](https://www.openstreetmap.org/way/290218574) | mapped |
| Trường Đại học Fulbright Việt Nam |  | 105 Tôn Dật Tiên | District 7 | [OSM building holding the school's point](https://www.openstreetmap.org/node/10795297017) | estimated |
| Trường Đại học Nguyễn Tất Thành | Cơ sở Nguyễn Hữu Thọ | 3F Nguyễn Hữu Thọ | District 7 | [OSM campus outline](https://www.openstreetmap.org/way/290247572) | estimated |
| Trường Đại học Tôn Đức Thắng |  | 19 Nguyễn Hữu Thọ | District 7 | [OSM campus outline](https://www.openstreetmap.org/way/290134801) | mapped |
| Trường Đại học Công nghệ Sài Gòn |  | 180 Cao Lỗ | District 8 | [OSM campus outline](https://www.openstreetmap.org/way/317064969) | estimated |
| Học viện Chính trị khu vực II |  | 09 Man Thiện | District 9 | [OSM campus outline](https://www.openstreetmap.org/way/507538760) | mapped |
| Học viện Công nghệ Bưu chính Viễn thông | Cơ sở TP.HCM | 97 Man Thiện | District 9 | [OSM campus outline](https://www.openstreetmap.org/way/507538762) | mapped |
| Phân hiệu Học viện Thanh thiếu niên Việt Nam tại TP.HCM |  | near Hoàng Hữu Nam | District 9 | [OSM campus outline](https://www.openstreetmap.org/way/605281197) | mapped |
| Phân hiệu Trường Đại học Giao thông vận tải tại TP.HCM | Khu Văn phòng | 450 Lê Văn Việt | District 9 | [OSM campus outline](https://www.openstreetmap.org/way/345416008) | mapped |
| Phân hiệu Trường Đại học Giao thông Vận tải tại TP.HCM |  | 451 Lê Văn Việt | District 9 | [OSM campus outline](https://www.openstreetmap.org/way/345416007) | estimated |
| Phân hiệu Trường Đại học Kiểm sát tại TP.HCM |  | near Đường 449 | District 9 | [OSM campus outline](https://www.openstreetmap.org/way/1393700001) | mapped |
| Phân viện Học viện Phụ nữ Việt Nam |  | 420 Đỗ Xuân Hợp | District 9 | [OSM campus outline](https://www.openstreetmap.org/way/497179454) | estimated |
| Phân Viện Phật Học Miền Nam |  | near Đường số 8 | District 9 | [OSM campus outline](https://www.openstreetmap.org/way/314223405) | estimated |
| Trường Đại học Công Nghệ Chi nhánh CNC |  | near Đường D1 | District 9 | [OSM campus outline](https://www.openstreetmap.org/way/1271061070) | mapped |
| Trường Đại học Công nghệ Kỹ thuật TP.HCM | Cơ sở 2 | near Lê Văn Việt | District 9 | [OSM campus outline](https://www.openstreetmap.org/way/507538770) | mapped |
| Trường Đại học FPT TP.HCM |  | Lô E2a-7 D1 | District 9 | [OSM campus outline](https://www.openstreetmap.org/way/1022939891) | mapped |
| Trường Đại học Nguyễn Tất Thành | Cơ sở Thành phố Thủ Đức | near Đường D2 | District 9 | [OSM campus outline](https://www.openstreetmap.org/way/724934204) | estimated |
| Trường Đại học Tài chính - Marketing | đường Võ Văn Hát | 306 Võ Văn Hát | District 9 | [OSM campus outline](https://www.openstreetmap.org/relation/16241635) | estimated |
| Trường Đại học Tài chính - Marketing |  | near Hẻm D1 Đường Số 385 | District 9 | [OSM campus outline](https://www.openstreetmap.org/way/507538761) | estimated |
| Trường Đại học Văn hóa TP.HCM | Cơ sở 2 | near Đường Trần Đức Thảo | District 9 | [OSM campus outline](https://www.openstreetmap.org/way/402881896) | mapped |
| Đại học Kinh tế TP.HCM (UEH) | Cơ sở B | 279 Nguyễn Tri Phương | District 10 | [OSM campus outline](https://www.openstreetmap.org/way/418922109) | estimated |
| Đại học Kinh tế TP.HCM (UEH) | Cơ sở C | 91 3 Tháng 2 | District 10 | [OSM campus outline](https://www.openstreetmap.org/way/1169320998) | estimated |
| Hoc viện Quân y | Phân hiệu phía Nam | 84 Thành Thái | District 10 | [OSM campus outline](https://www.openstreetmap.org/way/1087513290) | estimated |
| Phân hiệu Học viện Hành chính và Quản trị công tại TP.HCM |  | near Cao Thắng | District 10 | [OSM campus outline](https://www.openstreetmap.org/way/1078519146) | mapped |
| Trường Đại học Bách khoa, ĐHQG-HCM | Cơ sở Lý Thường Kiệt | 268 Lý Thường Kiệt | District 10 | [OSM campus outline](https://www.openstreetmap.org/way/237665212) | mapped |
| Trường Đại học Hoa Sen | Cơ sở Thành Thái | 7/1 Hẻm 7 Thành Thái | District 10 | [OSM campus outline](https://www.openstreetmap.org/way/1221231568) | mapped |
| Trường Đại học Y khoa Phạm Ngọc Thạch |  | 2 Dương Quang Trung | District 10 | [OSM campus outline](https://www.openstreetmap.org/way/375544035) | estimated |
| Học viện Hàng không Việt Nam | đường Cộng Hòa | F100 - 18A/1 Cộng Hòa | Tân Bình | [OSM campus outline](https://www.openstreetmap.org/way/1152321795) | mapped |
| Học viện Kỹ thuật Mật mã |  | 17A Cộng Hoà | Tân Bình | [OSM campus outline](https://www.openstreetmap.org/way/1152682536) | mapped |
| Trường Đại học Nghệ thuật Quân đội |  | near Hẻm 42 Cộng Hòa | Tân Bình | [OSM campus outline](https://www.openstreetmap.org/way/1231083246) | estimated |
| Trường Đại học Tài chính - Maketing |  | 306 Nguyễn Trọng Tuyển | Tân Bình | [OSM campus outline](https://www.openstreetmap.org/way/376483151) | estimated |
| Trường Đại học Tài nguyên và Môi Trường TP.HCM |  | 271 Hẻm 236B Lê Văn Sỹ | Tân Bình | [OSM campus outline](https://www.openstreetmap.org/way/277755556) | estimated |
| Đại học Cảnh sát Nhân dân TP.HCM |  | near Đường số 8 | Thủ Đức | [OSM campus outline](https://www.openstreetmap.org/way/403107465) | estimated |
| Trường Đại học An ninh Nhân dân |  | Xa lộ Hà Nội | Thủ Đức | [OSM campus outline](https://www.openstreetmap.org/way/1084609765) | mapped |
| Trường Đại học Công nghệ Kỹ thuật TP.HCM |  | 1 Võ Văn Ngân | Thủ Đức | [OSM campus outline](https://www.openstreetmap.org/way/218273808) | mapped |
| Trường Đại học Công nghệ Thông tin, ĐHQG-HCM |  | near Hàn Thuyên | Thủ Đức | [OSM campus outline](https://www.openstreetmap.org/way/1303838982) | mapped |
| Trường Đại học Khoa học Xã hội và Nhân văn, ĐHQG-HCM | Cơ sở Linh Xuân, Khu đô thị ĐHQG | near Alexandre de Rhodes | Thủ Đức | [OSM campus outline](https://www.openstreetmap.org/way/1419197268) | mapped |
| Trường Đại học Kiến trúc TP.HCM | Cơ sở Thủ Đức | 48 Đặng Văn Bi | Thủ Đức | [OSM campus outline](https://www.openstreetmap.org/way/737440143) | mapped |
| Trường Đại học Kinh tế - Luật, ĐHQG-HCM |  | 669 Quốc lộ 1A | Thủ Đức | [OSM campus outline](https://www.openstreetmap.org/way/1024454546) | mapped |
| Trường Đại học Luật TP.HCM | Cơ sở 2 | 123 Quốc lộ 13 | Thủ Đức | [OSM campus outline](https://www.openstreetmap.org/way/325249009) | mapped |
| Trường Đại học Ngân hàng TP.HCM | đường Hoàng Diệu 2 | 56 Hoàng Diệu 2 | Thủ Đức | [OSM campus outline](https://www.openstreetmap.org/way/301514506) | mapped |
| Trường Đại học Thể dục Thể thao TP.HCM |  | near Võ Trường Toản | Thủ Đức | [OSM campus outline](https://www.openstreetmap.org/way/290326852) | mapped |
| Trường Đại học Xây dựng Hà Nội | Phân hiệu tại TP.HCM | 190 Võ Văn Ngân | Thủ Đức | [OSM campus outline](https://www.openstreetmap.org/way/1529277586) | estimated |
| Đại học Quốc tế Hồng Bàng |  | Hòa Bình | Tân Phú | [OSM campus outline](https://www.openstreetmap.org/way/502532609) | estimated |
| Trường Đại học Công Thương TP.HCM |  | 140 Lê Trọng Tấn | Tân Phú | [OSM campus outline](https://www.openstreetmap.org/way/523650595) | estimated |
| Trường Đại học Công Thương TP.HCM | Cơ sở 3 | near Đường Phạm Ngọc Thảo | Tân Phú | [OSM campus outline](https://www.openstreetmap.org/way/1085962648) | estimated |
| Trường Đại học Công Thương TP.HCM | Cơ sở 5 | 31 Chế Lan Viên | Tân Phú | [OSM campus outline](https://www.openstreetmap.org/way/1085962652) | estimated |
| Trường Đại học Công Thương TP.HCM | Cơ sở 2 | 93 Tân Kỳ Tân Quý | Tân Phú | [OSM campus outline](https://www.openstreetmap.org/way/1085954986) | mapped |
| Trường Đại học Văn Hiến |  | near Đường Kênh Tân Hóa | Tân Phú | [OSM campus outline](https://www.openstreetmap.org/way/1235185419) | estimated |
| Đại Học Hoa Sen | Cơ Sở Quang Trung 2 | near Đường số 3 | outside the 17 districts | [OSM campus outline](https://www.openstreetmap.org/way/220687237) | estimated |
| Đại học Kinh tế TP.HCM (UEH) | Cơ sở N, Nguyễn Văn Linh | near Nguyễn Văn Linh | outside the 17 districts | [OSM campus outline](https://www.openstreetmap.org/way/1098298110) | estimated |
| Trường Cao Đằng Viễn Đông |  | near Đường số 16 | outside the 17 districts | [OSM campus outline](https://www.openstreetmap.org/way/1046738759) | estimated |
| Trường Đại học Bách khoa, ĐHQG-HCM | Cơ sở Dĩ An, Khu đô thị ĐHQG | Tạ Quang Bửu | outside the 17 districts | [OSM campus outline](https://www.openstreetmap.org/way/1419118309) | mapped |
| Trường Đại học Giao thông Vận tải TP.HCM | Cơ sở 3 | 70 Tô Ký | outside the 17 districts | [OSM campus outline](https://www.openstreetmap.org/way/516639174) | estimated |
| Trường Đại học Khoa học Sức khỏe, ĐHQG-HCM |  | near Lê Quý Đôn | outside the 17 districts | [OSM campus outline](https://www.openstreetmap.org/way/1419077157) | estimated |
| Trường Đại học Khoa học Tự nhiên, ĐHQG-HCM | Cơ sở 2, Khu đô thị ĐHQG | near Đường số 6 | outside the 17 districts | [OSM campus outline](https://www.openstreetmap.org/way/1419105579) | mapped |
| Trường Đại học Lao động - Xã hội | Cơ sở 2 | 1018 Tô Ký | outside the 17 districts | [OSM campus outline](https://www.openstreetmap.org/way/516639172) | estimated |
| Trường Đại học Nguyễn Tất Thành | Cơ sở Quận 12 | near Đỗ Mười | outside the 17 districts | [OSM campus outline](https://www.openstreetmap.org/way/1085944223) | mapped |
| Trường Đại học Nông Lâm TP.HCM |  | Đỗ Mười | outside the 17 districts | [OSM campus outline](https://www.openstreetmap.org/way/1212036325) | mapped |
| Trường Đại học Quốc tế, ĐHQG-HCM |  | Quảng trường sáng tạo | outside the 17 districts | [OSM campus outline](https://www.openstreetmap.org/way/1419109086) | mapped |
| Trường Đại học Văn Hiến | Cơ sở Hùng Hậu | near Nguyễn Văn Linh | outside the 17 districts | [OSM campus outline](https://www.openstreetmap.org/way/1098298113) | mapped |
<!-- end of tables -->
