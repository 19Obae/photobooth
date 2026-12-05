CONTEXT: Backend (đặt tại `backend/CONTEXT.md`)

1. Dự án & Môi trường
   Backend phục vụ xử lý ảnh nặng (Rembg, OpenCV), quản lý CSDL (SQLite/PostgreSQL) cho tài khoản, ảnh, cấu hình.
   Triển khai: Bắt buộc sử dụng Docker (Dockerfile & `docker-compose.yml`).
   Framework: FastAPI + Uvicorn.
   Thư viện: `opencv-python-headless`, `rembg`, `onnxruntime`, `sqlalchemy`.
2. Ràng buộc đã chốt
   Tác nhân: 2 vai trò `KHACH_HANG` và `ADMIN`.
   CSDL: SQLite (hoặc PostgreSQL trong Docker container). Dữ liệu nét vẽ, vùng cắt được lưu bằng JSON trong bảng `BuocChinhSua` (không tạo bảng phụ).
   Không tự động xóa ảnh. Ảnh được lưu cố định vào thư mục `storage/` và CSDL khi người dùng đồng ý.
3. Quy tắc code
   Code tiếng Việt (comment, detail lỗi).
   Nạp model AI 1 lần lúc startup.
   Các task nặng (Rembg, OpenCV) chạy bằng `run_in_threadpool` hoặc `def` thường để không chặn Event Loop.
   Trả lỗi dạng `{"detail": "Lý do tiếng Việt..."}`.
   Cấu hình qua Biến môi trường `.env`.
4. Hợp đồng API (Khớp với Frontend)
   Phương thức, URL Nhận Trả về
   `GET /health` (Kiểm tra trạng thái sẵn sàng) `200 {"status":"ok"}`
   `POST /api/remove-bg` `multipart/form-data`, file (max 10MB) `200 image/png` (RGBA)
   `POST /api/sharpen` file, query `amount` (0-3) `200 image/png`
   Lỗi trả về: 400 (hỏng), 413 (quá lớn), 415 (sai loại).
5. Lộ trình hoàn thành (Backend)

- [x] **B3. CSDL (SQLAlchemy):** 14 bảng, danh mục VaiTro/TrangThaiAnh/LoaiThaoTac/LoaiMau.
- [x] **B4. Tài khoản & Lưu ảnh:** JWT, đăng ký/đăng nhập, lưu/xem/tải/xóa ảnh.
- [x] **B5a. Quản trị tài khoản (UC07):** `/api/admin/users` (danh sách, khóa/mở khóa, xóa).
- [ ] **B5b. Thư viện mẫu (UC08)** - [ ] **B5c. Cấu hình cử chỉ (UC09)** - [ ] **B5d. Nhật ký sự cố (UC10)**

6. Lệnh chạy (Docker)

```bash
docker-compose up --build
```
