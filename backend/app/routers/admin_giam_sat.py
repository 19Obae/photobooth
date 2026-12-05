import logging
import time
from datetime import timedelta

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import FileResponse
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app import sao_luu
from app.db import get_db
from app.models import Anh, MaTrangThaiAnh, NguoiDung, NhatKySuCo, bay_gio
from app.nhat_ky import MaLoaiSuCo, ghi_su_co
from app.routers import xu_ly_anh
from app.schemas import (
    BanSaoLuuOut, DanhSachSuCoOut, MayXuLyOut, NhatKySuCoOut, TrangThaiHeThongOut,
)
from app.security import lay_admin_hien_tai
from app.tien_ich_anh import goc_luu_tru

log = logging.getLogger(__name__)
router = APIRouter(prefix="/api/admin/maintenance", tags=["Quản trị - Giám sát"])
THOI_GIAN_KHOI_DONG = time.time()
_cache_dung_luong = (0.0, 0.0)  # (thời điểm tính, MB): quét thư mục mỗi 10 giây là quá nhiều


def _dung_luong_luu_tru_mb() -> float:
    global _cache_dung_luong
    bay = time.monotonic()
    if _cache_dung_luong[0] and bay - _cache_dung_luong[0] < 60:
        return _cache_dung_luong[1]
    goc = goc_luu_tru()
    tong = 0
    for p in goc.rglob("*"):
        if p.is_file() and p.relative_to(goc).parts[0] != sao_luu.THU_MUC:  # không tính các bản sao lưu
            try:
                tong += p.stat().st_size
            except OSError:
                pass
    mb = round(tong / 1024 / 1024, 1)
    _cache_dung_luong = (bay, mb)
    return mb


@router.get("/status", response_model=TrangThaiHeThongOut)
def trang_thai_he_thong(db: Session = Depends(get_db), _: NguoiDung = Depends(lay_admin_hien_tai)):
    ban_sao_luu = sao_luu.liet_ke()
    moc_24h = bay_gio() - timedelta(hours=24)
    return TrangThaiHeThongOut(
        may_xu_ly=MayXuLyOut(**xu_ly_anh.thong_tin_may()),
        thoi_gian_chay_giay=int(time.time() - THOI_GIAN_KHOI_DONG),
        so_tai_khoan=db.scalar(select(func.count()).select_from(NguoiDung)) or 0,
        so_anh_da_luu=db.scalar(
            select(func.count()).select_from(Anh).where(Anh.ma_trang_thai == MaTrangThaiAnh.DA_LUU.value)
        ) or 0,
        dung_luong_luu_tru_mb=_dung_luong_luu_tru_mb(),
        kich_thuoc_csdl_mb=sao_luu.kich_thuoc_csdl_mb(),
        so_su_co_24h=db.scalar(
            select(func.count()).select_from(NhatKySuCo).where(NhatKySuCo.thoi_gian_phat_sinh >= moc_24h)
        ) or 0,
        sao_luu_gan_nhat=ban_sao_luu[0]["thoi_gian"] if ban_sao_luu else None,
    )


@router.post("/processor/restart", response_model=MayXuLyOut)
async def khoi_dong_lai_may_xu_ly(admin: NguoiDung = Depends(lay_admin_hien_tai)):
    """UC10 A1: nạp lại mô hình xử lý ảnh"""
    try:
        await run_in_threadpool(xu_ly_anh.nap_mo_hinh)
    except xu_ly_anh.DangNapMoHinh:
        raise HTTPException(409, "Máy xử lý đang được nạp, hãy đợi nó xong.")
    except Exception:
        log.exception("Khởi động lại máy xử lý thất bại")
        await run_in_threadpool(
            ghi_su_co, MaLoaiSuCo.MAY_XU_LY, "Khởi động lại máy xử lý thất bại.", ma_nguoi_dung=admin.ma_nguoi_dung
        )
        raise HTTPException(500, "Khởi động lại máy xử lý thất bại. Đã ghi vào nhật ký sự cố.")
    return MayXuLyOut(**xu_ly_anh.thong_tin_may())


@router.get("/backups", response_model=list[BanSaoLuuOut])
def danh_sach_sao_luu(_: NguoiDung = Depends(lay_admin_hien_tai)):
    return sao_luu.liet_ke()


@router.post("/backups", response_model=BanSaoLuuOut, status_code=201)
async def tao_sao_luu(admin: NguoiDung = Depends(lay_admin_hien_tai)):
    try:
        duong_dan = await run_in_threadpool(sao_luu.tao_ban_sao_luu)
    except sao_luu.DangSaoLuu as e:
        raise HTTPException(409, str(e))
    except Exception as e:
        # UC10 E1: ghi vào nhật ký sự cố và thông báo cho quản trị viên
        log.exception("Sao lưu thất bại")
        ly_do = str(e) if isinstance(e, sao_luu.KhongHoTro) else "lỗi khi đọc hoặc ghi tệp"
        thong_bao = f"Sao lưu thất bại: {ly_do}."
        await run_in_threadpool(ghi_su_co, MaLoaiSuCo.SAO_LUU, thong_bao, ma_nguoi_dung=admin.ma_nguoi_dung)
        raise HTTPException(500, f"{thong_bao} Đã ghi vào nhật ký sự cố.")
    return sao_luu.mo_ta(duong_dan)


@router.get("/backups/{ten}")
def tai_ban_sao_luu(ten: str, _: NguoiDung = Depends(lay_admin_hien_tai)):
    return FileResponse(sao_luu.duong_dan_ban(ten), media_type="application/zip", filename=ten)


@router.get("/incidents", response_model=DanhSachSuCoOut)
def danh_sach_su_co(
    loai_su_co: MaLoaiSuCo | None = Query(None),
    limit: int = Query(20, ge=1, le=100),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
    _: NguoiDung = Depends(lay_admin_hien_tai),
):
    dieu_kien = []
    if loai_su_co is not None:
        dieu_kien.append(NhatKySuCo.loai_su_co == loai_su_co.value)
    tong = db.scalar(select(func.count()).select_from(NhatKySuCo).where(*dieu_kien)) or 0
    muc = db.scalars(
        select(NhatKySuCo).where(*dieu_kien).order_by(NhatKySuCo.thoi_gian_phat_sinh.desc()).limit(limit).offset(offset)
    ).all()
    return DanhSachSuCoOut(tong=tong, muc=[NhatKySuCoOut.model_validate(m) for m in muc])