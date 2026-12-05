import { useEffect, useState } from "react";
import { khoiPhucCauHinhCuChi, layCauHinhCuChi, luuCauHinhCuChi } from "../api/cauHinhCuChi";
import { CAC_TRUONG_CAU_HINH, CAU_HINH_MAC_DINH, type CauHinhCuChi, type KhoaCauHinh } from "../gesture/cauHinhCuChi";

type BangChuoi = Record<KhoaCauHinh, string>;
type BangLoi = Partial<Record<KhoaCauHinh, string>>;

const sangChuoi = (c: CauHinhCuChi): BangChuoi =>
  Object.fromEntries(CAC_TRUONG_CAU_HINH.map((t) => [t.khoa, String(c[t.khoa])])) as BangChuoi;
const thongDiepLoi = (e: unknown) => (e instanceof Error ? e.message : "Có lỗi xảy ra, hãy thử lại.");

/** UC09 E1: giá trị ngoài khoảng cho phép thì báo và yêu cầu nhập lại */
function kiemTra(gia: BangChuoi): { loi: BangLoi; cauHinh: CauHinhCuChi | null } {
  const loi: BangLoi = {};
  const so: Partial<Record<KhoaCauHinh, number>> = {};
  for (const t of CAC_TRUONG_CAU_HINH) {
    const chuoi = gia[t.khoa].trim().replace(",", ".");
    const v = Number(chuoi);
    if (chuoi === "" || !Number.isFinite(v)) loi[t.khoa] = "Hãy nhập một số.";
    else if (t.nguyen && !Number.isInteger(v)) loi[t.khoa] = "Phải là số nguyên.";
    else if (v < t.min || v > t.max) loi[t.khoa] = `Phải từ ${t.min} đến ${t.max}.`;
    else so[t.khoa] = v;
  }
  if (Object.keys(loi).length > 0) return { loi, cauHinh: null };
  return { loi, cauHinh: { ...CAU_HINH_MAC_DINH, ...(so as Record<KhoaCauHinh, number>) } };
}

export default function QuanLyCauHinhCuChi() {
  const [gia, setGia] = useState<BangChuoi>(() => sangChuoi(CAU_HINH_MAC_DINH));
  const [trangThai, setTrangThai] = useState<"TAI" | "XONG" | "LOI">("TAI");
  const [loiTruong, setLoiTruong] = useState<BangLoi>({});
  const [loi, setLoi] = useState("");
  const [thongBao, setThongBao] = useState("");
  const [dangGui, setDangGui] = useState(false);
  const [hoiKhoiPhuc, setHoiKhoiPhuc] = useState(false);
  const [lanTai, setLanTai] = useState(0);

  useEffect(() => {
    const ctrl = new AbortController();
    layCauHinhCuChi(ctrl.signal)
      .then((c) => {
        setGia(sangChuoi(c));
        setTrangThai("XONG");
      })
      .catch((e) => {
        if (ctrl.signal.aborted) return;
        setLoi(thongDiepLoi(e));
        setTrangThai("LOI");
      });
    return () => ctrl.abort();
  }, [lanTai]);

  const luu = async () => {
    setThongBao("");
    setLoi("");
    const { loi: loiNhap, cauHinh } = kiemTra(gia);
    setLoiTruong(loiNhap);
    if (!cauHinh) return;
    setDangGui(true);
    try {
      setGia(sangChuoi(await luuCauHinhCuChi(cauHinh)));
      setThongBao("Đã lưu. Cấu hình áp dụng cho khách từ lần mở trang tiếp theo.");
    } catch (e) {
      setLoi(thongDiepLoi(e));
    } finally {
      setDangGui(false);
    }
  };

  const khoiPhuc = async () => {
    setThongBao("");
    setLoi("");
    setDangGui(true);
    try {
      setGia(sangChuoi(await khoiPhucCauHinhCuChi()));
      setLoiTruong({});
      setHoiKhoiPhuc(false);
      setThongBao("Đã khôi phục giá trị mặc định.");
    } catch (e) {
      setLoi(thongDiepLoi(e));
    } finally {
      setDangGui(false);
    }
  };

  if (trangThai === "TAI") return <p>Đang tải cấu hình...</p>;
  if (trangThai === "LOI") {
    return (
      <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
        <span role="alert" style={{ color: "#f66" }}>{loi}</span>
        <button onClick={() => { setTrangThai("TAI"); setLanTai((n) => n + 1); }}>Thử lại</button>
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12, maxWidth: 520 }}>
      {CAC_TRUONG_CAU_HINH.map((t) => (
        <label key={t.khoa} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <span>
            {t.nhan} {t.donVi && `(${t.donVi})`}
            <span style={{ color: "#aaa", fontSize: 12 }}> · từ {t.min} đến {t.max}</span>
          </span>
          <input
            type="number"
            inputMode="decimal"
            step={t.buoc}
            min={t.min}
            max={t.max}
            value={gia[t.khoa]}
            onChange={(e) => setGia((g) => ({ ...g, [t.khoa]: e.target.value }))}
            style={{ padding: 6 }}
          />
          <span style={{ color: "#aaa", fontSize: 12 }}>{t.ghiChu}</span>
          {loiTruong[t.khoa] && <span role="alert" style={{ color: "#f66" }}>{loiTruong[t.khoa]}</span>}
        </label>
      ))}
      <label style={{ display: "flex", flexDirection: "column", gap: 4 }}>
        <span>Kiểu cử chỉ chụp</span>
        <select disabled value="V_SIGN" style={{ padding: 6 }}>
          <option value="V_SIGN">V-sign (ngón trỏ và ngón giữa)</option>
        </select>
        <span style={{ color: "#aaa", fontSize: 12 }}>Hiện chỉ hỗ trợ một kiểu.</span>
      </label>
      {loi && <span role="alert" style={{ color: "#f66" }}>{loi}</span>}
      {thongBao && <span style={{ color: "#4c4" }}>{thongBao}</span>}
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <button onClick={luu} disabled={dangGui}>{dangGui ? "Đang lưu..." : "Lưu"}</button>
        {hoiKhoiPhuc ? (
          <>
            <span>Đặt lại toàn bộ về mặc định?</span>
            <button onClick={khoiPhuc} disabled={dangGui}>Đồng ý</button>
            <button onClick={() => setHoiKhoiPhuc(false)}>Hủy</button>
          </>
        ) : (
          <button onClick={() => setHoiKhoiPhuc(true)} disabled={dangGui}>Khôi phục mặc định</button>
        )}
      </div>
    </div>
  );
}