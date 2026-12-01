export type KieuBoLoc = "KHONG" | "DEN_TRANG" | "SEPIA" | "AM" | "LANH";

export interface BuocXoay {
  loai: "XOAY";
  goc: number; // bội của 90 (độ), dương = xoay phải
}
export interface BuocMau {
  loai: "MAU";
  sang: number; // % (100 = giữ nguyên)
  tuongPhan: number;
  baoHoa: number;
  boLoc: KieuBoLoc;
}
export type BuocChinhSua = BuocXoay | BuocMau;

export const MAU_MAC_DINH: Omit<BuocMau, "loai"> = {
  sang: 100,
  tuongPhan: 100,
  baoHoa: 100,
  boLoc: "KHONG",
};

export const NHAN_BO_LOC: Record<KieuBoLoc, string> = {
  KHONG: "Không",
  DEN_TRANG: "Đen trắng",
  SEPIA: "Sepia",
  AM: "Ấm",
  LANH: "Lạnh",
};

const BO_LOC_CSS: Record<KieuBoLoc, string> = {
  KHONG: "",
  DEN_TRANG: "grayscale(1)",
  SEPIA: "sepia(0.8)",
  AM: "sepia(0.35) saturate(1.3) hue-rotate(-10deg)",
  LANH: "saturate(1.1) hue-rotate(15deg) brightness(1.03)",
};

const gioiHan = (v: number, min: number, max: number, macDinh: number) =>
  Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : macDinh;

const taoCanvas = (w: number, h: number) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
};

/** Bước không làm thay đổi ảnh thì không ghi vào lịch sử */
export function laBuocVoNghia(b: BuocChinhSua): boolean {
  if (b.loai === "XOAY") return ((b.goc % 360) + 360) % 360 === 0;
  return (
    b.sang === MAU_MAC_DINH.sang &&
    b.tuongPhan === MAU_MAC_DINH.tuongPhan &&
    b.baoHoa === MAU_MAC_DINH.baoHoa &&
    b.boLoc === "KHONG"
  );
}

/** Áp một bước lên ảnh nguồn, trả về canvas MỚI (không sửa canvas nguồn) */
export function apDungBuoc(nguon: HTMLCanvasElement, buoc: BuocChinhSua): HTMLCanvasElement {
  if (buoc.loai === "XOAY") {
    if (!Number.isFinite(buoc.goc)) return nguon;
    const goc = ((buoc.goc % 360) + 360) % 360;
    const doiChieu = goc === 90 || goc === 270;
    const dich = taoCanvas(doiChieu ? nguon.height : nguon.width, doiChieu ? nguon.width : nguon.height);
    const ctx = dich.getContext("2d");
    if (!ctx) return nguon;
    ctx.translate(dich.width / 2, dich.height / 2);
    ctx.rotate((goc * Math.PI) / 180);
    ctx.drawImage(nguon, -nguon.width / 2, -nguon.height / 2);
    return dich;
  }

  const dich = taoCanvas(nguon.width, nguon.height);
  const ctx = dich.getContext("2d");
  if (!ctx) return nguon;
  const sang = gioiHan(buoc.sang, 0, 300, 100);
  const tuongPhan = gioiHan(buoc.tuongPhan, 0, 300, 100);
  const baoHoa = gioiHan(buoc.baoHoa, 0, 300, 100);
  // ctx.filter có trong Chrome/Edge (đúng phạm vi đề tài)
  ctx.filter =
    `brightness(${sang}%) contrast(${tuongPhan}%) saturate(${baoHoa}%) ${BO_LOC_CSS[buoc.boLoc]}`.trim();
  ctx.drawImage(nguon, 0, 0);
  return dich;
}

export function apDungCacBuoc(goc: HTMLCanvasElement, cacBuoc: BuocChinhSua[]): HTMLCanvasElement {
  return cacBuoc.reduce((anh, b) => apDungBuoc(anh, b), goc);
}