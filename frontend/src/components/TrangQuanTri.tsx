import { useState } from "react";
import GiamSatHeThong from "./GiamSatHeThong";
import QuanLyCauHinhCuChi from "./QuanLyCauHinhCuChi";
import QuanLyTaiKhoan from "./QuanLyTaiKhoan";
import QuanLyThuVienMau from "./QuanLyThuVienMau";

const TAB = [
  { ma: "TAI_KHOAN", nhan: "Tài khoản" },
  { ma: "MAU", nhan: "Thư viện mẫu" },
  { ma: "CU_CHI", nhan: "Cấu hình cử chỉ" },
  { ma: "GIAM_SAT", nhan: "Giám sát" },
] as const;

type MaTab = (typeof TAB)[number]["ma"];

/** F8: trang quản trị, mỗi tab là một use case của Quản trị viên (UC07–UC10) */
export default function TrangQuanTri() {
  const [tab, setTab] = useState<MaTab>("TAI_KHOAN");
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {TAB.map((t) => (
          <button key={t.ma} onClick={() => setTab(t.ma)} style={{ fontWeight: tab === t.ma ? 700 : 400 }}>
            {t.nhan}
          </button>
        ))}
      </div>
      {tab === "TAI_KHOAN" && <QuanLyTaiKhoan />}
      {tab === "MAU" && <QuanLyThuVienMau />}
      {tab === "CU_CHI" && <QuanLyCauHinhCuChi />}
      {tab === "GIAM_SAT" && <GiamSatHeThong />}
    </div>
  );
}