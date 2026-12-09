# CONTEXT: Frontend (đặt tại `frontend/CONTEXT.md`)

## 1. Môi trường và công nghệ
- Build tool: Vite + React + TypeScript.
- Canvas: `konva`, `react-konva` (2 lớp: lớp dưới webcam/ảnh, lớp trên nét vẽ/sticker/đếm ngược).
- Nhận diện tay: `@mediapipe/tasks-vision` (HandLandmarker). Tệp WASM đặt ở `public/wasm/`, mô hình `hand_landmarker.task` ở `public/models/`.
- Gọi API bằng `VITE_API_URL`. Để trống thì gọi cùng nguồn (`/api`, `/health`). Khi chạy dev đặt `VITE_API_URL=http://localhost:8000`.
- Phông: Be Vietnam Pro (chữ giao diện), Bricolage Grotesque (số đếm ngược), cài qua `@fontsource`.

## 2. Ràng buộc đã chốt
- Giao diện 2 lớp: khung chụp chỉ lấy từ lớp dưới, số đếm ngược ở lớp trên.
- Mọi cử chỉ (chụp, zoom, vẽ) đều có nút bấm thay thế. Máy trạng thái ST1 (Chờ, Giữ, Xác nhận, Nghỉ) chống nhiễu và chống chụp nhầm.
- Mọi thao tác cắt, màu, xóa nền đều xem trước, xác nhận mới ghi vào lịch sử (Hoàn tác, Làm lại). Tọa độ nét vẽ quản lý bằng mảng state/ref; khi lưu ảnh gửi lên máy chủ dạng JSON.
- Màn hình dành cho máy tính có webcam, Chrome hoặc Edge. Không có module thống kê hay ghi nhận lượt tải.
- Khi áp khung ảnh: bỏ nền trắng và viền, ảnh khít mép, khung phủ lên toàn ảnh (`ghepPhotoStrip.ts`). Khung mặc định giữ viền trắng.

## 3. Cấu trúc `src/`
| Thư mục | Nội dung |
|---|---|
| `api/` | Gọi backend: `http.ts` (chung, có thời hạn chờ), `xacThuc`, `thuVien`, `thuVienMau`, `xuLyAnh`, `cauHinhCuChi`, `quanTri`, `quanTriMau`, `giamSat` |
| `gesture/` | `nhanDienCuChi`, `nhanDienSoNgon`, `mayTrangThaiST1`, `cauHinhCuChi`, `ghepPhotoStrip` |
| `hooks/` | `useWebcam`, `useCuChi`, `useChupAnh`, `useChinhSua`, `useKhungAnh`, `useThuVienMau`, `useCauHinhCuChi`, `useKiemTraAnhSang`, `useXuLyMayChu`, `useXacThuc` |
| `chinhsua/` | Kiểu và hàm thao tác chỉnh sửa (`chinhSuaAnh.ts`) |
| `components/` | `ManHinhHaiLop` (màn chụp và chỉnh sửa), `CanvasTuongTac`, `CameraNho`, `ThanhTaiKhoan`, `LopPhu`, `DangNhap`, `ThuVienCuaToi`, `NutLuuThuVien`, `TrangQuanTri` và các trang `QuanLyTaiKhoan`, `QuanLyThuVienMau`, `QuanLyCauHinhCuChi`, `GiamSatHeThong` |
| `context/` | Phiên đăng nhập (`XacThucProvider`) |
| `styles/` | `tokens.css` (màu, cỡ chữ, khoảng cách), `manhinh.css` (màn chụp), `phu.css` (tài khoản, lớp phủ, thư viện) |

## 4. Giao diện (đã chốt)
- Bố cục hai cột: trái là sân khấu (webcam) hoặc tờ giấy ảnh khi chỉnh sửa; phải là bàn công cụ (khung ảnh, bút, công cụ chỉnh sửa, xóa nền và làm nét, ảnh đã chụp trong phiên).
- Sân khấu 960x540 co theo cửa sổ bằng `ResizeObserver` và `scale`; chữ HUD không co.
- Dải mờ hai bên sân khấu cho biết vùng 4:3 sẽ được chụp.
- Quy ước màu (trong `tokens.css`): đỏ chỉ dành cho nút chụp và đèn ghi; xanh lơ cho tay và cử chỉ; trắng giấy cho nút chính và nền ảnh; vàng cam cho cảnh báo.
- Khi chỉnh sửa: camera nhỏ (khung xương, việc tay đang làm) dính ở đầu cột phải; thanh Xác nhận/Hủy dính ở đáy cột phải.
- Hỗ trợ `prefers-reduced-motion`.

## 5. Các mốc triển khai (Frontend)
- [x] **F1. Khởi tạo:** React + Konva + MediaPipe, webcam.
- [x] **F2. Nhận diện và cử chỉ:** điểm tay, máy trạng thái ST1.
- [x] **F3. Canvas và photo booth:** 2 lớp Konva, vẽ nét, đếm ngược, chụp ảnh đơn và dải 3, 4 khung.
- [x] **F4. Chỉnh sửa:** màu, cắt, xoay, vẽ, sticker, vùng cắt, Hoàn tác/Làm lại.
- [x] **F5. Ghép API:** `/health`, `/api/remove-bg`, `/api/sharpen`, thời hạn chờ, báo lỗi tiếng Việt.
- [x] **F6. Đăng nhập và thư viện:** đăng nhập, lưu và xem lại ảnh.
- [x] **F7. Docker:** `frontend/Dockerfile` (build rồi Nginx), `nginx.conf` chuyển tiếp `/api` và `/health` sang backend.
- [x] **F8. Trang quản trị:** Tài khoản, Thư viện mẫu, Cấu hình cử chỉ, Giám sát.
- [x] **Thiết kế lại UI/UX:** tokens, màn chụp hai cột, tờ giấy ảnh, tài khoản, lớp phủ, thư viện.

## 6. Docker
- `frontend/Dockerfile` hai giai đoạn: `node:22-alpine` chạy `npm ci` và `npm run build` (gồm `tsc -b`), rồi `nginx:1.27-alpine` phục vụ `dist/`.
- Build với `VITE_API_URL` rỗng. Nginx: chuyển tiếp `/api/` và `/health` tới `http://backend:8000`, `client_max_body_size 12m`, thời hạn chờ 120 s, trả `index.html` cho đường dẫn lạ, cache `/assets/`.
- Truy cập: `http://localhost:8080` (cổng duy nhất mở ra ngoài).

## 7. Việc còn lại / giới hạn đã biết
- Đo FPS và độ chính xác cử chỉ trên máy có webcam thật, ghi vào báo cáo.
- Gói JS lớn hơn 500 kB (chỉ cảnh báo của Vite, chưa tách gói).
- Khi chụp dải nhiều khung, nét vẽ ở lớp trên được in vào mọi khung (cách nhận nét vẽ lúc chụp).
- Nút Phóng +/− chưa có (chỉ có "Về cỡ gốc" và cử chỉ chụm).
