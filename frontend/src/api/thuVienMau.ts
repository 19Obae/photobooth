import type { KieuBoLoc } from "../chinhsua/chinhSuaAnh";
import { API_URL, docBlob, docJson, goiApi, LoiApi } from "./http";

export type LoaiMau = "KHUNG_ANH" | "STICKER" | "BO_LOC_MAU";
export interface ThamSoBoLoc {
  sang: number;
  tuongPhan: number;
  baoHoa: number;
  boLoc: KieuBoLoc;
}
export interface MauCongKhai {
  ma_mau: string;
  ten_mau: string;
  ma_loai_mau: LoaiMau;
  mua_hoac_su_kien: string | null;
  tham_so: ThamSoBoLoc | null;
}

/** Chỉ trả mẫu đã duyệt đăng, không cần đăng nhập */
export const layThuVienMau = (loai?: LoaiMau, signal?: AbortSignal) =>
  goiApi(loai ? `/api/templates?loai=${loai}` : "/api/templates", { signal }, docJson<MauCongKhai[]>);

/** Dùng trực tiếp cho thẻ <img> (đường công khai nên không cần token) */
export const urlTepMau = (ma: string, kichThuoc: "goc" | "nho" = "nho") =>
  `${API_URL}/api/templates/${encodeURIComponent(ma)}/file?kich_thuoc=${kichThuoc}`;

export const taiTepMau = (ma: string, kichThuoc: "goc" | "nho", signal?: AbortSignal) =>
  goiApi(`/api/templates/${encodeURIComponent(ma)}/file?kich_thuoc=${kichThuoc}`, { signal, hanMs: 60_000 }, docBlob);

/** Tải ảnh mẫu thành canvas (dùng cho khung ảnh) */
export async function taiMauThanhCanvas(ma: string, signal?: AbortSignal): Promise<HTMLCanvasElement> {
  const blob = await taiTepMau(ma, "goc", signal);
  let bm: ImageBitmap;
  try {
    bm = await createImageBitmap(blob);
  } catch {
    throw new LoiApi("MAY_CHU", 0, "Ảnh mẫu bị hỏng.");
  }
  try {
    const c = document.createElement("canvas");
    c.width = bm.width;
    c.height = bm.height;
    const ctx = c.getContext("2d");
    if (!ctx) throw new LoiApi("MAY_CHU", 0, "Không xử lý được ảnh mẫu.");
    ctx.drawImage(bm, 0, 0);
    return c;
  } finally {
    bm.close();
  }
}