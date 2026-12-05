import { useEffect, useState } from "react";
import {
  khoiDongLaiMayXuLy, layDanhSachSaoLuu, layNhatKySuCo, layTrangThaiHeThong, taiBanSaoLuu, taoBanSaoLuu,
  type BanSaoLuu, type DanhSachSuCo, type LoaiSuCo, type TrangThaiHeThong,
} from "../api/giamSat";
import { luuTep } from "../utils/luuTep";

const MOI_TRANG = 20;
const CHU_KY_LAM_MOI_MS = 10_000;
const NHAN_LOAI: Record<LoaiSuCo, string> = {
  HE_THONG: "Hệ thống",
  XU_LY_ANH: "Xử lý ảnh",
  MAY_XU_LY: "Máy xử lý",
  SAO_LUU: "Sao lưu",
};
const o = { padding: "6px 8px", borderBottom: "1px solid #333", textAlign: "left" } as const;
const khung = { border: "1px solid #444", padding: 12, display: "flex", flexDirection: "column", gap: 8 } as const;
const thongDiepLoi = (e: unknown) => (e instanceof Error ? e.message : "Có lỗi xảy ra, hãy thử lại.");
const gio = (iso: string | null) => (iso ? new Date(iso).toLocaleString("vi-VN") : "Chưa có");
const thoiGianChay = (giay: number) => `${Math.floor(giay / 3600)} giờ ${Math.floor((giay % 3600) / 60)} phút`;

