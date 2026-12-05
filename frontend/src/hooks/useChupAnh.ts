import { useCallback, useEffect, useRef, useState } from "react";
import { ghepPhotoStrip } from "../gesture/ghepPhotoStrip";
import type { BanLuu } from "../chinhsua/chinhSuaAnh";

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
  layBanLuu?: () => BanLuu | null, // lấy bản lưu (ảnh đã chỉnh + lịch sử) của ảnh đang hiển thị
  layKhungAnh?: () => HTMLCanvasElement | null, // khung mẫu đang chọn (null = khung mặc định)
  layDemNguoc?: () => number, // số giây đếm ngược theo cấu hình
) {
  const laySnapRef = useRef(laySnapshot);
  useEffect(() => {
    laySnapRef.current = laySnapshot;
  });

  const layCuRef = useRef<(() => BanLuu | null) | undefined>(undefined);
  useEffect(() => {
    layCuRef.current = layBanLuu;
  });

  const layKhungRef = useRef<(() => HTMLCanvasElement | null) | undefined>(undefined);
  useEffect(() => {
    layKhungRef.current = layKhungAnh;
  });

  const layDemRef = useRef<(() => number) | undefined>(undefined);
  useEffect(() => {
    layDemRef.current = layDemNguoc;
  });
  const demGiay = useCallback(() => layDemRef.current?.() ?? DEM_NGUOC_GIAY, []);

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

  const [daLuu, setDaLuu] = useState<BanLuu[]>([]);
  const ketQuaRef = useRef<HTMLCanvasElement | null>(null);
  const datKetQua = useCallback((c: HTMLCanvasElement | null) => {
    ketQuaRef.current = c;
    setKetQua(c);
  }, []);

  /** Bản lưu của ảnh đang hiển thị; không lấy được thì lưu ảnh gốc, không có lịch sử */
  const layBanHienTai = useCallback((): BanLuu | null => {
    const c = ketQuaRef.current;
    if (!c) return null;
    const b = layCuRef.current?.();
    return b && b.goc === c ? b : { goc: c, anh: c, buoc: [], conTro: 0 };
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
        const cu = layBanHienTai(); // cất ảnh đang chỉnh (kèm lịch sử) trước khi chụp phiên mới
        if (cu) setDaLuu((ds) => [...ds, cu]);
        p.khung = Array.from({ length: p.kieu }, () => null);
        datKetQua(null);
      }
      setLoi("");
      p.dang = true;
      p.hangDoi = [...danhSach];
      p.chiSo = danhSach[0];
      const giayDem = demGiay();
      p.conLai = giayDem;
      p.hanChotMs = performance.now() + giayDem * 1000;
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
          const giayDem = demGiay();
          q.conLai = giayDem;
          q.hanChotMs = performance.now() + giayDem * 1000;
          capNhat();
          return;
        }

        q.dang = false;
        dungDem();
        const cacKhung = q.khung.filter((k): k is HTMLCanvasElement => k !== null);
        datKetQua(ghepPhotoStrip(cacKhung, layKhungRef.current?.() ?? null));
        capNhat();
      };

      capNhat();
      dungDem();
      idRef.current = window.setInterval(tick, CHU_KY_KIEM_TRA_MS);
    },
    [capNhat, capNhatDem, datKetQua, demGiay, dungDem, huyPhien, layBanHienTai],
  );

  const batChup = useCallback(() => {
    const p = phienRef.current;
    batDau(
      Array.from({ length: p.kieu }, (_, i) => i),
      true,
    );
  }, [batDau]);

  const chupLai = useCallback((i: number) => batDau([i], false), [batDau]);

  /** Mở lại ảnh đã lưu thứ i để chỉnh sửa; ảnh đang chỉnh (nếu có) được đổi chỗ vào danh sách */
  const moLai = useCallback(
    (i: number): BanLuu | null => {
      const p = phienRef.current;
      if (p.dang) return null;
      const chon = daLuu[i];
      if (!chon) return null;
      const hienTai = layBanHienTai();
      setDaLuu((ds) => (hienTai ? ds.map((b, j) => (j === i ? hienTai : b)) : ds.filter((_, j) => j !== i)));
      p.khung = Array.from({ length: p.kieu }, () => null); // các khung đã chụp thuộc ảnh khác, bỏ để không chụp lại nhầm
      datKetQua(chon.goc);
      setLoi("");
      capNhat();
      return chon;
    },
    [capNhat, daLuu, datKetQua, layBanHienTai],
  );

  const xoaBanLuu = useCallback((i: number) => {
    setDaLuu((ds) => ds.filter((_, j) => j !== i));
  }, []);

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

  return {
    kieu,
    setKieu,
    dang,
    conLai,
    chiSo,
    khung,
    ketQua,
    daLuu,
    loi,
    batChup,
    chupLai,
    moLai,
    xoaBanLuu,
    reset,
  };
}