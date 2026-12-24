# Vanvan — Một mùa đông, chỉ dành cho em ♡

Một món quà nhỏ, viết riêng cho Phương Thanh, bằng cả trái tim.
Trang được khóa bằng **ngày sinh 8 chữ số** (không lưu trong repo). Nội dung được giải mã ngay trên trình duyệt bằng PBKDF2-SHA-256 + AES-GCM; không có backend, không thu thập dữ liệu.

## Các phiên bản

| Phiên bản | Đường dẫn | Ghi chú |
|---|---|---|
| **Noel 2026 — Mùa đông yêu thương** | `/` | Phiên bản hiện tại. Cửa vào màu đêm thông, quả cầu tuyết, lá thư mùa đông, cây thông 24 điều thương, kho kỉ niệm và nhạc hộp tự tổng hợp. |
| **20.10.2026 — Một ngày thật xinh** | `/kho/20-10/` | Bản lưu nguyên vẹn của phiên bản 20/10: bó hoa không héo, khu vườn 28 loài hoa & 13 điều bí mật, lá thư, nhạc và hiệu ứng gốc. Vẫn khóa bằng ngày sinh. |
| **Kho kỉ niệm** | `/kho/` | Thư viện các phiên bản. Mở khóa một lần trong phiên là vào lại không cần nhập lại. |

## Vài nét về bản Noel

- **Cửa vào** (`index.html`): giao diện đêm thông, quả cầu pha lê động, tuyết rơi, nhập ngày sinh 8 chữ số; sai sẽ báo lỗi và tạm khóa 15 giây sau 5 lần thử; tôn trọng `prefers-reduced-motion`.
- **Quả cầu pha lê WebGL2** (`assets/noel/globe-fx.js`): lớp hiệu ứng GPU phủ lên `globe.svg` — lõi tuyết xoáy 3D, bokeh, tinh thể lấp lánh, viền thủy tinh tán sắc quét sáng, sao băng, bụi vàng/hồng/băng quay quanh quỹ đạo, nghiêng theo con trỏ và **chạm để bung `crystal burst`** (vòng sáng + sao flare). Tự dừng khi tắt chuyển động, ẩn tab hoặc cuộn khỏi khung; nếu trình duyệt không có WebGL2 sẽ quay về SVG động gốc.
- **Lá thư mùa đông**: phong bì sáp đỏ, mở ra lá thư 6 đoạn; có nhạc chime nhỏ khi mở.
- **Cây thông 24 điều thương**: cây thông 2D minh hoạ (`assets/noel/winter-fir.svg`) với **21 quả cầu không đánh số** — mỗi quả là một lá thư nhỏ: chạm vào, quả rụng xuống, vỡ thành mảnh pha lê rồi hiện lá thư (lời dặn dò, lời yêu; không hẹn gặp). Quả đã hái **biến mất khỏi cây** cho tới khi lá thư thứ 21 được hái — khi đó cả 21 quả cùng trở lại để đọc lại từ đầu. **3 hộp quà dưới gốc cây** là **3 khung ảnh + 3 khung video template** đang chờ media thật (xem `assets/noel/media/README.md`); hộp đã mở có nắp mở và trái tim vàng. 21 lá thư + 3 món quà = 24 điều thương. Trạng thái mở/lượt hái được lưu trong `localStorage`. Giữa hero và cây có dải chữ chạy (marquee) về mùa đông; đã bỏ thanh tiến độ, nút hái ngẫu nhiên và dòng chúc hoàn tất.
- **Kho kỉ niệm**: giới thiệu 3 thẻ phiên bản (20/10 lưu trữ · 24/12 hiện tại · một mùa nữa đang chờ).
- **Âm thanh**: nhạc hộp Giáng sinh tổng hợp bằng Web Audio (không tải file âm thanh); nút bật/tắt, thanh âm lượng; tự bật sau khi mở khóa nếu trình duyệt cho phép, và bật ở lần chạm đầu tiên nếu bị chặn autoplay.
- **Chuyển động**: nút tạm dừng/bật lại; lựa chọn được nhớ qua `vanvan:motion`; khi tắt, tuyết dừng, quả cầu được đóng băng thành ảnh tĩnh.

