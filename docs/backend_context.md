# CONTEXT: Backend (đặt tại `backend/CONTEXT.md`)

## 1. Dự án và môi trường
- Backend phục vụ xử lý ảnh nặng (Rembg, OpenCV), quản lý CSDL (SQLite, có thể chuyển PostgreSQL) cho tài khoản, ảnh, mẫu, cấu hình, nhật ký.
- Framework: FastAPI + Uvicorn, Python 3.12.
- Thư viện chính: `rembg`, `onnxruntime`, `opencv-python-headless`, `sqlalchemy`, `pydantic-settings`, `argon2-cffi` (băm mật khẩu), `PyJWT` (phiên đăng nhập), `pillow`, `numpy`. Phiên bản được ghim trong `requirements.txt`.
- Triển khai: Docker (đã xong). `backend/Dockerfile` do `docker-compose.yml` ở thư mục gốc gọi. Xem mục 6.

## 2. Ràng buộc đã chốt
- Tác nhân: 2 vai trò `KHACH_HANG` và `ADMIN`.
- CSDL: SQLite. Tọa độ nét vẽ và vùng cắt lưu bằng JSON trong cột `thamSoThayDoi` của bảng `BuocChinhSua`, không tạo bảng phụ.
- Không tự động xóa ảnh. Ảnh chỉ được lưu vào `storage/` và CSDL khi người dùng đồng ý (đã đăng nhập và xác nhận).
- Đã loại bỏ khỏi phạm vi: thống kê sử dụng, chính sách lưu ảnh, mẫu cá nhân (UC11), kiểm duyệt mẫu người dùng (UC12).

## 3. Quy tắc code
- Code tiếng Việt (chú thích, `detail` lỗi).
- Nạp mô hình AI một lần lúc khởi động (`lifespan` trong `main.py`).
- Tác vụ nặng (Rembg, OpenCV) chạy bằng `run_in_threadpool` hoặc hàm `def` thường, không chặn event loop.
- Lỗi trả dạng `{"detail": "Lý do tiếng Việt..."}`.
- Cấu hình qua biến môi trường hoặc `.env` (lớp `CauHinh` trong `app/config.py`).
- Sự cố hệ thống ghi vào bảng `NhatKySuCo` (`app/nhat_ky.py`).

