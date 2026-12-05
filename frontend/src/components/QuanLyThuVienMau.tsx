import { useEffect, useState, type FormEvent } from "react";
import {
  duyetMau, layDanhSachMauQuanTri, suaMau, taiTepMauQuanTri, themMau, xoaMau, type MauQuanTri,
} from "../api/quanTriMau";
import type { LoaiMau, ThamSoBoLoc } from "../api/thuVienMau";
import { chuoiBoLocCss, NHAN_BO_LOC, type KieuBoLoc } from "../chinhsua/chinhSuaAnh";

const NHAN_LOAI: Record<LoaiMau, string> = { KHUNG_ANH: "Khung ảnh", STICKER: "Sticker", BO_LOC_MAU: "Bộ lọc màu" };
const TEP_TOI_DA = 2 * 1024 * 1024;
const LOAI_TEP = ["image/png", "image/webp"];
const YEU_CAU_TEP = "Chỉ nhận ảnh PNG hoặc WebP (nền trong suốt), tối đa 2 MB, tối đa 3000 px mỗi cạnh.";
const GOI_Y_KHUNG = "Khung được kéo giãn phủ kín ảnh. Kích thước khuyến nghị: 768×588 (ảnh đơn), 768×1716 (dải 3 khung), 768×2280 (dải 4 khung).";
const LOC_MAC_DINH: ThamSoBoLoc = { sang: 100, tuongPhan: 100, baoHoa: 100, boLoc: "KHONG" };
const thongDiepLoi = (e: unknown) => (e instanceof Error ? e.message : "Có lỗi xảy ra, hãy thử lại.");

interface BieuMau {
  ma: string | null; // null = đang thêm mới
  loai: LoaiMau;
  ten: string;
  mua: string;
  tep: File | null;
  thamSo: ThamSoBoLoc;
}

