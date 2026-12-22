# Luyện IELTS Speaking

Trang web luyện IELTS Speaking miễn phí, giao diện tiếng Việt. Trang tĩnh, không cần máy chủ, không cần API key.

**Dùng thử:** https://phamcaothanh2k7-debug.github.io/Ielts_practice/

Nên dùng Chrome hoặc Edge để có bản chép lời tự động (iPhone: Safari, có bật Đọc chính tả). Đừng mở trong Zalo hay Facebook.

Trên điện thoại, trang mặc định chỉ chép lời, vì nhiều máy không cho ghi âm và chép lời cùng lúc. Có thể đổi ngay ở bước Thu âm.

## Tính năng

**Luyện từng câu**

1. **Chọn câu hỏi:** 186 câu cho Part 1, 2 (44 cue card), 3. Tìm theo từ khóa, lọc theo chủ đề, tự thêm câu hỏi; chọn ngẫu nhiên ưu tiên câu chưa luyện.
2. **Thu âm:** đồng hồ theo từng Part, chép lời trực tiếp, ô ghi chú cho Part 2, nghe đọc câu hỏi và ẩn chữ để luyện nghe.
3. **Sửa script:** so với bản máy nghe được, xem số từ, tốc độ nói (WPM) và từ đệm. Bản nháp tự lưu.
4. **Phân tích:** từ máy nghe sai, chỗ ngập ngừng đo từ file ghi âm, IPA và giọng mẫu, mẹo phát âm cho người Việt, kiểm tra ngữ pháp, shadowing, prompt để nhờ Claude chấm; tải file ghi âm (WAV) kèm prompt để nhờ Gemini chấm phát âm.

**Các phần khác**

- **Thi thử:** chạy liền Part 1, 2, 3, với Part 3 cùng chủ đề Part 2, ưu tiên câu chưa luyện. Bị gián đoạn thì thi tiếp được. Thi xong, nghe lại và sửa script mọi câu trên một trang, rồi copy prompt chấm cả bài.
- **Sổ từ:** tự gom từ bị nghe sai và nhắc ôn sau 3, 7, 14, 30, 60 ngày.
- **Tiến bộ:** chuỗi ngày học, biểu đồ tốc độ nói, từ đệm, khoảng lặng, band Overall và band 4 tiêu chí.
- **Lịch sử:** nghe lại, so sánh lần đầu với lần mới nhất, ghim ⭐, xuất `.md`, sao lưu và khôi phục bằng `.json`. Mặc định không tự xóa bài cũ.
- **Cài như ứng dụng:** mở được khi mất mạng. Kiểm tra ngữ pháp, chép lời và tra từ mới vẫn cần mạng.

## Đưa lên GitHub Pages

1. Tạo repository mới (Public) trên GitHub.
2. Chọn **Add file → Upload files**, kéo thả toàn bộ file và thư mục của dự án (gồm cả `.nojekyll`, `data/`, `icons/`), rồi bấm **Commit changes**.
3. Vào **Settings → Pages**. Ở mục **Source** chọn **Deploy from a branch**, chọn nhánh `main`, thư mục `/ (root)`, rồi bấm **Save**.
4. Đợi khoảng 1–2 phút, trang sẽ có ở `https://<tên-github>.github.io/<tên-repo>/`.

Cần giữ file `.nojekyll`. Thiếu nó, GitHub có thể đổi `data/rubric.md` thành trang HTML và ứng dụng sẽ không đọc được. Nếu máy ẩn file này, hãy tạo thẳng trên GitHub: **Add file → Create new file**, đặt tên `.nojekyll`, để trống nội dung.

## Chạy thử trên máy

Mở thư mục này trong terminal rồi chạy:

```
python -m http.server 8000
```

Sau đó mở `http://localhost:8000`. Mở trực tiếp `index.html` vẫn được, nhưng khi đó ứng dụng chỉ dùng bộ câu hỏi rút gọn có sẵn trong code.

## Cập nhật tài liệu trong `data/`

Sửa file trên GitHub (biểu tượng cây bút), bấm **Commit changes**, đợi 1–2 phút rồi tải lại trang. Nếu file JSON sai cú pháp, ứng dụng hiện thông báo nêu tên file và tạm dùng dữ liệu dự phòng.

### `questions.json`

```json
{
  "part1": [{ "topic": "Travel", "questions": ["Do you enjoy travelling?"] }],
  "part2": [{
    "topic": "Travel",
    "title": "Describe a memorable trip you have taken.",
    "points": ["where you went", "who you went with"],
    "explain": "and explain why the trip was memorable."
  }],
  "part3": [{ "topic": "Tourism", "questions": ["How does tourism affect local communities?"] }]
}
```

Dùng cùng tên `topic` ở Part 2 và Part 3 để bài thi thử ghép được hai phần với nhau.

### `rubric.md`

Văn bản tự do. Toàn bộ nội dung được chèn vào prompt gửi Claude.

### `pronunciation_tips.json`

Danh sách các mục như sau:

| Trường | Ý nghĩa |
| --- | --- |
| `title`, `ipa`, `tip` | Tên lỗi, ký hiệu IPA, mẹo sửa |
| `pattern` | Biểu thức chính quy so với chữ viết của từ (chữ thường), ví dụ `"^.+[td]ed$"` |
| `ipaPattern` | Không bắt buộc. Khi tra được phiên âm, dùng mẫu này thay cho `pattern`, ví dụ `"θ"` |
| `exclude` | Các từ khớp `pattern` nhưng không áp dụng |
| `words` | Không bắt buộc. Phiên âm đúng cho từng từ, ưu tiên hơn từ điển: `{ "island": { "us": "/ˈaɪlənd/", "uk": "/ˈaɪlənd/" } }` |
| `examples` | Danh sách `{ "word": "...", "ipa": "..." }` |

Trong JSON, dấu `\` phải viết thành `\\`.

## Dữ liệu được gửi đi đâu

- Lịch sử, cài đặt và câu hỏi tự thêm chỉ lưu trong trình duyệt (`localStorage`); file ghi âm lưu trong IndexedDB. Xóa dữ liệu trình duyệt sẽ mất hết, nên hãy sao lưu định kỳ. Bản sao lưu không gồm file ghi âm.
- Script được gửi tới LanguageTool để kiểm tra ngữ pháp; từ bạn bấm vào được gửi tới dictionaryapi.dev.
- Tính năng chép lời của Chrome/Edge có thể gửi âm thanh tới dịch vụ nhận diện của trình duyệt đó.
- Phông chữ được tải từ Google Fonts.
