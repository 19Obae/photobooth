import type { BuocChinhSua } from "../chinhsua/chinhSuaAnh";
import { boQua, docBlob, docJson, goiApi, LoiApi } from "./http";

export interface AnhThuVien {
  ma_anh: string;
  thoi_gian_chup: string;
  ma_trang_thai: string;
  dong_y_luu_rieng_tu: boolean;
}

const canvasSangPng = (c: HTMLCanvasElement) =>
  new Promise<Blob>((ok, loi) =>
    c.toBlob((b) => (b ? ok(b) : loi(new LoiApi("MAY_CHU", 0, "Không chuyển được ảnh sang PNG."))), "image/png"),
  );

/** UC06 A1: chỉ gọi sau khi người dùng đã xác nhận đồng ý lưu */
export async function luuAnh(
  g: { anhGoc: HTMLCanvasElement; anhChinhSua: HTMLCanvasElement; buoc: BuocChinhSua[]; conTro: number },
  signal?: AbortSignal,
): Promise<AnhThuVien> {
  const [goc, chinhSua] = await Promise.all([canvasSangPng(g.anhGoc), canvasSangPng(g.anhChinhSua)]);
  const form = new FormData();
  form.append("anh_goc", goc, "goc.png");
  form.append("anh_chinh_sua", chinhSua, "chinh_sua.png");
  form.append("dong_y", "true");
  form.append("buoc", JSON.stringify(g.buoc));
  form.append("con_tro", String(g.conTro));
  return goiApi("/api/photos", { method: "POST", form, hanMs: 60_000, signal }, docJson<AnhThuVien>);
}

export const layDanhSach = (signal?: AbortSignal) => goiApi("/api/photos", { signal }, docJson<AnhThuVien[]>);

/** Ảnh phải tải bằng fetch kèm token (thẻ <img> không gửi được header Authorization) */
export const taiAnh = (maAnh: string, loai: "chinh_sua" | "goc" | "nho", signal?: AbortSignal) =>
  goiApi(`/api/photos/${encodeURIComponent(maAnh)}/file?loai=${loai}`, { signal, hanMs: 60_000 }, docBlob);

export const xoaAnh = (maAnh: string, signal?: AbortSignal) =>
  goiApi(`/api/photos/${encodeURIComponent(maAnh)}`, { method: "DELETE", signal }, boQua);