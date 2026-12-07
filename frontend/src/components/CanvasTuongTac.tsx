import { useEffect, useRef } from "react";
import type { BuocSticker, Diem, KhungCat } from "../chinhsua/chinhSuaAnh";

const TOI_THIEU = 40; // khung cắt nhỏ nhất (px ảnh), UC03.6 E1
const BAN_KINH_GOC = 16; // vùng bắt góc (px màn hình)
const NEN_O_VUONG = "conic-gradient(#bbb 25%, #fff 0 50%, #bbb 0 75%, #fff 0) 0 0 / 16px 16px";

type Keo =
  | { loai: "DI_CHUYEN"; dx: number; dy: number }
  | { loai: "GOC"; neoX: number; neoY: number }
  | { loai: "STICKER"; dx: number; dy: number }
  | { loai: "VE" };

interface Props {
  anh: HTMLCanvasElement | null;
  maxW: number;
  maxH: number;
  khungCat?: KhungCat | null; // khác null = đang cắt chữ nhật
  tiLe?: number | null; // w/h, null = tự do
  onDoiKhungCat?: (k: KhungCat) => void;
  cheDoVe?: boolean; // cho phép vẽ nét bằng chuột (vùng cắt hoặc bút)
  net?: Diem[];
  khepKin?: boolean;
  kieuNet?: { mau: string; day: number } | null; // bút: màu và độ dày (px ảnh); null = nét hồng của vùng cắt
  onDoiNet?: (net: Diem[], xong: boolean) => void;
  sticker?: BuocSticker | null; // khác null = đang đặt sticker
  onDoiSticker?: (s: BuocSticker) => void;
}

const kep = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

function cacGoc(k: KhungCat) {
  return [
    { x: k.x, y: k.y, neoX: k.x + k.w, neoY: k.y + k.h },
    { x: k.x + k.w, y: k.y, neoX: k.x, neoY: k.y + k.h },
    { x: k.x, y: k.y + k.h, neoX: k.x + k.w, neoY: k.y },
    { x: k.x + k.w, y: k.y + k.h, neoX: k.x, neoY: k.y },
  ];
}

/** Khung mới khi kéo một góc: góc đối diện (neo) đứng yên */
function khungTuGoc(
  neoX: number,
  neoY: number,
  px: number,
  py: number,
  W: number,
  H: number,
  tiLe: number | null,
): KhungCat {
  const sx = px >= neoX ? 1 : -1;
  const sy = py >= neoY ? 1 : -1;
  const toiDaW = sx > 0 ? W - neoX : neoX;
  const toiDaH = sy > 0 ? H - neoY : neoY;
  let w = Math.min(Math.abs(px - neoX), toiDaW);
  let h = Math.min(Math.abs(py - neoY), toiDaH);
  if (tiLe) {
    w = Math.max(w, h * tiLe);
    w = Math.min(w, toiDaW, toiDaH * tiLe);
    w = Math.max(w, TOI_THIEU * Math.max(1, tiLe));
    h = w / tiLe;
  } else {
    w = Math.max(w, TOI_THIEU);
    h = Math.max(h, TOI_THIEU);
  }
  const x = kep(sx > 0 ? neoX : neoX - w, 0, Math.max(0, W - w));
  const y = kep(sy > 0 ? neoY : neoY - h, 0, Math.max(0, H - h));
  return { x, y, w, h };
}

