# ===== backend/tao_su_co_thu.py (THAY TOÀN BỘ) =====
"""Tạo sự cố thử cho trang Giám sát.
Tạo:  python tao_su_co_thu.py
Xóa:  python tao_su_co_thu.py --xoa"""
import random
import sys
from datetime import timedelta

from sqlalchemy import delete

from app.db import PhienLamViec
from app.models import NhatKySuCo, bay_gio
from app.nhat_ky import MaLoaiSuCo

TIEN_TO = "[Thử] "
MAU = [
    (MaLoaiSuCo.HE_THONG, "Lỗi hệ thống ở POST /api/photos.", False),
    (MaLoaiSuCo.XU_LY_ANH, "Xóa phông nền thất bại.", True),
    (MaLoaiSuCo.XU_LY_ANH, "Làm nét ảnh thất bại.", True),
    (MaLoaiSuCo.MAY_XU_LY, "Không nạp được mô hình xử lý ảnh khi khởi động.", False),
    (MaLoaiSuCo.MAY_XU_LY, "Khởi động lại máy xử lý thất bại.", False),
    (MaLoaiSuCo.SAO_LUU, "Sao lưu thất bại: lỗi khi đọc hoặc ghi tệp.", False),
]


def tao(so_dong: int = 25) -> None:
    moc = bay_gio()
    with PhienLamViec() as db:
        for i in range(so_dong):
            loai, noi_dung, co_ms = MAU[i % len(MAU)]
            db.add(
                NhatKySuCo(
                    loai_su_co=loai.value,
                    thong_bao_loi_tieng_viet=TIEN_TO + noi_dung,
                    thoi_gian_xu_ly_anh_ms=random.randint(300, 9000) if co_ms else None,
                    thoi_gian_phat_sinh=moc - timedelta(minutes=7 * i),
                )
            )
        db.commit()
    print(f"Đã tạo {so_dong} sự cố thử.")


def xoa() -> None:
    with PhienLamViec() as db:
        kq = db.execute(delete(NhatKySuCo).where(NhatKySuCo.thong_bao_loi_tieng_viet.startswith(TIEN_TO)))
        db.commit()
    print(f"Đã xóa {kq.rowcount} sự cố thử.")


def main() -> None:
    if "--xoa" in sys.argv:
        xoa()
    else:
        tao()


if __name__ == "__main__":
    main()