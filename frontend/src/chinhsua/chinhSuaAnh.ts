export type KieuBoLoc = "KHONG" | "DEN_TRANG" | "SEPIA" | "AM" | "LANH";
export type Diem = [number, number];

export interface KhungCat {
  x: number;
  y: number;
  w: number;
  h: number;
}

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
/** Cắt hình chữ nhật, tọa độ theo pixel của ảnh đầu vào của bước này */
export interface BuocCat extends KhungCat {
  loai: "CAT";
}
/** Cắt theo vùng khép kín từ nét vẽ; ngoài vùng trong suốt */
export interface BuocVung {
  loai: "VUNG";
  diem: Diem[];
}
/** Một nét bút: màu, độ dày (px ảnh), các điểm theo pixel ảnh */
export interface NetVe {
  mau: string;
  day: number;
  diem: Diem[];
}
/** Một lượt vẽ gồm nhiều nét, xác nhận cùng lúc */
export interface BuocVe {
  loai: "VE";
  net: NetVe[];
}
/** Sticker emoji: tâm (x, y), cỡ chữ coChu (px ảnh), góc xoay (độ) */
export interface BuocSticker {
  loai: "STICKER";
  noiDung: string;
  x: number;
  y: number;
  coChu: number;
  goc: number;
}
/** Kết quả máy xử lý: bước chỉ giữ mã tham chiếu `xl:ID` */
export interface BuocXoaNen {
  loai: "XOA_NEN";
  ref: string;
}
export interface BuocLamNet {
  loai: "LAM_NET";
  ref: string;
  amount: number;
}
export type BuocChinhSua =
  | BuocXoay
  | BuocMau
  | BuocCat
  | BuocVung
  | BuocVe
  | BuocSticker
  | BuocXoaNen
  | BuocLamNet;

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

export const MAU_BUT: string[] = ["#ff4fd8", "#ff3b30", "#ffd400", "#34c759", "#00c8ff", "#ffffff"];

/** Độ dày bút theo tỉ lệ cạnh nhỏ của ảnh */
export const DO_DAY_BUT = [
  { nhan: "Mảnh", tyLe: 0.008 },
  { nhan: "Vừa", tyLe: 0.016 },
  { nhan: "Dày", tyLe: 0.03 },
];

export const STICKER_EMOJI: string[] = [
  "😀", "😍", "😎", "🥳", "😂", "❤️", "⭐", "🔥", "🎉", "🌈", "🌸", "👑",
];

const BO_LOC_CSS: Record<KieuBoLoc, string> = {
  KHONG: "",
  DEN_TRANG: "grayscale(1)",
  SEPIA: "sepia(0.8)",
  AM: "sepia(0.35) saturate(1.3) hue-rotate(-10deg)",
  LANH: "saturate(1.1) hue-rotate(15deg) brightness(1.03)",
};

export const chuoiBoLocCss = (sang: number, tuongPhan: number, baoHoa: number, boLoc: KieuBoLoc): string =>
  `brightness(${sang}%) contrast(${tuongPhan}%) saturate(${baoHoa}%) ${BO_LOC_CSS[boLoc]}`.trim();

const gioiHan = (v: number, min: number, max: number, macDinh: number) =>
  Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : macDinh;

const taoCanvas = (w: number, h: number) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
};

// ---- Ảnh sticker do người dùng tải lên (chỉ lưu trong phiên, chưa lưu CSDL) ----
const KHO_ANH_STICKER = new Map<string, HTMLCanvasElement>();
const TIEN_TO_ANH = "anh:";
const DUNG_LUONG_TOI_DA = 5 * 1024 * 1024; // 5 MB
const CANH_TOI_DA = 512; // thu nhỏ để nhẹ bộ nhớ
const LOAI_ANH_CHO_PHEP = ["image/png", "image/jpeg", "image/webp", "image/gif"];

export interface KetQuaMayChu {
  canvas: HTMLCanvasElement;
  blob: Blob;
}
interface MucKho extends KetQuaMayChu {
  chuaDung: number;
}
const KHO_XL = new Map<string, MucKho>();
const TIEN_TO_XL = "xl:";
export const GIOI_HAN_XU_LY_MAY_CHU = 5;

export const laBuocMayChu = (b: BuocChinhSua): b is BuocXoaNen | BuocLamNet =>
  b.loai === "XOA_NEN" || b.loai === "LAM_NET";

