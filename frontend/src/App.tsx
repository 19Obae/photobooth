import { useCallback, useState } from "react";
import DangNhap from "./components/DangNhap";
import LopPhu from "./components/LopPhu";
import ManHinhHaiLop from "./components/ManHinhHaiLop";
import ThanhTaiKhoan from "./components/ThanhTaiKhoan";
import TrangQuanTri from "./components/TrangQuanTri";
import ThuVienCuaToi from "./components/ThuVienCuaToi";
import type { NguoiDung } from "./api/xacThuc";
import XacThucProvider from "./context/XacThucProvider";
import { useXacThuc } from "./hooks/useXacThuc";

type ManHinhPhu = "KHONG" | "DANG_NHAP" | "THU_VIEN" | "QUAN_TRI";

/** Chọn màn hình theo trạng thái phiên và quyền của người dùng. */
function chonManHinh(phu: ManHinhPhu, nguoiDung: NguoiDung | null): ManHinhPhu {
  if (phu === "THU_VIEN" || phu === "QUAN_TRI") {
    if (!nguoiDung) return "DANG_NHAP";
    if (phu === "QUAN_TRI" && nguoiDung.ma_vai_tro !== "ADMIN") return "KHONG";
  }
  return phu;
}

function NoiDung() {
  const { nguoiDung } = useXacThuc();
  const [phu, setPhu] = useState<ManHinhPhu>("KHONG");
  const dong = useCallback(() => setPhu("KHONG"), []);
  const hien = chonManHinh(phu, nguoiDung);

  return (
    <>
      <ManHinhHaiLop onYeuCauDangNhap={() => setPhu("DANG_NHAP")} />
      <ThanhTaiKhoan
        onDangNhap={() => setPhu("DANG_NHAP")}
        onThuVien={() => setPhu("THU_VIEN")}
        onQuanTri={() => setPhu("QUAN_TRI")}
      />
      {hien === "DANG_NHAP" && (
        <LopPhu tieuDe="Tài khoản" onDong={dong}>
          <DangNhap onXong={dong} />
        </LopPhu>
      )}
      {hien === "THU_VIEN" && (
        <LopPhu tieuDe="Thư viện của tôi" onDong={dong}>
          <ThuVienCuaToi />
        </LopPhu>
      )}
      {hien === "QUAN_TRI" && (
        <LopPhu tieuDe="Quản trị" onDong={dong} doRong={1200}>
          <TrangQuanTri />
        </LopPhu>
      )}
    </>
  );
}

export default function App() {
  return (
    <XacThucProvider>
      <NoiDung />
    </XacThucProvider>
  );
}