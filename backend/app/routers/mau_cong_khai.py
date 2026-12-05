from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import FileResponse
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import get_db
from app.models import MaLoaiMau, MauThuVien
from app.schemas import MauCongKhaiOut
from app.tien_ich_mau import duong_dan_tep

router = APIRouter(prefix="/api/templates", tags=["Thư viện mẫu (công khai)"])


@router.get("", response_model=list[MauCongKhaiOut])
def danh_sach_mau_da_duyet(loai: MaLoaiMau | None = Query(None), db: Session = Depends(get_db)):
    truy_van = select(MauThuVien).where(MauThuVien.da_duyet_dang.is_(True))
    if loai is not None:
        truy_van = truy_van.where(MauThuVien.ma_loai_mau == loai.value)
    return db.scalars(truy_van.order_by(MauThuVien.thoi_gian_them)).all()


@router.get("/{ma_mau}/file")
def tep_mau(
    ma_mau: str,
    kich_thuoc: Literal["goc", "nho"] = Query("goc"),
    db: Session = Depends(get_db),
):
    mau = db.get(MauThuVien, ma_mau)
    if mau is None or not mau.da_duyet_dang:  # mẫu chờ duyệt không lộ ra ngoài
        raise HTTPException(404, "Không tìm thấy mẫu.")
    # no-cache: trình duyệt luôn hỏi lại (ETag), nên sửa mẫu là khách thấy ngay ở lần tải sau
    return FileResponse(duong_dan_tep(mau, kich_thuoc), media_type="image/png", headers={"Cache-Control": "no-cache"})