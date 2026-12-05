import { useState } from "react";
import QuanLyTaiKhoan from "./QuanLyTaiKhoan";
import QuanLyThuVienMau from "./QuanLyThuVienMau";
import QuanLyCauHinhCuChi from "./QuanLyCauHinhCuChi";

const TAB = [
  { ma: "TAI_KHOAN", nhan: "Tài khoản", sanSang: true },
  { ma: "MAU", nhan: "Thư viện mẫu", sanSang: true },
  { ma: "CU_CHI", nhan: "Cấu hình cử chỉ", sanSang: true },
  { ma: "GIAM_SAT", nhan: "Giám sát", sanSang: false },
] as const;

/** F8: trang quản trị, mỗi tab là một use case của Quản trị viên (UC07–UC10) */
export default function TrangQuanTri() {
  const [tab, setTab] = useState<(typeof TAB)[number]["ma"]>("TAI_KHOAN");
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {TAB.map((t) => (
          <button
            key={t.ma}
            onClick={() => setTab(t.ma)}
            disabled={!t.sanSang}
            title={t.sanSang ? undefined : "Chưa làm"}
            style={{ fontWeight: tab === t.ma ? 700 : 400 }}
          >
            {t.nhan}
          </button>
        ))}
      </div>
      {tab === "TAI_KHOAN" && <QuanLyTaiKhoan />}
      {tab === "MAU" && <QuanLyThuVienMau />}
      {tab === "CU_CHI" && <QuanLyCauHinhCuChi />}
    </div>
  );
}