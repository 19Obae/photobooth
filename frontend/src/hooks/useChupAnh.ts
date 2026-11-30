import { useCallback, useEffect, useRef, useState } from "react";
import { ghepPhotoStrip } from "../gesture/ghepPhotoStrip";

export type KieuChup = 1 | 3 | 4;
export const DEM_NGUOC_GIAY = 10;

interface Phien {
  dang: boolean;
  kieu: KieuChup;
  hangDoi: number[];                       // các khung còn phải chụp (chỉ số), phần tử đầu là khung hiện tại
  khung: (HTMLCanvasElement | null)[];
  conLai: number;
  chiSo: number;
}

/**
 * UC01.3, UC01.4, UC01.5, SF01, SF04.
 * Đếm ngược theo thời gian, không phụ thuộc cử chỉ: bỏ tay vẫn tiếp tục đếm và chụp.
 */
export function useChupAnh(laySnapshot: () => HTMLCanvasElement | null) {
  const laySnapRef = useRef(laySnapshot);
  useEffect(() => {
    laySnapRef.current = laySnapshot;
  });

  const phienRef = useRef<Phien>({
    dang: false,
    kieu: 1,
    hangDoi: [],
    khung: [null],
    conLai: 0,
    chiSo: 0,
  });
  const idRef = useRef<number | null>(null);

  const [kieu, setKieuState] = useState<KieuChup>(1);
  const [dang, setDang] = useState(false);
  const [conLai, setConLai] = useState(0);
  const [chiSo, setChiSo] = useState(0);
  const [khung, setKhung] = useState<(HTMLCanvasElement | null)[]>([null]);
  const [ketQua, setKetQua] = useState<HTMLCanvasElement | null>(null);

  // Ref -> state để hiển thị. Không đọc ref trong lúc render
  const capNhat = useCallback(() => {
    const p = phienRef.current;
    setDang(p.dang);
    setConLai(p.conLai);
    setChiSo(p.chiSo);
    setKhung([...p.khung]);
  }, []);

  const dungDem = useCallback(() => {
    if (idRef.current !== null) {
      window.clearInterval(idRef.current);
      idRef.current = null;
    }
  }, []);

  useEffect(() => () => dungDem(), [dungDem]);

  const batDau = useCallback(
    (danhSach: number[], lamMoi: boolean) => {
      const p = phienRef.current;
      if (p.dang || danhSach.length === 0) return;
      if (lamMoi) {
        p.khung = Array.from({ length: p.kieu }, () => null);
        setKetQua(null);
      }
      p.dang = true;
      p.hangDoi = [...danhSach];
      p.chiSo = danhSach[0];
      p.conLai = DEM_NGUOC_GIAY;

      const tick = () => {
        const q = phienRef.current;
        q.conLai -= 1;
        if (q.conLai > 0) {
          capNhat();
          return;
        }
        // Đếm về 0: chụp khung hiện tại
        const anh = laySnapRef.current();
        if (!anh) {
          q.conLai = 1; // chưa có khung hình, thử lại sau 1 giây
          capNhat();
          return;
        }
        q.khung[q.chiSo] = anh;
        q.hangDoi.shift();
        if (q.hangDoi.length > 0) {
          q.chiSo = q.hangDoi[0];
          q.conLai = DEM_NGUOC_GIAY;
          capNhat();
          return;
        }
        // Hết khung: kết thúc phiên và ghép kết quả
        q.dang = false;
        dungDem();
        const cacKhung = q.khung.filter((k): k is HTMLCanvasElement => k !== null);
        setKetQua(q.kieu === 1 ? (cacKhung[0] ?? null) : ghepPhotoStrip(cacKhung));
        capNhat();
      };

      capNhat();
      dungDem();
      idRef.current = window.setInterval(tick, 1000);
    },
    [capNhat, dungDem],
  );

  /** Chụp cả phiên theo kiểu đã chọn (ảnh đơn, 3 hoặc 4 khung) */
  const batChup = useCallback(() => {
    const p = phienRef.current;
    batDau(
      Array.from({ length: p.kieu }, (_, i) => i),
      true,
    );
  }, [batDau]);

  /** UC01.5: chụp lại một khung, giữ các khung khác */
  const chupLai = useCallback((i: number) => batDau([i], false), [batDau]);

  const setKieu = useCallback(
    (k: KieuChup) => {
      const p = phienRef.current;
      if (p.dang) return;
      p.kieu = k;
      p.khung = Array.from({ length: k }, () => null);
      setKieuState(k);
      setKetQua(null);
      capNhat();
    },
    [capNhat],
  );

  const reset = useCallback(() => {
    dungDem();
    const p = phienRef.current;
    p.dang = false;
    p.hangDoi = [];
    p.conLai = 0;
    p.chiSo = 0;
    p.khung = Array.from({ length: p.kieu }, () => null);
    setKetQua(null);
    capNhat();
  }, [capNhat, dungDem]);

  return { kieu, setKieu, dang, conLai, chiSo, khung, ketQua, batChup, chupLai, reset };
}