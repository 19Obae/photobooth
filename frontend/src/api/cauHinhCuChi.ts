import type { CauHinhCuChi } from "../gesture/cauHinhCuChi";
import { goiApi } from "./http";

interface CauHinhMayChu {
  do_nhay_chum_ngon: number;
  thoi_gian_dem_nguoc_giay: number;
  kieu_cu_chi_chup: string;
  thoi_gian_giu_on_dinh_ms: number;
  khoang_nghi_giua_hai_lan_chup_ms: number;
  nguong_nhan_biet_cu_chi: number;
}

const tuMayChu = (c: CauHinhMayChu): CauHinhCuChi => ({
  doNhayChumNgon: c.do_nhay_chum_ngon,
  thoiGianDemNguocGiay: c.thoi_gian_dem_nguoc_giay,
  kieuCuChiChup: "V_SIGN",
  thoiGianGiuOnDinhMs: c.thoi_gian_giu_on_dinh_ms,
  khoangNghiGiuaHaiLanChupMs: c.khoang_nghi_giua_hai_lan_chup_ms,
  nguongNhanBietCuChi: c.nguong_nhan_biet_cu_chi,
});

const sangMayChu = (c: CauHinhCuChi): CauHinhMayChu => ({
  do_nhay_chum_ngon: c.doNhayChumNgon,
  thoi_gian_dem_nguoc_giay: c.thoiGianDemNguocGiay,
  kieu_cu_chi_chup: c.kieuCuChiChup,
  thoi_gian_giu_on_dinh_ms: c.thoiGianGiuOnDinhMs,
  khoang_nghi_giua_hai_lan_chup_ms: c.khoangNghiGiuaHaiLanChupMs,
  nguong_nhan_biet_cu_chi: c.nguongNhanBietCuChi,
});

const doc = async (res: Response) => tuMayChu((await res.json()) as CauHinhMayChu);

/** Công khai: khách đọc lúc mở trang */
export const layCauHinhCuChi = (signal?: AbortSignal) => goiApi("/api/gesture-config", { signal, hanMs: 10_000 }, doc);

export const luuCauHinhCuChi = (c: CauHinhCuChi, signal?: AbortSignal) =>
  goiApi("/api/admin/gesture-config", { method: "PUT", json: sangMayChu(c), signal }, doc);

export const khoiPhucCauHinhCuChi = (signal?: AbortSignal) =>
  goiApi("/api/admin/gesture-config/reset", { method: "POST", signal }, doc);