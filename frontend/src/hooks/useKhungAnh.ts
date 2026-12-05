import { useCallback, useEffect, useRef, useState } from "react";
import { taiMauThanhCanvas } from "../api/thuVienMau";

/** UC01.2: chọn mẫu khung; null = khung mặc định (viền trắng) */
export function useKhungAnh() {
  const [khungChon, setKhungChon] = useState<string | null>(null);
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);
  const [dangTai, setDangTai] = useState(false);
  const [loi, setLoi] = useState("");
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ctrlRef = useRef<AbortController | null>(null);
  useEffect(() => {
    canvasRef.current = canvas;
  });
  useEffect(() => () => ctrlRef.current?.abort(), []);

  const layKhungAnh = useCallback(() => canvasRef.current, []);

  const chon = useCallback(async (ma: string | null) => {
    ctrlRef.current?.abort();
    setLoi("");
    setKhungChon(ma);
    setCanvas(null);
    if (ma === null) {
      setDangTai(false);
      return;
    }
    const ctrl = new AbortController();
    ctrlRef.current = ctrl;
    setDangTai(true);
    try {
      setCanvas(await taiMauThanhCanvas(ma, ctrl.signal));
    } catch {
      if (ctrl.signal.aborted) return;
      setKhungChon(null); // UC01.2 E1: không tải được thì dùng khung mặc định
      setLoi("Không tải được khung này, dùng khung mặc định.");
    } finally {
      if (ctrlRef.current === ctrl) {
        ctrlRef.current = null;
        setDangTai(false);
      }
    }
  }, []);

  return { khungChon, dangTai, loi, chon, layKhungAnh };
}