/** UC10: giám sát máy xử lý, sao lưu, nhật ký sự cố */
export default function GiamSatHeThong() {
  const [tt, setTt] = useState<TrangThaiHeThong | null>(null);
  const [loiTt, setLoiTt] = useState("");
  const [banSaoLuu, setBanSaoLuu] = useState<BanSaoLuu[]>([]);
  const [nhatKy, setNhatKy] = useState<DanhSachSuCo | null>(null);
  const [loaiLoc, setLoaiLoc] = useState<LoaiSuCo | "">("");
  const [trang, setTrang] = useState(0);
  const [lanTai, setLanTai] = useState(0);
  const [hoiKhoiDong, setHoiKhoiDong] = useState(false);
  const [dangBan, setDangBan] = useState<string | null>(null);
  const [loi, setLoi] = useState("");
  const [thongBao, setThongBao] = useState("");

  // Trạng thái hệ thống: tự làm mới mỗi 10 giây khi trang đang mở
  useEffect(() => {
    let ctrl = new AbortController();
    const tai = () => {
      ctrl.abort();
      ctrl = new AbortController();
      const hienTai = ctrl;
      layTrangThaiHeThong(hienTai.signal)
        .then((kq) => {
          setTt(kq);
          setLoiTt("");
        })
        .catch((e) => {
          if (!hienTai.signal.aborted) setLoiTt(thongDiepLoi(e));
        });
    };
    tai();
    const id = window.setInterval(tai, CHU_KY_LAM_MOI_MS);
    return () => {
      window.clearInterval(id);
      ctrl.abort();
    };
  }, [lanTai]);

  useEffect(() => {
    const ctrl = new AbortController();
    layDanhSachSaoLuu(ctrl.signal)
      .then(setBanSaoLuu)
      .catch((e) => {
        if (!ctrl.signal.aborted) setLoi(thongDiepLoi(e));
      });
    return () => ctrl.abort();
  }, [lanTai]);

  useEffect(() => {
    const ctrl = new AbortController();
    layNhatKySuCo({ loai: loaiLoc, limit: MOI_TRANG, offset: trang * MOI_TRANG }, ctrl.signal)
      .then(setNhatKy)
      .catch((e) => {
        if (!ctrl.signal.aborted) setLoi(thongDiepLoi(e));
      });
    return () => ctrl.abort();
  }, [loaiLoc, trang, lanTai]);

  const lamMoi = () => setLanTai((n) => n + 1);
  const doiLoc = (l: LoaiSuCo | "") => {
    setLoaiLoc(l);
    setTrang(0);
    setNhatKy(null);
  };

  const khoiDongLai = async () => {
    setDangBan("khoi-dong");
    setLoi("");
    setThongBao("");
    setHoiKhoiDong(false);
    try {
      await khoiDongLaiMayXuLy();
      setThongBao("Đã khởi động lại máy xử lý.");
    } catch (e) {
      setLoi(thongDiepLoi(e));
    } finally {
      setDangBan(null);
      lamMoi(); // sự cố (nếu có) đã được ghi, nạp lại nhật ký
    }
  };

  const saoLuu = async () => {
    setDangBan("sao-luu");
    setLoi("");
    setThongBao("");
    try {
      const ban = await taoBanSaoLuu();
      setThongBao(`Đã tạo bản sao lưu ${ban.ten} (${ban.kich_thuoc_mb} MB).`);
    } catch (e) {
      setLoi(thongDiepLoi(e));
    } finally {
      setDangBan(null);
      lamMoi();
    }
  };

  const taiVe = async (ten: string) => {
    setDangBan(ten);
    setLoi("");
    try {
      luuTep(await taiBanSaoLuu(ten), ten);
    } catch (e) {
      setLoi(thongDiepLoi(e));
    } finally {
      setDangBan(null);
    }
  };

  const may = tt?.may_xu_ly;
  const nhanMay = !may ? "Đang tải..." : may.dang_nap ? "Đang nạp mô hình..." : may.san_sang ? "Sẵn sàng" : "Đã dừng";
  const mauMay = !may ? "#aaa" : may.dang_nap ? "#fc6" : may.san_sang ? "#4c4" : "#f66";
  const soTrang = Math.max(1, Math.ceil((nhatKy?.tong ?? 0) / MOI_TRANG));

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {loi && <span role="alert" style={{ color: "#f66" }}>{loi}</span>}
      {thongBao && <span style={{ color: "#4c4" }}>{thongBao}</span>}
      {loiTt && <span role="alert" style={{ color: "#f66" }}>Không cập nhật được trạng thái: {loiTt}</span>}

      <div style={khung}>
        <b>Máy xử lý (xóa phông nền)</b>
        <span>
          Trạng thái: <b style={{ color: mauMay }}>{nhanMay}</b>
          {may?.lan_nap_cuoi && <span style={{ color: "#aaa" }}> · nạp lần cuối {gio(may.lan_nap_cuoi)}</span>}
        </span>
        {may && (
          <span style={{ color: "#aaa", fontSize: 13 }}>
            Từ lúc backend khởi động: xử lý {may.so_lan_xu_ly} lần, lỗi {may.so_lan_loi} lần
            {may.thoi_gian_trung_binh_ms !== null && `, trung bình ${may.thoi_gian_trung_binh_ms} ms/lần`}.
          </span>
        )}
        {may && !may.san_sang && !may.dang_nap && (
          <span style={{ color: "#fc6" }}>Máy xử lý đang dừng. Bấm khởi động lại để nạp mô hình.</span>
        )}
        {hoiKhoiDong ? (
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            <span>Máy xử lý đang chạy bình thường, vẫn khởi động lại?</span>
            <button onClick={khoiDongLai}>Đồng ý</button>
            <button onClick={() => setHoiKhoiDong(false)}>Hủy</button>
          </div>
        ) : (
          <button
            style={{ alignSelf: "flex-start" }}
            disabled={dangBan !== null || may?.dang_nap}
            onClick={() => (may?.san_sang ? setHoiKhoiDong(true) : khoiDongLai())}
          >
            {dangBan === "khoi-dong" ? "Đang khởi động lại..." : "Khởi động lại máy xử lý"}
          </button>
        )}
      </div>

      <div style={khung}>
        <b>Hệ thống</b>
        {tt ? (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 24, fontSize: 14 }}>
            <span>Thời gian chạy: {thoiGianChay(tt.thoi_gian_chay_giay)}</span>
            <span>Tài khoản: {tt.so_tai_khoan}</span>
            <span>Ảnh đã lưu: {tt.so_anh_da_luu}</span>
            <span>Lưu trữ (gồm CSDL): {tt.dung_luong_luu_tru_mb} MB</span>
            <span>CSDL: {tt.kich_thuoc_csdl_mb} MB</span>
            <span style={{ color: tt.so_su_co_24h > 0 ? "#fc6" : undefined }}>Sự cố 24 giờ qua: {tt.so_su_co_24h}</span>
          </div>
        ) : (
          <span>Đang tải...</span>
        )}
        <span style={{ color: "#aaa", fontSize: 12 }}>Tự làm mới mỗi 10 giây.</span>
      </div>

      <div style={khung}>
        <b>Sao lưu</b>
        <span style={{ color: "#aaa", fontSize: 13 }}>
          Gồm cơ sở dữ liệu và toàn bộ ảnh, mẫu. Giữ {5} bản mới nhất. Lần gần nhất: {gio(tt?.sao_luu_gan_nhat ?? null)}.
        </span>
        <button style={{ alignSelf: "flex-start" }} onClick={saoLuu} disabled={dangBan !== null}>
          {dangBan === "sao-luu" ? "Đang sao lưu..." : "Sao lưu ngay"}
        </button>
        {banSaoLuu.length === 0 ? (
          <span>Chưa có bản sao lưu nào.</span>
        ) : (
          <table style={{ borderCollapse: "collapse", fontSize: 13 }}>
            <tbody>
              {banSaoLuu.map((b) => (
                <tr key={b.ten}>
                  <td style={o}>{b.ten}</td>
                  <td style={o}>{b.kich_thuoc_mb} MB</td>
                  <td style={o}>{gio(b.thoi_gian)}</td>
                  <td style={o}>
                    <button onClick={() => taiVe(b.ten)} disabled={dangBan !== null}>
                      {dangBan === b.ten ? "Đang tải..." : "Tải về"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div style={khung}>
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <b>Nhật ký sự cố</b>
          <select value={loaiLoc} onChange={(e) => doiLoc(e.target.value as LoaiSuCo | "")}>
            <option value="">Mọi loại</option>
            {(Object.keys(NHAN_LOAI) as LoaiSuCo[]).map((l) => (
              <option key={l} value={l}>{NHAN_LOAI[l]}</option>
            ))}
          </select>
          <button onClick={lamMoi}>Làm mới</button>
        </div>
        {nhatKy === null ? (
          <span>Đang tải nhật ký...</span>
        ) : (
          <>
            <div style={{ overflowX: "auto" }}>
              <table style={{ borderCollapse: "collapse", width: "100%", fontSize: 13 }}>
                <thead>
                  <tr>
                    {["Thời gian", "Loại", "Nội dung", "Thời gian xử lý", "Người thực hiện"].map((t) => (
                      <th key={t} style={o}>{t}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {nhatKy.muc.length === 0 && (
                    <tr><td style={o} colSpan={5}>Không có sự cố nào.</td></tr>
                  )}
                  {nhatKy.muc.map((s) => (
                    <tr key={s.ma_nhat_ky}>
                      <td style={o}>{gio(s.thoi_gian_phat_sinh)}</td>
                      <td style={o}>{NHAN_LOAI[s.loai_su_co] ?? s.loai_su_co}</td>
                      <td style={o}>{s.thong_bao_loi_tieng_viet}</td>
                      <td style={o}>{s.thoi_gian_xu_ly_anh_ms !== null ? `${s.thoi_gian_xu_ly_anh_ms} ms` : "—"}</td>
                      <td style={o}>{s.ma_nguoi_dung ? s.ma_nguoi_dung.slice(0, 8) : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <button onClick={() => { setTrang(trang - 1); setNhatKy(null); }} disabled={trang === 0}>Trước</button>
              <span>Trang {trang + 1}/{soTrang} ({nhatKy.tong} sự cố)</span>
              <button onClick={() => { setTrang(trang + 1); setNhatKy(null); }} disabled={trang + 1 >= soTrang}>Sau</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}