## Cấu trúc thư mục

```
index.html                  # Cửa vào Noel + nội dung đã mã hóa
assets/
  bouquet.webp, garden-*.webp   # Hình ảnh bản 20/10
  kho/cover-20-10.webp, cover-noel.webp
  noel/                     # Font tự host, favicon, grain, globe.svg, globe-fx.js, winter-fir.svg (cây chính), nordmann.png & tree.svg (bản cũ), wreath.svg, media/ (khung ảnh & video)
kho/
  index.html                # Kho kỉ niệm
  20-10/index.html          # Bản lưu 20/10 (gate + nội dung đã mã hóa)
```

- Font mới (`Cormorant Garamond`, `Be Vietnam Pro`, `Dancing Script`) được tự host trong `assets/noel/fonts/`; bản lưu 20/10 vẫn dùng Google Fonts như bản gốc.
- Hai tệp HTML có gate đều chứa dữ liệu đã mã hóa; **không có mật khẩu, không có nội dung riêng tư dạng rõ trong repo**.
- `heart_particle.html` là bản nháp cũ được giữ lại, không còn là trang chính.

## Khóa / bộ nhớ trình duyệt

| Khóa | Nơi lưu | Ý nghĩa |
|---|---|---|
| `vanvan:key` | `sessionStorage` | Chìa khóa phiên, để tự mở khóa khi quay lại từ Kho |
| `vanvan:motion` | `localStorage` | `on` / `off` — dùng chung giữa cửa vào, trang Noel và Kho |
| `vanvan:noel:treasures:v1` | `localStorage` | 24 điều thương đã mở + điều xem gần nhất |
| `vanvan:noel:audio:v1` | `localStorage` | Âm lượng và trạng thái muốn phát nhạc |
| `cucu.secret-garden.v1` | `localStorage` | Bộ sưu tập hoa của bản lưu 20/10 |

## Chạy thử & triển khai

Đây là trang tĩnh, không cần build:

```bash
npx serve .
# hoặc: python -m http.server 4173
```

Mở `http://localhost:4173`. Lưu ý: Web Crypto cần `http://localhost` hoặc HTTPS (không mở trực tiếp bằng `file://`).

Dự án được triển khai tự động lên Vercel từ nhánh `main` của GitHub. Bản xem trước public: <https://vanvan-xi.vercel.app>.

## Ghi chú bảo trì

- `index.html` và `kho/20-10/index.html` là **bản build đã mã hóa**; đừng sửa trực tiếp nội dung trang đã giải mã trong đó. Giữ bản nguồn riêng trong workspace `work/` (không đưa lên repo).
- Hiệu ứng cầu pha lê dùng chung cho cả cửa vào (`.globe-rig`) và hero Noel (`#globe-btn`); file `globe-fx.js` tự gắn canvas, tự canh lại kích thước và tự tạm dừng theo class `html.motion-off` (gate) / `body.motion-paused` (trang Noel) cùng khóa `vanvan:motion`. Canvas có `aria-hidden`, `pointer-events:none`; ảnh SVG vẫn giữ alt/fallback.
- Khi thêm phiên bản mới: tạo thư mục `kho/<tên-phiên-bản>/`, thêm thẻ vào `kho/index.html`, cập nhật `assets/kho/` và mục "Kho kỉ niệm" ở trang chính.
- Mã hóa: PBKDF2-SHA-256 310.000 vòng (16-byte salt) → AES-256-GCM (12-byte IV, 128-bit tag); mật khẩu là 8 chữ số ngày sinh.
- Bản 20/10 là ảnh chụp bảo tồn: chỉ khác bản gốc ở đường dẫn asset tuyệt đối, ribbon điều hướng, lưu khóa phiên và bản vá nhỏ để nút nhạc hoạt động khi tự mở khóa.
