import { useState, type FormEvent } from "react";
import { useXacThuc } from "../hooks/useXacThuc";

const REGEX_EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const oNhap = { padding: 8, width: "100%", boxSizing: "border-box" } as const;

/** UC05: đăng nhập / đăng ký; "Tiếp tục không đăng nhập" đóng lớp phủ */
export default function DangNhap({ onXong }: { onXong: () => void }) {
  const { dangNhap, dangKy } = useXacThuc();
  const [cheDo, setCheDo] = useState<"DANG_NHAP" | "DANG_KY">("DANG_NHAP");
  const [hoTen, setHoTen] = useState("");
  const [email, setEmail] = useState("");
  const [matKhau, setMatKhau] = useState("");
  const [nhapLai, setNhapLai] = useState("");
  const [loi, setLoi] = useState("");
  const [dangGui, setDangGui] = useState(false);
  const laDangKy = cheDo === "DANG_KY";

  const nop = async (e: FormEvent) => {
    e.preventDefault();
    const emailSach = email.trim();
    if (!REGEX_EMAIL.test(emailSach)) return setLoi("Email không hợp lệ.");
    if (laDangKy) {
      if (!hoTen.trim()) return setLoi("Hãy nhập họ tên.");
      if (matKhau.length < 8) return setLoi("Mật khẩu tối thiểu 8 ký tự.");
      if (matKhau !== nhapLai) return setLoi("Mật khẩu nhập lại không khớp.");
    } else if (!matKhau) {
      return setLoi("Hãy nhập mật khẩu.");
    }
    setDangGui(true);
    setLoi("");
    try {
      if (laDangKy) await dangKy(hoTen.trim(), emailSach, matKhau);
      else await dangNhap(emailSach, matKhau);
      onXong();
    } catch (err) {
      setLoi(err instanceof Error ? err.message : "Không thực hiện được, hãy thử lại.");
    } finally {
      setDangGui(false);
    }
  };

  return (
    <form onSubmit={nop} style={{ display: "flex", flexDirection: "column", gap: 10, maxWidth: 360 }}>
      <div style={{ display: "flex", gap: 8 }}>
        <button type="button" onClick={() => setCheDo("DANG_NHAP")} style={{ fontWeight: laDangKy ? 400 : 700 }}>
          Đăng nhập
        </button>
        <button type="button" onClick={() => setCheDo("DANG_KY")} style={{ fontWeight: laDangKy ? 700 : 400 }}>
          Đăng ký
        </button>
      </div>
      {laDangKy && (
        <input style={oNhap} placeholder="Họ tên" value={hoTen} maxLength={100} autoComplete="name"
          onChange={(e) => setHoTen(e.target.value)} />
      )}
      <input style={oNhap} type="email" placeholder="Email" value={email} maxLength={254} autoComplete="email"
        onChange={(e) => setEmail(e.target.value)} />
      <input style={oNhap} type="password" placeholder="Mật khẩu" value={matKhau} maxLength={128}
        autoComplete={laDangKy ? "new-password" : "current-password"} onChange={(e) => setMatKhau(e.target.value)} />
      {laDangKy && (
        <input style={oNhap} type="password" placeholder="Nhập lại mật khẩu" value={nhapLai} maxLength={128}
          autoComplete="new-password" onChange={(e) => setNhapLai(e.target.value)} />
      )}
      {loi && (
        <span role="alert" style={{ color: "#f66" }}>
          {loi}
        </span>
      )}
      <button type="submit" disabled={dangGui}>
        {dangGui ? "Đang xử lý..." : laDangKy ? "Tạo tài khoản" : "Đăng nhập"}
      </button>
      <button type="button" onClick={onXong} disabled={dangGui}>
        Tiếp tục không đăng nhập
      </button>
    </form>
  );
}