import type { KetQuaMayChu } from "../chinhsua/chinhSuaAnh";

const API_URL = ((import.meta.env.VITE_API_URL as string | undefined) ?? "").replace(/\/+$/, "");
const HAN_SUC_KHOE_MS = 3_000;
const HAN_XU_LY_MS = 60_000;
const GIOI_HAN_BYTE = 9.5 * 1024 * 1024; // chừa biên cho phần đệm multipart (backend giới hạn 10 MB)
const CANH_TOI_DA_GUI = 4096; // khớp trần kích thước backend

export type MaLoi = "DA_DUNG" | "HET_HAN" | "MAT_KET_NOI" | "MAY_LOI" | "ANH_LOI";

export class LoiMayXuLy extends Error {
  readonly ma: MaLoi;
  constructor(ma: MaLoi, thongDiep: string) {
    super(thongDiep);
    this.name = "LoiMayXuLy";
    this.ma = ma;
  }
}

const THONG_DIEP_HTTP: Record<number, string> = {
  400: "Ảnh bị hỏng hoặc không đọc được.",
  413: "Ảnh quá lớn, máy xử lý không nhận (tối đa 10 MB).",
  415: "Máy xử lý chỉ nhận ảnh PNG, JPEG hoặc WEBP.",
  422: "Yêu cầu không hợp lệ (thiếu ảnh hoặc mức làm nét ngoài khoảng 0–3).",
  404: "Máy xử lý chưa có chức năng này (backend chưa cập nhật).",
  405: "Máy xử lý chưa có chức năng này (backend chưa cập nhật).",
  503: "Máy xử lý đang khởi động, hãy thử lại sau ít giây.",
  504: "Máy xử lý phản hồi quá chậm.",
};

async function loiTuPhanHoi(res: Response): Promise<LoiMayXuLy> {
  let detail: string | null = null;
  try {
    const d = (await res.json()) as { detail?: unknown };
    if (typeof d.detail === "string" && d.detail.trim()) detail = d.detail;
  } catch {
    /* thân phản hồi không phải JSON: dùng thông điệp mặc định */
  }
  const macDinh =
    THONG_DIEP_HTTP[res.status] ??
    (res.status >= 500 ? "Máy xử lý gặp lỗi nội bộ, hãy thử lại." : `Máy xử lý từ chối yêu cầu (mã ${res.status}).`);
  const uuTienMacDinh = res.status === 404 || res.status === 405;
  return new LoiMayXuLy(res.status >= 500 ? "MAY_LOI" : "ANH_LOI", (uuTienMacDinh ? null : detail) ?? macDinh);
}

/** Một request có hạn chót + hủy từ người dùng; hạn chót bao cả lúc đọc thân phản hồi */
async function yeuCau<T>(
  duongDan: string,
  init: RequestInit,
  doc: (res: Response) => Promise<T>,
  hanMs: number,
  signalNguoiDung?: AbortSignal,
): Promise<T> {
  const ctrl = new AbortController();
  let hetHan = false;
  const timer = setTimeout(() => {
    hetHan = true;
    ctrl.abort();
  }, hanMs);
  const theoNguoiDung = () => ctrl.abort();
  if (signalNguoiDung?.aborted) ctrl.abort();
  else signalNguoiDung?.addEventListener("abort", theoNguoiDung, { once: true });
  try {
    const res = await fetch(`${API_URL}${duongDan}`, { ...init, signal: ctrl.signal });
    if (!res.ok) throw await loiTuPhanHoi(res);
    return await doc(res);
  } catch (e) {
    if (e instanceof LoiMayXuLy) throw e;
    if (ctrl.signal.aborted) {
      throw hetHan
        ? new LoiMayXuLy("HET_HAN", `Máy xử lý không phản hồi sau ${hanMs / 1000} giây.`)
        : new LoiMayXuLy("DA_DUNG", "Đã dừng xử lý.");
    }
    if (e instanceof TypeError) {
      throw new LoiMayXuLy("MAT_KET_NOI", "Không kết nối được máy xử lý. Hãy kiểm tra backend đã chạy chưa.");
    }
    throw new LoiMayXuLy("MAY_LOI", e instanceof Error ? e.message : "Lỗi không xác định.");
  } finally {
    clearTimeout(timer);
    signalNguoiDung?.removeEventListener("abort", theoNguoiDung);
  }
}

