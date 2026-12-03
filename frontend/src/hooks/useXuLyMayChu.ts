// ===== src/hooks/useXuLyMayChu.ts (FILE MỚI) =====
import { useCallback, useEffect, useRef, useState } from "react";
import { kiemTraSucKhoe, lamNet, LoiMayXuLy, xoaPhongNen } from "../api/xuLyAnh";
import type { KetQuaMayChu } from "../chinhsua/chinhSuaAnh";

export type TrangThaiMay = "KIEM_TRA" | "SAN_SANG" | "CHUA_CHAY";
export type LoaiXuLy = "XOA_NEN" | "LAM_NET";

export function useXuLyMayChu() {
  const [trangThai, setTrangThai] = useState<TrangThaiMay>("KIEM_TRA");
  const [dangXuLy, setDangXuLy] = useState<LoaiXuLy | null>(null);
  const [loi, setLoi] = useState("");
  const ctrlRef = useRef<AbortController | null>(null);

  const kiemTra = useCallback(async () => {
    const ok = await kiemTraSucKhoe();
    setTrangThai(ok ? "SAN_SANG" : "CHUA_CHAY");
    return ok;
  }, []);

  const kiemTraLai = useCallback(() => {
    setTrangThai("KIEM_TRA");
    void kiemTra();
  }, [kiemTra]);

  // Kiểm tra /health khi mở trang
  useEffect(() => {
    let huy = false;
    void kiemTraSucKhoe().then((ok) => {
      if (!huy) setTrangThai(ok ? "SAN_SANG" : "CHUA_CHAY");
    });
    return () => {
      huy = true;
    };
  }, []);

  const dung = useCallback(() => ctrlRef.current?.abort(), []);
  const xoaLoi = useCallback(() => setLoi(""), []);
  useEffect(() => dung, [dung]); // rời trang thì hủy request đang chờ

  /** Trả null nếu lỗi/bị dừng (lỗi đã nằm trong `loi`) */
  const chay = useCallback(
    async (loai: LoaiXuLy, anh: HTMLCanvasElement, amount = 1): Promise<KetQuaMayChu | null> => {
      ctrlRef.current?.abort(); // lần gọi mới hủy lần đang chờ
      const ctrl = new AbortController();
      ctrlRef.current = ctrl;
      setLoi("");
      setDangXuLy(loai);
      try {
        if (!(await kiemTra())) {
          throw new LoiMayXuLy("MAT_KET_NOI", "Máy xử lý chưa chạy hoặc mất kết nối. Hãy bật backend rồi thử lại.");
        }
        if (ctrl.signal.aborted) return null;
        return loai === "XOA_NEN" ? await xoaPhongNen(anh, ctrl.signal) : await lamNet(anh, amount, ctrl.signal);
      } catch (e) {
        if (e instanceof LoiMayXuLy) {
          if (e.ma === "MAT_KET_NOI") setTrangThai("CHUA_CHAY");
          if (e.ma !== "DA_DUNG" && ctrlRef.current === ctrl) setLoi(e.message);
        } else if (ctrlRef.current === ctrl) {
          setLoi("Xử lý ảnh thất bại, hãy thử lại.");
        }
        return null;
      } finally {
        if (ctrlRef.current === ctrl) {
          ctrlRef.current = null;
          setDangXuLy(null);
        }
      }
    },
    [kiemTra],
  );

  return { trangThai, dangXuLy, loi, chay, dung, xoaLoi, kiemTraLai };
}