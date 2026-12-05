import { useCallback, useEffect, useMemo, useState } from "react";
import { layThuVienMau, type MauCongKhai } from "../api/thuVienMau";

/** Tải thư viện mẫu đã duyệt một lần khi mở trang; lỗi thì để từng use case áp dụng luồng ngoại lệ E1 */
export function useThuVienMau() {
  const [trangThai, setTrangThai] = useState<"TAI" | "XONG" | "LOI">("TAI");
  const [mau, setMau] = useState<MauCongKhai[]>([]);
  const [lan, setLan] = useState(0);

  useEffect(() => {
    const ctrl = new AbortController();
    layThuVienMau(undefined, ctrl.signal)
      .then((ds) => {
        setMau(ds);
        setTrangThai("XONG");
      })
      .catch(() => {
        if (!ctrl.signal.aborted) setTrangThai("LOI");
      });
    return () => ctrl.abort();
  }, [lan]);

  const taiLai = useCallback(() => {
    setTrangThai("TAI");
    setLan((n) => n + 1);
  }, []);

  const khung = useMemo(() => mau.filter((m) => m.ma_loai_mau === "KHUNG_ANH"), [mau]);
  const sticker = useMemo(() => mau.filter((m) => m.ma_loai_mau === "STICKER"), [mau]);
  const boLoc = useMemo(() => mau.filter((m) => m.ma_loai_mau === "BO_LOC_MAU"), [mau]);
  return { trangThai, khung, sticker, boLoc, taiLai };
}