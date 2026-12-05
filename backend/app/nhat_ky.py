import logging
from enum import StrEnum

from app.db import PhienLamViec
from app.models import NhatKySuCo

log = logging.getLogger(__name__)


class MaLoaiSuCo(StrEnum):
    HE_THONG = "HE_THONG"  # lỗi 500 chưa lường trước
    XU_LY_ANH = "XU_LY_ANH"  # xóa phông nền, làm nét thất bại
    MAY_XU_LY = "MAY_XU_LY"  # nạp hoặc khởi động lại mô hình thất bại
    SAO_LUU = "SAO_LUU"


def ghi_su_co(
    loai: str,
    thong_bao: str,
    *,
    ma_nguoi_dung: str | None = None,
    thoi_gian_xu_ly_ms: int | None = None,
) -> None:
    """Ghi nhật ký sự cố. Không bao giờ ném lỗi để việc ghi nhật ký không làm hỏng luồng chính."""
    try:
        with PhienLamViec() as db:
            db.add(
                NhatKySuCo(
                    loai_su_co=str(loai),
                    thong_bao_loi_tieng_viet=thong_bao[:500],  # chỉ thông điệp ngắn, không ghi chi tiết kỹ thuật
                    ma_nguoi_dung=ma_nguoi_dung,
                    thoi_gian_xu_ly_anh_ms=thoi_gian_xu_ly_ms,
                )
            )
            db.commit()
    except Exception:
        log.exception("Không ghi được nhật ký sự cố")