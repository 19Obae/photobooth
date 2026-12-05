import { docBlob, docJson, goiApi } from "./http";

export interface MayXuLy {
  san_sang: boolean;
  dang_nap: boolean;
  lan_nap_cuoi: string | null;
  so_lan_xu_ly: number;
  so_lan_loi: number;
  thoi_gian_trung_binh_ms: number | null;
}
export interface TrangThaiHeThong {
  may_xu_ly: MayXuLy;
  thoi_gian_chay_giay: number;
  so_tai_khoan: number;
  so_anh_da_luu: number;
  dung_luong_luu_tru_mb: number;
  kich_thuoc_csdl_mb: number;
  so_su_co_24h: number;
  sao_luu_gan_nhat: string | null;
}
export interface BanSaoLuu {
  ten: string;
  kich_thuoc_mb: number;
  thoi_gian: string;
}
export type LoaiSuCo = "HE_THONG" | "XU_LY_ANH" | "MAY_XU_LY" | "SAO_LUU";
export interface SuCo {
  ma_nhat_ky: string;
  thoi_gian_phat_sinh: string;
  loai_su_co: LoaiSuCo;
  thong_bao_loi_tieng_viet: string;
  thoi_gian_xu_ly_anh_ms: number | null;
  ma_nguoi_dung: string | null;
}
export interface DanhSachSuCo {
  tong: number;
  muc: SuCo[];
}

const GOC = "/api/admin/maintenance";

export const layTrangThaiHeThong = (signal?: AbortSignal) =>
  goiApi(`${GOC}/status`, { signal, hanMs: 15_000 }, docJson<TrangThaiHeThong>);

export const khoiDongLaiMayXuLy = (signal?: AbortSignal) =>
  goiApi(`${GOC}/processor/restart`, { method: "POST", signal, hanMs: 180_000 }, docJson<MayXuLy>);

export const layDanhSachSaoLuu = (signal?: AbortSignal) => goiApi(`${GOC}/backups`, { signal }, docJson<BanSaoLuu[]>);

export const taoBanSaoLuu = (signal?: AbortSignal) =>
  goiApi(`${GOC}/backups`, { method: "POST", signal, hanMs: 300_000 }, docJson<BanSaoLuu>);

/** Bản sao lưu cần token nên tải bằng fetch rồi lưu bằng blob */
export const taiBanSaoLuu = (ten: string, signal?: AbortSignal) =>
  goiApi(`${GOC}/backups/${encodeURIComponent(ten)}`, { signal, hanMs: 300_000 }, docBlob);

export function layNhatKySuCo(tuyChon: { loai: LoaiSuCo | ""; limit: number; offset: number }, signal?: AbortSignal) {
  const tham = new URLSearchParams({ limit: String(tuyChon.limit), offset: String(tuyChon.offset) });
  if (tuyChon.loai) tham.set("loai_su_co", tuyChon.loai);
  return goiApi(`${GOC}/incidents?${tham}`, { signal }, docJson<DanhSachSuCo>);
}