export interface CauHinhCuChi {
  doNhayChumNgon: number;             // ngưỡng tỉ lệ chụm: lớn hơn = dễ nhận chụm hơn
  thoiGianDemNguocGiay: number;       // dùng ở F3
  kieuCuChiChup: "V_SIGN";
  thoiGianGiuOnDinhMs: number;        // phải giữ V-sign liên tục chừng này ms
  khoangNghiGiuaHaiLanChupMs: number; // nghỉ sau mỗi lệnh chụp
  nguongNhanBietCuChi: number;        // độ tin cậy tối thiểu của MediaPipe (0-1)
}

export const CAU_HINH_MAC_DINH: CauHinhCuChi = {
  doNhayChumNgon: 0.35,
  thoiGianDemNguocGiay: 3,
  kieuCuChiChup: "V_SIGN",
  thoiGianGiuOnDinhMs: 1000,
  khoangNghiGiuaHaiLanChupMs: 3000,
  nguongNhanBietCuChi: 0.85,
};