import { useEffect, useState } from "react";
import { layCauHinhCuChi } from "../api/cauHinhCuChi";
import { CAU_HINH_MAC_DINH, type CauHinhCuChi } from "../gesture/cauHinhCuChi";

/** Tải cấu hình một lần khi mở trang ("ảnh hưởng từ phiên tiếp theo"); lỗi thì dùng mặc định trong code */
export function useCauHinhCuChi() {
  const [cauHinh, setCauHinh] = useState<CauHinhCuChi>(CAU_HINH_MAC_DINH);
  const [daSanSang, setDaSanSang] = useState(false);

  useEffect(() => {
    const ctrl = new AbortController();
    layCauHinhCuChi(ctrl.signal)
      .then(setCauHinh)
      .catch(() => {
        /* giữ mặc định, không chặn ứng dụng */
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setDaSanSang(true);
      });
    return () => ctrl.abort();
  }, []);

  return { cauHinh, daSanSang };
}