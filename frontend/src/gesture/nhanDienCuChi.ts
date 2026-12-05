import type { NormalizedLandmark } from "@mediapipe/tasks-vision";


export type KieuCuChi = "CHUP" | "ZOOM" | "VE" | "KHONG";
type Diem = NormalizedLandmark;

// Chỉ số landmark của MediaPipe Hands
const CO_TAY = 0, NGON_CAI_DAU = 4;
const TRO_PIP = 6, TRO_DAU = 8;
const GIUA_MCP = 9, GIUA_PIP = 10, GIUA_DAU = 12;
const NHAN_PIP = 14, NHAN_DAU = 16;
const UT_PIP = 18, UT_DAU = 20;

const HE_SO_DUOI = 1.1;        // đầu ngón xa cổ tay hơn khớp PIP 10% => ngón duỗi
const NGUONG_GIAN_NGON = 0.3;  // khoảng cách đầu trỏ-giữa / lòng bàn tay tối thiểu của V-sign

// Ngưỡng độ chụm (tùy chỉnh khi thử thật)
export const CHUM_TOAN_MAX = 0.35; // chụm hết: phóng to nhất
export const MO_TOAN_MIN = 0.9;    // mở hết: phóng nhỏ nhất
export const MUC_PHONG_MIN = 0.6;
export const MUC_PHONG_MAX = 3;

/** Ánh xạ độ chụm sang mức phóng: chụm càng sâu càng to, mở càng rộng càng nhỏ */
export function mucPhongTuChum(doChum: number, chumToanMax: number = CHUM_TOAN_MAX): number {
  const t = Math.min(1, Math.max(0, (MO_TOAN_MIN - doChum) / (MO_TOAN_MIN - chumToanMax)));
  return MUC_PHONG_MIN + t * (MUC_PHONG_MAX - MUC_PHONG_MIN);
}

// x chuẩn hóa theo chiều rộng, y theo chiều cao => nhân tyLe (rộng/cao) để khoảng cách không méo
const kc = (a: Diem, b: Diem, tyLe: number) => Math.hypot((a.x - b.x) * tyLe, a.y - b.y);
const tamBan = (p: Diem[], tyLe: number) => kc(p[CO_TAY], p[GIUA_MCP], tyLe) || 1e-6;
const duoiThang = (p: Diem[], dau: number, pip: number, tyLe: number) =>
  kc(p[dau], p[CO_TAY], tyLe) > kc(p[pip], p[CO_TAY], tyLe) * HE_SO_DUOI;

export function tinhKhoangCachChumNgon(p: Diem[], tyLe: number): number {
  return kc(p[NGON_CAI_DAU], p[TRO_DAU], tyLe) / tamBan(p, tyLe);
}

export function laVSign(p: Diem[], tyLe: number): boolean {
  const gian = kc(p[TRO_DAU], p[GIUA_DAU], tyLe) / tamBan(p, tyLe);
  return (
    duoiThang(p, TRO_DAU, TRO_PIP, tyLe) &&
    duoiThang(p, GIUA_DAU, GIUA_PIP, tyLe) &&
    !duoiThang(p, NHAN_DAU, NHAN_PIP, tyLe) &&
    !duoiThang(p, UT_DAU, UT_PIP, tyLe) &&
    gian >= NGUONG_GIAN_NGON
  );
}

export function laNgonTroGio(p: Diem[], tyLe: number): boolean {
  return (
    duoiThang(p, TRO_DAU, TRO_PIP, tyLe) &&
    !duoiThang(p, GIUA_DAU, GIUA_PIP, tyLe) &&
    !duoiThang(p, NHAN_DAU, NHAN_PIP, tyLe) &&
    !duoiThang(p, UT_DAU, UT_PIP, tyLe)
  );
}

// Độ chụm toàn bàn: khoảng cách trung bình từ đầu 4 ngón (trỏ, giữa, áp út, út) đến đầu ngón cái,
// chia cho kích thước bàn tay. Chụm lại => nhỏ, mở ra => lớn.
export function tinhDoChumToanBan(p: Diem[], tyLe: number): number {
  const cacNgon = [8, 12, 16, 20];
  const tb = cacNgon.reduce((s, i) => s + kc(p[i], p[4], tyLe), 0) / cacNgon.length;
  return tb / tamBan(p, tyLe);
}

export function phanLoaiCuChi(p: Diem[], tyLe: number): KieuCuChi {
  if (laVSign(p, tyLe)) return "CHUP";
  if (laNgonTroGio(p, tyLe)) return "VE";
  return "ZOOM"; // mọi tư thế còn lại của một tay: zoom theo độ chụm
}