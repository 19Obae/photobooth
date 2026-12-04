export const API_URL = ((import.meta.env.VITE_API_URL as string | undefined) ?? "").replace(/\/+$/, "");
export const SU_KIEN_HET_PHIEN = "photobooth:het-phien";

// ---- Token phiên đăng nhập (localStorage, dự phòng bộ nhớ khi trình duyệt chặn lưu trữ) ----
const KHOA_TOKEN = "photobooth.token";
let tokenBoNho: string | null = null;

export function layToken(): string | null {
  if (tokenBoNho) return tokenBoNho;
  try {
    return localStorage.getItem(KHOA_TOKEN);
  } catch {
    return null;
  }
}
export function luuToken(token: string): void {
  tokenBoNho = token;
  try {
    localStorage.setItem(KHOA_TOKEN, token);
  } catch {
    /* chỉ giữ trong bộ nhớ */
  }
}
export function xoaToken(): void {
  tokenBoNho = null;
  try {
    localStorage.removeItem(KHOA_TOKEN);
  } catch {
    /* bỏ qua */
  }
}

export type MaLoiApi = "DA_DUNG" | "HET_HAN" | "MAT_KET_NOI" | "MAY_CHU";
export class LoiApi extends Error {
  readonly ma: MaLoiApi;
  readonly trangThai: number;
  constructor(ma: MaLoiApi, trangThai: number, thongDiep: string) {
    super(thongDiep);
    this.name = "LoiApi";
    this.ma = ma;
    this.trangThai = trangThai;
  }
}

const MAC_DINH: Record<number, string> = {
  400: "Yêu cầu không hợp lệ.",
  401: "Bạn chưa đăng nhập hoặc phiên đã hết hạn.",
  403: "Bạn không có quyền thực hiện thao tác này.",
  404: "Không tìm thấy dữ liệu yêu cầu.",
  409: "Dữ liệu bị trùng hoặc xung đột.",
  413: "Dữ liệu gửi lên quá lớn.",
  415: "Định dạng tệp không được hỗ trợ.",
  422: "Dữ liệu không hợp lệ.",
};

async function loiTuPhanHoi(res: Response, duongDan: string, coToken: boolean): Promise<LoiApi> {
  let detail: string | null = null;
  try {
    const d = (await res.json()) as { detail?: unknown };
    if (typeof d.detail === "string" && d.detail.trim()) detail = d.detail;
  } catch {
    /* thân phản hồi không phải JSON */
  }
  if (res.status === 401 && coToken && !duongDan.startsWith("/api/auth/login")) {
    xoaToken();
    window.dispatchEvent(new Event(SU_KIEN_HET_PHIEN));
  }
  const macDinh =
    MAC_DINH[res.status] ??
    (res.status >= 500 ? "Máy chủ gặp lỗi, hãy thử lại." : `Yêu cầu bị từ chối (mã ${res.status}).`);
  return new LoiApi("MAY_CHU", res.status, detail ?? macDinh);
}

interface TuyChon {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  json?: unknown;
  form?: FormData;
  hanMs?: number;
  signal?: AbortSignal;
}

export const docJson = <T>(res: Response): Promise<T> => res.json() as Promise<T>;
export const docBlob = (res: Response): Promise<Blob> => res.blob();
export const boQua = async (): Promise<void> => undefined;

/** Gọi API có gắn token, hết hạn chót, hủy từ người dùng; lỗi luôn là LoiApi tiếng Việt */
export async function goiApi<T>(duongDan: string, tuyChon: TuyChon, doc: (res: Response) => Promise<T>): Promise<T> {
  const hanMs = tuyChon.hanMs ?? 30_000;
  const ctrl = new AbortController();
  let hetHan = false;
  const timer = setTimeout(() => {
    hetHan = true;
    ctrl.abort();
  }, hanMs);
  const theoNguoiDung = () => ctrl.abort();
  if (tuyChon.signal?.aborted) ctrl.abort();
  else tuyChon.signal?.addEventListener("abort", theoNguoiDung, { once: true });

  const token = layToken();
  const headers = new Headers();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  let body: BodyInit | undefined;
  if (tuyChon.json !== undefined) {
    headers.set("Content-Type", "application/json");
    body = JSON.stringify(tuyChon.json);
  } else if (tuyChon.form) {
    body = tuyChon.form; // trình duyệt tự đặt boundary
  }
  try {
    const res = await fetch(`${API_URL}${duongDan}`, {
      method: tuyChon.method ?? "GET",
      headers,
      body,
      signal: ctrl.signal,
    });
    if (!res.ok) throw await loiTuPhanHoi(res, duongDan, token !== null);
    return await doc(res);
  } catch (e) {
    if (e instanceof LoiApi) throw e;
    if (ctrl.signal.aborted) {
      throw hetHan
        ? new LoiApi("HET_HAN", 0, `Máy chủ không phản hồi sau ${hanMs / 1000} giây.`)
        : new LoiApi("DA_DUNG", 0, "Đã hủy thao tác.");
    }
    if (e instanceof TypeError) {
      throw new LoiApi("MAT_KET_NOI", 0, "Không kết nối được máy chủ. Hãy kiểm tra backend đã chạy chưa.");
    }
    throw new LoiApi("MAY_CHU", 0, e instanceof Error ? e.message : "Lỗi không xác định.");
  } finally {
    clearTimeout(timer);
    tuyChon.signal?.removeEventListener("abort", theoNguoiDung);
  }
}