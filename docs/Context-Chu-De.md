# CONTEXT: Chủ đề đề tài (đặt tại `docs/CONTEXT.md`)

## 0. Cách dùng file này
- File này chỉ mô tả **đề tài là gì, giải quyết việc gì, cho ai, theo quy trình nào**.
- Phần công nghệ nằm ở `frontend/CONTEXT.md` và `backend/CONTEXT.md`.
- Khi có thay đổi về phạm vi hay yêu cầu, sửa ở đây trước.

## 1. Tên đề tài
**Ứng dụng web chụp và chỉnh sửa ảnh bằng cử chỉ ngón tay** (Đồ án 2, Công nghệ thông tin).
Tóm tắt: người dùng đứng trước webcam, dùng bàn tay để chụp ảnh kiểu photo booth, tạo dải ảnh, vẽ và chỉnh sửa ảnh mà không cần chạm chuột.

## 2. Bối cảnh và vấn đề
- Nhu cầu chụp ảnh photo booth ghép dải ảnh đang phổ biến.
- Phần mềm hiện tại đòi hỏi thao tác chuột/phím phức tạp khi đang đứng xa máy.
- Cần một ứng dụng gọn nhẹ, chụp và chỉnh ảnh bằng cử chỉ tay không chạm.

## 3. Mục tiêu
1. Chụp ảnh kiểu photo booth có đếm ngược và tạo photo strip 3-4 khung (hoặc ảnh đơn).
2. Điều khiển bằng cử chỉ bàn tay: chụp, phóng to thu nhỏ, vẽ.
3. Chỉnh sửa ảnh đơn giản (màu, cắt, xoay, dán sticker) và xử lý nâng cao (xóa nền, làm nét).
4. Lưu ảnh tạm thời và cho phép đăng nhập để lưu trữ/xem lại ảnh lâu dài.
5. Chạy mượt (30-60 FPS) và triển khai trên môi trường Docker.

## 4. Đối tượng tham gia
Hệ thống có **hai tác nhân** duy nhất:
| Đối tượng | Việc làm hằng ngày |
|---|---|
| **Khách hàng** | Mở trang, chụp bằng cử chỉ, chỉnh sửa, vẽ, xóa nền, tải ảnh về. Đăng nhập để lưu ảnh vào tài khoản và xem lại các hình đã chụp ở những lần sau. |
| **Quản trị viên (Admin)** | Quản lý tài khoản người dùng; thêm/sửa/xóa thư viện mẫu (khung, sticker, bộ lọc màu); chỉnh cấu hình cử chỉ hệ thống; giám sát lỗi. |

*Lưu ý: Mọi cử chỉ đều có nút bấm thay thế.*

## 5. Luồng sử dụng chính của khách
1. Cho phép dùng webcam -> Chọn kiểu chụp & mẫu khung.
2. Làm cử chỉ chụp -> Đếm ngược -> Chụp -> Lặp lại cho đủ khung.
3. Xem lại dải ảnh, chụp lại nếu cần.
4. Chỉnh sửa (màu, cắt, xoay, vẽ, xóa nền...). Xem trước, xác nhận/hủy, Undo/Redo.
5. Tải ảnh về hoặc Đăng nhập để lưu vào CSDL cá nhân.

## 6. Chức năng cốt lõi (Bắt buộc)
1. Chụp ảnh đếm ngược và tạo photo strip.
2. Điều khiển bằng cử chỉ và nút bấm thay thế.
3. Biến nét vẽ khép kín thành vùng cắt (xác nhận qua nút).
4. Chỉnh màu, cắt, xoay, dán sticker.
5. Xóa phông nền, làm nét ảnh (AI Server).
6. Hoàn tác/Làm lại (Undo/Redo) thao tác.

## 7. Chức năng quản lý
7. Tài khoản (Khách hàng, Admin).
8. Thư viện ảnh cá nhân (Lưu, xem lại, xóa).
9. Quản lý thư viện mẫu (Admin).
10. Cấu hình cử chỉ và Nhật ký sự cố (Admin).
*(Đã loại bỏ Thống kê sử dụng và Chính sách tự động xóa ảnh lưu trữ).*

## 8. Dữ liệu cần quản lý
| Nhóm | Nội dung |
|---|---|
| Tài khoản & Vai trò | `KHACH_HANG` và `ADMIN`. Thông tin đăng nhập, lịch sử. |
| Ảnh & Chỉnh sửa | Ảnh gốc, ảnh chỉnh sửa, dải ảnh, trạng thái (`TAM_THOI`, `DA_LUU`, `DA_XOA`). Lịch sử các bước Undo/Redo (tọa độ nét vẽ/vùng cắt lưu trực tiếp bằng JSON). |
| Thư viện mẫu | Khung ảnh, sticker, bộ lọc màu. |
| Cấu hình | Độ nhạy, thời gian đếm ngược, ngưỡng cử chỉ. |

## 9. Phạm vi, giới hạn
- Web app chạy trên máy tính/laptop có webcam, không nhắm tới điện thoại.
- Triển khai toàn bộ bằng **Docker**.
- Ảnh lưu trữ tồn tại theo tài khoản, người dùng tự quản lý (không có cơ chế tự xóa).