# Photo Booth Cử Chỉ – Ứng dụng web chụp và chỉnh sửa ảnh bằng cử chỉ ngón tay

Đồ án 2 – Công nghệ thông tin.

Người dùng đứng trước webcam, dùng bàn tay để chụp ảnh kiểu photo booth, tạo dải ảnh, vẽ và chỉnh sửa ảnh mà không cần chạm chuột. Mọi cử chỉ đều có nút bấm thay thế.

## Tính năng chính

- Chụp ảnh có đếm ngược; tạo ảnh đơn hoặc dải ảnh (photo strip) 3–4 khung.
- Điều khiển bằng cử chỉ: chụp, phóng to/thu nhỏ (chụm hai ngón), vẽ (ngón trỏ). Có cơ chế chống chụp nhầm.
- Biến nét vẽ khép kín thành vùng cắt.
- Chỉnh màu, cắt, xoay, dán sticker ngay trên trình duyệt; xem trước, xác nhận/hủy, Hoàn tác/Làm lại (Undo/Redo).
- Xóa phông nền và làm nét ảnh qua máy chủ (Rembg, OpenCV).
- Đăng nhập để lưu và xem lại ảnh cá nhân; Admin quản lý tài khoản, thư viện mẫu (khung, sticker, bộ lọc), cấu hình cử chỉ và nhật ký sự cố.

## Kiến trúc (mô hình lai)

| Thành phần | Nhiệm vụ |
|---|---|
| **Trình duyệt (Frontend)** | Giao diện 2 lớp (lớp dưới: webcam/ảnh, lớp trên: nét vẽ/sticker/đếm ngược), nhận diện cử chỉ, xử lý ảnh nhẹ |
| **Máy xử lý (Backend)** | Xóa phông nền, làm nét, xác thực, lưu ảnh và cấu hình |
| **Nơi lưu dữ liệu** | SQLite (có thể chuyển PostgreSQL) + thư mục `storage/` cho tệp ảnh |

Tọa độ nét vẽ và vùng cắt lưu dạng JSON trong bảng `BuocChinhSua` để phục vụ Undo/Redo.

## Công nghệ

- **Frontend:** Vite, React, TypeScript, Konva / react-konva, MediaPipe (`@mediapipe/tasks-vision`).
- **Backend:** Python, FastAPI, Uvicorn, SQLAlchemy, Rembg, OpenCV, ONNX Runtime.
- **Triển khai:** Docker, Docker Compose.

## Phân quyền

| Vai trò | Quyền |
|---|---|
| `KHACH_HANG` | Chụp, chỉnh sửa, tải ảnh; đăng nhập (tùy chọn) để lưu/xem lại ảnh |
| `ADMIN` | Quản lý tài khoản, thư viện mẫu, cấu hình cử chỉ, nhật ký sự cố |

## Cấu trúc thư mục

```
photobooth/
├── backend/          # FastAPI + Dockerfile
├── frontend/         # React + Vite + Konva + MediaPipe
├── docs/             # Tài liệu đề tài và sơ đồ UML (docs/uml/)
├── storage/          # Ảnh và CSDL (không đưa lên Git)
└── docker-compose.yml
```

## Triển khai bằng Docker Compose

```bash
cp .env.example .env
docker compose up --build
```

Trước khi chạy, đặt `JWT_SECRET` (khóa ngẫu nhiên) và `ADMIN_PASSWORD` trong `.env`. Mở ứng dụng tại `http://localhost:8080`; kiểm tra backend tại `http://localhost:8080/health`.

## API (hợp đồng hiện tại)

| Phương thức | URL | Mô tả |
|---|---|---|
| GET | `/health` | Kiểm tra trạng thái |
| POST | `/api/remove-bg` | Xóa phông nền (file ≤ 10MB) → PNG RGBA |
| POST | `/api/sharpen?amount=0-3` | Làm nét ảnh → PNG |

Lỗi trả về dạng `{"detail": "..."}` (400, 413, 415).

## Lộ trình

**Backend**
- [x] B1. Docker & `/health`
- [ ] B2. Xử lý ảnh (`/api/remove-bg`, `/api/sharpen`)
- [ ] B3. Cấu trúc CSDL
- [ ] B4. Tài khoản (JWT) & lưu ảnh
- [ ] B5. API quản trị

**Frontend**
- [ ] F1. Khởi tạo React + Konva + MediaPipe
- [ ] F2. Nhận diện cử chỉ & máy trạng thái
- [ ] F3. Canvas 2 lớp & photo booth
- [ ] F4. Chỉnh sửa & Undo/Redo
- [ ] F5. Ghép API backend
- [ ] F6. Đăng nhập & thư viện ảnh
- [ ] F7. Docker/Nginx cho frontend

## Phạm vi

- Web app cho máy tính/laptop có webcam, chạy trên Chrome hoặc Edge; không nhắm tới điện thoại.
- Mục tiêu hiệu năng: khoảng 30–60 FPS.
- Không có module thống kê và không tự động xóa ảnh.

## Tài liệu

- Chủ đề đề tài: [`docs/CONTEXT.md`](docs/CONTEXT.md)
- Backend: [`backend/CONTEXT.md`](backend/CONTEXT.md)
- Sơ đồ UML (lớp, tuần tự, trạng thái, triển khai): [`docs/uml/`](docs/uml/)
