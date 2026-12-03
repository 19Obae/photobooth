import { useMemo, useState } from "react";
import {
  apDungBuoc,
  apDungCacBuoc,
  giongMau,
  laBuocMayChu,
  laBuocVoNghia,
  type BuocChinhSua,
  type BuocMau,
} from "../chinhsua/chinhSuaAnh";

interface LuuTru {
  goc: HTMLCanvasElement | null;
  buoc: BuocChinhSua[];
  conTro: number;
}
interface ChoXacNhan {
  goc: HTMLCanvasElement | null;
  buoc: BuocChinhSua;
  truoc: BuocChinhSua[]; // các trạng thái xem trước đã qua, để Hoàn tác ngay trong lúc xem
  khoa?: string; // gộp các lần kéo liên tiếp của cùng một thanh trượt thành một thao tác
}

const RONG: BuocChinhSua[] = [];

/** UC03.5, UC03.6, UC03.9: xem trước, xác nhận, Hoàn tác/Làm lại */
export function useChinhSua(anhGoc: HTMLCanvasElement | null) {
  const [luu, setLuu] = useState<LuuTru>({ goc: null, buoc: RONG, conTro: 0 });
  const [cho, setCho] = useState<ChoXacNhan | null>(null);

  const hopLe = anhGoc !== null && luu.goc === anhGoc;
  const buoc = hopLe ? luu.buoc : RONG;
  const conTro = hopLe ? luu.conTro : 0;
  const choHopLe = cho && cho.goc === anhGoc ? cho : null;
  const buocCho = choHopLe ? choHopLe.buoc : null;

  const buocDangDung = useMemo(() => buoc.slice(0, conTro), [buoc, conTro]);

  // Màu là lớp điều chỉnh toàn ảnh: bước MAU gần nhất thay cho các bước MAU trước, áp dụng sau cùng
  const mauHienTai = useMemo<BuocMau | null>(() => {
    for (let i = buocDangDung.length - 1; i >= 0; i--) {
      const b = buocDangDung[i];
      if (b.loai === "MAU") return b;
    }
    return null;
  }, [buocDangDung]);

  // Ảnh chưa áp màu (mọi bước khác đã áp)
  const anhNen = useMemo(
    () => (anhGoc ? apDungCacBuoc(anhGoc, buocDangDung.filter((b) => b.loai !== "MAU")) : null),
    [anhGoc, buocDangDung],
  );
  const anhHienTai = useMemo(
    () => (anhNen ? (mauHienTai ? apDungBuoc(anhNen, mauHienTai) : anhNen) : null),
    [anhNen, mauHienTai],
  );
  const soBuocMayChu = useMemo(
    () => buocDangDung.filter(laBuocMayChu).length,
    [buocDangDung],
  );
  const coNetHoacSticker = useMemo(
    () => buocDangDung.some((b) => b.loai === "VE" || b.loai === "STICKER"),
    [buocDangDung],
  );

  const anhXemTruoc = useMemo(() => {
    if (!anhNen || !buocCho) return null;
    if (buocCho.loai === "MAU") return apDungBuoc(anhNen, buocCho); // màu mới thay màu cũ, không chồng
    const r = apDungBuoc(anhNen, buocCho);
    return mauHienTai ? apDungBuoc(r, mauHienTai) : r;
  }, [anhNen, buocCho, mauHienTai]);

  /** khoa: cùng khoa liên tiếp thì gộp làm một thao tác (dùng cho thanh trượt) */
  const capNhatXemTruoc = (
    fn: (truoc: BuocChinhSua | null) => BuocChinhSua,
    khoa?: string,
  ) => {
    if (!anhGoc) return;
    setCho((prev) => {
      const hop = prev && prev.goc === anhGoc ? prev : null;
      const moi = fn(hop ? hop.buoc : null);
      const gop = hop !== null && khoa !== undefined && hop.khoa === khoa;
      return {
        goc: anhGoc,
        buoc: moi,
        truoc: hop ? (gop ? hop.truoc : [...hop.truoc, hop.buoc]) : [],
        khoa,
      };
    });
  };

  const huyXemTruoc = () => setCho(null);

  const xacNhan = () => {
    if (!anhGoc || !buocCho) return;
    // Màu: vô nghĩa khi giống màu đang áp dụng (đặt về mặc định khi đã có màu vẫn là bước hợp lệ)
    const voNghia =
      buocCho.loai === "MAU" ? giongMau(buocCho, mauHienTai) : laBuocVoNghia(buocCho, anhHienTai);
    if (voNghia) {
      setCho(null);
      return;
    }
    setLuu((prev) => {
      const daCo = prev.goc === anhGoc ? prev.buoc.slice(0, prev.conTro) : [];
      const moi = [...daCo, buocCho];
      return { goc: anhGoc, buoc: moi, conTro: moi.length };
    });
    setCho(null);
  };

  /** Đang xem trước: lùi một thao tác xem trước (hết thì bỏ xem trước). Không: lùi một bước đã xác nhận */
  const hoanTac = () => {
    if (choHopLe) {
      setCho((prev) => {
        if (!prev || prev.goc !== anhGoc) return prev;
        if (prev.truoc.length === 0) return null;
        return {
          ...prev,
          buoc: prev.truoc[prev.truoc.length - 1],
          truoc: prev.truoc.slice(0, -1),
          khoa: undefined,
        };
      });
      return;
    }
    setLuu((prev) =>
      prev.goc === anhGoc && prev.conTro > 0 ? { ...prev, conTro: prev.conTro - 1 } : prev,
    );
  };

  const lamLai = () =>
    setLuu((prev) =>
      prev.goc === anhGoc && prev.conTro < prev.buoc.length
        ? { ...prev, conTro: prev.conTro + 1 }
        : prev,
    );

  /** Mở lại một ảnh đã lưu: nạp lịch sử của nó (gọi cùng lúc với việc đặt ảnh gốc đó làm ketQua) */
  const khoiPhuc = (goc: HTMLCanvasElement, buocMoi: BuocChinhSua[], conTroMoi: number) => {
    setLuu({ goc, buoc: buocMoi, conTro: conTroMoi });
    setCho(null);
  };

  return {
    anhNen,
    anhHienTai,
    anhXemTruoc,
    buocCho,
    mauHienTai,
    lichSu: { buoc, conTro },
    capNhatXemTruoc,
    huyXemTruoc,
    xacNhan,
    hoanTac,
    lamLai,
    khoiPhuc,
    coTheHoanTac: choHopLe !== null || conTro > 0,
    coTheLamLai: hopLe && conTro < luu.buoc.length,
    soBuocMayChu,
    coNetHoacSticker,
  };
}