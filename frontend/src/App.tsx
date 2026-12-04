import { useCallback, useState } from "react";
import DangNhap from "./components/DangNhap";
import LopPhu from "./components/LopPhu";
import ManHinhHaiLop from "./components/ManHinhHaiLop";
import ThanhTaiKhoan from "./components/ThanhTaiKhoan";
import ThuVienCuaToi from "./components/ThuVienCuaToi";
import XacThucProvider from "./context/XacThucProvider";
import { useXacThuc } from "./hooks/useXacThuc";

type ManHinhPhu = "KHONG" | "DANG_NHAP" | "THU_VIEN";

function NoiDung() {
  const { nguoiDung } = useXacThuc();
  const [phu, setPhu] = useState<ManHinhPhu>("KHONG");
  const dong = useCallback(() => setPhu("KHONG"), []);
  // Hết phiên khi đang xem thư viện thì chuyển sang đăng nhập
  const hien: ManHinhPhu = phu === "THU_VIEN" && !nguoiDung ? "DANG_NHAP" : phu;

  return (
    <>
      <ManHinhHaiLop onYeuCauDangNhap={() => setPhu("DANG_NHAP")} />
      <ThanhTaiKhoan onDangNhap={() => setPhu("DANG_NHAP")} onThuVien={() => setPhu("THU_VIEN")} />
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