## 4. Cấu hình (biến môi trường)
| Biến | Mặc định | Ghi chú |
|---|---|---|
| `DATABASE_URL` | `sqlite:///./storage/app.db` | Docker: `sqlite:////srv/storage/app.db` |
| `STORAGE_DIR` | `./storage` | Docker: `/srv/storage` (volume) |
| `CORS_ORIGINS` | `http://localhost:5173` | Phân tách bằng dấu phẩy. Docker đi qua Nginx cùng nguồn nên ít khi cần |
| `MAX_UPLOAD_MB` | 10 | Giới hạn ảnh tải lên |
| `JWT_SECRET` | giá trị mẫu | BẮT BUỘC đổi khi triển khai |
| `JWT_EXPIRE_MINUTES` | 60 | |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_HO_TEN` | trống | Tạo tài khoản quản trị khi khởi động |
| `BAT_DOCS` | `true` | `false` tắt `/docs`, `/redoc`, `/openapi.json` (Docker đặt `false`) |

## 5. Hợp đồng API (khớp Frontend)
Xác thực bằng JWT (`Authorization: Bearer ...`). "Khách" nghĩa là cần đăng nhập, "Admin" nghĩa là vai trò `ADMIN`.

| Phương thức, URL | Quyền | Mô tả |
|---|---|---|
| `GET /health` | công khai | `200 {"status":"ok"}` |
| `POST /api/remove-bg` | công khai | `multipart/form-data`, file tối đa 10 MB, trả `image/png` (RGBA) |
| `POST /api/sharpen` | công khai | file, query `amount` (0 đến 3), trả `image/png` |
| `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me` | công khai / Khách | Đăng ký, đăng nhập, thông tin phiên |
| `POST /api/photos`, `GET /api/photos`, `GET /api/photos/{ma}/file`, `DELETE /api/photos/{ma}` | Khách | Lưu, liệt kê, tải, xóa ảnh của chính mình |
| `GET /api/templates`, `GET /api/templates/{ma}/file` | công khai | Thư viện mẫu đã đăng (khung, sticker, bộ lọc) |
| `GET /api/gesture-config` | công khai | Cấu hình cử chỉ hiện hành |
| `GET /api/admin/users`, `PUT /api/admin/users/{ma}/khoa`, `DELETE /api/admin/users/{ma}` | Admin | Quản lý tài khoản (UC07) |
| `GET/POST /api/admin/templates`, `PUT/DELETE /api/admin/templates/{ma}`, `PUT .../duyet`, `GET .../file` | Admin | Quản lý thư viện mẫu (UC08) |
| `PUT /api/admin/gesture-config`, `POST /api/admin/gesture-config/reset` | Admin | Cấu hình cử chỉ, khôi phục mặc định (UC09) |
| `GET /api/admin/maintenance/status`, `POST .../processor/restart`, `GET/POST .../backups`, `GET .../backups/{ten}`, `GET .../incidents` | Admin | Giám sát, khởi động lại máy xử lý, sao lưu, nhật ký sự cố (UC10) |

Mã lỗi thường gặp: 400 (tệp hỏng hoặc dữ liệu sai), 401/403 (chưa đăng nhập hoặc không đủ quyền), 413 (quá lớn), 415 (sai loại tệp). Sao lưu giữ tối đa 5 bản (`photobooth-YYYYMMDD-HHMMSS.zip`) trong `storage/backups/`.

## 6. Cơ sở dữ liệu (14 bảng)
Danh mục: `VaiTro`, `TrangThaiAnh` (`TAM_THOI`, `DA_LUU`, `DA_XOA`), `LoaiThaoTac`, `LoaiMau`.
Dữ liệu: `NguoiDung`, `LichSuDangNhap`, `Anh`, `DaiAnhPhotoStrip`, `KhungAnhDon`, `LichSuChinhSua`, `BuocChinhSua` (JSON), `MauThuVien`, `CauHinhCuChi`, `NhatKySuCo`.
Khởi tạo bảng, dữ liệu danh mục và tài khoản admin: `app/khoi_tao.py`.

## 7. Docker
- Image dựng từ `python:3.12-slim`. Mô hình xóa nền (`u2net`) được tải sẵn lúc build vào `/opt/u2net`, nên khởi động không cần mạng.
- Chạy bằng user thường `appuser`. Dữ liệu ở `/srv/storage` (volume tên `storage`), giữ lại khi xóa container.
- Có `HEALTHCHECK` gọi `/health`. Cổng 8000 chỉ mở trong mạng nội bộ của Compose; trình duyệt đi qua Nginx (cổng 8080) của frontend.
- Chạy cả hệ thống (từ thư mục gốc repo): `docker compose up --build`.
- Đổi mật khẩu admin: `docker compose exec backend python dat_lai_mat_khau.py`.
- Không đưa `.env`, `*.db`, `storage/` lên Git.

## 8. Lộ trình hoàn thành (Backend)
- [x] **B1. Docker và cơ bản:** `Dockerfile`, `docker-compose.yml`, `/health` chạy qua Docker.
- [x] **B2. Xử lý ảnh:** `/api/remove-bg`, `/api/sharpen`, không chặn event loop, bắt lỗi kích thước và loại tệp.
- [x] **B3. CSDL (SQLAlchemy):** 14 bảng, danh mục.
- [x] **B4. Tài khoản và lưu ảnh:** JWT, đăng ký, đăng nhập, lưu, xem, tải, xóa ảnh.
- [x] **B5. Quản trị:** tài khoản (UC07), thư viện mẫu (UC08), cấu hình cử chỉ (UC09), giám sát, sao lưu và nhật ký sự cố (UC10).
- Đã loại: UC11, UC12 (mẫu cá nhân và kiểm duyệt).

## 9. Việc còn lại liên quan backend
- Đo và ghi lại thời gian xử lý xóa nền, làm nét trong báo cáo.
- Cập nhật tài liệu UML (sơ đồ triển khai khớp bản Docker).
