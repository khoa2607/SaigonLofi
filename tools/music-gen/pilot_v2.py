# Music Direction V2 pilot: modern Vietnamese indie pop / alternative R&B / dream pop / chill electronic.
# Dynamics are written twice, as ACE-Step's guide asks: the caption describes the whole arc, the section tags say where it happens.
# Usage: python pilot_v2.py <out.json>; then python gen.py <out.json>
import json, sys
ARC = "Starts sparse with almost no bass, verses stay restrained, energy builds in the pre-chorus, then a deep warm sub-bass and punchy kick enter at the chorus; final chorus is the biggest and widest. Clean modern mix, controlled low end, wide stereo."
SONGS = [
 dict(id="di-them-vong-nua", title="Đi thêm vòng nữa", titleEn="One More Lap", genre=["rnb"], mood=["night", "love", "relax"], bpm=80, key="F# minor", dur=210,
  prompt="Contemporary Vietnamese alternative R&B, 2020s, late-night city drive. Smooth close-mic male vocal, conversational, no vibrato, airy falsetto harmonies. Hazy electric piano, muted electric guitar, tight trap-influenced drums, melodic sub-bass. " + ARC,
  lyrics="""[Intro - hazy electric piano, no bass]

[Verse 1 - low energy, sparse]
Hai giờ kém mười em nhắn ngủ chưa
Anh thì đang cầm chìa khóa xe rồi
Xuống nhà đi, khỏi cần thay áo
Mình chạy một chút cho nhẹ đầu thôi

[Pre-Chorus - building energy]
Em không nói gì, anh cũng không hỏi
Kính xe hạ xuống một nửa thôi
Nhạc vừa đủ nghe, đường vừa đủ tối
Rồi em cười, và

[Chorus - deep bass drop, full drums, catchy hook]
Đi thêm vòng nữa, đi thêm vòng nữa
Nhà thì vẫn ở đó, có chạy mất đâu
Đi thêm vòng nữa, đi thêm vòng nữa
Ngồi cạnh em vầy là hết nhức đầu
(Thêm vòng nữa, thêm vòng nữa)

[Verse 2 - pulled back, sparse drums]
Em kể chuyện sếp, chuyện tiền nhà
Chuyện đứa bạn thân sắp đi xa
Anh nghe hết mà không khuyên gì cả
Chắc em cũng chỉ cần vậy thôi mà

[Pre-Chorus - building energy]
Đèn xanh rồi mà anh chưa muốn chạy
Tay em để hờ ở trên tay
Mai còn đi làm, biết là vậy
Nhưng mà thôi, kệ

[Chorus - deep bass, full drums]
Đi thêm vòng nữa, đi thêm vòng nữa
Nhà thì vẫn ở đó, có chạy mất đâu
Đi thêm vòng nữa, đi thêm vòng nữa
Ngồi cạnh em vầy là hết nhức đầu

[Bridge - stripped back, falsetto, no bass]
Nếu hết xăng thì mình dừng lại
Mua hai chai nước, ngồi lề đường
Anh chưa biết gọi đây là gì
Chỉ biết là anh thấy bình thường

[Build - rising tension]

[Final Chorus - biggest, strongest bass, layered harmonies]
Đi thêm vòng nữa, đi thêm vòng nữa
Nhà thì vẫn ở đó, có chạy mất đâu
Đi thêm vòng nữa, đi thêm vòng nữa
Ngồi cạnh em vầy là hết nhức đầu
(Thêm vòng nữa, thêm vòng nữa)

[Outro - fading electric piano]"""),
 dict(id="de-mai-tinh", title="Để mai tính", titleEn="Figure It Out Tomorrow", genre=["indie", "bedroom pop"], mood=["youth", "relax"], bpm=112, key="D major", dur=185,
  prompt="Contemporary Vietnamese indie pop, bedroom pop, 2020s, bright and catchy. Young female vocal, light and conversational, no vibrato, stacked gang harmonies in the chorus. Clean chorus-effect electric guitar riff, analog synth, crisp drums, bouncy melodic bass. " + ARC,
  lyrics="""[Intro - clean guitar riff, no bass]

[Verse 1 - light, sparse]
Hai lăm tuổi, chưa biết nấu cơm
Cây trong phòng chết hết hai chậu
Bạn bè đăng hình nhà mới mua
Còn mình thì vừa tìm ra tai nghe

[Pre-Chorus - building energy]
Mẹ gọi hỏi dạo này sao rồi
Con nói ổn, mà ổn thiệt mà
Chỉ là hơi chậm hơn người ta
Một chút, một chút

[Chorus - full band, punchy kick, bouncy bass, catchy hook]
Để mai tính, để mai tính
Hôm nay trời đẹp quá trời luôn
Để mai tính, để mai tính
Mình đâu có trễ, mình đi đường vòng
(Ô ô, để mai tính)

[Verse 2 - pulled back, guitar and light drums]
Có hôm khóc vì một cái mail
Xong tự mua cho mình ly chè
Lên sân thượng ngồi nghe gió thổi
Tự nhiên thấy mình cũng ngầu ghê

[Pre-Chorus - building energy]
Danh sách việc dài hơn cánh tay
Gạch được một dòng cũng thấy vui
Ai chạy trước thì cứ chạy đi
Mình tới sau, mình tới sau

[Chorus - full band, bouncy bass]
Để mai tính, để mai tính
Hôm nay trời đẹp quá trời luôn
Để mai tính, để mai tính
Mình đâu có trễ, mình đi đường vòng

[Bridge - half-time, soft synth, no drums]
Mười năm nữa nhìn lại chắc cười
Con nhỏ này lo chi dữ vậy
Mọi thứ rồi cũng vào đúng chỗ
Như cái tai nghe trong túi quần đây

[Build - drum roll, rising synth]

[Final Chorus - biggest, gang vocals, strongest bass]
Để mai tính, để mai tính
Hôm nay trời đẹp quá trời luôn
Để mai tính, để mai tính
Mình đâu có trễ, mình đi đường vòng
(Ô ô, để mai tính)
(Ô ô, để mai tính)

[Outro - guitar riff alone]"""),
 dict(id="lo-lung", title="Lơ lửng", titleEn="Floating", genre=["dream pop"], mood=["relax", "night"], bpm=90, key="E major", dur=215,
  prompt="Contemporary Vietnamese dream pop, soft shoegaze, 2020s. Breathy androgynous female vocal with dreamy doubled layers, understated, no vibrato. Shimmering reverb guitars, warm synth pads, steady live drums, round melodic bass; expansive wall-of-sound chorus. " + ARC,
  lyrics="""[Intro - shimmering guitar and pads, no bass]

[Verse 1 - breathy, sparse]
Sáng nay em tắt hết thông báo
Nằm nhìn cái quạt quay trên trần
Không vui cũng không có gì buồn
Như lúc thang máy vừa chuyển tầng

[Pre-Chorus - building energy]
Có những ngày không cần tên
Không cần ai hỏi, không cần quên
Chân em rời khỏi mặt đất
Nhẹ dần lên, nhẹ dần lên

[Chorus - wall of guitars, deep bass, expansive]
Em đang lơ lửng, lơ lửng
Giữa điều đã qua và điều chưa tới
Đừng kéo em xuống, chưa đâu
Trên này rộng lắm, thở được rồi
(Lơ lửng, lơ lửng)

[Verse 2 - pulled back, soft drums]
Anh nhắn hỏi em đang ở đâu
Em gửi hình một khoảng trời xanh
Anh bảo ừ, cứ ở đó đi
Khi nào xuống thì gọi cho anh

[Pre-Chorus - building energy]
Thương nhau có khi là vậy
Không cần nắm chặt bàn tay
Chỉ cần biết dưới kia có người
Đang chờ mà không hối ai

[Chorus - wall of guitars, deep bass]
Em đang lơ lửng, lơ lửng
Giữa điều đã qua và điều chưa tới
Đừng kéo em xuống, chưa đâu
Trên này rộng lắm, thở được rồi

[Instrumental - soaring guitar melody]

[Bridge - whispered, no drums, no bass]
Một, hai, ba, em thả tay ra
Hóa ra rơi cũng giống như bay

[Final Chorus - biggest, layered vocals, strongest bass]
Em đang lơ lửng, lơ lửng
Giữa điều đã qua và điều chưa tới
Đừng kéo em xuống, chưa đâu
Trên này rộng lắm, thở được rồi
(Lơ lửng, lơ lửng)

[Outro - fading reverb guitar]"""),
 dict(id="ra-khoi-thanh-pho", title="Ra khỏi thành phố", titleEn="Out of the City", genre=["electronic", "downtempo"], mood=["travel", "relax"], bpm=106, key="A minor", dur=200,
  prompt="Contemporary Vietnamese chill electronic, melodic downtempo, 2020s, groove-led. Cool relaxed male vocal, close and dry, no vibrato, chopped vocal texture in the hook. Soft plucked synths, warm pads, tight electronic drums, deep rolling melodic bassline. " + ARC,
  lyrics="""[Intro - airy pads and plucked synth, no bass, no kick]

[Verse 1 - low energy, minimal beat]
Sáu giờ sáng, balo sau lưng
Điện thoại để chế độ máy bay
Cao tốc trống, trời vừa hửng lên
Tòa nhà cuối cùng khuất sau vai

[Pre-Chorus - building energy, filtered drums]
Bớt một chút ồn
Bớt một chút vội
Bớt một chút phải
Bớt một chút tôi

[Drop Chorus - deep rolling bass, punchy kick, catchy hook]
Ra khỏi thành phố, ra khỏi cái đầu
Đường còn dài mà lòng nhẹ tênh
Ra khỏi thành phố, không cần đi đâu
Chỉ cần gió, và đi về phía trước
(Đi, đi, đi về phía trước)

[Instrumental Drop - bass groove, chopped vocals]

[Verse 2 - pulled back, bass drops out]
Dừng ở quán nhỏ ven quốc lộ
Cô chủ hỏi mấy đứa đi đâu
Tụi mình nhìn nhau rồi cùng cười
Dạ tụi con cũng chưa biết đâu

[Build - rising tension, filtered drums]
Bớt một chút ồn
Bớt một chút vội
Bớt một chút phải
Bớt một chút tôi

[Final Chorus - biggest, strongest bass, wide synths]
Ra khỏi thành phố, ra khỏi cái đầu
Đường còn dài mà lòng nhẹ tênh
Ra khỏi thành phố, không cần đi đâu
Chỉ cần gió, và đi về phía trước
(Đi, đi, đi về phía trước)

[Outro - pads and waves, bass fades out]"""),
 dict(id="minh-la-gi", title="Mình là gì", titleEn="What Are We", genre=["rnb"], mood=["love", "night"], bpm=94, key="C minor", dur=205,
  prompt="Contemporary Vietnamese R&B duet, 2020s, playful and intimate. Male and female singers trade lines like a conversation, then harmonize together in the chorus, natural speech-like phrasing, no vibrato. Warm Rhodes, neo-soul guitar licks, crisp snaps and drums, melodic sub-bass. " + ARC,
  lyrics="""[Intro - Rhodes and finger snaps, no bass]

[Verse 1 - male vocal, sparse]
Em để bàn chải ở nhà anh
Mà trên story thì ghi độc thân
Bạn anh hỏi, anh cười cho qua
Nói thiệt là anh cũng không rành

[Verse 1 - female vocal, sparse]
Anh lưu tên em có mỗi chữ M
Mà nhớ em không ăn được hành
Hôm em sốt anh chạy qua liền
Bạn bè nào mà nhanh như anh

[Pre-Chorus - male and female trade lines, building energy]
Hay mình nói luôn đi
Ừ thì anh nói trước
Không, em nói trước đi
Thôi cùng nói một lượt

[Chorus - duet harmonies, deep bass, full drums, catchy hook]
Mình là gì, mình là gì của nhau
Mà thiếu một hôm là thấy sao sao
Mình là gì, đừng để đó lâu
Gọi tên đi rồi mình tính sau
(Mình là gì, là gì của nhau)

[Verse 2 - female vocal, pulled back]
Em không cần hoa, không cần quà
Chỉ cần khi ai hỏi anh là
Đừng nói bạn, đừng nói người quen
Đừng im lặng rồi nhìn đi xa

[Pre-Chorus - male vocal, building energy]
Anh sợ nói ra rồi khác đi
Sợ mất luôn mấy tối như vầy
Mà nhìn em xách giày đứng đó
Anh sợ mất em hơn

[Chorus - duet harmonies, deep bass, full drums]
Mình là gì, mình là gì của nhau
Mà thiếu một hôm là thấy sao sao
Mình là gì, đừng để đó lâu
Gọi tên đi rồi mình tính sau

[Bridge - stripped back, spoken softly, no bass]
Vậy giờ anh hỏi thiệt nha
Ừ, em nghe nè
Làm người yêu anh đi
Trời ơi, tưởng đâu không hỏi

[Final Chorus - biggest, layered duet harmonies, strongest bass]
Mình là gì, giờ mình là của nhau
Thiếu một hôm thì chạy qua mau
Mình là gì, khỏi cần hỏi nữa đâu
Cất cái bàn chải vô chung ngăn đầu
(Mình là gì, là của nhau)

[Outro - Rhodes and soft laughter]"""),
]
if __name__ == "__main__":
    json.dump([dict(k, lang="vi", vocal=True) for k in SONGS], open(sys.argv[1], "w"), ensure_ascii=False, indent=1)
