import type { NormalizedLandmark } from "@mediapipe/tasks-vision";

export type LenhTay = "XAC_NHAN" | "HUY" | null;

export const THOI_GIAN_GIU_LENH_MS = 1000; // giữ đủ lâu mới thực hiện, tránh bấm nhầm
export const DUNG_SAI_MAT_LENH_MS = 250; // nhận diện chớp tắt ngắn vẫn tính là đang giữ

const HE_SO_GAP_NGON = 1.12; // đầu ngón không xa cổ tay hơn khớp PIP quá 12% thì tính là gập
const NGUONG_CAI_XA_CO_TAY = 1.25; // ngón cái giơ lên: đầu ngón cái cách cổ tay ≥ 1,25 lòng bàn tay
const NGUONG_CAI_CAO = 0.35; // đầu ngón cái cao hơn gốc ngón trỏ ≥ 0,35 lòng bàn tay (giơ lên)
const NGUONG_CAI_THAP = 0.2; // nắm tay: đầu ngón cái cao hơn gốc ngón trỏ < 0,2 lòng bàn tay

/**
 * XAC_NHAN: bốn ngón gập, ngón cái giơ thẳng lên (hình 1).
 * HUY: bốn ngón gập, ngón cái không giơ lên, tức nắm tay (hình 2).
 * Tư thế lưng chừng trả null.
 */
export function nhanDangLenhTay(diem: NormalizedLandmark[], tyLe: number): LenhTay {
  if (diem.length < 21) return null;
  const kc = (a: number, b: number) =>
    Math.hypot((diem[a].x - diem[b].x) * tyLe, diem[a].y - diem[b].y);
  const longBanTay = kc(0, 9);
  if (!(longBanTay > 0)) return null;

  const bonNgonGap = ([[8, 6], [12, 10], [16, 14], [20, 18]] as [number, number][]).every(
    ([dau, pip]) => kc(0, dau) <= kc(0, pip) * HE_SO_GAP_NGON,
  );
  if (!bonNgonGap) return null;

  const caiCaoHonGocTro = (diem[5].y - diem[4].y) / longBanTay; // dương = đầu ngón cái nằm trên gốc ngón trỏ
  const caiXaCoTay = kc(0, 4) / longBanTay;
  if (caiCaoHonGocTro >= NGUONG_CAI_CAO && caiXaCoTay >= NGUONG_CAI_XA_CO_TAY) return "XAC_NHAN";
  if (caiCaoHonGocTro < NGUONG_CAI_THAP) return "HUY";
  return null;
}