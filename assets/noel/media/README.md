# Khung ảnh & video — 3 món quà

Ba hộp quà dưới gốc cây thông là **3 khung kỉ niệm**. Mỗi hộp gồm một **khung ảnh** và một **khung video**; template đã dựng sẵn trong `work/noel-src/noel.js` (mục `GIFTS`).

## Cách gắn media khi có ảnh/video

1. Thả file vào `Vanvan/assets/noel/media/`. Gợi ý tên:
   - Ảnh: `gift-01-photo.jpg`, `gift-02-photo.jpg`, `gift-03-photo.jpg` — khung dọc **4:5**, nên ≥ 1200×1500 px, JPG/WebP, mỗi file ≤ ~600 KB.
   - Video: `gift-xx-video.mp4` — khung ngang **16:9**, MP4 (H.264 + AAC), 1920×1080, nên ≤ ~25 MB; có thể kèm `gift-xx-poster.jpg` (16:9) để hiện ảnh trước khi phát.
2. Mở `work/noel-src/noel.js`, tìm `const GIFTS = [...]`, điền vào đúng món quà (id 22 = Món quà 01, 23 = 02, 24 = 03):

```js
"photo": "/assets/noel/media/gift-01-photo.jpg",
"photoAlt": "Mô tả ngắn cho người đọc màn hình",
"video": "/assets/noel/media/gift-01-video.mp4",
"poster": "/assets/noel/media/gift-01-poster.jpg",
"videoType": "video/mp4"
```

3. Chạy `node work/build.cjs` (nhớ xoá `Vanvan/_preview.html` sau khi test), test rồi commit/push như bình thường.

## Hành vi của template

- Khi cả `photo` và `video` đều `null`: hộp quà mở ra **2 khung mẫu** (Khung ảnh + Khung video) với lời nhắn đang chờ, để thấy trước thiết kế.
- Khi đã có ít nhất một media: khung nào có dữ liệu mới hiện; khung còn trống tự ẩn (không còn placeholder). Ví dụ chỉ gắn ảnh cho Món quà 01 → hộp quà 01 chỉ còn khung ảnh.
- Ảnh dùng `object-fit: cover`; video dùng `<video controls playsinline preload="metadata">` (không tự phát).
- Cả 3 hộp quà dùng chung một template; caption/placeholder nằm trong `GIFTS` (`photoCaption`, `photoPlaceholder`, `videoCaption`, `videoPlaceholder`, `note`, `kicker`, `title`).

## Hiện trạng (24/12/2026)

Chưa có media thật: cả 3 hộp đang hiển thị template ảnh + video. Chờ ảnh chụp và video lời chúc để gắn vào.
