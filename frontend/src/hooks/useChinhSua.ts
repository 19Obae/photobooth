import { useMemo, useState } from "react";
import {
  apDungBuoc,
  apDungCacBuoc,
  laBuocVoNghia,
  type BuocChinhSua,
} from "../chinhsua/chinhSuaAnh";

interface LuuTru {
  goc: HTMLCanvasElement | null;
  buoc: BuocChinhSua[];
  conTro: number;
}
interface ChoXacNhan {
  goc: HTMLCanvasElement | null;
  buoc: BuocChinhSua;
  truoc: BuocChinhSua[]; // MỚI: các trạng thái xem trước đã qua, để Hoàn tác ngay trong lúc xem
  khoa?: string; // MỚI: gộp các lần kéo liên tiếp của cùng một thanh trượt thành một thao tác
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

  const anhHienTai = useMemo(
    () => (anhGoc ? apDungCacBuoc(anhGoc, buoc.slice(0, conTro)) : null),
    [anhGoc, buoc, conTro],
  );
  const anhXemTruoc = useMemo(
    () => (anhHienTai && buocCho ? apDungBuoc(anhHienTai, buocCho) : null),
    [anhHienTai, buocCho],
  );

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
    if (laBuocVoNghia(buocCho, anhHienTai)) {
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

  return {
    anhHienTai,
    anhXemTruoc,
    buocCho,
    capNhatXemTruoc,
    huyXemTruoc,
    xacNhan,
    hoanTac,
    lamLai,
    coTheHoanTac: choHopLe !== null || conTro > 0,
    coTheLamLai: hopLe && conTro < luu.buoc.length,
  };
}