/** GET /health, 3 giây. Không bao giờ ném lỗi. */
export async function kiemTraSucKhoe(signal?: AbortSignal): Promise<boolean> {
  try {
    const kq = await yeuCau("/health", { method: "GET" }, (r) => r.json() as Promise<{ status?: string }>, HAN_SUC_KHOE_MS, signal);
    return kq.status === "ok";
  } catch {
    return false;
  }
}

const canvasSangPng = (c: HTMLCanvasElement) =>
  new Promise<Blob>((ok, loi) =>
    c.toBlob((b) => (b ? ok(b) : loi(new LoiMayXuLy("ANH_LOI", "Không chuyển được ảnh sang PNG để gửi."))), "image/png"),
  );

function veLaiKichThuoc(nguon: CanvasImageSource, w: number, h: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) throw new LoiMayXuLy("ANH_LOI", "Không xử lý được ảnh trên trình duyệt.");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(nguon, 0, 0, w, h);
  return c;
}

/** PNG ≤ ~10 MB và ≤ 4096 px; chỉ thu nhỏ khi buộc phải */
async function chuanBiAnhGui(anh: HTMLCanvasElement): Promise<Blob> {
  if (!(anh.width > 0 && anh.height > 0)) throw new LoiMayXuLy("ANH_LOI", "Ảnh rỗng, không có gì để xử lý.");
  let heSo = Math.min(1, CANH_TOI_DA_GUI / Math.max(anh.width, anh.height));
  for (let lan = 0; lan < 8; lan++) {
    const c =
      heSo === 1
        ? anh
        : veLaiKichThuoc(anh, Math.max(1, Math.round(anh.width * heSo)), Math.max(1, Math.round(anh.height * heSo)));
    const blob = await canvasSangPng(c);
    if (blob.size <= GIOI_HAN_BYTE) return blob;
    heSo *= 0.8;
  }
  throw new LoiMayXuLy("ANH_LOI", "Ảnh quá lớn, không thu nhỏ được dưới 10 MB.");
}

/** Giải mã PNG trả về, phóng về đúng kích thước ảnh đã gửi để các bước sau khớp tọa độ */
async function docKetQua(res: Response, w: number, h: number): Promise<KetQuaMayChu> {
  let blob = await res.blob();
  let bm: ImageBitmap;
  try {
    bm = await createImageBitmap(blob);
  } catch {
    throw new LoiMayXuLy("MAY_LOI", "Máy xử lý trả về dữ liệu không phải ảnh hợp lệ.");
  }
  try {
    const canvas = veLaiKichThuoc(bm, w, h);
    if (bm.width !== w || bm.height !== h) blob = await canvasSangPng(canvas); // blob luôn khớp canvas
    return { canvas, blob };
  } finally {
    bm.close();
  }
}

async function guiAnh(duongDan: string, anh: HTMLCanvasElement, signal?: AbortSignal): Promise<KetQuaMayChu> {
  const blob = await chuanBiAnhGui(anh);
  const form = new FormData();
  form.append("file", blob, "anh.png");
  return yeuCau(duongDan, { method: "POST", body: form }, (r) => docKetQua(r, anh.width, anh.height), HAN_XU_LY_MS, signal);
}

export const xoaPhongNen = (anh: HTMLCanvasElement, signal?: AbortSignal) => guiAnh("/api/remove-bg", anh, signal);

export function lamNet(anh: HTMLCanvasElement, amount: number, signal?: AbortSignal) {
  const a = Number.isFinite(amount) ? Math.min(3, Math.max(0, amount)) : 1;
  return guiAnh(`/api/sharpen?amount=${a.toFixed(1)}`, anh, signal);
}