function AnhMau({ ma }: { ma: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [loi, setLoi] = useState(false);
  useEffect(() => {
    const ctrl = new AbortController();
    let u: string | null = null;
    taiTepMauQuanTri(ma, "nho", ctrl.signal)
      .then((b) => {
        u = URL.createObjectURL(b);
        setUrl(u);
      })
      .catch(() => {
        if (!ctrl.signal.aborted) setLoi(true);
      });
    return () => {
      ctrl.abort();
      if (u) URL.revokeObjectURL(u);
    };
  }, [ma]);
  const nen = "repeating-conic-gradient(#444 0% 25%, #222 0% 50%) 50% / 16px 16px"; // ô caro để thấy vùng trong suốt
  return (
    <div style={{ height: 120, background: nen, display: "grid", placeItems: "center" }}>
      {url ? (
        <img src={url} alt="Mẫu" style={{ maxWidth: "100%", maxHeight: 120 }} />
      ) : (
        <span style={{ color: "#aaa" }}>{loi ? "Không tải được" : "Đang tải..."}</span>
      )}
    </div>
  );
}

function XemTruocLoc({ t }: { t: ThamSoBoLoc }) {
  return (
    <div
      style={{
        height: 120,
        borderRadius: 4,
        background: "linear-gradient(90deg,#e33,#fc3,#3c6,#39f,#93f)",
        filter: chuoiBoLocCss(t.sang, t.tuongPhan, t.baoHoa, t.boLoc),
      }}
    />
  );
}

/** UC08: thêm, sửa, duyệt đăng, xóa khung ảnh, sticker, bộ lọc màu */
export default function QuanLyThuVienMau() {
  const [loaiLoc, setLoaiLoc] = useState<LoaiMau | "">("");
  const [trangThaiLoc, setTrangThaiLoc] = useState<"" | "cho_duyet" | "da_duyet">("");
  const [ds, setDs] = useState<MauQuanTri[]>([]);
  const [trangThai, setTrangThai] = useState<"TAI" | "XONG" | "LOI">("TAI");
  const [loi, setLoi] = useState("");
  const [lanTai, setLanTai] = useState(0);
  const [bm, setBm] = useState<BieuMau | null>(null);
  const [loiForm, setLoiForm] = useState("");
  const [dangGui, setDangGui] = useState(false);
  const [hoiXoa, setHoiXoa] = useState<string | null>(null);
  const [dangBan, setDangBan] = useState<string | null>(null);

  useEffect(() => {
    const ctrl = new AbortController();
    layDanhSachMauQuanTri(
      { loai: loaiLoc || undefined, trangThai: trangThaiLoc || undefined },
      ctrl.signal,
    )
      .then((kq) => {
        setDs(kq);
        setTrangThai("XONG");
      })
      .catch((e) => {
        if (ctrl.signal.aborted) return;
        setLoi(thongDiepLoi(e));
        setTrangThai("LOI");
      });
    return () => ctrl.abort();
  }, [loaiLoc, trangThaiLoc, lanTai]);

  const taiLai = () => {
    setTrangThai("TAI");
    setLanTai((n) => n + 1);
  };
  const doiLoc = (loai: LoaiMau | "", tt: "" | "cho_duyet" | "da_duyet") => {
    setLoaiLoc(loai);
    setTrangThaiLoc(tt);
    setTrangThai("TAI");
  };

  const moThem = () => {
    setLoiForm("");
    setBm({ ma: null, loai: "STICKER", ten: "", mua: "", tep: null, thamSo: LOC_MAC_DINH });
  };
  const moSua = (m: MauQuanTri) => {
    setLoiForm("");
    setBm({
      ma: m.ma_mau,
      loai: m.ma_loai_mau,
      ten: m.ten_mau,
      mua: m.mua_hoac_su_kien ?? "",
      tep: null,
      thamSo: m.tham_so ?? LOC_MAC_DINH,
    });
  };

  const gui = async (e: FormEvent) => {
    e.preventDefault();
    if (!bm) return;
    const ten = bm.ten.trim();
    if (!ten) return setLoiForm("Hãy nhập tên mẫu.");
    const coTep = bm.loai !== "BO_LOC_MAU";
    if (coTep && bm.ma === null && !bm.tep) return setLoiForm(`Hãy chọn tệp ảnh cho mẫu này. ${YEU_CAU_TEP}`);
    if (bm.tep && (!LOAI_TEP.includes(bm.tep.type) || bm.tep.size > TEP_TOI_DA)) return setLoiForm(YEU_CAU_TEP);
    const du = {
      loai: bm.loai,
      tenMau: ten,
      muaHoacSuKien: bm.mua.trim(),
      thamSo: coTep ? null : bm.thamSo,
      tep: coTep ? bm.tep : null,
    };
    setDangGui(true);
    setLoiForm("");
    try {
      if (bm.ma) await suaMau(bm.ma, du);
      else await themMau(du);
      setBm(null);
      taiLai();
    } catch (err) {
      setLoiForm(thongDiepLoi(err));
    } finally {
      setDangGui(false);
    }
  };

  const doiDuyet = async (m: MauQuanTri) => {
    setDangBan(m.ma_mau);
    setLoi("");
    try {
      const moi = await duyetMau(m.ma_mau, !m.da_duyet_dang);
      setDs((d) => d.map((x) => (x.ma_mau === moi.ma_mau ? moi : x)));
    } catch (e) {
      setLoi(thongDiepLoi(e));
    } finally {
      setDangBan(null);
    }
  };

  const xoa = async (m: MauQuanTri) => {
    setDangBan(m.ma_mau);
    setLoi("");
    try {
      await xoaMau(m.ma_mau);
      setHoiXoa(null);
      setDs((d) => d.filter((x) => x.ma_mau !== m.ma_mau));
    } catch (e) {
      setLoi(thongDiepLoi(e));
    } finally {
      setDangBan(null);
    }
  };

  const datLoc = (p: Partial<ThamSoBoLoc>) => setBm((b) => (b ? { ...b, thamSo: { ...b.thamSo, ...p } } : b));
  const oNhap = { padding: 6, boxSizing: "border-box", width: "100%" } as const;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        <select value={loaiLoc} onChange={(e) => doiLoc(e.target.value as LoaiMau | "", trangThaiLoc)}>
          <option value="">Mọi loại</option>
          {(Object.keys(NHAN_LOAI) as LoaiMau[]).map((l) => (
            <option key={l} value={l}>{NHAN_LOAI[l]}</option>
          ))}
        </select>
        <select value={trangThaiLoc} onChange={(e) => doiLoc(loaiLoc, e.target.value as "" | "cho_duyet" | "da_duyet")}>
          <option value="">Mọi trạng thái</option>
          <option value="cho_duyet">Chờ duyệt</option>
          <option value="da_duyet">Đã đăng</option>
        </select>
        <button onClick={moThem} disabled={bm !== null}>Thêm mẫu</button>
      </div>

      {bm && (
        <form onSubmit={gui} style={{ display: "flex", flexDirection: "column", gap: 8, maxWidth: 420, border: "1px solid #555", padding: 12 }}>
          <b>{bm.ma ? "Sửa mẫu" : "Thêm mẫu (mẫu mới ở trạng thái chờ duyệt)"}</b>
          <select value={bm.loai} disabled={bm.ma !== null} onChange={(e) => setBm({ ...bm, loai: e.target.value as LoaiMau, tep: null })}>
            {(Object.keys(NHAN_LOAI) as LoaiMau[]).map((l) => (
              <option key={l} value={l}>{NHAN_LOAI[l]}</option>
            ))}
          </select>
          <input style={oNhap} placeholder="Tên mẫu" value={bm.ten} maxLength={100} onChange={(e) => setBm({ ...bm, ten: e.target.value })} />
          <input style={oNhap} placeholder="Mùa hoặc sự kiện (tùy chọn)" value={bm.mua} maxLength={100} onChange={(e) => setBm({ ...bm, mua: e.target.value })} />
          {bm.loai !== "BO_LOC_MAU" ? (
            <>
              <input
                type="file"
                accept="image/png,image/webp"
                onChange={(e) => setBm({ ...bm, tep: e.target.files?.[0] ?? null })}
              />
              <span style={{ color: "#aaa", fontSize: 12 }}>
                {YEU_CAU_TEP} {bm.loai === "KHUNG_ANH" ? GOI_Y_KHUNG : ""} {bm.ma ? "Không chọn tệp thì giữ ảnh cũ." : ""}
              </span>
            </>
          ) : (
            <>
              <XemTruocLoc t={bm.thamSo} />
              <label>
                Độ sáng {bm.thamSo.sang}%
                <input type="range" min={50} max={150} value={bm.thamSo.sang} onChange={(e) => datLoc({ sang: Number(e.target.value) })} style={{ width: "100%" }} />
              </label>
              <label>
                Tương phản {bm.thamSo.tuongPhan}%
                <input type="range" min={50} max={150} value={bm.thamSo.tuongPhan} onChange={(e) => datLoc({ tuongPhan: Number(e.target.value) })} style={{ width: "100%" }} />
              </label>
              <label>
                Bão hòa {bm.thamSo.baoHoa}%
                <input type="range" min={0} max={200} value={bm.thamSo.baoHoa} onChange={(e) => datLoc({ baoHoa: Number(e.target.value) })} style={{ width: "100%" }} />
              </label>
              <select value={bm.thamSo.boLoc} onChange={(e) => datLoc({ boLoc: e.target.value as KieuBoLoc })}>
                {(Object.keys(NHAN_BO_LOC) as KieuBoLoc[]).map((k) => (
                  <option key={k} value={k}>{NHAN_BO_LOC[k]}</option>
                ))}
              </select>
            </>
          )}
          {loiForm && <span role="alert" style={{ color: "#f66" }}>{loiForm}</span>}
          <div style={{ display: "flex", gap: 8 }}>
            <button type="submit" disabled={dangGui}>{dangGui ? "Đang lưu..." : "Lưu"}</button>
            <button type="button" onClick={() => setBm(null)} disabled={dangGui}>Hủy</button>
          </div>
        </form>
      )}

      {loi && <span role="alert" style={{ color: "#f66" }}>{loi}</span>}
      {trangThai === "TAI" && <p>Đang tải thư viện mẫu...</p>}
      {trangThai === "LOI" && <button onClick={taiLai}>Thử lại</button>}
      {trangThai === "XONG" && (ds.length === 0 ? (
        <p>Chưa có mẫu nào.</p>
      ) : (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 16 }}>
          {ds.map((m) => (
            <div key={m.ma_mau} style={{ width: 220, display: "flex", flexDirection: "column", gap: 6, border: "1px solid #444", padding: 8 }}>
              {m.ma_loai_mau === "BO_LOC_MAU" && m.tham_so ? (
                <XemTruocLoc t={m.tham_so} />
              ) : (
                <AnhMau key={`${m.ma_mau}-${lanTai}`} ma={m.ma_mau} />
              )}
              <b>{m.ten_mau}</b>
              <span style={{ color: "#aaa", fontSize: 12 }}>
                {NHAN_LOAI[m.ma_loai_mau]}{m.mua_hoac_su_kien ? ` · ${m.mua_hoac_su_kien}` : ""}
              </span>
              <span style={{ color: m.da_duyet_dang ? "#4c4" : "#fc6", fontSize: 12 }}>
                {m.da_duyet_dang ? "Đã đăng" : "Chờ duyệt"}
              </span>
              {hoiXoa === m.ma_mau ? (
                <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
                  <span>Xóa mẫu này?</span>
                  <button onClick={() => xoa(m)} disabled={dangBan === m.ma_mau}>Xóa</button>
                  <button onClick={() => setHoiXoa(null)}>Hủy</button>
                </div>
              ) : (
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  <button onClick={() => doiDuyet(m)} disabled={dangBan === m.ma_mau}>
                    {m.da_duyet_dang ? "Gỡ đăng" : "Duyệt đăng"}
                  </button>
                  <button onClick={() => moSua(m)} disabled={bm !== null}>Sửa</button>
                  <button onClick={() => setHoiXoa(m.ma_mau)} disabled={dangBan === m.ma_mau}>Xóa</button>
                </div>
              )}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}