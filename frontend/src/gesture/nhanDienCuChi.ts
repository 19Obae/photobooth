import type { NormalizedLandmark } from "@mediapipe/tasks-vision";
import type { CauHinhCuChi } from "./cauHinhCuChi";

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
const TAM_VUON_TOI_THIEU = 1.0; // chống nhầm nắm tay thành chụm (đầu trỏ phải xa cổ tay)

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

export function phanLoaiCuChi(p: Diem[], tyLe: number, cfg: CauHinhCuChi): KieuCuChi {
  if (laVSign(p, tyLe)) return "CHUP";
  const chum =
    tinhKhoangCachChumNgon(p, tyLe) < cfg.doNhayChumNgon &&
    kc(p[TRO_DAU], p[CO_TAY], tyLe) / tamBan(p, tyLe) > TAM_VUON_TOI_THIEU;
  if (chum) return "ZOOM";
  if (laNgonTroGio(p, tyLe)) return "VE";
  return "KHONG";
}