import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import Konva from "konva";
import type { Context } from "konva/lib/Context";
import type { Shape as KShape } from "konva/lib/Shape";
import { HandLandmarker } from "@mediapipe/tasks-vision";
import { Image as KImage, Layer, Shape, Stage } from "react-konva";
import { useWebcam, type TrangThaiWebcam } from "../hooks/useWebcam";
import { useCuChi } from "../hooks/useCuChi";
import { useChupAnh, type KieuChup } from "../hooks/useChupAnh";
import { useChinhSua } from "../hooks/useChinhSua";
import { useXuLyMayChu } from "../hooks/useXuLyMayChu";
import { useCauHinhCuChi } from "../hooks/useCauHinhCuChi";
import { useThuVienMau } from "../hooks/useThuVienMau";
import { useKhungAnh } from "../hooks/useKhungAnh";
import { taiTepMau, urlTepMau, type MauCongKhai, type ThamSoBoLoc } from "../api/thuVienMau";
import CanvasTuongTac from "./CanvasTuongTac";
import CameraNho from "./CameraNho";
import {
  NHAN_BO_LOC,
  MAU_MAC_DINH,
  MAU_BUT,
  DO_DAY_BUT,
  GIOI_HAN_XU_LY_MAY_CHU,
  STICKER_EMOJI,
  donKhoXL,
  giongMau,
  laNetKhepKin,
  khungTheoTiLe,
  themAnhSticker,
  themStickerTuBlob,
  themKetQuaXL,
  type BanLuu,
  type BuocMau,
  type BuocSticker,
  type Diem,
  type KhungCat,
  type NetVe,
} from "../chinhsua/chinhSuaAnh";

import { useKiemTraAnhSang } from "../hooks/useKiemTraAnhSang";
import type { TrangThaiST1 } from "../gesture/mayTrangThaiST1";
import type { KieuCuChi } from "../gesture/nhanDienCuChi";
import { mucPhongTuChum } from "../gesture/nhanDienCuChi";
import NutLuuThuVien from "./NutLuuThuVien";

const RONG = 960;
const CAO = 540;
const KHUNG_W = Math.round((CAO * 4) / 3); // 720: khung tỉ lệ 4:3
const MAU_VE = "#ffffff";
// Lật gương bằng CSS cho toàn bộ canvas (ảnh + khung xương + nét vẽ cùng lật)
const ZOOM_MIN = 0.6; // phải khớp MUC_PHONG_MIN trong nhanDienCuChi.ts
const NET_RONG: Diem[] = [];
const TI_LE_CAT: { nhan: string; v: number | null }[] = [
  { nhan: "Tự do", v: null },
  { nhan: "1:1", v: 1 },
  { nhan: "4:3", v: 4 / 3 },
  { nhan: "3:4", v: 3 / 4 },
];
const ZOOM_MAX = 3;
const LAT_GUONG = true;

type Diem2D = { x: number; y: number };

// Nét vẽ lúc chụp: mỗi nét có màu và độ dày riêng; điểm nằm trong "không gian ảnh gốc" (chưa phóng)
type NetCapture = { mau: string; day: number; diem: Diem2D[] };

const toCanvas = (d: Diem2D): Diem2D => ({ x: d.x * RONG, y: d.y * CAO });
const toScreen = (p: Diem2D, s: number): Diem2D => ({
  x: RONG / 2 + (p.x - RONG / 2) * s,
  y: CAO / 2 + (p.y - CAO / 2) * s,
});

const THONG_BAO: Record<Exclude<TrangThaiWebcam, "SAN_SANG">, string> = {
  DANG_KHOI_DONG: "Đang bật webcam...",
  BI_TU_CHOI:
    "Bạn đã từ chối quyền webcam. Bấm biểu tượng ổ khóa cạnh thanh địa chỉ → cho phép Camera → bấm Thử lại.",
  KHONG_CO: "Không tìm thấy webcam. Hãy cắm webcam rồi bấm Thử lại.",
  DANG_BAN: "Webcam đang được ứng dụng khác sử dụng. Hãy đóng ứng dụng đó rồi bấm Thử lại.",
  MAT_TIN_HIEU: "Mất tín hiệu webcam. Bấm Thử lại.",
};

const NHAN_ST1: Record<TrangThaiST1, string> = {
  CHO: "Chờ",
  DANG_GIU: "Đang giữ cử chỉ",
  XAC_NHAN: "Xác nhận",
  KHOANG_NGHI: "Khoảng nghỉ",
};

const NHAN_CU_CHI: Record<KieuCuChi, string> = {
  CHUP: "Chụp (V-sign)",
  ZOOM: "Zoom (chụm / mở tay)",
  VE: "Vẽ (ngón trỏ)",
  KHONG: "—",
};

const MAU_CU_CHI: Record<KieuCuChi, string> = {
  CHUP: "#ffd400",
  ZOOM: "#00c8ff",
  VE: MAU_VE,
  KHONG: "#00ff88",
};

const KIEU_OPTIONS: { k: KieuChup; nhan: string }[] = [
  { k: 1, nhan: "Ảnh đơn" },
  { k: 3, nhan: "Dải 3 khung" },
  { k: 4, nhan: "Dải 4 khung" },
];

const chu = { position: "absolute", color: "#0f0", font: "12px monospace" } as const;

