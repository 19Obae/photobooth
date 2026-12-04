import { useEffect, useState } from "react";
import { layDanhSach, taiAnh, xoaAnh, type AnhThuVien } from "../api/thuVien";

interface Muc {
  anh: AnhThuVien;
  url: string | null; // ảnh thu nhỏ (blob URL)
}

const thongDiepLoi = (e: unknown) => (e instanceof Error ? e.message : "Có lỗi xảy ra, hãy thử lại.");

function luuTep(blob: Blob, ten: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = ten;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** UC06: xem, tải về, xóa ảnh của tôi */
export default function ThuVienCuaToi() {
  const [muc, setMuc] = useState<Muc[]>([]);
  const [trangThai, setTrangThai] = useState<"TAI" | "XONG" | "LOI">("TAI");
  const [loi, setLoi] = useState("");
  const [lanTai, setLanTai] = useState(0);
  const [hoiXoa, setHoiXoa] = useState<string | null>(null);
  const [dangBan, setDangBan] = useState<string | null>(null);

  useEffect(() => {
    const ctrl = new AbortController();
    const urls: string[] = [];
    (async () => {
      try {
        const ds = await layDanhSach(ctrl.signal);
        const kq = await Promise.all(
          ds.map(async (anh): Promise<Muc> => {
            try {
              const url = URL.createObjectURL(await taiAnh(anh.ma_anh, "nho", ctrl.signal));
              urls.push(url);
              return { anh, url };
            } catch {
              return { anh, url: null };
            }
          }),
        );
        if (ctrl.signal.aborted) return;
        setMuc(kq);
        setTrangThai("XONG");
      } catch (e) {
        if (ctrl.signal.aborted) return;
        setLoi(thongDiepLoi(e));
        setTrangThai("LOI");
      }
    })();
    return () => {
      ctrl.abort();
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [lanTai]);

  const taiLai = () => {
    setTrangThai("TAI");
    setLanTai((n) => n + 1);
  };

  const taiVe = async (a: AnhThuVien) => {
    setDangBan(a.ma_anh);
    setLoi("");
    try {
      luuTep(await taiAnh(a.ma_anh, "chinh_sua"), `photobooth-${a.ma_anh.slice(0, 8)}.png`);
    } catch (e) {
      setLoi(thongDiepLoi(e));
    } finally {
      setDangBan(null);
    }
  };

  const xoa = async (a: AnhThuVien) => {
    setDangBan(a.ma_anh);
    setLoi("");
    try {
      await xoaAnh(a.ma_anh);
      const m = muc.find((x) => x.anh.ma_anh === a.ma_anh);
      if (m?.url) URL.revokeObjectURL(m.url);
      setMuc((ds) => ds.filter((x) => x.anh.ma_anh !== a.ma_anh));
      setHoiXoa(null);
    } catch (e) {
      setLoi(thongDiepLoi(e));
    } finally {
      setDangBan(null);
    }
  };

  if (trangThai === "TAI") return <p>Đang tải thư viện...</p>;
  if (trangThai === "LOI") {
    return (
      <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
        <span role="alert" style={{ color: "#f66" }}>{loi}</span>
        <button onClick={taiLai}>Thử lại</button>
      </div>
    );
  }
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      {loi && <span role="alert" style={{ color: "#f66" }}>{loi}</span>}
      {muc.length === 0 ? (
        <p>Chưa có ảnh nào</p>
      ) : (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 16 }}>
          {muc.map(({ anh, url }) => (
            <div key={anh.ma_anh} style={{ display: "flex", flexDirection: "column", gap: 6, width: 200 }}>
              {url ? (
                <img src={url} alt="Ảnh đã lưu" style={{ width: "100%", background: "#222", border: "1px solid #444" }} />
              ) : (
                <div style={{ height: 120, background: "#333", display: "grid", placeItems: "center" }}>Không tải được</div>
              )}
              <span style={{ color: "#aaa", fontSize: 12 }}>{new Date(anh.thoi_gian_chup).toLocaleString("vi-VN")}</span>
              {hoiXoa === anh.ma_anh ? (
                <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                  <span>Xóa ảnh này?</span>
                  <button onClick={() => xoa(anh)} disabled={dangBan === anh.ma_anh}>Xóa</button>
                  <button onClick={() => setHoiXoa(null)}>Hủy</button>
                </div>
              ) : (
                <div style={{ display: "flex", gap: 6 }}>
                  <button onClick={() => taiVe(anh)} disabled={dangBan === anh.ma_anh}>Tải về</button>
                  <button onClick={() => setHoiXoa(anh.ma_anh)} disabled={dangBan === anh.ma_anh}>Xóa</button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}