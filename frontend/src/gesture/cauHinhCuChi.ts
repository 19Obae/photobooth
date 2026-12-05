export interface CauHinhCuChi {
  doNhayChumNgon: number;             // chụm đến mức này là phóng to tối đa: lớn hơn = chụm nhẹ cũng đủ
  thoiGianDemNguocGiay: number;       // đếm ngược mỗi khung chụp (F3)
  kieuCuChiChup: "V_SIGN";
  thoiGianGiuOnDinhMs: number;        // phải giữ V-sign liên tục chừng này ms
  khoangNghiGiuaHaiLanChupMs: number; // nghỉ sau mỗi lệnh chụp
  nguongNhanBietCuChi: number;        // độ tin cậy tối thiểu của MediaPipe (0-1)
}

// Phải khớp backend/app/mac_dinh_cu_chi.py
export const CAU_HINH_MAC_DINH: CauHinhCuChi = {
  doNhayChumNgon: 0.35,
  thoiGianDemNguocGiay: 10,
  kieuCuChiChup: "V_SIGN",
  thoiGianGiuOnDinhMs: 1000,
  khoangNghiGiuaHaiLanChupMs: 3000,
  nguongNhanBietCuChi: 0.85,
};

export type KhoaCauHinh = Exclude<keyof CauHinhCuChi, "kieuCuChiChup">;
export interface MoTaTruong {
  khoa: KhoaCauHinh;
  nhan: string;
  donVi: string;
  min: number;
  max: number;
  buoc: number;
  nguyen: boolean;
  ghiChu: string;
}

// Khoảng giá trị phải khớp CauHinhCuChiIn ở backend/app/schemas.py
export const CAC_TRUONG_CAU_HINH: MoTaTruong[] = [
  { khoa: "nguongNhanBietCuChi", nhan: "Ngưỡng nhận biết bàn tay", donVi: "", min: 0.5, max: 0.95, buoc: 0.01, nguyen: false,
    ghiChu: "Cao hơn: ít nhận nhầm nhưng khó nhận tay hơn." },
  { khoa: "thoiGianGiuOnDinhMs", nhan: "Thời gian giữ cử chỉ chụp", donVi: "ms", min: 200, max: 2000, buoc: 50, nguyen: true,
    ghiChu: "Phải giữ V-sign liên tục chừng này mới chụp." },
  { khoa: "khoangNghiGiuaHaiLanChupMs", nhan: "Khoảng nghỉ sau mỗi lệnh chụp", donVi: "ms", min: 1000, max: 10000, buoc: 500, nguyen: true,
    ghiChu: "Trong lúc nghỉ, cử chỉ chụp bị bỏ qua." },
  { khoa: "thoiGianDemNguocGiay", nhan: "Thời gian đếm ngược mỗi khung", donVi: "giây", min: 3, max: 30, buoc: 1, nguyen: true,
    ghiChu: "Áp dụng cho mọi kiểu chụp." },
  { khoa: "doNhayChumNgon", nhan: "Độ nhạy chụm ngón (zoom)", donVi: "", min: 0.2, max: 0.6, buoc: 0.01, nguyen: false,
    ghiChu: "Lớn hơn: chụm nhẹ cũng đã phóng to tối đa." },
];