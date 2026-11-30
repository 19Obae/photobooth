\# CONTEXT: Frontend



\## 1. Công nghệ

\- Vite + React 19 + TypeScript, ESLint (React Compiler rules bật sẵn).

\- Canvas: `konva`, `react-konva` (2 lớp: dưới = webcam, trên = nét vẽ/khung xương/tiến trình).

\- AI: `@mediapipe/tasks-vision` (HandLandmarker, `numHands: 1`, GPU trước, lỗi thì CPU).

\- Assets cục bộ: `public/wasm/` (4 file vision\_wasm\_\*), `public/models/hand\_landmarker.task` (\~7,8 MB).

\- Biến môi trường: `VITE\_API\_URL` (trong `.env`, mẫu ở `.env.example`).



\## 2. Cấu trúc
src/

├── App.tsx # render ManHinhHaiLop

├── components/ManHinhHaiLop.tsx # màn hình chính, 2 lớp Konva, nền mờ, nút

├── hooks/

│ ├── useWebcam.ts # UC01.1: bật webcam, TrangThaiWebcam (E1, E2)

│ ├── useCuChi.ts # nạp HandLandmarker, chạy vòng nhận diện, ST1

│ └── useKiemTraAnhSang.ts # SF05: đo độ sáng từ khung webcam

└── gesture/

├── cauHinhCuChi.ts # CauHinhCuChi + CAU\_HINH\_MAC\_DINH

├── nhanDienCuChi.ts # laVSign, laNgonTroGio, phanLoaiCuChi, tinhDoChumToanBan, mucPhongTuChum

└── mayTrangThaiST1.ts # MayTrangThaiST1: Chờ → Đang giữ → Xác nhận → Khoảng nghỉ


\## 3. Cử chỉ đã chốt

| Cử chỉ | Nhận diện | Hành động | Màu khung |

|---|---|---|---|

| Chụp | V-sign (trỏ + giữa duỗi, 3 ngón còn lại gập) | Giữ 0,7 s → phát lệnh chụp, nghỉ 3 s, phải hạ tay mới chụp tiếp | vàng `#ffd400` |

| Zoom | Một tay, không thuộc hai nhóm trên | Chụm càng sâu càng phóng to (0,6x–3x), mở càng rộng càng nhỏ | xanh dương `#00c8ff` |

| Vẽ | Chỉ ngón trỏ duỗi | Ghi đầu ngón trỏ (landmark 8) thành nét hồng; đổi cử chỉ thì tách nét | hồng `#ff4fd8` |

| (không cử chỉ) | Tay có nhưng không khớp | — | xanh lá `#00ff88` |



Nút thay thế: "Chụp (nút)" phát cùng lệnh chụp, "Xóa nét \& đặt lại" xóa nét và đưa phóng về 1x.



\## 4. Ngưỡng hiện hành (cần chỉnh khi thử thật)

| Tham số | File | Giá trị |

|---|---|---|

| `thoiGianGiuOnDinhMs` | cauHinhCuChi.ts | 700 |

| `khoangNghiGiuaHaiLanChupMs` | cauHinhCuChi.ts | 3000 |

| `nguongNhanBietCuChi` | cauHinhCuChi.ts | 0,6 |

| `NGUONG\_GIAN\_NGON` (V-sign) | nhanDienCuChi.ts | 0,3 |

| `HE\_SO\_DUOI` | nhanDienCuChi.ts | 1,1 |

| `CHUM\_TOAN\_MAX` / `MO\_TOAN\_MIN` | nhanDienCuChi.ts | 0,35 / 0,9 |

| `MUC\_PHONG\_MIN` / `MAX` | nhanDienCuChi.ts | 0,6 / 3 |

| `NGUONG\_YEU` / `NGUONG\_DU` (sáng) | useKiemTraAnhSang.ts | 60 / 80 |



\## 5. Quy ước kỹ thuật (tránh lỗi đã gặp)

\- Không đọc `ref.current` trong lúc render. Dữ liệu đổi mỗi khung đặt trong ref (`thongTinRef`), vòng vẽ dùng `Konva.Animation`.

\- Không set state mỗi khung trừ khi cần hiển thị; FPS và mức phóng cập nhật mỗi giây.

\- Lật gương chỉ một chỗ: CSS `scaleX(-1)` trên container canvas (`LAT\_GUONG`). Không dùng `scaleX` của Konva.

\- Chống `NaN`: mọi giá trị đưa vào Konva phải kiểm tra `Number.isFinite`.

\- Nền mờ: thẻ `<video>` thứ hai cùng luồng webcam, `blur(24px)`, lấp vùng khi thu nhỏ.



\## 6. Hạn chế đã biết

\- Zoom chỉ phóng theo tâm màn hình, không theo vị trí tay.

\- Nét vẽ và trạng thái chỉ ở bộ nhớ, chưa lưu CSDL (F4/B3).

\- Chưa có đếm ngược, chụp khung, ghép photo strip (F3).

\- Cảnh báo ánh sáng chỉ là gợi ý, không chặn nhận diện.



\## 7. Trạng thái mốc

\- \[x] F1. Khởi tạo, webcam 2 lớp, E1/E2 UC01.1

\- \[x] F2. HandLandmarker, ST1, cử chỉ chụp/zoom/vẽ, SF05

\- \[ ] F3. Đếm ngược (SF01), chụp khung, photo strip 1/3/4 khung

\- \[ ] F4. Chỉnh sửa, Undo/Redo

\- \[ ] F5. Ghép API backend

\- \[ ] F6. Đăng nhập, thư viện

\- \[ ] F7. Dockerfile (Nginx) cho frontend

