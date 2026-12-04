import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import * as api from "../api/xacThuc";
import { layToken, luuToken, SU_KIEN_HET_PHIEN, xoaToken } from "../api/http";
import { XacThucContext, type GiaTriXacThuc } from "./xacThuc";

export default function XacThucProvider({ children }: { children: ReactNode }) {
  const [nguoiDung, setNguoiDung] = useState<api.NguoiDung | null>(null);
  const [dangKhoiPhuc, setDangKhoiPhuc] = useState(() => layToken() !== null);
  const [phienHetHan, setPhienHetHan] = useState(false);

  // Khôi phục phiên từ token đã lưu
  useEffect(() => {
    if (!layToken()) return;
    const ctrl = new AbortController();
    api
      .layThongTin(ctrl.signal)
      .then(setNguoiDung)
      .catch(() => {
        /* 401: http.ts đã xóa token; lỗi mạng: coi như chưa đăng nhập */
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setDangKhoiPhuc(false);
      });
    return () => ctrl.abort();
  }, []);

  // Bất kỳ request nào gặp 401 khi đang có token: đăng xuất, báo hết phiên
  useEffect(() => {
    const khiHetPhien = () => {
      setNguoiDung(null);
      setPhienHetHan(true);
    };
    window.addEventListener(SU_KIEN_HET_PHIEN, khiHetPhien);
    return () => window.removeEventListener(SU_KIEN_HET_PHIEN, khiHetPhien);
  }, []);

  const dangNhap = useCallback(async (email: string, matKhau: string) => {
    const kq = await api.dangNhap({ email, mat_khau: matKhau });
    luuToken(kq.access_token);
    setNguoiDung(kq.nguoi_dung);
    setPhienHetHan(false);
  }, []);

  const dangKy = useCallback(async (hoTen: string, email: string, matKhau: string) => {
    const kq = await api.dangKy({ ho_ten: hoTen, email, mat_khau: matKhau });
    luuToken(kq.access_token);
    setNguoiDung(kq.nguoi_dung);
    setPhienHetHan(false);
  }, []);

  const dangXuat = useCallback(() => {
    xoaToken();
    setNguoiDung(null);
  }, []);

  const giaTri = useMemo<GiaTriXacThuc>(
    () => ({ nguoiDung, dangKhoiPhuc, phienHetHan, dangNhap, dangKy, dangXuat }),
    [nguoiDung, dangKhoiPhuc, phienHetHan, dangNhap, dangKy, dangXuat],
  );
  return <XacThucContext.Provider value={giaTri}>{children}</XacThucContext.Provider>;
}