export function themKetQuaXL(kq: KetQuaMayChu): string {
  const id = `${TIEN_TO_XL}${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  KHO_XL.set(id, { ...kq, chuaDung: 0 });
  return id;
}
export const layKetQuaXL = (id: string): KetQuaMayChu | undefined => KHO_XL.get(id);

/** Dọn kết quả không còn được tham chiếu sau hai lần quét liên tiếp */
export function donKhoXL(cacDanhSach: BuocChinhSua[][]): void {
  if (KHO_XL.size === 0) return;
  const dung = new Set<string>();
  for (const ds of cacDanhSach) for (const b of ds) if (laBuocMayChu(b)) dung.add(b.ref);
  for (const [id, muc] of KHO_XL) {
    if (dung.has(id)) muc.chuaDung = 0;
    else if (++muc.chuaDung >= 2) KHO_XL.delete(id);
  }
}

export const laStickerAnh = (noiDung: string) => noiDung.startsWith(TIEN_TO_ANH);

function ghiBitmapVaoKho(bm: ImageBitmap): { id: string; url: string } {
  const heSo = Math.min(1, CANH_TOI_DA / Math.max(bm.width, bm.height));
  const w = Math.max(1, Math.round(bm.width * heSo));
  const h = Math.max(1, Math.round(bm.height * heSo));
  const c = taoCanvas(w, h);
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("Không xử lý được ảnh.");
  ctx.drawImage(bm, 0, 0, w, h);
  const id = `${TIEN_TO_ANH}${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  KHO_ANH_STICKER.set(id, c);
  return { id, url: c.toDataURL("image/png") };
}

/** Đọc ảnh từ máy, thu nhỏ, cất vào kho; trả về mã dùng làm `noiDung` của bước sticker */
export async function themAnhSticker(tep: File): Promise<{ id: string; url: string }> {
  if (!LOAI_ANH_CHO_PHEP.includes(tep.type)) throw new Error("Chỉ hỗ trợ ảnh PNG, JPG, WEBP hoặc GIF.");
  if (tep.size > DUNG_LUONG_TOI_DA) throw new Error("Ảnh quá lớn, tối đa 5 MB.");
  let bm: ImageBitmap;
  try {
    bm = await createImageBitmap(tep);
  } catch {
    throw new Error("Không đọc được ảnh, tệp có thể bị hỏng.");
  }
  try {
    return ghiBitmapVaoKho(bm);
  } finally {
    bm.close();
  }
}

/** Sticker từ thư viện mẫu (blob tải từ máy chủ) */
export async function themStickerTuBlob(blob: Blob): Promise<{ id: string; url: string }> {
  let bm: ImageBitmap;
  try {
    bm = await createImageBitmap(blob);
  } catch {
    throw new Error("Không đọc được sticker mẫu.");
  }
  try {
    return ghiBitmapVaoKho(bm);
  } finally {
    bm.close();
  }
}

/** Bước không làm thay đổi ảnh thì không ghi vào lịch sử */
export function laBuocVoNghia(b: BuocChinhSua, anh?: HTMLCanvasElement | null): boolean {
  switch (b.loai) {
    case "XOAY":
      return ((b.goc % 360) + 360) % 360 === 0;
    case "MAU":
      return (
        b.sang === MAU_MAC_DINH.sang &&
        b.tuongPhan === MAU_MAC_DINH.tuongPhan &&
        b.baoHoa === MAU_MAC_DINH.baoHoa &&
        b.boLoc === "KHONG"
      );
    case "CAT":
      return (
        !!anh &&
        Math.round(b.x) === 0 &&
        Math.round(b.y) === 0 &&
        Math.round(b.w) === anh.width &&
        Math.round(b.h) === anh.height
      );
    case "VUNG":
      return b.diem.length < 3;
    case "VE":
      return b.net.every((n) => n.diem.length < 2);
    case "STICKER":
      return b.noiDung === "" || !(b.coChu > 0);
    case "XOA_NEN":
      return !layKetQuaXL(b.ref);
    case "LAM_NET":
      return !(b.amount > 0) || !layKetQuaXL(b.ref);
  }
}

/** UC03.4: nét vẽ khép kín khi điểm cuối chạm gần điểm đầu và nét đủ lớn */
export function laNetKhepKin(net: Diem[], anh: HTMLCanvasElement | null): boolean {
  if (!anh || net.length < 8) return false;
  const [x0, y0] = net[0];
  const [x1, y1] = net[net.length - 1];
  const nguong = 0.08 * Math.min(anh.width, anh.height);
  if (Math.hypot(x1 - x0, y1 - y0) > nguong) return false;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [x, y] of net) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  return maxX - minX >= 20 && maxY - minY >= 20;
}

/** Khung lớn nhất theo tỉ lệ w/h nằm trong khung k, căn giữa */
export function khungTheoTiLe(k: KhungCat, tiLe: number): KhungCat {
  let w = k.w;
  let h = w / tiLe;
  if (h > k.h) {
    h = k.h;
    w = h * tiLe;
  }
  return { x: k.x + (k.w - w) / 2, y: k.y + (k.h - h) / 2, w, h };
}

