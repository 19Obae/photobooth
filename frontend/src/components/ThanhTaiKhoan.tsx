import { useXacThuc } from "../hooks/useXacThuc";

interface Props {
  onDangNhap: () => void;
  onThuVien: () => void;
  onQuanTri: () => void;
}

export default function ThanhTaiKhoan({ onDangNhap, onThuVien, onQuanTri }: Props) {
  const { nguoiDung, dangKhoiPhuc, phienHetHan, dangXuat } = useXacThuc();
  return (
    <div
      style={{
        position: "fixed",
        top: 8,
        right: 8,
        zIndex: 900,
        display: "flex",
        gap: 8,
        alignItems: "center",
        font: "13px sans-serif",
        color: "#fff",
        background: "rgba(0,0,0,0.65)",
        padding: "6px 10px",
        borderRadius: 6,
      }}
    >
      {dangKhoiPhuc ? (
        <span>Đang kiểm tra phiên...</span>
      ) : nguoiDung ? (
        <>
          <span>
            Xin chào, <b>{nguoiDung.ho_ten}</b>
          </span>
          <button onClick={onThuVien}>Thư viện của tôi</button>
          {nguoiDung.ma_vai_tro === "ADMIN" && <button onClick={onQuanTri}>Quản trị</button>}
          <button onClick={dangXuat}>Đăng xuất</button>
        </>
      ) : (
        <>
          {phienHetHan && <span style={{ color: "#fc6" }}>Phiên đã hết hạn.</span>}
          <button onClick={onDangNhap}>Đăng nhập</button>
        </>
      )}
    </div>
  );
}