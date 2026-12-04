import { docJson, goiApi } from "./http";

export interface NguoiDung {
  ma_nguoi_dung: string;
  ho_ten: string;
  email: string;
  ma_vai_tro: string;
  ngay_tao: string;
}
export interface PhanHoiDangNhap {
  access_token: string;
  token_type: string;
  nguoi_dung: NguoiDung;
}

export const dangKy = (du_lieu: { ho_ten: string; email: string; mat_khau: string }, signal?: AbortSignal) =>
  goiApi("/api/auth/register", { method: "POST", json: du_lieu, signal }, docJson<PhanHoiDangNhap>);

export const dangNhap = (du_lieu: { email: string; mat_khau: string }, signal?: AbortSignal) =>
  goiApi("/api/auth/login", { method: "POST", json: du_lieu, signal }, docJson<PhanHoiDangNhap>);

export const layThongTin = (signal?: AbortSignal) => goiApi("/api/auth/me", { signal }, docJson<NguoiDung>);