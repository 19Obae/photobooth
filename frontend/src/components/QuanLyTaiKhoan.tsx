import { useEffect, useState, type FormEvent } from "react";
import { doiKhoaTaiKhoan, layDanhSachTaiKhoan, xoaTaiKhoan, type NguoiDungQuanTri } from "../api/quanTri";
import { useXacThuc } from "../hooks/useXacThuc";

const MOI_TRANG = 20;
const thongDiepLoi = (e: unknown) => (e instanceof Error ? e.message : "Có lỗi xảy ra, hãy thử lại.");
const gio = (iso: string | null) => (iso ? new Date(iso).toLocaleString("vi-VN") : "Chưa từng");
const o = { padding: "6px 8px", borderBottom: "1px solid #333", textAlign: "left" } as const;

/** UC07: xem, tìm, khóa/mở khóa, xóa tài khoản */
export default function QuanLyTaiKhoan() {
  const { nguoiDung } = useXacThuc();
  const [tuKhoa, setTuKhoa] = useState("");
  const [tuKhoaApDung, setTuKhoaApDung] = useState("");
  const [trang, setTrang] = useState(0);
  const [lanTai, setLanTai] = useState(0);
  const [ds, setDs] = useState<NguoiDungQuanTri[]>([]);
  const [tong, setTong] = useState(0);
  const [trangThai, setTrangThai] = useState<"TAI" | "XONG" | "LOI">("TAI");
  const [loi, setLoi] = useState("");
  const [hoiXoa, setHoiXoa] = useState<string | null>(null);
  const [dangBan, setDangBan] = useState<string | null>(null);

  useEffect(() => {
    const ctrl = new AbortController();
    layDanhSachTaiKhoan({ q: tuKhoaApDung, limit: MOI_TRANG, offset: trang * MOI_TRANG }, ctrl.signal)
      .then((kq) => {
        setDs(kq.muc);
        setTong(kq.tong);
        setTrangThai("XONG");
      })
      .catch((e) => {
        if (ctrl.signal.aborted) return;
        setLoi(thongDiepLoi(e));
        setTrangThai("LOI");
      });
    return () => ctrl.abort();
  }, [tuKhoaApDung, trang, lanTai]);

  const taiLai = () => {
    setTrangThai("TAI");
    setLanTai((n) => n + 1);
  };
  const tim = (e: FormEvent) => {
    e.preventDefault();
    setLoi("");
    setTrang(0);
    setTuKhoaApDung(tuKhoa.trim());
    taiLai();
  };
  const doiTrang = (t: number) => {
    setTrang(t);
    setTrangThai("TAI");
  };

  const doiKhoa = async (u: NguoiDungQuanTri) => {
    setDangBan(u.ma_nguoi_dung);
    setLoi("");
    try {
      const moi = await doiKhoaTaiKhoan(u.ma_nguoi_dung, !u.bi_khoa);
      setDs((d) => d.map((x) => (x.ma_nguoi_dung === moi.ma_nguoi_dung ? moi : x)));
    } catch (e) {
      setLoi(thongDiepLoi(e));
    } finally {
      setDangBan(null);
    }
  };

  const xoa = async (u: NguoiDungQuanTri) => {
    setDangBan(u.ma_nguoi_dung);
    setLoi("");
    try {
      await xoaTaiKhoan(u.ma_nguoi_dung);
      setHoiXoa(null);
      if (ds.length === 1 && trang > 0) doiTrang(trang - 1);
      else taiLai();
    } catch (e) {
      setLoi(thongDiepLoi(e));
    } finally {
      setDangBan(null);
    }
  };

  const soTrang = Math.max(1, Math.ceil(tong / MOI_TRANG));

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <form onSubmit={tim} style={{ display: "flex", gap: 8 }}>
        <input
          value={tuKhoa}
          onChange={(e) => setTuKhoa(e.target.value)}
          placeholder="Tìm theo email hoặc họ tên"
          maxLength={100}
          style={{ padding: 8, flex: 1, maxWidth: 360 }}
        />
        <button type="submit">Tìm</button>
      </form>
      {loi && (
        <span role="alert" style={{ color: "#f66" }}>
          {loi}
        </span>
      )}
      {trangThai === "TAI" && <p>Đang tải danh sách...</p>}
      {trangThai === "LOI" && <button onClick={taiLai}>Thử lại</button>}
      {trangThai === "XONG" && (
        <>
          <div style={{ overflowX: "auto" }}>
            <table style={{ borderCollapse: "collapse", width: "100%", fontSize: 13 }}>
              <thead>
                <tr>
                  {["Họ tên", "Email", "Vai trò", "Số ảnh", "Đăng nhập gần nhất", "Trạng thái", "Thao tác"].map((t) => (
                    <th key={t} style={o}>
                      {t}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {ds.length === 0 && (
                  <tr>
                    <td style={o} colSpan={7}>
                      Không có tài khoản nào.
                    </td>
                  </tr>
                )}
                {ds.map((u) => {
                  const laMinh = u.ma_nguoi_dung === nguoiDung?.ma_nguoi_dung;
                  const ban = dangBan === u.ma_nguoi_dung;
                  return (
                    <tr key={u.ma_nguoi_dung}>
                      <td style={o}>{u.ho_ten}</td>
                      <td style={o}>{u.email}</td>
                      <td style={o}>{u.ma_vai_tro}</td>
                      <td style={o}>{u.so_anh}</td>
                      <td style={o}>{gio(u.lan_dang_nhap_cuoi)}</td>
                      <td style={{ ...o, color: u.bi_khoa ? "#f66" : "#4c4" }}>{u.bi_khoa ? "Đã khóa" : "Hoạt động"}</td>
                      <td style={o}>
                        {hoiXoa === u.ma_nguoi_dung ? (
                          <span style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
                            Xóa tài khoản và toàn bộ ảnh của họ?
                            <button onClick={() => xoa(u)} disabled={ban}>
                              Xóa
                            </button>
                            <button onClick={() => setHoiXoa(null)}>Hủy</button>
                          </span>
                        ) : (
                          <span style={{ display: "flex", gap: 6 }}>
                            <button
                              onClick={() => doiKhoa(u)}
                              disabled={ban || (laMinh && !u.bi_khoa)}
                              title={laMinh ? "Không thể tự khóa tài khoản của mình" : undefined}
                            >
                              {u.bi_khoa ? "Mở khóa" : "Khóa"}
                            </button>
                            <button
                              onClick={() => setHoiXoa(u.ma_nguoi_dung)}
                              disabled={ban || laMinh}
                              title={laMinh ? "Không thể xóa tài khoản của mình" : undefined}
                            >
                              Xóa
                            </button>
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <button onClick={() => doiTrang(trang - 1)} disabled={trang === 0}>
              Trước
            </button>
            <span>
              Trang {trang + 1}/{soTrang} ({tong} tài khoản)
            </span>
            <button onClick={() => doiTrang(trang + 1)} disabled={trang + 1 >= soTrang}>
              Sau
            </button>
          </div>
        </>
      )}
    </div>
  );
}