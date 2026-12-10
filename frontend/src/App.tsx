import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import DangNhap from "./components/DangNhap";
import LopPhu from "./components/LopPhu";
import ThanhTaiKhoan from "./components/ThanhTaiKhoan";
import TrangQuanTri from "./components/TrangQuanTri";
import ThuVienCuaToi from "./components/ThuVienCuaToi";
import type { NguoiDung } from "./api/xacThuc";
import XacThucProvider from "./context/XacThucProvider";
import { useXacThuc } from "./hooks/useXacThuc";

const ManHinhHaiLop = lazy(() => import("./components/ManHinhHaiLop"));

const KHOA_DA_VAO = "gb:da-vao";

type ManHinhPhu = "KHONG" | "DANG_NHAP" | "THU_VIEN" | "QUAN_TRI";

/** Trang giới thiệu nhúng từ public/landing, báo "vào app" qua postMessage. */
function TrangGioiThieu({ onVao }: { onVao: () => void }) {
  useEffect(() => {
    const nhan = (e: MessageEvent) => {
      if (e.origin === window.location.origin && e.data === "gb:enter") onVao();
    };
    window.addEventListener("message", nhan);
    return () => window.removeEventListener("message", nhan);
  }, [onVao]);

  return (
    <iframe
      title="Giới thiệu Gesture Booth"
      src={`${import.meta.env.BASE_URL}landing/index.html?embed=1`}
      style={{ position: "fixed", inset: 0, width: "100%", height: "100%", border: 0 }}
    />
  );
}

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
      <Suspense fallback={null}>
        <ManHinhHaiLop onYeuCauDangNhap={() => setPhu("DANG_NHAP")} />
      </Suspense>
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
  const [daVao, setDaVao] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(KHOA_DA_VAO) === "1";
    } catch {
      return false;
    }
  });
  const vao = useCallback(() => {
    try {
      sessionStorage.setItem(KHOA_DA_VAO, "1");
    } catch {
      // Storage may be unavailable; entry still works for this render.
    }
    setDaVao(true);
  }, []);

  if (!daVao) return <TrangGioiThieu onVao={vao} />;

  return (
    <XacThucProvider>
      <NoiDung />
    </XacThucProvider>
  );
}