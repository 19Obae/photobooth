# Ứng dụng web chụp và chỉnh sửa ảnh bằng cử chỉ ngón tay (Photo Booth)

Đồ án 2, ngành Công nghệ thông tin. Người dùng đứng trước webcam, dùng bàn tay để chụp ảnh kiểu photo booth (ảnh đơn hoặc dải 3, 4 khung), vẽ và chỉnh sửa ảnh mà không cần chạm chuột. Mọi cử chỉ đều có nút bấm thay thế.

## Tính năng chính

| Nhóm | Nội dung |
|---|---|
| Chụp | Bật webcam, chọn kiểu chụp và khung ảnh, đếm ngược, chụp ảnh đơn hoặc dải 3, 4 khung, xem lại và chụp lại từng khung |
| Cử chỉ | Chụp (chữ V, giữ yên, có chống chụp nhầm), phóng to/thu nhỏ (chụm, mở tay), vẽ (ngón trỏ) |
| Chỉnh sửa | Chỉnh màu và bộ lọc, cắt, xoay, vẽ bút, dán sticker, vẽ nét khép kín để tạo vùng cắt, Hoàn tác/Làm lại |
| Xử lý nâng cao (máy chủ) | Xóa phông nền (Rembg), làm nét (OpenCV) |
| Tài khoản | Đăng ký, đăng nhập, lưu ảnh vào thư viện cá nhân, xem lại, tải về, xóa |
| Quản trị | Quản lý tài khoản, thư viện mẫu (khung, sticker, bộ lọc), cấu hình cử chỉ, giám sát và sao lưu hệ thống |

Phạm vi: máy tính hoặc laptop có webcam, trình duyệt Chrome hoặc Edge. Không nhắm tới điện thoại.

## Kiến trúc

```
Trình duyệt ──► Nginx (cổng 8080)
                 ├─ tệp tĩnh: giao diện React (Konva, MediaPipe chạy ngay trên trình duyệt)
                 └─ /api, /health ──► FastAPI (cổng 8000, chỉ mạng nội bộ)
                                         ├─ Rembg, OpenCV (xóa nền, làm nét)
                                         └─ SQLite + thư mục ảnh (volume "storage")
```

Nhận diện bàn tay và chỉnh màu, cắt, xoay chạy trên trình duyệt. Chỉ xóa nền và làm nét gọi lên máy chủ.

## Công nghệ

- Giao diện: Vite, React, TypeScript, Konva (2 lớp canvas), `@mediapipe/tasks-vision`.
- Máy chủ: Python 3.12, FastAPI, Uvicorn, SQLAlchemy, Rembg (`onnxruntime`), `opencv-python-headless`.
- Cơ sở dữ liệu: SQLite (có thể chuyển PostgreSQL). Ảnh lưu trong thư mục `storage/`, CSDL chỉ giữ đường dẫn và thông tin mô tả.
- Triển khai: Docker, Docker Compose, Nginx.

## Chạy bằng Docker (khuyến nghị)

Yêu cầu: Docker và Docker Compose, hoặc GitHub Codespaces (đã cài sẵn Docker).

1. Tạo tệp `.env` từ mẫu:
   ```bash
   cp .env.example .env
   ```
2. Mở `.env`, điền giá trị thật (không có dấu nháy, không có khoảng trắng quanh dấu `=`):
   ```
   JWT_SECRET=<chuỗi ngẫu nhiên dài>
   ADMIN_EMAIL=admin@photobooth.local
   ADMIN_PASSWORD=<mật khẩu của bạn>
   ```
   Tạo `JWT_SECRET`: `python3 -c "import secrets; print(secrets.token_urlsafe(48))"`
3. Dựng và chạy:
   ```bash
   docker compose up --build
   ```
   Lần đầu mất vài phút vì tải thư viện và mô hình xóa nền (khoảng 176 MB) vào image.
4. Mở `http://localhost:8080` (trên Codespaces: tab **Ports**, mở cổng 8080). Đăng nhập quản trị bằng `ADMIN_EMAIL` và `ADMIN_PASSWORD` trong `.env`.

Lệnh hay dùng:

| Việc | Lệnh |
|---|---|
| Chạy nền | `docker compose up -d` |
| Xem trạng thái | `docker compose ps` |
| Xem nhật ký | `docker compose logs -f --tail 50` |
| Dừng, giữ dữ liệu | `docker compose down` |
| Dừng và xóa toàn bộ dữ liệu | `docker compose down -v` (cẩn thận: mất CSDL và ảnh) |
| Đổi mật khẩu admin | `docker compose exec backend python dat_lai_mat_khau.py` |

Dữ liệu (CSDL, ảnh, bản sao lưu) nằm trong volume `storage`, nên vẫn còn sau khi dừng và chạy lại.

## Chạy không cần Docker (phát triển)

Máy chủ:
```bash
cd backend
python -m venv .venv
.venv\Scripts\activate          # Windows;  Linux/macOS: source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env            # điền JWT_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD
uvicorn app.main:app --reload --port 8000
```
Giao diện (cửa sổ khác):
```bash
cd frontend
npm install
# tạo frontend/.env với dòng:  VITE_API_URL=http://localhost:8000
npm run dev
```
Mở `http://localhost:5173` (phải dùng `localhost`, không dùng `127.0.0.1`, vì CORS mặc định chỉ cho `http://localhost:5173`). Lần đầu chạy, Rembg tải mô hình về máy.

## Biến môi trường (máy chủ)

| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `JWT_SECRET` | (bắt buộc đổi) | Khóa ký phiên đăng nhập |
| `JWT_EXPIRE_MINUTES` | 60 | Thời hạn phiên |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_HO_TEN` | trống | Tài khoản quản trị tạo khi khởi động |
| `CORS_ORIGINS` | `http://localhost:5173` | Nguồn được phép gọi API, phân tách bằng dấu phẩy |
| `MAX_UPLOAD_MB` | 10 | Dung lượng ảnh tải lên tối đa |
| `BAT_DOCS` | `true` (Docker: `false`) | Bật `/docs` để gỡ lỗi |

## Hướng dẫn cử chỉ

| Cử chỉ | Việc làm |
|---|---|
| Giơ chữ V (trỏ + giữa) và giữ yên | Chụp (đếm ngược rồi chụp) |
| Chụm ngón rồi mở ra | Phóng to, thu nhỏ |
| Giơ ngón trỏ | Vẽ (hạ tay để kết thúc nét) |
| Giữ yên số ngón tương ứng (gợi ý hiện ở đầu trang) | Đổi kiểu chụp |

Nếu ánh sáng yếu, hệ thống cảnh báo và gợi ý dùng nút bấm. Quản trị viên chỉnh độ nhạy, thời gian giữ, thời gian đếm ngược trong mục Cấu hình cử chỉ.

## Kịch bản demo (khoảng 8 phút)

1. Mở trang, cho phép webcam. Chỉ ra bố cục hai cột và các số liệu nhận diện ở góc sân khấu.
2. Chọn "Dải 3 khung", chọn một khung ảnh, chụp bằng chữ V. Thể hiện đếm ngược và chống chụp nhầm. Chụp lại một khung.
3. Áp khung ảnh: nền trắng biến mất, khung trở thành viền của ảnh.
4. Chỉnh sửa: chỉnh màu (xem trước, Xác nhận/Hủy), cắt, xoay, vẽ bút, dán sticker, Hoàn tác/Làm lại.
5. Vẽ nét khép kín, bấm "Tạo vùng cắt".
6. Xóa phông nền, làm nét (máy xử lý báo "sẵn sàng"). Tắt máy chủ, thử lại để thấy thông báo lỗi tiếng Việt.
7. Tải ảnh về. Đăng nhập, "Lưu vào thư viện", mở "Thư viện của tôi", tải về, xóa.
8. Đăng nhập quản trị: tài khoản, thư viện mẫu, cấu hình cử chỉ, giám sát và sao lưu.
9. Chứng minh Docker: `docker compose ps` (cả hai dịch vụ chạy tốt), `docker compose down` rồi `up -d`, dữ liệu vẫn còn.

## Cấu trúc thư mục

```
photobooth/
├── docker-compose.yml
├── .env.example            # mẫu biến môi trường (không commit .env)
├── backend/                # FastAPI (xem backend/CONTEXT.md)
│   ├── Dockerfile
│   ├── app/                # main, config, models, routers, tiện ích ảnh, sao lưu
│   ├── dat_lai_mat_khau.py
│   └── storage/            # CSDL và ảnh (không commit)
├── frontend/               # React (xem frontend/CONTEXT.md)
│   ├── Dockerfile
│   ├── nginx.conf
│   └── src/
└── docs/                   # tài liệu, sơ đồ UML
```

## Xử lý sự cố

| Hiện tượng | Cách xử lý |
|---|---|
| `docker compose` báo thiếu `JWT_SECRET` hoặc `ADMIN_...` | Chưa có hoặc chưa điền `.env` |
| Backend `unhealthy` | `docker compose logs backend --tail 50` |
| Trình duyệt không hiện webcam | Cho phép camera cho trang (Chrome/Edge), đóng ứng dụng khác đang dùng camera |
| Gọi API bị chặn khi chạy dev | Mở bằng `http://localhost:5173`, không dùng `127.0.0.1` |
| Xóa nền báo "Máy xử lý chưa chạy" | Kiểm tra backend và bấm "Kiểm tra lại"; lần đầu Rembg cần tải mô hình |
| Nhận diện cử chỉ kém | Tăng ánh sáng, đứng trước nền đơn giản, hoặc dùng nút bấm thay thế |

## Bảo mật khi triển khai

- Không commit `.env`, tệp `.db` và thư mục `storage/` (đã có trong `.gitignore`).
- Đặt `JWT_SECRET` ngẫu nhiên dài và mật khẩu quản trị mạnh. Nếu từng để lộ, đổi ngay.
- Trên Docker, `/docs` đã tắt và cổng 8000 của máy chủ không mở ra ngoài, chỉ cổng 8080 của Nginx.
- Cổng chuyển tiếp trên Codespaces mặc định Private; chỉ chuyển Public khi cần và đã đổi mật khẩu quản trị.

## Kiểm thử và tiêu chí hoàn thành

Điền sau khi đo trên máy có webcam thật:

| Tiêu chí | Kết quả đo |
|---|---|
| Nhận đúng cử chỉ chụp, zoom, vẽ trong ánh sáng bình thường | |
| Tốc độ giao diện (mục tiêu khoảng 30 hình/giây) | |
| Lưu và tải được dải ảnh hoàn chỉnh | |
| `docker compose up --build` chạy được trên máy sạch | |

## Phạm vi đã loại bỏ

Không có module thống kê sử dụng, không có chính sách tự động xóa ảnh, không có mẫu cá nhân và kiểm duyệt mẫu người dùng. Ảnh lưu theo tài khoản và do người dùng tự quản lý.
