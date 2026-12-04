import { boQua, docJson, goiApi } from "./http";
import type { NguoiDung } from "./xacThuc";

export interface NguoiDungQuanTri extends NguoiDung {
  bi_khoa: boolean;
  so_anh: number;
  lan_dang_nhap_cuoi: string | null;
}
export interface DanhSachTaiKhoan {
  tong: number;
  muc: NguoiDungQuanTri[];
}

export function layDanhSachTaiKhoan(
  tuyChon: { q: string; limit: number; offset: number },
  signal?: AbortSignal,
) {
  const tham = new URLSearchParams({ limit: String(tuyChon.limit), offset: String(tuyChon.offset) });
  if (tuyChon.q) tham.set("q", tuyChon.q);
  return goiApi(`/api/admin/users?${tham}`, { signal }, docJson<DanhSachTaiKhoan>);
}

export const doiKhoaTaiKhoan = (ma: string, biKhoa: boolean, signal?: AbortSignal) =>
  goiApi(
    `/api/admin/users/${encodeURIComponent(ma)}/khoa`,
    { method: "PUT", json: { bi_khoa: biKhoa }, signal },
    docJson<NguoiDungQuanTri>,
  );

export const xoaTaiKhoan = (ma: string, signal?: AbortSignal) =>
  goiApi(`/api/admin/users/${encodeURIComponent(ma)}`, { method: "DELETE", signal }, boQua);