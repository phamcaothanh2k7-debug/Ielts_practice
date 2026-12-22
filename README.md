# Luyện IELTS Speaking

Trang web luyện IELTS Speaking miễn phí, giao diện tiếng Việt. Trang tĩnh, không cần máy chủ, không cần API key.

**Dùng thử:** https://phamcaothanh2k7-debug.github.io/Ielts_practice/ (hoạt động sau khi bật GitHub Pages)

Nên dùng Chrome hoặc Edge để có bản chép lời tự động.

## Tính năng

1. **Chọn câu hỏi:** 125 câu cho Part 1, 2 (có cue card), 3; lọc theo chủ đề, chọn ngẫu nhiên, tự thêm câu hỏi.
2. **Thu âm:** đồng hồ đếm ngược theo từng Part, tự dừng khi hết giờ hoặc đếm số giây nói lố, chép lời trực tiếp, nghe lại và tải file ghi âm.
3. **Sửa script:** so với bản máy nghe được, xem số từ, tốc độ nói (WPM) và từ đệm.
4. **Phân tích:** tìm từ máy nghe sai, tra IPA và nghe mẫu, mẹo phát âm cho người Việt, kiểm tra ngữ pháp, luyện shadowing, tạo prompt để nhờ Claude chấm.

Bài luyện được lưu trong trình duyệt, tự dọn sau 30 ngày (chỉnh được), bài đã ghim ⭐ được giữ lại.

## Đưa lên GitHub Pages

1. Tạo repository mới (Public) trên GitHub.
2. Chọn **Add file → Upload files**, kéo thả `index.html`, `styles.css`, `app.js`, `.nojekyll` và cả thư mục `data/`, rồi bấm **Commit changes**.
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
| `examples` | Danh sách `{ "word": "...", "ipa": "..." }` |

Trong JSON, dấu `\` phải viết thành `\\`.

## Dữ liệu được gửi đi đâu

- Lịch sử, cài đặt và câu hỏi tự thêm chỉ lưu trong trình duyệt (`localStorage`).
- Script được gửi tới LanguageTool để kiểm tra ngữ pháp; từ bạn bấm vào được gửi tới dictionaryapi.dev.
- Tính năng chép lời của Chrome/Edge gửi âm thanh tới dịch vụ nhận diện của trình duyệt đó.
- Phông chữ được tải từ Google Fonts.
