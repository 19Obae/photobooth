// ===== frontend/src/components/NutLuuThuVien.tsx (FILE MỚI) =====
import { useEffect, useRef, useState } from "react";
import { LoiApi } from "../api/http";
import { luuAnh } from "../api/thuVien";
import type { BuocChinhSua } from "../chinhsua/chinhSuaAnh";
import { useXacThuc } from "../hooks/useXacThuc";

interface Props {
  anhGoc: HTMLCanvasElement | null;
  anhChinhSua: HTMLCanvasElement | null;
  buoc: BuocChinhSua[];
  conTro: number;
  khoa?: boolean;
  onYeuCauDangNhap?: () => void;
}

/** UC06 A1: bấm Lưu → xác nhận đồng ý → lưu lên hệ thống */
export default function NutLuuThuVien({ anhGoc, anhChinhSua, buoc, conTro, khoa, onYeuCauDangNhap }: Props) {
  const { nguoiDung } = useXacThuc();
  const [pha, setPha] = useState<"NGHI" | "XAC_NHAN" | "DANG_LUU">("NGHI");
  const [daLuuCho, setDaLuuCho] = useState<HTMLCanvasElement | null>(null); // canvas đã lưu; ảnh đổi thì hết "Đã lưu"
  const [loi, setLoi] = useState("");
  const ctrlRef = useRef<AbortController | null>(null);
  useEffect(() => () => ctrlRef.current?.abort(), []);

  const daLuuRoi = anhChinhSua !== null && daLuuCho === anhChinhSua;

  const bam = () => {
    setLoi("");
    if (!nguoiDung) {
      onYeuCauDangNhap?.();
      return;
    }
    setPha("XAC_NHAN");
  };

  const dongY = async () => {
    if (!anhGoc || !anhChinhSua) return;
    const ctrl = new AbortController();
    ctrlRef.current = ctrl;
    setPha("DANG_LUU");
    setLoi("");
    try {
      await luuAnh({ anhGoc, anhChinhSua, buoc, conTro }, ctrl.signal);
      setDaLuuCho(anhChinhSua);
    } catch (e) {
      if (!(e instanceof LoiApi && e.ma === "DA_DUNG")) {
        setLoi(e instanceof Error ? e.message : "Lưu ảnh thất bại, hãy thử lại.");
      }
    } finally {
      setPha("NGHI");
    }
  };

  const huy = () => {
    ctrlRef.current?.abort();
    setPha("NGHI");
  };

  return (
    <>
      <button onClick={bam} disabled={khoa || !anhChinhSua || pha !== "NGHI" || daLuuRoi}>
        {!nguoiDung ? "Đăng nhập để lưu" : daLuuRoi ? "Đã lưu vào thư viện" : "Lưu vào thư viện"}
      </button>
      {pha !== "NGHI" && (
        <div style={{ flexBasis: "100%", color: "#fff", font: "13px sans-serif", display: "flex", flexDirection: "column", gap: 6 }}>
          <span>Ảnh sẽ được lưu vào tài khoản của bạn và chỉ bạn xem được. Đồng ý lưu?</span>
          <div style={{ display: "flex", gap: 8 }}>
            <button onClick={dongY} disabled={pha === "DANG_LUU"}>
              {pha === "DANG_LUU" ? "Đang lưu..." : "Đồng ý lưu"}
            </button>
            <button onClick={huy}>{pha === "DANG_LUU" ? "Dừng" : "Hủy"}</button>
          </div>
        </div>
      )}
      {loi && (
        <span role="alert" style={{ flexBasis: "100%", color: "#f66", font: "13px sans-serif" }}>
          {loi}
        </span>
      )}
    </>
  );
}