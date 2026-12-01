import type { NormalizedLandmark } from "@mediapipe/tasks-vision";

export type SoNgon = 0 | 3 | 4; // 0 = không phải tư thế 3 hoặc 4 ngón

export const THOI_GIAN_GIU_CHON_KIEU_MS = 1000; // giữ đủ lâu mới đổi kiểu, tránh đổi nhầm
export const DUNG_SAI_MAT_TU_THE_MS = 200; // nhận diện chớp tắt ngắn vẫn tính là đang giữ

const HE_SO_DUOI = 1.12; // đầu ngón xa cổ tay hơn khớp PIP ít nhất 12% thì tính là duỗi
const HE_SO_GAP = 1.0; // đầu ngón không xa cổ tay hơn khớp PIP thì tính là gập
const NGUONG_CAI_GAP = 0.75; // ngón cái gập: đầu ngón cái cách gốc ngón giữa < 0,75 chiều dài lòng bàn tay

type TrangThaiNgon = "DUOI" | "GAP" | "LUNG_CHUNG";

/** Cặp [đầu ngón, khớp PIP] của trỏ, giữa, áp út, út */
const CAC_NGON: [number, number][] = [
  [8, 6],
  [12, 10],
  [16, 14],
  [20, 18],
];

/**
 * 3 ngón: trỏ + giữa + áp út duỗi, ngón út gập (ngón cái bỏ qua).
 * 4 ngón: trỏ + giữa + áp út + út duỗi, ngón cái gập.
 * Lưng chừng hoặc tư thế khác trả 0.
 */
export function demNgonGio(diem: NormalizedLandmark[], tyLe: number): SoNgon {
  if (diem.length < 21) return 0;
  const kc = (a: number, b: number) =>
    Math.hypot((diem[a].x - diem[b].x) * tyLe, diem[a].y - diem[b].y);

  const trangThai: TrangThaiNgon[] = CAC_NGON.map(([dau, pip]) => {
    const tuDau = kc(0, dau);
    const tuPip = kc(0, pip);
    if (tuDau > tuPip * HE_SO_DUOI) return "DUOI";
    if (tuDau <= tuPip * HE_SO_GAP) return "GAP";
    return "LUNG_CHUNG";
  });
  const [tro, giua, apUt, ut] = trangThai;
  if (tro !== "DUOI" || giua !== "DUOI" || apUt !== "DUOI") return 0;

  if (ut === "GAP") return 3;
  if (ut === "DUOI") {
    const longBanTay = kc(0, 9);
    const caiGap = longBanTay > 0 && kc(4, 9) / longBanTay < NGUONG_CAI_GAP;
    return caiGap ? 4 : 0; // cả 5 ngón duỗi là mở tay (zoom), không đổi kiểu
  }
  return 0;
}