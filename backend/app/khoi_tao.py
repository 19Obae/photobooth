import logging

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import cau_hinh
from app.db import PhienLamViec, engine
from app.models import (
    Base, LoaiMau, LoaiThaoTac, MaLoaiMau, MaLoaiThaoTac, MaTrangThaiAnh, MaVaiTro,
    NguoiDung, TrangThaiAnh, VaiTro,
)
from app.security import bam_mat_khau

log = logging.getLogger(__name__)
_DANH_MUC = (
    (VaiTro, MaVaiTro),
    (TrangThaiAnh, MaTrangThaiAnh),
    (LoaiThaoTac, MaLoaiThaoTac),
    (LoaiMau, MaLoaiMau),
)


def _nap_danh_muc(db: Session) -> None:
    for mo_hinh, enum in _DANH_MUC:
        co_san = set(db.scalars(select(mo_hinh.ten)))
        db.add_all(mo_hinh(ten=g.value) for g in enum if g.value not in co_san)
    db.commit()


def _tao_admin(db: Session) -> None:
    email = cau_hinh.ADMIN_EMAIL.strip().lower()
    if not email or not cau_hinh.ADMIN_PASSWORD:
        return
    if db.scalar(select(NguoiDung.ma_nguoi_dung).where(NguoiDung.email == email)):
        return
    db.add(
        NguoiDung(
            ho_ten=cau_hinh.ADMIN_HO_TEN,
            email=email,
            mat_khau=bam_mat_khau(cau_hinh.ADMIN_PASSWORD),
            ma_vai_tro=MaVaiTro.ADMIN.value,
        )
    )
    db.commit()
    log.info("Đã tạo tài khoản admin %s.", email)


def khoi_tao_csdl() -> None:
    """Tạo bảng, nạp danh mục, tạo admin (chạy 1 lần lúc khởi động, an toàn khi chạy lại)."""
    Base.metadata.create_all(engine)
    with PhienLamViec() as db:
        _nap_danh_muc(db)
        _tao_admin(db)
    if cau_hinh.JWT_SECRET == "doi-gia-tri-nay-trong-env":
        log.warning("JWT_SECRET vẫn là giá trị mặc định, hãy đổi trong .env.")