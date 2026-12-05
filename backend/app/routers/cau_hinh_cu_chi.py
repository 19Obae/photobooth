from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.db import get_db
from app.mac_dinh_cu_chi import MA_CAU_HINH, MAC_DINH
from app.models import CauHinhCuChi, NguoiDung
from app.schemas import CauHinhCuChiIn, CauHinhCuChiOut
from app.security import lay_admin_hien_tai

router = APIRouter(tags=["Cấu hình cử chỉ"])


def _lay_hoac_tao(db: Session) -> CauHinhCuChi:
    cau_hinh = db.get(CauHinhCuChi, MA_CAU_HINH)
    if cau_hinh is None:  # bình thường đã nạp lúc khởi động
        cau_hinh = CauHinhCuChi(ma_cau_hinh=MA_CAU_HINH, **MAC_DINH)
        db.add(cau_hinh)
        db.commit()
    return cau_hinh


@router.get("/api/gesture-config", response_model=CauHinhCuChiOut)
def doc_cau_hinh(db: Session = Depends(get_db)):
    """Khách (kể cả chưa đăng nhập) đọc cấu hình lúc mở trang"""
    return _lay_hoac_tao(db)


@router.put("/api/admin/gesture-config", response_model=CauHinhCuChiOut)
def luu_cau_hinh(
    du_lieu: CauHinhCuChiIn,
    db: Session = Depends(get_db),
    _: NguoiDung = Depends(lay_admin_hien_tai),
):
    cau_hinh = _lay_hoac_tao(db)
    for khoa, gia_tri in du_lieu.model_dump().items():
        setattr(cau_hinh, khoa, gia_tri)
    db.commit()
    return cau_hinh


@router.post("/api/admin/gesture-config/reset", response_model=CauHinhCuChiOut)
def khoi_phuc_mac_dinh(db: Session = Depends(get_db), _: NguoiDung = Depends(lay_admin_hien_tai)):
    cau_hinh = _lay_hoac_tao(db)
    for khoa, gia_tri in MAC_DINH.items():
        setattr(cau_hinh, khoa, gia_tri)
    db.commit()
    return cau_hinh