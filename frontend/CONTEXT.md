CONTEXT: Frontend (đặt tại `frontend/CONTEXT.md`)

1. Môi trường & Công nghệ
   Build tool: Vite + React + TypeScript.
   Canvas: `konva`, `react-konva` (chia 2 lớp: lớp dưới webcam/ảnh, lớp trên vẽ/sticker).
   AI Client: `@mediapipe/tasks-vision` (HandLandmarker) - WASM đặt tại `public/wasm/`.
   Gọi API Backend bằng đường dẫn từ `.env` (`VITE_API_URL`).
2. Ràng buộc đã chốt
   Giao diện 2 lớp: Frame chụp chỉ lấy từ lớp dưới, số đếm ngược ở lớp trên.
   Cử chỉ & Nút bấm: Mọi cử chỉ (Chụp, Zoom, Vẽ) đều có nút bấm thay thế. Máy trạng thái (ST1) xử lý chống nhiễu/chống chụp nhầm.
   Xem trước & Xác nhận (Undo/Redo): Mọi thao tác cắt, màu, xóa nền đều hiện xem trước. Xác nhận -> ghi vào Lịch sử. Tọa độ nét vẽ quản lý bằng mảng state/ref (về sau đồng bộ backend dạng JSON).
   Không có module "Thống kê" hay "Ghi nhận lượt tải".
3. Các mốc triển khai (Frontend)
   [ ] F1. Khởi tạo: React + Konva + MediaPipe. Chạy được webcam thô.
   [ ] F2. Nhận diện & Cử chỉ: Bắt điểm tay, máy trạng thái (Chờ -> Giữ -> Xác nhận -> Nghỉ).
   [ ] F3. Canvas & Photo Booth: 2 Lớp Konva. Vẽ nét Bezier. Đếm ngược, chụp tạo dải 1, 3, 4 khung.
   [ ] F4. Chỉnh sửa (Undo/Redo): Màu, cắt, xoay, dán sticker. Lưu mảng các bước thao tác (ghi đè state để Hoàn tác).
   [ ] F5. Ghép API Backend: Gọi `/health`, `/api/remove-bg`, quản lý thời gian chờ (timeout), báo lỗi bằng tiếng Việt.

- [x] **F6. Đăng nhập & Thư viện**
- [ ] **F8. Trang quản trị:** [x] Tài khoản (UC07) [ ] Thư viện mẫu [ ] Cấu hình cử chỉ [ ] Giám sát
      [ ] F7. Triển khai & Docker: Viết `Dockerfile` cho Frontend (Nginx) tích hợp vào hệ sinh thái chung.