export default function ManHinhHaiLop({ onYeuCauDangNhap }: { onYeuCauDangNhap?: () => void }) {
  const { videoRef, video, trangThai, thuLai } = useWebcam();

  const lopDuoiRef = useRef<Konva.Layer>(null);
  const lopTrenRef = useRef<Konva.Layer>(null);
  const imgRef = useRef<Konva.Image>(null);
  const videoNenRef = useRef<HTMLVideoElement>(null);
  const mucPhongRef = useRef(1);
  const netRef = useRef<NetCapture[]>([]);
  const netHienTaiRef = useRef<NetCapture | null>(null);
  const netChuotRef = useRef<NetCapture | null>(null);
  // ---- Bút vẽ lúc chụp: nét vẽ nằm trong ảnh chụp ----
  const [mauVeCap, setMauVeCap] = useState(MAU_BUT[0]);
  const [dayVeCap, setDayVeCap] = useState(1);
  const [butChuot, setButChuot] = useState(false);
  const butCapRef = useRef({ mau: MAU_BUT[0], day: DO_DAY_BUT[1].tyLe * CAO });
  useEffect(() => {
    butCapRef.current = { mau: mauVeCap, day: DO_DAY_BUT[dayVeCap].tyLe * CAO };
  });
  const [fps, setFps] = useState(0);
  const [mucPhongHienThi, setMucPhongHienThi] = useState(1);

  // Ảnh chụp lấy từ đúng hình đang hiển thị: có phóng, có lật, có nét vẽ; không có khung xương
  const laySnapshot = useCallback((): HTMLCanvasElement | null => {
    if (!video || video.readyState < 2 || video.videoWidth === 0) return null;
    const c = document.createElement("canvas");
    c.width = KHUNG_W;
    c.height = CAO;
    const ctx = c.getContext("2d");
    if (!ctx) return null;
    // Nền đặc: khi phóng < 1x vùng ngoài ảnh không bị trong suốt
    ctx.fillStyle = "#111";
    ctx.fillRect(0, 0, KHUNG_W, CAO);
    const s = Number.isFinite(mucPhongRef.current) ? mucPhongRef.current : 1;
    // Cắt 4:3 rồi lật gương (áp cho cả ảnh và nét vẽ)
    ctx.translate(-(RONG - KHUNG_W) / 2, 0);
    if (LAT_GUONG) {
      ctx.translate(RONG, 0);
      ctx.scale(-1, 1);
    }
    // Ảnh webcam: phóng quanh tâm
    ctx.save();
    ctx.translate(RONG / 2, CAO / 2);
    ctx.scale(s, s);
    ctx.translate(-RONG / 2, -CAO / 2);
    ctx.drawImage(video, 0, 0, RONG, CAO);
    ctx.restore();
    // Nét vẽ: điểm theo tọa độ màn hình (đã phóng), độ dày không đổi theo mức phóng, y như trên màn hình
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const net of netRef.current) {
      if (net.diem.length < 2) continue;
      ctx.strokeStyle = net.mau;
      ctx.lineWidth = net.day;
      ctx.beginPath();
      const dau = toScreen(net.diem[0], s);
      ctx.moveTo(dau.x, dau.y);
      for (let i = 1; i < net.diem.length; i++) {
        const q = toScreen(net.diem[i], s);
        ctx.lineTo(q.x, q.y);
      }
      ctx.stroke();
    }
    return c;
  }, [video]);

  // Bản lưu của ảnh đang chỉnh (cất vào danh sách khi chụp phiên mới hoặc mở ảnh khác)
  const banLuuRef = useRef<() => BanLuu | null>(() => null);
  const layBanLuu = useCallback(() => banLuuRef.current(), []);

  const thuVienMau = useThuVienMau();
  const khungAnh = useKhungAnh();
  const { cauHinh: cauHinhCuChi, daSanSang: cauHinhSanSang } = useCauHinhCuChi();
  const demNguocRef = useRef(cauHinhCuChi.thoiGianDemNguocGiay);
  const chumToanMaxRef = useRef(cauHinhCuChi.doNhayChumNgon);
  useEffect(() => {
    demNguocRef.current = cauHinhCuChi.thoiGianDemNguocGiay;
    chumToanMaxRef.current = cauHinhCuChi.doNhayChumNgon;
  });
  const layDemNguoc = useCallback(() => demNguocRef.current, []);
  const { kieu, setKieu, dang, conLai, chiSo, khung, ketQua, daLuu, loi, batChup, chupLai, moLai, xoaBanLuu, reset } =
    useChupAnh(laySnapshot, layBanLuu, khungAnh.layKhungAnh, layDemNguoc);

  const {
    anhHienTai,
    anhNen,
    anhXemTruoc,
    buocCho,
    mauHienTai,
    lichSu,
    capNhatXemTruoc,
    huyXemTruoc,
    xacNhan,
    hoanTac,
    lamLai,
    khoiPhuc,
    coTheHoanTac,
    coTheLamLai,
    soBuocMayChu,
    coNetHoacSticker,
  } = useChinhSua(ketQua);

  useEffect(() => {
    banLuuRef.current = () =>
      ketQua && anhHienTai ? { goc: ketQua, anh: anhHienTai, buoc: lichSu.buoc, conTro: lichSu.conTro } : null;
  });
  // Vòng Konva.Animation nằm trong effect cố định nên đọc trạng thái đếm ngược qua ref
  const dangChupRef = useRef(false);
  useEffect(() => {
    dangChupRef.current = dang;
  }, [dang]);
  const dangSuaAnhRef = useRef(false);
  useEffect(() => {
    dangSuaAnhRef.current = ketQua !== null && !dang;
  }, [ketQua, dang]);
  // Cử chỉ chụp (chữ V) bị bỏ qua khi đang chỉnh sửa ảnh kết quả, tránh chụp nhầm; chụp lại bằng nút "Chụp (nút)"
  const phatLenhChup = useCallback(() => {
    if (ketQua !== null && !dang) return;
    batChup();
  }, [batChup, ketQua, dang]);
  // Cử chỉ 3 hoặc 4 ngón đổi kiểu chụp: chỉ khi chưa chụp gì để không làm mất ảnh đang có
  const [thongBaoKieu, setThongBaoKieu] = useState("");
  const choPhepDoiKieu = !dang && ketQua === null && !khung.some((f) => f !== null);
  const doiKieuBangTay = (k: 3 | 4) => {
    if (!choPhepDoiKieu || k === kieu) return;
    setKieu(k);
    setThongBaoKieu(`Đã chuyển sang dải ${k} khung`);
  };
  useEffect(() => {
    if (!thongBaoKieu) return;
    const id = window.setTimeout(() => setThongBaoKieu(""), 2000);
    return () => window.clearTimeout(id);
  }, [thongBaoKieu]);
  const { trangThaiAI, trangThaiST1, kieuCuChi, thongBao, thongTinRef, coTay, fpsAI, soNgonGiu } =
    useCuChi(cauHinhSanSang ? video : null, phatLenhChup, cauHinhCuChi, doiKieuBangTay);
  const { anhSangYeu, doSang } = useKiemTraAnhSang(video);

  // Nền mờ: cùng luồng webcam
  useEffect(() => {
    const nen = videoNenRef.current;
    if (nen && video && video.srcObject) nen.srcObject = video.srcObject;
  }, [video]);

  const thumbs = useMemo(
    () => khung.map((k) => (k ? k.toDataURL("image/jpeg", 0.7) : null)),
    [khung],
  );
  const daLuuUrl = useMemo(() => daLuu.map((b) => b.anh.toDataURL("image/png")), [daLuu]);

  // Vòng vẽ Konva: FPS, zoom, ghi nét
  useEffect(() => {
    const lopDuoi = lopDuoiRef.current;
    const lopTren = lopTrenRef.current;
    if (!lopDuoi || !lopTren) return;
    let dem = 0;
    let moc = performance.now();
    const anim = new Konva.Animation(() => {
      dem++;
      const bayGio = performance.now();
      if (bayGio - moc >= 1000) {
        setFps(dem);
        setMucPhongHienThi(mucPhongRef.current);
        dem = 0;
        moc = bayGio;
      }

      const tt = thongTinRef.current;

           // Khóa zoom khi đang đếm ngược để ảnh chụp không bị phóng/thu bất ngờ
      if (tt.diem && tt.kieu === "ZOOM" && !dangChupRef.current && !dangSuaAnhRef.current) {
      const dich = mucPhongTuChum(tt.doChum, chumToanMaxRef.current);
        if (Number.isFinite(dich)) {
          mucPhongRef.current += (dich - mucPhongRef.current) * 0.05; 
          //// 0.05 = chậm, mượt; 0.2 = nhanh; 1 = tức thì
        }
      }
      if (!Number.isFinite(mucPhongRef.current)) mucPhongRef.current = 1;
            mucPhongRef.current = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, mucPhongRef.current)); 
            // chặn zoom ngoài khoảng cho phép
      imgRef.current?.scale({ x: mucPhongRef.current, y: mucPhongRef.current });

      // Chỉ ghi nét vẽ lúc chụp; khi đang chỉnh sửa ảnh kết quả thì ngón trỏ dùng cho việc khác
      if (tt.diem && tt.kieu === "VE" && !dangSuaAnhRef.current) {
        if (!netHienTaiRef.current) {
          const net: NetCapture = { mau: butCapRef.current.mau, day: butCapRef.current.day, diem: [] };
          netHienTaiRef.current = net;
          netRef.current.push(netHienTaiRef.current);
        }
        if (netHienTaiRef.current.diem.length < 2000) {
          netHienTaiRef.current.diem.push(toCanvas(tt.diem[8]));
        }
      } else {
        netHienTaiRef.current = null;
      }
    }, [lopDuoi, lopTren]);
    anim.start();
    return () => {
      anim.stop();
    };
  }, [thongTinRef]);

  const veTay = (ctx: Context, shape: KShape) => {
    const tt = thongTinRef.current;
    if (!tt.diem) return;
    const s = mucPhongRef.current;
    const p = tt.diem.map((d) => toScreen(toCanvas(d), s));
    const mau = MAU_CU_CHI[tt.kieu];

    shape.stroke(mau);
    shape.strokeWidth(2);
    ctx.beginPath();
    for (const { start, end } of HandLandmarker.HAND_CONNECTIONS) {
      ctx.moveTo(p[start].x, p[start].y);
      ctx.lineTo(p[end].x, p[end].y);
    }
    ctx.strokeShape(shape);

    shape.fill(mau);
    ctx.beginPath();
    for (const d of p) {
      ctx.moveTo(d.x + 4, d.y);
      ctx.arc(d.x, d.y, 4, 0, Math.PI * 2);
    }
    ctx.fillShape(shape);
  };

  const veNet = (ctx: Context, shape: KShape) => {
    const s = mucPhongRef.current;
    for (const net of netRef.current) {
      if (net.diem.length < 2) continue;
      shape.stroke(net.mau);
      shape.strokeWidth(net.day);
      ctx.beginPath();
      const dau = toScreen(net.diem[0], s);
      ctx.moveTo(dau.x, dau.y);
      for (let i = 1; i < net.diem.length; i++) {
        const q = toScreen(net.diem[i], s);
        ctx.lineTo(q.x, q.y);
      }
      ctx.strokeShape(shape);
    }
  };

  // Chuột -> tọa độ "không gian ảnh gốc" như nét vẽ bằng tay: đảo gương, rồi chia ngược mức phóng quanh tâm
  const toaDoChuot = (e: React.PointerEvent<HTMLDivElement>): Diem2D => {
    const r = e.currentTarget.getBoundingClientRect();
    const vx = ((e.clientX - r.left) / r.width) * RONG;
    const vy = ((e.clientY - r.top) / r.height) * CAO;
    const qx = LAT_GUONG ? RONG - vx : vx;
    const s = mucPhongRef.current > 0 ? mucPhongRef.current : 1;
    return { x: RONG / 2 + (qx - RONG / 2) / s, y: CAO / 2 + (vy - CAO / 2) / s };
  };
  const batDauNetChuot = (e: React.PointerEvent<HTMLDivElement>) => {
    const net: NetCapture = { mau: butCapRef.current.mau, day: butCapRef.current.day, diem: [toaDoChuot(e)] };
    netChuotRef.current = net;
    netRef.current.push(net);
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const diNetChuot = (e: React.PointerEvent<HTMLDivElement>) => {
    const net = netChuotRef.current;
    if (!net || net.diem.length >= 2000) return;
    net.diem.push(toaDoChuot(e));
  };
  const ketThucNetChuot = () => {
    netChuotRef.current = null;
  };
  const xoaNetVeCap = () => {
    netRef.current = [];
    netHienTaiRef.current = null;
    netChuotRef.current = null;
  };
  // Bỏ nét vẽ gần nhất (lúc chụp)
  const hoanTacNetVeCap = () => {
    const net = netRef.current.pop();
    if (net && netHienTaiRef.current === net) netHienTaiRef.current = null;
    if (net && netChuotRef.current === net) netChuotRef.current = null;
  };

  const veTienTrinh = (ctx: Context, shape: KShape) => {
    const { tienTrinh } = thongTinRef.current;
    if (tienTrinh <= 0) return;
    shape.stroke("#ffd400");
    ctx.beginPath();
    ctx.arc(RONG / 2, 60, 28, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * tienTrinh);
    ctx.strokeShape(shape);
  };

  const datLai = () => {
    reset();
    mucPhongRef.current = 1;
    setMucPhongHienThi(1);
    xoaNetVeCap();
  };

    const taiVeCanvas = (c: HTMLCanvasElement) => {
    const a = document.createElement("a");
    a.href = c.toDataURL("image/png");
    a.download = `photobooth-${Date.now()}.png`;
    a.click();
  };
  const taiVe = () => {
    if (anhHienTai) taiVeCanvas(anhHienTai);
  };

  const dangXem = buocCho !== null;
  const mau = buocCho?.loai === "MAU" ? buocCho : null;
  const dangXoay = buocCho?.loai === "XOAY";

  const xoay = (delta: number) =>
    capNhatXemTruoc((truoc) =>
      truoc && truoc.loai === "XOAY"
        ? { loai: "XOAY", goc: truoc.goc + delta }
        : { loai: "XOAY", goc: delta },
    );
  // Mở chỉnh màu: bắt đầu từ màu đang áp dụng (nếu có), không phải mặc định
  const moChinhMau = () =>
    capNhatXemTruoc(() => ({ ...(mauHienTai ?? MAU_MAC_DINH), loai: "MAU" }));
  const datMau = (p: Partial<Omit<BuocMau, "loai">>) =>
    capNhatXemTruoc(
      (truoc) =>
        truoc && truoc.loai === "MAU"
          ? { ...truoc, ...p }
          : { ...(mauHienTai ?? MAU_MAC_DINH), loai: "MAU", ...p },
      Object.keys(p)[0], // kéo liên tiếp cùng một thanh trượt = một thao tác Hoàn tác
    );
  const datBoLoc = (t: ThamSoBoLoc) =>
    capNhatXemTruoc(
      () => ({ loai: "MAU", sang: t.sang, tuongPhan: t.tuongPhan, baoHoa: t.baoHoa, boLoc: t.boLoc }),
      "bo-loc",
    );

  // ---- F4b: cắt chữ nhật và vùng cắt từ nét vẽ khép kín ----
  const [tiLeCat, setTiLeCat] = useState<number | null>(null);
  const [khungNen, setKhungNen] = useState<KhungCat | null>(null); // khung gốc để các nút tỉ lệ không cộng dồn
  const [veVungGoc, setVeVungGoc] = useState<HTMLCanvasElement | null>(null);
  const [netLuu, setNetLuu] = useState<{ anh: HTMLCanvasElement | null; diem: Diem[]; xong: boolean }>({
    anh: null,
    diem: NET_RONG,
    xong: false,
  });

  // ---- F4c: bút vẽ, sticker ----
  const [butGoc, setButGoc] = useState<HTMLCanvasElement | null>(null); // ketQua lúc bật bút
  const [mauBut, setMauBut] = useState(MAU_BUT[0]);
  const [dayBut, setDayBut] = useState(1);
  const [stickerGoc, setStickerGoc] = useState<HTMLCanvasElement | null>(null);

  const khungCat: KhungCat | null = buocCho?.loai === "CAT" ? buocCho : null;
  const stickerHienTai: BuocSticker | null = buocCho?.loai === "STICKER" ? buocCho : null;
  const dangCat = khungCat !== null;
  const dangXemVung = buocCho?.loai === "VUNG";
  const dangVeVung = veVungGoc !== null && veVungGoc === ketQua; // ảnh mới thì tự thoát chế độ
  const dangBut = butGoc !== null && butGoc === ketQua;
  const dangMoSticker = stickerGoc !== null && stickerGoc === ketQua;
  const net = netLuu.anh === anhHienTai ? netLuu.diem : NET_RONG; // ảnh đổi thì nét cũ không còn đúng
  const veXong = netLuu.anh === anhHienTai && netLuu.xong;
  const khepKin = useMemo(() => laNetKhepKin(net, anhHienTai), [net, anhHienTai]);
  const dangXemMayChu = buocCho?.loai === "XOA_NEN" || buocCho?.loai === "LAM_NET";
  const dangCheDoKhac = dangCat || dangXemVung || dangVeVung || dangBut || dangMoSticker;
  const dangBanKhac = dangCheDoKhac || dangXemMayChu;
  const hienGoc = dangCat || (dangVeVung && !dangXemVung); // cắt/vẽ vùng: hiện ảnh chưa cắt để thao tác
  const anhHienThi = hienGoc ? anhHienTai : (anhXemTruoc ?? anhHienTai);
  const canhNho = anhHienTai ? Math.min(anhHienTai.width, anhHienTai.height) : 1;
  const dayPx = DO_DAY_BUT[dayBut].tyLe * canhNho;

  // ---- Máy xử lý ảnh: xóa phông nền và làm nét ----
  const mayXuLy = useXuLyMayChu();
  const { dung: dungMayXuLy, xoaLoi: xoaLoiMayXuLy } = mayXuLy;
  const dangMayXuLy = mayXuLy.dangXuLy !== null;
  const [mucNet, setMucNet] = useState(1);
  const ketQuaRef = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    ketQuaRef.current = ketQua;
  });
  useEffect(
    () => () => {
      dungMayXuLy();
      xoaLoiMayXuLy();
    },
    [ketQua, dungMayXuLy, xoaLoiMayXuLy],
  );
  useEffect(() => {
    donKhoXL([lichSu.buoc, buocCho ? [buocCho] : [], ...daLuu.map((b) => b.buoc)]);
  }, [lichSu.buoc, buocCho, daLuu]);

  const chayMayChu = async (loai: "XOA_NEN" | "LAM_NET") => {
    const goc = ketQua;
    if (!goc || !anhNen) return;
    const amount = Math.round(mucNet * 10) / 10;
    const kq = await mayXuLy.chay(loai, anhNen, amount);
    if (!kq || ketQuaRef.current !== goc) return;
    const ref = themKetQuaXL(kq);
    capNhatXemTruoc(() => (loai === "XOA_NEN" ? { loai, ref } : { loai, ref, amount }), "may-chu");
  };

  const dangXemKhac = dangXem && buocCho?.loai !== "LAM_NET";
  const lyDoKhoa =
    mayXuLy.trangThai === "CHUA_CHAY"
      ? "Máy xử lý chưa chạy. Hãy bật backend rồi bấm Kiểm tra lại."
      : mayXuLy.trangThai === "KIEM_TRA"
        ? "Đang kiểm tra máy xử lý..."
        : dangXemKhac || dangCheDoKhac
          ? "Hãy xác nhận hoặc hủy thao tác đang làm trước."
          : soBuocMayChu >= GIOI_HAN_XU_LY_MAY_CHU
            ? `Mỗi ảnh chỉ xử lý máy chủ tối đa ${GIOI_HAN_XU_LY_MAY_CHU} lần, hãy Hoàn tác bớt.`
            : "";
  const lyDoXoaNen =
    lyDoKhoa ||
    (coNetHoacSticker ? "Xóa nền cần làm trước khi dán sticker hoặc vẽ; Hoàn tác các bước đó để dùng." : "");
  const lyDoLamNet = lyDoKhoa || (mucNet <= 0 ? "Mức 0 nghĩa là không đổi, hãy tăng mức làm nét." : "");
  const mauTrangThai = { SAN_SANG: "#4c4", CHUA_CHAY: "#f66", KIEM_TRA: "#aaa" }[mayXuLy.trangThai];
  const nhanTrangThai = { SAN_SANG: "sẵn sàng", CHUA_CHAY: "chưa chạy", KIEM_TRA: "đang kiểm tra" }[
    mayXuLy.trangThai
  ];

  // -- Cắt chữ nhật --
  const moCat = () => {
    if (!anhHienTai) return;
    const dayDu: KhungCat = { x: 0, y: 0, w: anhHienTai.width, h: anhHienTai.height };
    setTiLeCat(null);
    setKhungNen(dayDu);
    capNhatXemTruoc(() => ({ loai: "CAT", ...dayDu }), "cat");
  };
  const doiKhungCat = (k: KhungCat) => {
    setKhungNen(k); // khung người dùng tự kéo trở thành gốc mới cho các nút tỉ lệ
    capNhatXemTruoc(() => ({ loai: "CAT", ...k }), "cat");
  };
  const chonTiLe = (t: number | null) => {
    setTiLeCat(t);
    const nen = khungNen ?? khungCat;
    if (!khungCat || !nen) return;
    const k = t === null ? nen : khungTheoTiLe(nen, t);
    capNhatXemTruoc(() => ({ loai: "CAT", ...k }), "cat-tile");
  };

  // -- Vùng cắt từ nét vẽ khép kín --
  const batVeVung = () => {
    if (!ketQua) return;
    setVeVungGoc(ketQua);
    setNetLuu({ anh: anhHienTai, diem: NET_RONG, xong: false });
  };
  const xoaNet = () => setNetLuu({ anh: anhHienTai, diem: NET_RONG, xong: false });
  const thoatVeVung = () => {
    setVeVungGoc(null);
    xoaNet();
  };
  const taoVungCat = () => {
    if (!khepKin) return;
    capNhatXemTruoc(() => ({ loai: "VUNG", diem: net }));
  };

  // -- Bút vẽ: mỗi lần thả chuột hoặc hạ ngón trỏ là một nét, xác nhận cả lượt là một bước --
  const themNetBut = (diem: Diem[]) => {
    if (!anhHienTai || diem.length < 2) return;
    const nv: NetVe = { mau: mauBut, day: Math.max(1, dayPx), diem };
    capNhatXemTruoc((truoc) =>
      truoc && truoc.loai === "VE" ? { ...truoc, net: [...truoc.net, nv] } : { loai: "VE", net: [nv] },
    );
  };
  const batBut = () => {
    setButGoc(ketQua);
    xoaNet();
  };
  const thoatBut = () => {
    setButGoc(null);
    xoaNet();
    huyXemTruoc();
  };

  // Chuột (và ngón trỏ, bên dưới) cùng đi qua một hàm: đang vẽ bút thì nét xong được thêm vào bước xem trước
  const doiNet = (diem: Diem[], xong: boolean) => {
    if (dangBut) {
      if (xong) {
        themNetBut(diem);
        setNetLuu({ anh: anhHienTai, diem: NET_RONG, xong: false });
      } else {
        setNetLuu({ anh: anhHienTai, diem, xong: false });
      }
      return;
    }
    setNetLuu({ anh: anhHienTai, diem, xong });
  };

  // -- Sticker --
  const taoSticker = (noiDung: string): BuocSticker => {
    const w = anhHienTai?.width ?? 1;
    const h = anhHienTai?.height ?? 1;
    return { loai: "STICKER", noiDung, x: w / 2, y: h / 2, coChu: Math.min(w, h) * 0.2, goc: 0 };
  };
  const moSticker = () => setStickerGoc(ketQua);
  const thoatSticker = () => {
    setStickerGoc(null);
    huyXemTruoc();
  };
  const chonSticker = (e: string) =>
    capNhatXemTruoc(
      (truoc) => (truoc && truoc.loai === "STICKER" ? { ...truoc, noiDung: e } : taoSticker(e)),
      "sticker-chon",
    );
  const doiSticker = (s: BuocSticker) => capNhatXemTruoc(() => s, "sticker");
  const suaSticker = (p: Partial<Omit<BuocSticker, "loai">>, khoa: string) =>
    capNhatXemTruoc(
      (truoc) => (truoc && truoc.loai === "STICKER" ? { ...truoc, ...p } : { ...taoSticker("⭐"), ...p }),
      khoa,
    );

  const xacNhanVaDon = () => {
    const laVung = buocCho?.loai === "VUNG";
    xacNhan();
    if (laVung) thoatVeVung(); // ảnh đã đổi nên nét cũ hết dùng được
  };

  // -- Mở lại / xóa ảnh đã chụp trong phiên --
  const moLaiAnh = (i: number) => {
    const chon = daLuu[i];
    if (!chon || dang) return;
    huyXemTruoc(); // bỏ bản xem trước còn dở của ảnh đang chỉnh
    khoiPhuc(chon.goc, chon.buoc, chon.conTro); // nạp lịch sử Hoàn tác/Làm lại của ảnh được mở
    moLai(i); // đặt ảnh đó làm ảnh đang chỉnh, ảnh đang chỉnh cũ được đổi chỗ vào danh sách
  };
  const xoaAnhDaLuu = (i: number) => {
    if (window.confirm("Xóa ảnh này khỏi phiên? Không thể khôi phục.")) xoaBanLuu(i);
  };

  // -- Vẽ bằng ngón trỏ trên ảnh kết quả: toàn khung webcam tương ứng toàn ảnh --
  const butRef = useRef<{ doiNet: (d: Diem[], x: boolean) => void; w: number; h: number }>({
    doiNet: () => {},
    w: 1,
    h: 1,
  });
  useEffect(() => {
    butRef.current = { doiNet, w: anhHienTai?.width ?? 1, h: anhHienTai?.height ?? 1 };
  });
  useEffect(() => {
    if (!(dangBut || (dangVeVung && !dangXemVung))) return; // vẽ bút hoặc vẽ nét vùng cắt đều dùng ngón trỏ
    let id = 0;
    let netCuChi: Diem[] = [];
    let muot: Diem | null = null;
    const ketThuc = () => {
      if (netCuChi.length > 1) butRef.current.doiNet([...netCuChi], true);
      else if (netCuChi.length === 1) butRef.current.doiNet([], false); // nét quá ngắn thì bỏ
      netCuChi = [];
      muot = null;
    };
    const vong = () => {
      const tt = thongTinRef.current;
      if (tt.kieu === "VE" && tt.diem) {
        const { w, h } = butRef.current;
        const dau = tt.diem[8]; // đầu ngón trỏ
        if (dau && Number.isFinite(dau.x) && Number.isFinite(dau.y)) {
          const u = LAT_GUONG ? 1 - dau.x : dau.x; // ảnh kết quả đã lật gương như màn hình
          const tho: Diem = [Math.min(w, Math.max(0, u * w)), Math.min(h, Math.max(0, dau.y * h))];
          muot = muot ? [muot[0] + (tho[0] - muot[0]) * 0.5, muot[1] + (tho[1] - muot[1]) * 0.5] : tho;
          const cuoi = netCuChi[netCuChi.length - 1];
          if (!cuoi || Math.hypot(muot[0] - cuoi[0], muot[1] - cuoi[1]) >= 1) {
            netCuChi.push(muot);
            butRef.current.doiNet([...netCuChi], false);
          }
        }
      } else if (netCuChi.length > 0) {
        ketThuc();
      }
      id = requestAnimationFrame(vong);
    };
    id = requestAnimationFrame(vong);
    return () => cancelAnimationFrame(id);
  }, [dangBut, dangVeVung, dangXemVung, thongTinRef]);

  // ---- F4d: ảnh sticker tải lên, sticker/khung cắt theo ngón trỏ, lệnh tay Xác nhận/Hủy ----
  const [anhTai, setAnhTai] = useState<{ id: string; url: string }[]>([]);
  const [loiTai, setLoiTai] = useState("");
  const taiAnhSticker = async (e: ChangeEvent<HTMLInputElement>) => {
    const dsTep = Array.from(e.target.files ?? []);
    e.target.value = ""; // cho phép chọn lại cùng một tệp
    for (const tep of dsTep) {
      try {
        const kq = await themAnhSticker(tep);
        setAnhTai((ds) => [...ds, kq]);
        setLoiTai("");
      } catch (loi) {
        setLoiTai(loi instanceof Error ? loi.message : "Không đọc được ảnh.");
      }
    }
  };
  const [stickerMau, setStickerMau] = useState<Record<string, string>>({});
  const [dangTaiMau, setDangTaiMau] = useState<string | null>(null);
  const chonStickerMau = async (m: MauCongKhai) => {
    setLoiTai("");
    const daCo = stickerMau[m.ma_mau];
    if (daCo) {
      chonSticker(daCo);
      return;
    }
    const goc = ketQua;
    setDangTaiMau(m.ma_mau);
    try {
      const kq = await themStickerTuBlob(await taiTepMau(m.ma_mau, "goc"));
      setStickerMau((s) => ({ ...s, [m.ma_mau]: kq.id }));
      if (ketQuaRef.current === goc) chonSticker(kq.id); // đã đổi sang ảnh khác thì thôi
    } catch (e) {
      setLoiTai(e instanceof Error ? e.message : "Không tải được sticker này.");
    } finally {
      setDangTaiMau(null);
    }
  };

  // Sticker/khung cắt theo ngón trỏ. Riêng sticker (bàn tay mở, dịch ngang trên màn hình):
  // tay trái trái = nhỏ lại, phải = to ra; tay phải trái = xoay ngược chiều kim đồng hồ, phải = xoay thuận chiều.
  const [daoTay, setDaoTay] = useState(true); // đảo nhãn tay trái/phải của MediaPipe nếu nhận dạng ngược
  const diChuyenRef = useRef<{
    sticker: BuocSticker | null;
    khung: KhungCat | null;
    doiSticker: (s: BuocSticker) => void;
    doiKhung: (k: KhungCat) => void;
    w: number;
    h: number;
    daoTay: boolean;
  }>({ sticker: null, khung: null, doiSticker: () => {}, doiKhung: () => {}, w: 1, h: 1, daoTay: true });
  useEffect(() => {
    diChuyenRef.current = {
      sticker: stickerHienTai,
      khung: khungCat,
      doiSticker,
      doiKhung: doiKhungCat,
      w: anhHienTai?.width ?? 1,
      h: anhHienTai?.height ?? 1,
      daoTay,
    };
  });
  const dangDiChuyenTay = stickerHienTai !== null || khungCat !== null;
  useEffect(() => {
    if (!dangDiChuyenTay) return;
    const HE_SO_DOI_CO = 3; // dịch tay 1/3 chiều ngang màn hình ≈ cỡ nhân/chia e (khoảng 2,7 lần)
    const DO_MOI_MAN_HINH = 540; // dịch tay 1/3 chiều ngang màn hình ≈ xoay 180°
    const wrap180 = (a: number) => ((((a + 180) % 360) + 360) % 360) - 180;
    let id = 0;
    let muot: Diem | null = null; // đầu ngón trỏ đã làm mượt
    let tayDangDung: "TRAI" | "PHAI" | null = null;
    let xDau = 0; // vị trí ngang bàn tay lúc bắt đầu (0..1 trên màn hình đã lật gương)
    let xMuot = 0;
    let coChuDau = 0;
    let gocDau = 0;
    const vong = () => {
      const tt = thongTinRef.current;
      const d = diChuyenRef.current;
      const laTrai = tt.tayTrai === null ? null : d.daoTay ? !tt.tayTrai : tt.tayTrai;
      const taySticker = d.sticker !== null && tt.diem !== null && tt.kieu === "ZOOM" && laTrai !== null;

      if (taySticker && tt.diem && d.sticker) {
        // Bàn tay mở: lấy vị trí ngang của gốc ngón giữa làm tâm bàn tay
        const tam = tt.diem[9];
        const u = LAT_GUONG ? 1 - tam.x : tam.x;
        if (Number.isFinite(u)) {
          const tay = laTrai ? "TRAI" : "PHAI";
          if (tayDangDung !== tay) {
            // bắt đầu (hoặc đổi tay): lấy mốc để không bị nhảy
            tayDangDung = tay;
            xDau = u;
            xMuot = u;
            coChuDau = d.sticker.coChu;
            gocDau = d.sticker.goc;
          }
          xMuot += (u - xMuot) * 0.4;
          const dx = xMuot - xDau; // dương = tay dịch sang phải trên màn hình
          if (tay === "TRAI") {
            const canh = Math.min(d.w, d.h);
            const dich = Math.min(canh * 0.6, Math.max(canh * 0.05, coChuDau * Math.exp(dx * HE_SO_DOI_CO)));
            if (Math.abs(dich - d.sticker.coChu) >= 1) d.doiSticker({ ...d.sticker, coChu: dich });
          } else {
            const gocMoi = wrap180(gocDau + dx * DO_MOI_MAN_HINH);
            if (Math.abs(gocMoi - d.sticker.goc) >= 0.5) d.doiSticker({ ...d.sticker, goc: gocMoi });
          }
        }
        muot = null;
      } else {
        tayDangDung = null;

        // Ngón trỏ: di chuyển sticker hoặc khung cắt
        const dau = tt.kieu === "VE" && tt.diem ? tt.diem[8] : null;
        if (dau && Number.isFinite(dau.x) && Number.isFinite(dau.y)) {
          const u = LAT_GUONG ? 1 - dau.x : dau.x;
          const tho: Diem = [Math.min(d.w, Math.max(0, u * d.w)), Math.min(d.h, Math.max(0, dau.y * d.h))];
          const truoc = muot;
          muot = truoc ? [truoc[0] + (tho[0] - truoc[0]) * 0.4, truoc[1] + (tho[1] - truoc[1]) * 0.4] : tho;
          if (!truoc || Math.hypot(muot[0] - truoc[0], muot[1] - truoc[1]) >= 1) {
            if (d.sticker) {
              d.doiSticker({ ...d.sticker, x: muot[0], y: muot[1] });
            } else if (d.khung) {
              d.doiKhung({
                ...d.khung,
                x: Math.min(d.w - d.khung.w, Math.max(0, muot[0] - d.khung.w / 2)),
                y: Math.min(d.h - d.khung.h, Math.max(0, muot[1] - d.khung.h / 2)),
              });
            }
          }
        } else {
          muot = null; // hạ tay: lần sau bắt đầu lại, không nhảy từ vị trí cũ
        }
      }

      id = requestAnimationFrame(vong);
    };
    id = requestAnimationFrame(vong);
    return () => cancelAnimationFrame(id);
  }, [dangDiChuyenTay, thongTinRef]);

  const sanSang = trangThai === "SAN_SANG";

  return (
    <div style={{ width: RONG }}>
            <div
        style={{
          position: "relative",
          width: RONG,
          height: CAO,
          background: "#111",
          overflow: "hidden", // cắt nền mờ tràn ra ngoài, tránh chặn chuột ở bảng nút bên dưới
        }}
      >
        {/* Nền mờ: hiện ra khi phóng nhỏ */}
        {sanSang && (
          <video
            ref={videoNenRef}
            autoPlay
            playsInline
            muted
            style={{
              position: "absolute",
              top: -40,
              left: -40,
              width: RONG + 80,
              height: CAO + 80,
              objectFit: "cover",
              filter: "blur(24px) brightness(0.55)",
              transform: LAT_GUONG ? "scaleX(-1)" : "none",
              zIndex: 0,
            }}
          />
        )}

        {/* Canvas lật bằng CSS: ảnh, khung xương và nét vẽ luôn khớp nhau */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            transform: LAT_GUONG ? "scaleX(-1)" : "none",
            transformOrigin: "center",
            zIndex: 1,
          }}
        >
          <Stage width={RONG} height={CAO}>
            <Layer ref={lopDuoiRef} listening={false}>
              {sanSang && video && (
                <KImage
                  ref={imgRef}
                  image={video}
                  x={RONG / 2}
                  y={CAO / 2}
                  offsetX={RONG / 2}
                  offsetY={CAO / 2}
                  width={RONG}
                  height={CAO}
                />
              )}
            </Layer>
            <Layer ref={lopTrenRef} listening={false}>
              <Shape sceneFunc={veNet} strokeWidth={6} lineCap="round" lineJoin="round" listening={false} />
              <Shape sceneFunc={veTay} listening={false} />
              <Shape sceneFunc={veTienTrinh} strokeWidth={8} lineCap="round" listening={false} />
            </Layer>
          </Stage>
        </div>

        <video ref={videoRef} playsInline muted style={{ display: "none" }} />

        {sanSang && butChuot && !(ketQua !== null && !dang) && (
          <div
            onPointerDown={batDauNetChuot}
            onPointerMove={diNetChuot}
            onPointerUp={ketThucNetChuot}
            onPointerCancel={ketThucNetChuot}
            style={{ position: "absolute", inset: 0, zIndex: 3, cursor: "crosshair", touchAction: "none" }}
          />
        )}

        {sanSang && (
          <div
            style={{
              position: "absolute",
              inset: 0,
              border: `4px solid ${coTay ? "#00ff88" : "#ff4444"}`,
              pointerEvents: "none",
              zIndex: 2,
            }}
          />
        )}
        {sanSang && (
          <div
            style={{
              position: "absolute",
              top: 8,
              left: "50%",
              transform: "translateX(-50%)",
              background: coTay ? "#00aa55" : "#aa2222",
              color: "#fff",
              padding: "4px 10px",
              borderRadius: 6,
              font: "14px sans-serif",
              zIndex: 3,
            }}
          >
            {coTay ? "Đã thấy bàn tay" : "Chưa thấy bàn tay"} · AI {fpsAI} FPS
          </div>
        )}

        {sanSang && (
          <>
            <div style={{ ...chu, top: 8, left: 8, zIndex: 3 }}>
              {fps} FPS · AI:{" "}
              {trangThaiAI === "SAN_SANG" ? "sẵn sàng" : trangThaiAI === "LOI" ? "lỗi" : "đang tải"}
            </div>
            <div style={{ ...chu, top: 8, right: 8, zIndex: 3 }}>
              ST1: {NHAN_ST1[trangThaiST1]} · Cử chỉ: {NHAN_CU_CHI[kieuCuChi]}
            </div>
            <div style={{ ...chu, top: 28, left: 8, color: "#fff", zIndex: 3 }}>
              Phóng: {mucPhongHienThi.toFixed(2)}x
            </div>
            {trangThaiAI === "DANG_TAI" && (
              <div style={{ ...chu, top: 48, left: 8, color: "#fff", zIndex: 3 }}>
                Đang tải mô hình nhận diện tay...
              </div>
            )}
            {trangThaiAI === "LOI" && (
              <div style={{ ...chu, top: 48, left: 8, color: "#f66", zIndex: 3 }}>
                Không tải được mô hình nhận diện. Hãy dùng nút bấm.
              </div>
            )}
            {anhSangYeu && (
              <div
                style={{
                  position: "absolute",
                  top: 44,
                  left: "50%",
                  transform: "translateX(-50%)",
                  background: "rgba(180, 90, 0, 0.9)",
                  color: "#fff",
                  padding: "6px 12px",
                  borderRadius: 6,
                  font: "14px sans-serif",
                  zIndex: 3,
                  textAlign: "center",
                  whiteSpace: "nowrap",
                }}
              >
                {`Ánh sáng yếu (${doSang}/255). Hãy bật thêm đèn hoặc quay về phía nguồn sáng.`}
                <br />
                Nếu cử chỉ không nhận được, hãy dùng nút bấm bên dưới.
              </div>
            )}
            {thongBao && (
              <div
                style={{
                  position: "absolute",
                  bottom: 16,
                  left: 0,
                  right: 0,
                  textAlign: "center",
                  color: "#fff",
                  font: "18px sans-serif",
                  textShadow: "0 0 6px #000",
                  zIndex: 3,
                }}
              >
                {thongBao}
              </div>
            )}
          </>
        )}

        {/* Đếm ngược (SF01): nằm trên cùng, khung hình lấy từ lớp dưới */}
        {dang && (
          <div
            style={{
              position: "absolute",
              inset: 0,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              pointerEvents: "none",
              zIndex: 4,
            }}
          >
            <div
              style={{
                fontSize: 180,
                fontWeight: 700,
                color: "#fff",
                textShadow: "0 0 16px #000",
                lineHeight: 1,
              }}
            >
              {conLai}
            </div>
            <div style={{ color: "#fff", fontSize: 20, textShadow: "0 0 8px #000", marginTop: 8 }}>
              {kieu === 1 ? "Ảnh đơn" : `Khung ${chiSo + 1}/${kieu}`}
            </div>
          </div>
        )}

        {!sanSang && (
          <div
            style={{
              position: "absolute",
              inset: 0,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: 12,
              color: "#fff",
              padding: 24,
              textAlign: "center",
            }}
          >
            <p>{THONG_BAO[trangThai]}</p>
            {trangThai !== "DANG_KHOI_DONG" && <button onClick={thuLai}>Thử lại</button>}
          </div>
        )}
      </div>

      {/* Bảng điều khiển: kiểu chụp, nút, khung đã chụp, kết quả */}
      {sanSang && (
                <div
          style={{
            marginTop: 12,
            display: "flex",
            flexDirection: "column",
            gap: 12,
            position: "relative",
            zIndex: 5, // luôn nằm trên mọi lớp absolute của khung canvas
          }}
        >
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            {KIEU_OPTIONS.map((o) => (
              <button
                key={o.k}
                onClick={() => setKieu(o.k)}
                disabled={dang}
                style={{ fontWeight: kieu === o.k ? 700 : 400 }}
              >
                {o.nhan}
              </button>
            ))}
            <button onClick={batChup} disabled={dang}>
              Chụp (nút)
            </button>
                       <button onClick={datLai} disabled={dang}>
              Xóa & đặt lại
            </button>
                        <button
              onClick={() => {
                mucPhongRef.current = 1;
                setMucPhongHienThi(1);
              }}
              disabled={dang}
            >
              Zoom 1x
            </button>
          </div>

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", color: "#fff", font: "13px sans-serif" }}>
            <span>Khung ảnh (áp dụng cho lần chụp tiếp theo):</span>
            <button
              onClick={() => void khungAnh.chon(null)}
              disabled={dang}
              style={{ fontWeight: khungAnh.khungChon === null ? 700 : 400 }}
            >
              Mặc định
            </button>
            {thuVienMau.khung.map((k) => (
              <button
                key={k.ma_mau}
                onClick={() => void khungAnh.chon(k.ma_mau)}
                disabled={dang}
                title={k.ten_mau}
                style={{
                  width: 48,
                  height: 48,
                  padding: 2,
                  outline: khungAnh.khungChon === k.ma_mau ? "3px solid #fff" : undefined,
                }}
              >
                <img src={urlTepMau(k.ma_mau, "nho")} alt={k.ten_mau} style={{ maxWidth: "100%", maxHeight: "100%" }} />
              </button>
            ))}
            {khungAnh.dangTai && <span>Đang tải khung...</span>}
            {khungAnh.loi && <span role="alert" style={{ color: "#fc6" }}>{khungAnh.loi}</span>}
            {thuVienMau.trangThai === "LOI" && (
              <>
                <span style={{ color: "#fc6" }}>Thư viện mẫu không tải được, dùng khung mặc định.</span>
                <button onClick={thuVienMau.taiLai}>Tải lại</button>
              </>
            )}
          </div>

          {sanSang && !(ketQua !== null && !dang) && (
            <div
              style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", color: "#fff", font: "13px sans-serif" }}
            >
              <span>Bút vẽ khi chụp (giơ ngón trỏ hoặc bật bút chuột):</span>
              {MAU_BUT.map((m) => (
                <button
                  key={m}
                  onClick={() => setMauVeCap(m)}
                  aria-label={`Màu ${m}`}
                  style={{
                    width: 22,
                    height: 22,
                    padding: 0,
                    borderRadius: "50%",
                    background: m,
                    border: mauVeCap === m ? "3px solid #fff" : "1px solid #888",
                  }}
                />
              ))}
              {DO_DAY_BUT.map((d, i) => (
                <button key={d.nhan} onClick={() => setDayVeCap(i)} style={{ fontWeight: dayVeCap === i ? 700 : 400 }}>
                  {d.nhan}
                </button>
              ))}
              <button onClick={() => setButChuot((b) => !b)} style={{ fontWeight: butChuot ? 700 : 400 }}>
                Bút chuột: {butChuot ? "Bật" : "Tắt"}
              </button>
              <button onClick={hoanTacNetVeCap}>Hoàn tác nét</button>
              <button onClick={xoaNetVeCap}>Xóa nét vẽ</button>
            </div>
          )}

          {(thongBaoKieu || (soNgonGiu !== 0 && choPhepDoiKieu && soNgonGiu !== kieu)) && (
            <p style={{ margin: 0, color: "#fff", font: "13px sans-serif" }}>
              {thongBaoKieu || `Giữ nguyên ${soNgonGiu} ngón để chọn dải ${soNgonGiu} khung...`}
            </p>
          )}

          {loi && (
            <p role="alert" style={{ color: "#f66", margin: 0 }}>
              {loi}
            </p>
          )}

          {khung.some((k) => k !== null) && (
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
              {khung.map((_, i) => (
                <div key={i} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                  {thumbs[i] ? (
                    <img src={thumbs[i] ?? undefined} alt={`Khung ${i + 1}`} width={120} style={{ border: "1px solid #444" }} />
                  ) : (
                    <div style={{ width: 120, height: 90, background: "#333" }} />
                  )}
                  <button onClick={() => chupLai(i)} disabled={dang}>
                    Chụp lại {kieu === 1 ? "" : i + 1}
                  </button>
                </div>
              ))}
            </div>
          )}

          {ketQua && !dang && (
            <div style={{ display: "flex", gap: 16, alignItems: "flex-start", flexWrap: "wrap" }}>
              <CanvasTuongTac
                anh={anhHienThi}
                maxW={480}
                maxH={520}
                khungCat={khungCat}
                tiLe={tiLeCat}
                onDoiKhungCat={doiKhungCat}
                cheDoVe={(dangVeVung && !dangXemVung) || dangBut}
                net={net}
                khepKin={dangBut ? false : khepKin}
                kieuNet={dangBut ? { mau: mauBut, day: dayPx } : null}
                onDoiNet={doiNet}
                sticker={stickerHienTai}
                onDoiSticker={doiSticker}
              />
              <CameraNho
                video={video}
                thongTinRef={thongTinRef}
                latGuong={LAT_GUONG}
                daoTay={daoTay}
                cheDoSticker={stickerHienTai !== null}
              />

              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 8,
                  minWidth: 260,
                  position: "sticky",
                  top: 8,
                  alignSelf: "flex-start",
                }}
              >
                <fieldset
                  disabled={dangMayXuLy}
                  style={{ border: 0, padding: 0, margin: 0, minWidth: 0, display: "flex", flexDirection: "column", gap: 8 }}
                >
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <button onClick={hoanTac} disabled={!coTheHoanTac}>
                    Hoàn tác
                  </button>
                  <button onClick={lamLai} disabled={!coTheLamLai || dangXem}>
                    Làm lại
                  </button>
                  <button onClick={taiVe} disabled={dangXem}>
                    Tải ảnh về
                  </button>
                  <NutLuuThuVien
                    anhGoc={ketQua}
                    anhChinhSua={anhHienTai}
                    buoc={lichSu.buoc}
                    conTro={lichSu.conTro}
                    khoa={dangXem}
                    onYeuCauDangNhap={onYeuCauDangNhap}
                  />
                </div>

                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <button onClick={() => xoay(-90)} disabled={mau !== null || dangBanKhac}>
                    Xoay trái 90°
                  </button>
                  <button onClick={() => xoay(90)} disabled={mau !== null || dangBanKhac}>
                    Xoay phải 90°
                  </button>
                  <button onClick={moChinhMau} disabled={dangXoay || mau !== null || dangBanKhac}>
                    Chỉnh màu
                  </button>
                  <button onClick={moCat} disabled={dangXem || dangBanKhac}>
                    Cắt
                  </button>
                  <button onClick={batVeVung} disabled={dangXem || dangBanKhac}>
                    Vẽ vùng cắt
                  </button>
                  <button onClick={batBut} disabled={dangXem || dangBanKhac}>
                    Bút vẽ
                  </button>
                  <button
                    onClick={moSticker}
                    disabled={dangXem || dangBanKhac || thuVienMau.trangThai === "LOI"}
                    title={thuVienMau.trangThai === "LOI" ? "Thư viện sticker không tải được" : undefined}
                  >
                    Sticker
                  </button>
                </div>

                {thuVienMau.trangThai === "LOI" && (
                  <div style={{ color: "#fc6", font: "13px sans-serif", display: "flex", gap: 8, alignItems: "center" }}>
                    <span>Thư viện mẫu không tải được: Sticker bị khóa, Chỉnh màu chỉ còn thanh chỉnh thủ công.</span>
                    <button onClick={thuVienMau.taiLai}>Tải lại</button>
                  </div>
                )}

                {mau && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 6, color: "#fff", font: "13px sans-serif" }}>
                    <label>
                      Độ sáng {mau.sang}%
                      <input
                        type="range"
                        min={50}
                        max={150}
                        value={mau.sang}
                        onChange={(e) => datMau({ sang: Number(e.target.value) })}
                        style={{ width: "100%" }}
                      />
                    </label>
                    <label>
                      Tương phản {mau.tuongPhan}%
                      <input
                        type="range"
                        min={50}
                        max={150}
                        value={mau.tuongPhan}
                        onChange={(e) => datMau({ tuongPhan: Number(e.target.value) })}
                        style={{ width: "100%" }}
                      />
                    </label>
                    <label>
                      Bão hòa {mau.baoHoa}%
                      <input
                        type="range"
                        min={0}
                        max={200}
                        value={mau.baoHoa}
                        onChange={(e) => datMau({ baoHoa: Number(e.target.value) })}
                        style={{ width: "100%" }}
                      />
                    </label>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      <button
                        onClick={() => datMau({ boLoc: "KHONG" })}
                        style={{ fontWeight: mau.boLoc === "KHONG" ? 700 : 400 }}
                      >
                        {NHAN_BO_LOC.KHONG}
                      </button>
                      {thuVienMau.boLoc.map((m) => {
                        const t = m.tham_so;
                        if (!t) return null;
                        return (
                          <button
                            key={m.ma_mau}
                            onClick={() => datBoLoc(t)}
                            style={{ fontWeight: giongMau(mau, { loai: "MAU", ...t }) ? 700 : 400 }}
                          >
                            {m.ten_mau}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {dangCat && (
                  <div
                    style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", color: "#fff", font: "13px sans-serif" }}
                  >
                    <span>Tỉ lệ:</span>
                    {TI_LE_CAT.map((t) => (
                      <button
                        key={t.nhan}
                        onClick={() => chonTiLe(t.v)}
                        style={{ fontWeight: tiLeCat === t.v ? 700 : 400 }}
                      >
                        {t.nhan}
                      </button>
                    ))}
                    <span style={{ width: "100%" }}>Kéo 4 góc để đổi kích thước, kéo trong khung để di chuyển.</span>
                  </div>
                )}

                {dangVeVung && !dangXemVung && (
                  <div
                    style={{ display: "flex", flexDirection: "column", gap: 6, color: "#fff", font: "13px sans-serif" }}
                  >
                    <span>Giữ chuột và vẽ nét bao quanh vùng cần giữ, nối điểm cuối về gần điểm đầu.</span>
                    {veXong && net.length > 1 && !khepKin && (
                      <span role="alert" style={{ color: "#f66" }}>
                        Nét vẽ chưa khép kín: vẽ lại sao cho điểm cuối chạm gần điểm đầu (chấm trắng).
                      </span>
                    )}
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      <button onClick={taoVungCat} disabled={!khepKin}>
                        Tạo vùng cắt
                      </button>
                      <button onClick={xoaNet} disabled={net.length === 0}>
                        Xóa nét
                      </button>
                      <button onClick={thoatVeVung}>Thoát</button>
                    </div>
                  </div>
                )}

                {dangBut && (
                  <div
                    style={{ display: "flex", flexDirection: "column", gap: 8, color: "#fff", font: "13px sans-serif" }}
                  >
                    <span>
                      Giữ chuột và kéo để vẽ, hoặc giơ ngón trỏ: toàn khung webcam tương ứng toàn ảnh. Hạ tay để kết thúc nét.
                    </span>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      {MAU_BUT.map((m) => (
                        <button
                          key={m}
                          onClick={() => setMauBut(m)}
                          aria-label={`Màu ${m}`}
                          style={{
                            width: 26,
                            height: 26,
                            padding: 0,
                            borderRadius: "50%",
                            background: m,
                            border: mauBut === m ? "3px solid #fff" : "1px solid #888",
                          }}
                        />
                      ))}
                    </div>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      {DO_DAY_BUT.map((d, i) => (
                        <button key={d.nhan} onClick={() => setDayBut(i)} style={{ fontWeight: dayBut === i ? 700 : 400 }}>
                          {d.nhan}
                        </button>
                      ))}
                      <button onClick={thoatBut}>Thoát</button>
                    </div>
                  </div>
                )}

                {dangMoSticker && (
                  <div
                    style={{ display: "flex", flexDirection: "column", gap: 8, color: "#fff", font: "13px sans-serif" }}
                  >
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", maxWidth: 300 }}>
                      {STICKER_EMOJI.map((e) => (
                        <button key={e} onClick={() => chonSticker(e)} style={{ fontSize: 22, width: 42, height: 42 }}>
                          {e}
                        </button>
                      ))}
                    </div>
                    {thuVienMau.sticker.length > 0 && (
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", maxWidth: 300 }}>
                        {thuVienMau.sticker.map((m) => (
                          <button
                            key={m.ma_mau}
                            onClick={() => void chonStickerMau(m)}
                            disabled={dangTaiMau !== null}
                            title={m.ten_mau}
                            style={{ width: 42, height: 42, padding: 2 }}
                          >
                            <img
                              src={urlTepMau(m.ma_mau, "nho")}
                              alt={m.ten_mau}
                              style={{ maxWidth: "100%", maxHeight: "100%" }}
                            />
                          </button>
                        ))}
                      </div>
                    )}
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", maxWidth: 300 }}>
                      <label style={{ cursor: "pointer", border: "1px solid #888", borderRadius: 4, padding: "4px 8px" }}>
                        Tải ảnh lên
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/gif"
                          multiple
                          onChange={taiAnhSticker}
                          style={{ display: "none" }}
                        />
                      </label>
                      {anhTai.map((a) => (
                        <button key={a.id} onClick={() => chonSticker(a.id)} style={{ width: 42, height: 42, padding: 2 }}>
                          <img src={a.url} alt="Ảnh đã tải lên" style={{ maxWidth: "100%", maxHeight: "100%" }} />
                        </button>
                      ))}
                    </div>
                    {loiTai && (
                      <span role="alert" style={{ color: "#f66" }}>
                        {loiTai}
                      </span>
                    )}
                    {stickerHienTai && (
                      <>
                        <label>
                          Cỡ {Math.round((stickerHienTai.coChu / canhNho) * 100)}%
                          <input
                            type="range"
                            min={5}
                            max={60}
                            value={Math.round((stickerHienTai.coChu / canhNho) * 100)}
                            onChange={(e) => suaSticker({ coChu: (Number(e.target.value) / 100) * canhNho }, "sticker-co")}
                            style={{ width: "100%" }}
                          />
                        </label>
                        <label>
                          Xoay {Math.round(stickerHienTai.goc)}°
                          <input
                            type="range"
                            min={-180}
                            max={180}
                            value={Math.round(stickerHienTai.goc)}
                            onChange={(e) => suaSticker({ goc: Number(e.target.value) }, "sticker-goc")}
                            style={{ width: "100%" }}
                          />
                        </label>
                      </>
                    )}
                    <span>
                      Ngón trỏ: di chuyển sticker. Bàn tay trái (mở tay): dịch sang phải = to dần, sang trái = nhỏ dần. Bàn
                      tay phải (mở tay): dịch sang phải = xoay theo chiều kim đồng hồ, sang trái = ngược chiều. Rồi Xác nhận;
                      chọn tiếp để dán thêm.
                    </span>
                    <button onClick={() => setDaoTay((v) => !v)} style={{ alignSelf: "flex-start" }}>
                      Đảo tay trái/phải
                    </button>
                    <button onClick={thoatSticker} style={{ alignSelf: "flex-start" }}>
                      Thoát
                    </button>
                  </div>
                )}

                <div style={{ display: "flex", flexDirection: "column", gap: 6, color: "#fff", font: "13px sans-serif" }}>
                  <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    <span>
                      Máy xử lý: <b style={{ color: mauTrangThai }}>{nhanTrangThai}</b>
                    </span>
                    <button onClick={mayXuLy.kiemTraLai} disabled={mayXuLy.trangThai === "KIEM_TRA"}>
                      Kiểm tra lại
                    </button>
                  </div>
                  <button
                    onClick={() => chayMayChu("XOA_NEN")}
                    disabled={lyDoXoaNen !== ""}
                    title={lyDoXoaNen}
                    style={{ alignSelf: "flex-start" }}
                  >
                    Xóa phông nền
                  </button>
                  <label>
                    Mức làm nét {mucNet.toFixed(1)}
                    <input
                      type="range"
                      min={0}
                      max={3}
                      step={0.1}
                      value={mucNet}
                      onChange={(e) => setMucNet(Number(e.target.value))}
                      style={{ width: "100%" }}
                    />
                  </label>
                  <button
                    onClick={() => chayMayChu("LAM_NET")}
                    disabled={lyDoLamNet !== ""}
                    title={lyDoLamNet}
                    style={{ alignSelf: "flex-start" }}
                  >
                    Áp dụng làm nét
                  </button>
                  {(lyDoXoaNen || lyDoLamNet) && !dangMayXuLy && (
                    <span style={{ color: "#fc6" }}>{lyDoXoaNen || lyDoLamNet}</span>
                  )}
                  {kieu !== 1 && (
                    <span style={{ color: "#aaa" }}>
                      Áp lên cả dải: viền trắng có thể thành trong suốt, kết quả trên dải ghép có thể kém hơn từng khung.
                    </span>
                  )}
                  {mayXuLy.loi && (
                    <span role="alert" style={{ color: "#f66" }}>
                      {mayXuLy.loi}
                    </span>
                  )}
                </div>

                {dangXem && (
                  <div style={{ display: "flex", gap: 8 }}>
                    <button onClick={xacNhanVaDon}>Xác nhận</button>
                    <button onClick={huyXemTruoc}>Hủy</button>
                  </div>
                )}
                </fieldset>
                {dangMayXuLy && (
                  <div style={{ display: "flex", gap: 8, alignItems: "center", color: "#fff", font: "13px sans-serif" }}>
                    <span>{mayXuLy.dangXuLy === "XOA_NEN" ? "Đang xóa phông nền..." : "Đang làm nét..."}</span>
                    <button onClick={mayXuLy.dung}>Dừng</button>
                  </div>
                )}
              </div>
            </div>
          )}
          {daLuuUrl.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <div style={{ color: "#fff", font: "14px sans-serif" }}>
                Ảnh đã chụp trong phiên ({daLuuUrl.length})
              </div>
              <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
                {daLuuUrl.map((url, i) => (
                  <div key={i} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                    <img
                      src={url}
                      alt={`Ảnh đã chụp ${i + 1}`}
                      style={{ maxWidth: 160, maxHeight: 360, width: "auto", height: "auto", background: "#222", border: "1px solid #444" }}
                    />
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      <button onClick={() => moLaiAnh(i)} disabled={dang || dangXem || dangMayXuLy}>
                        Chỉnh sửa
                      </button>
                      <button onClick={() => taiVeCanvas(daLuu[i].anh)}>Tải về</button>
                      <button onClick={() => xoaAnhDaLuu(i)}>Xóa</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}