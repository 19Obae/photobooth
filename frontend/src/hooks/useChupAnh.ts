import { useCallback, useEffect, useRef, useState } from "react";
import { ghepPhotoStrip } from "../gesture/ghepPhotoStrip";

export type KieuChup = 1 | 3 | 4;
export const DEM_NGUOC_GIAY = 10;
const SO_LAN_THU_TOI_DA = 3;
const CHU_KY_KIEM_TRA_MS = 200;

interface Phien {
  dang: boolean;
  kieu: KieuChup;
  hangDoi: number[];
  khung: (HTMLCanvasElement | null)[];
  conLai: number;
  chiSo: number;
  hanChotMs: number;
  soLanThu: number;
}

export function useChupAnh(
  laySnapshot: () => HTMLCanvasElement | null,
  layKetQuaDaChinh?: () => HTMLCanvasElement | null, // F4a: lấy ảnh đã chỉnh sửa để lưu vào daLuu
) {
  const laySnapRef = useRef(laySnapshot);
  useEffect(() => {
    laySnapRef.current = laySnapshot;
  });

  // F4a: khởi tạo rỗng rồi gán trong effect (tránh lỗi "sửa giá trị truyền vào hook" của React Compiler)
  const layCuRef = useRef<(() => HTMLCanvasElement | null) | undefined>(undefined);
  useEffect(() => {
    layCuRef.current = layKetQuaDaChinh;
  });

  const phienRef = useRef<Phien>({
    dang: false,
    kieu: 1,
    hangDoi: [],
    khung: [null],
    conLai: 0,
    chiSo: 0,
    hanChotMs: 0,
    soLanThu: 0,
  });
  const idRef = useRef<number | null>(null);

  const [kieu, setKieuState] = useState<KieuChup>(1);
  const [dang, setDang] = useState(false);
  const [conLai, setConLai] = useState(0);
  const [chiSo, setChiSo] = useState(0);
  const [khung, setKhung] = useState<(HTMLCanvasElement | null)[]>([null]);
  const [ketQua, setKetQua] = useState<HTMLCanvasElement | null>(null);
  const [loi, setLoi] = useState("");

  const [daLuu, setDaLuu] = useState<HTMLCanvasElement[]>([]);
  const ketQuaRef = useRef<HTMLCanvasElement | null>(null);
  const datKetQua = useCallback((c: HTMLCanvasElement | null) => {
    ketQuaRef.current = c;
    setKetQua(c);
  }, []);

  const capNhatDem = useCallback(() => {
    const p = phienRef.current;
    setDang(p.dang);
    setConLai(p.conLai);
    setChiSo(p.chiSo);
  }, []);

  const capNhat = useCallback(() => {
    capNhatDem();
    setKhung([...phienRef.current.khung]);
  }, [capNhatDem]);

  const dungDem = useCallback(() => {
    if (idRef.current !== null) {
      window.clearInterval(idRef.current);
      idRef.current = null;
    }
  }, []);

  useEffect(() => () => dungDem(), [dungDem]);

  const huyPhien = useCallback(
    (lyDo: string) => {
      dungDem();
      const p = phienRef.current;
      p.dang = false;
      p.hangDoi = [];
      p.conLai = 0;
      setLoi(lyDo);
      capNhat();
    },
    [capNhat, dungDem],
  );

  const batDau = useCallback(
    (danhSach: number[], lamMoi: boolean) => {
      const p = phienRef.current;
      if (p.dang || danhSach.length === 0) return;
      if (lamMoi) {
        // F4a: lưu bản ĐÃ CHỈNH (nếu có) thay vì ảnh gốc
        const cu = ketQuaRef.current ? (layCuRef.current?.() ?? ketQuaRef.current) : null;
        if (cu) setDaLuu((ds) => [...ds, cu]);
        p.khung = Array.from({ length: p.kieu }, () => null);
        datKetQua(null);
      }
      setLoi("");
      p.dang = true;
      p.hangDoi = [...danhSach];
      p.chiSo = danhSach[0];
      p.conLai = DEM_NGUOC_GIAY;
      p.hanChotMs = performance.now() + DEM_NGUOC_GIAY * 1000;
      p.soLanThu = 0;

      const tick = () => {
        const q = phienRef.current;
        if (!q.dang) return;

        const con = Math.ceil((q.hanChotMs - performance.now()) / 1000);
        if (con > 0) {
          if (con !== q.conLai) {
            q.conLai = con;
            capNhatDem();
          }
          return;
        }

        const anh = laySnapRef.current();
        if (!anh) {
          q.soLanThu += 1;
          if (q.soLanThu >= SO_LAN_THU_TOI_DA) {
            huyPhien("Mất tín hiệu webcam nên đã hủy lần chụp. Các khung đã chụp được giữ lại, hãy thử lại.");
            return;
          }
          q.hanChotMs = performance.now() + 1000;
          q.conLai = 1;
          capNhatDem();
          return;
        }
        q.soLanThu = 0;
        q.khung[q.chiSo] = anh;
        q.hangDoi.shift();

        if (q.hangDoi.length > 0) {
          q.chiSo = q.hangDoi[0];
          q.conLai = DEM_NGUOC_GIAY;
          q.hanChotMs = performance.now() + DEM_NGUOC_GIAY * 1000;
          capNhat();
          return;
        }

        q.dang = false;
        dungDem();
        const cacKhung = q.khung.filter((k): k is HTMLCanvasElement => k !== null);
        datKetQua(ghepPhotoStrip(cacKhung));
        capNhat();
      };

      capNhat();
      dungDem();
      idRef.current = window.setInterval(tick, CHU_KY_KIEM_TRA_MS);
    },
    [capNhat, capNhatDem, datKetQua, dungDem, huyPhien],
  );

  const batChup = useCallback(() => {
    const p = phienRef.current;
    batDau(
      Array.from({ length: p.kieu }, (_, i) => i),
      true,
    );
  }, [batDau]);

  const chupLai = useCallback((i: number) => batDau([i], false), [batDau]);

  const setKieu = useCallback(
    (k: KieuChup) => {
      const p = phienRef.current;
      if (p.dang) return;
      p.kieu = k;
      p.khung = Array.from({ length: k }, () => null);
      setKieuState(k);
      datKetQua(null);
      setLoi("");
      capNhat();
    },
    [capNhat, datKetQua],
  );

  const reset = useCallback(() => {
    dungDem();
    const p = phienRef.current;
    p.dang = false;
    p.hangDoi = [];
    p.conLai = 0;
    p.chiSo = 0;
    p.khung = Array.from({ length: p.kieu }, () => null);
    datKetQua(null);
    setLoi("");
    capNhat();
  }, [capNhat, datKetQua, dungDem]);

  return { kieu, setKieu, dang, conLai, chiSo, khung, ketQua, daLuu, loi, batChup, chupLai, reset };
}