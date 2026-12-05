import { boQua, docBlob, docJson, goiApi } from "./http";
import type { LoaiMau, MauCongKhai, ThamSoBoLoc } from "./thuVienMau";

export interface MauQuanTri extends MauCongKhai {
  da_duyet_dang: boolean;
  thoi_gian_them: string;
}
export interface DuLieuMau {
  loai: LoaiMau;
  tenMau: string;
  muaHoacSuKien: string;
  thamSo: ThamSoBoLoc | null; // chỉ dùng cho bộ lọc màu
  tep: File | null; // chỉ dùng cho khung ảnh và sticker
}

export function layDanhSachMauQuanTri(
  loc: { loai?: LoaiMau; trangThai?: "cho_duyet" | "da_duyet" },
  signal?: AbortSignal,
) {
  const tham = new URLSearchParams();
  if (loc.loai) tham.set("loai", loc.loai);
  if (loc.trangThai) tham.set("trang_thai", loc.trangThai);
  const chuoi = tham.toString();
  return goiApi(`/api/admin/templates${chuoi ? `?${chuoi}` : ""}`, { signal }, docJson<MauQuanTri[]>);
}

function taoForm(g: DuLieuMau, laThem: boolean): FormData {
  const f = new FormData();
  if (laThem) f.append("loai", g.loai);
  f.append("ten_mau", g.tenMau);
  f.append("mua_hoac_su_kien", g.muaHoacSuKien);
  if (g.thamSo) f.append("tham_so", JSON.stringify(g.thamSo));
  if (g.tep) f.append("tep", g.tep);
  return f;
}

export const themMau = (g: DuLieuMau, signal?: AbortSignal) =>
  goiApi("/api/admin/templates", { method: "POST", form: taoForm(g, true), hanMs: 60_000, signal }, docJson<MauQuanTri>);

export const suaMau = (ma: string, g: DuLieuMau, signal?: AbortSignal) =>
  goiApi(
    `/api/admin/templates/${encodeURIComponent(ma)}`,
    { method: "PUT", form: taoForm(g, false), hanMs: 60_000, signal },
    docJson<MauQuanTri>,
  );

export const duyetMau = (ma: string, daDuyet: boolean, signal?: AbortSignal) =>
  goiApi(
    `/api/admin/templates/${encodeURIComponent(ma)}/duyet`,
    { method: "PUT", json: { da_duyet_dang: daDuyet }, signal },
    docJson<MauQuanTri>,
  );

export const xoaMau = (ma: string, signal?: AbortSignal) =>
  goiApi(`/api/admin/templates/${encodeURIComponent(ma)}`, { method: "DELETE", signal }, boQua);

/** Mẫu chờ duyệt chưa công khai nên admin phải tải kèm token */
export const taiTepMauQuanTri = (ma: string, kichThuoc: "goc" | "nho", signal?: AbortSignal) =>
  goiApi(`/api/admin/templates/${encodeURIComponent(ma)}/file?kich_thuoc=${kichThuoc}`, { signal, hanMs: 60_000 }, docBlob);