export default function CanvasTuongTac({
  anh,
  maxW,
  maxH,
  khungCat = null,
  tiLe = null,
  onDoiKhungCat,
  cheDoVe = false,
  net = [],
  khepKin = false,
  kieuNet = null,
  onDoiNet,
  sticker = null,
  onDoiSticker,
}: Props) {
  const nenRef = useRef<HTMLCanvasElement>(null);
  const phuRef = useRef<HTMLCanvasElement>(null);
  const keoRef = useRef<Keo | null>(null);
  const veRef = useRef<Diem[]>([]);

  // Lớp nền: ảnh
  useEffect(() => {
    const c = nenRef.current;
    if (!c || !anh) return;
    c.width = anh.width;
    c.height = anh.height;
    c.getContext("2d")?.drawImage(anh, 0, 0);
  }, [anh]);

  // Lớp phủ: khung cắt, nét vẽ, khung quanh sticker
  useEffect(() => {
    const o = phuRef.current;
    if (!o || !anh) return;
    const ctx = o.getContext("2d");
    if (!ctx) return;
    if (o.width !== anh.width) o.width = anh.width;
    if (o.height !== anh.height) o.height = anh.height;
    ctx.clearRect(0, 0, o.width, o.height);
    const r = o.getBoundingClientRect();
    const heSo = r.width > 0 ? anh.width / r.width : 1; // 1 px màn hình = heSo px ảnh

    if (khungCat) {
      const { x, y, w, h } = khungCat;
      ctx.fillStyle = "rgba(0,0,0,0.55)";
      ctx.fillRect(0, 0, o.width, o.height);
      ctx.clearRect(x, y, w, h);
      ctx.strokeStyle = "rgba(255,255,255,0.45)";
      ctx.lineWidth = heSo;
      ctx.beginPath();
      for (let i = 1; i <= 2; i++) {
        ctx.moveTo(x + (w * i) / 3, y);
        ctx.lineTo(x + (w * i) / 3, y + h);
        ctx.moveTo(x, y + (h * i) / 3);
        ctx.lineTo(x + w, y + (h * i) / 3);
      }
      ctx.stroke();
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 2 * heSo;
      ctx.strokeRect(x, y, w, h);
      const s = 10 * heSo;
      ctx.fillStyle = "#fff";
      for (const g of cacGoc(khungCat)) ctx.fillRect(g.x - s / 2, g.y - s / 2, s, s);
    }

    if (net.length > 1) {
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.lineWidth = kieuNet ? kieuNet.day : 3 * heSo;
      ctx.strokeStyle = kieuNet ? kieuNet.mau : "#ff4fd8";
      ctx.beginPath();
      net.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
      if (khepKin) {
        ctx.closePath();
        ctx.fillStyle = "rgba(255,79,216,0.25)";
        ctx.fill();
      }
      ctx.stroke();
      if (!kieuNet) {
        ctx.fillStyle = "#fff"; // điểm đầu nét (chỉ với nét vùng cắt)
        ctx.beginPath();
        ctx.arc(net[0][0], net[0][1], 5 * heSo, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (sticker) {
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 2 * heSo;
      ctx.setLineDash([6 * heSo, 4 * heSo]);
      ctx.beginPath();
      ctx.arc(sticker.x, sticker.y, sticker.coChu * 0.7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }, [anh, khungCat, net, khepKin, kieuNet, sticker]);

  const doiToaDo = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = e.currentTarget;
    const r = c.getBoundingClientRect();
    const hx = r.width > 0 ? c.width / r.width : 1;
    const hy = r.height > 0 ? c.height / r.height : 1;
    return { x: (e.clientX - r.left) * hx, y: (e.clientY - r.top) * hy, heSo: hx };
  };

  const khiNhan = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!anh) return;
    const { x, y, heSo } = doiToaDo(e);
    if (sticker && onDoiSticker) {
      if (Math.hypot(x - sticker.x, y - sticker.y) > sticker.coChu * 0.7) return;
      keoRef.current = { loai: "STICKER", dx: x - sticker.x, dy: y - sticker.y };
    } else if (khungCat && onDoiKhungCat) {
      const ban = BAN_KINH_GOC * heSo;
      const goc = cacGoc(khungCat).find((g) => Math.hypot(g.x - x, g.y - y) <= ban);
      if (goc) {
        keoRef.current = { loai: "GOC", neoX: goc.neoX, neoY: goc.neoY };
      } else if (
        x >= khungCat.x &&
        x <= khungCat.x + khungCat.w &&
        y >= khungCat.y &&
        y <= khungCat.y + khungCat.h
      ) {
        keoRef.current = { loai: "DI_CHUYEN", dx: x - khungCat.x, dy: y - khungCat.y };
      } else {
        return;
      }
    } else if (cheDoVe && onDoiNet) {
      const p: Diem = [kep(x, 0, anh.width), kep(y, 0, anh.height)];
      veRef.current = [p];
      keoRef.current = { loai: "VE" };
      onDoiNet([p], false);
    } else {
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const khiDi = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const keo = keoRef.current;
    if (!keo || !anh) return;
    const { x, y, heSo } = doiToaDo(e);
    if (keo.loai === "STICKER" && sticker && onDoiSticker) {
      onDoiSticker({
        ...sticker,
        x: kep(x - keo.dx, 0, anh.width),
        y: kep(y - keo.dy, 0, anh.height),
      });
    } else if (keo.loai === "DI_CHUYEN" && khungCat && onDoiKhungCat) {
      onDoiKhungCat({
        ...khungCat,
        x: kep(x - keo.dx, 0, anh.width - khungCat.w),
        y: kep(y - keo.dy, 0, anh.height - khungCat.h),
      });
    } else if (keo.loai === "GOC" && onDoiKhungCat) {
      onDoiKhungCat(khungTuGoc(keo.neoX, keo.neoY, x, y, anh.width, anh.height, tiLe));
    } else if (keo.loai === "VE" && onDoiNet) {
      const cuoi = veRef.current[veRef.current.length - 1];
      const p: Diem = [kep(x, 0, anh.width), kep(y, 0, anh.height)];
      if (Math.hypot(p[0] - cuoi[0], p[1] - cuoi[1]) < 2 * heSo) return; // bỏ điểm quá sát
      veRef.current.push(p);
      onDoiNet([...veRef.current], false);
    }
  };

  const khiNha = () => {
    const keo = keoRef.current;
    keoRef.current = null;
    if (keo?.loai === "VE" && onDoiNet) onDoiNet([...veRef.current], true);
  };

  if (!anh) return null;
  const tuongTac = khungCat !== null || cheDoVe || sticker !== null;
  return (
    <div style={{ position: "relative", display: "inline-block", lineHeight: 0, outline: "1px solid rgba(0,0,0,0.15)" }}>
      <canvas
        ref={nenRef}
        style={{
          display: "block",
          maxWidth: maxW,
          maxHeight: maxH,
          width: "auto",
          height: "auto",
          background: NEN_O_VUONG,
        }}
      />
      <canvas
        ref={phuRef}
        onPointerDown={khiNhan}
        onPointerMove={khiDi}
        onPointerUp={khiNha}
        onPointerCancel={khiNha}
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          cursor: khungCat || sticker ? "move" : cheDoVe ? "crosshair" : "default",
          touchAction: "none",
          pointerEvents: tuongTac ? "auto" : "none",
        }}
      />
    </div>
  );
}