/** Áp một bước lên ảnh nguồn, trả về canvas MỚI (không sửa canvas nguồn) */
export function apDungBuoc(nguon: HTMLCanvasElement, buoc: BuocChinhSua): HTMLCanvasElement {
  if (buoc.loai === "XOA_NEN" || buoc.loai === "LAM_NET") {
    const kq = layKetQuaXL(buoc.ref);
    return kq ? kq.canvas : nguon;
  }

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

  if (buoc.loai === "CAT") {
    const x = gioiHan(Math.round(buoc.x), 0, nguon.width - 1, 0);
    const y = gioiHan(Math.round(buoc.y), 0, nguon.height - 1, 0);
    const w = gioiHan(Math.round(buoc.w), 1, nguon.width - x, nguon.width);
    const h = gioiHan(Math.round(buoc.h), 1, nguon.height - y, nguon.height);
    const dich = taoCanvas(w, h);
    const ctx = dich.getContext("2d");
    if (!ctx) return nguon;
    ctx.drawImage(nguon, x, y, w, h, 0, 0, w, h);
    return dich;
  }

  if (buoc.loai === "VUNG") {
    const diem = buoc.diem.filter((p) => Number.isFinite(p[0]) && Number.isFinite(p[1]));
    if (diem.length < 3) return nguon;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const [px, py] of diem) {
      if (px < minX) minX = px;
      if (px > maxX) maxX = px;
      if (py < minY) minY = py;
      if (py > maxY) maxY = py;
    }
    const x0 = Math.max(0, Math.floor(minX));
    const y0 = Math.max(0, Math.floor(minY));
    const w = Math.min(nguon.width, Math.ceil(maxX)) - x0;
    const h = Math.min(nguon.height, Math.ceil(maxY)) - y0;
    if (w < 2 || h < 2) return nguon;
    const dich = taoCanvas(w, h); // nền mặc định trong suốt
    const ctx = dich.getContext("2d");
    if (!ctx) return nguon;
    ctx.beginPath();
    diem.forEach(([px, py], i) => {
      if (i === 0) ctx.moveTo(px - x0, py - y0);
      else ctx.lineTo(px - x0, py - y0);
    });
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(nguon, -x0, -y0);
    return dich;
  }

  if (buoc.loai === "VE") {
    const dich = taoCanvas(nguon.width, nguon.height);
    const ctx = dich.getContext("2d");
    if (!ctx) return nguon;
    ctx.drawImage(nguon, 0, 0);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    for (const n of buoc.net) {
      if (n.diem.length < 2) continue;
      ctx.strokeStyle = n.mau;
      ctx.lineWidth = gioiHan(n.day, 1, 200, 4);
      ctx.beginPath();
      n.diem.forEach(([px, py], i) => {
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
    }
    return dich;
  }

  if (buoc.loai === "STICKER") {
    if (!buoc.noiDung || !Number.isFinite(buoc.x) || !Number.isFinite(buoc.y)) return nguon;
    const anhSt = laStickerAnh(buoc.noiDung) ? KHO_ANH_STICKER.get(buoc.noiDung) : undefined;
    if (laStickerAnh(buoc.noiDung) && !anhSt) return nguon; // ảnh đã mất (tải lại trang)
    const dich = taoCanvas(nguon.width, nguon.height);
    const ctx = dich.getContext("2d");
    if (!ctx) return nguon;
    ctx.drawImage(nguon, 0, 0);
    const coChu = gioiHan(buoc.coChu, 8, 4000, 100);
    ctx.save();
    ctx.translate(buoc.x, buoc.y);
    ctx.rotate((gioiHan(buoc.goc, -360, 360, 0) * Math.PI) / 180);
    if (anhSt) {
      const k = Math.min(coChu / anhSt.width, coChu / anhSt.height); // vừa khung coChu x coChu, giữ tỉ lệ
      ctx.drawImage(anhSt, (-anhSt.width * k) / 2, (-anhSt.height * k) / 2, anhSt.width * k, anhSt.height * k);
    } else {
      ctx.font = `${coChu}px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(buoc.noiDung, 0, 0);
    }
    ctx.restore();
    return dich;
  }

  // MAU
  const dich = taoCanvas(nguon.width, nguon.height);
  const ctx = dich.getContext("2d");
  if (!ctx) return nguon;
  const sang = gioiHan(buoc.sang, 0, 300, 100);
  const tuongPhan = gioiHan(buoc.tuongPhan, 0, 300, 100);
  const baoHoa = gioiHan(buoc.baoHoa, 0, 300, 100);
  // ctx.filter có trong Chrome/Edge (đúng phạm vi đề tài)
  ctx.filter = chuoiBoLocCss(sang, tuongPhan, baoHoa, buoc.boLoc);
  ctx.drawImage(nguon, 0, 0);
  return dich;
}

export function apDungCacBuoc(goc: HTMLCanvasElement, cacBuoc: BuocChinhSua[]): HTMLCanvasElement {
  return cacBuoc.reduce((anh, b) => apDungBuoc(anh, b), goc);
}
/** Một ảnh đã chụp trong phiên, kèm lịch sử chỉnh sửa để mở lại vẫn Hoàn tác/Làm lại được */
export interface BanLuu {
  goc: HTMLCanvasElement; // ảnh gốc ngay sau chụp (khóa của lịch sử)
  anh: HTMLCanvasElement; // ảnh đã chỉnh, dùng để hiển thị và tải về
  buoc: BuocChinhSua[];
  conTro: number;
}

/** Hai bộ thông số màu có giống nhau không (b = null nghĩa là mặc định) */
export function giongMau(a: BuocMau, b: BuocMau | null): boolean {
  const x = b ?? MAU_MAC_DINH;
  return a.sang === x.sang && a.tuongPhan === x.tuongPhan && a.baoHoa === x.baoHoa && a.boLoc === x.boLoc;
}