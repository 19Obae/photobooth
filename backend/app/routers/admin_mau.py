import json
import logging
from typing import Literal

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, Response, UploadFile
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import FileResponse
from PIL import Image
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import get_db
from app.models import MaLoaiMau, MauThuVien, NguoiDung, ma_moi
from app.schemas import DuyetIn, MauQuanTriOut
from app.security import lay_admin_hien_tai
from app.tien_ich_anh import doc_tep_anh, sang_rgba
from app.tien_ich_mau import duong_dan_tep, luu_tep_mau, xoa_tep_mau

log = logging.getLogger(__name__)
router = APIRouter(prefix="/api/admin/templates", tags=["Quản trị - Thư viện mẫu"])

TEP_TOI_DA_MB = 2
CANH_MAU_TOI_DA = 3000  # dải 4 khung cao khoảng 2280 px nên không đặt 2048
DINH_DANG_MAU = ("PNG", "WEBP")
LOAI_CO_TEP = (MaLoaiMau.KHUNG_ANH.value, MaLoaiMau.STICKER.value)
BO_LOC_HOP_LE = {"KHONG", "DEN_TRANG", "SEPIA", "AM", "LANH"}
GIOI_HAN_THANH_TRUOT = {"sang": (50, 150), "tuongPhan": (50, 150), "baoHoa": (0, 200)}  # khớp thanh trượt Chỉnh màu


def _sach(v: str | None) -> str | None:
    v = (v or "").strip()
    return v or None


def _doc_tham_so(chuoi: str | None) -> dict:
    try:
        d = json.loads(chuoi or "")
    except json.JSONDecodeError:
        raise HTTPException(400, "Thông số bộ lọc không hợp lệ.")
    if not isinstance(d, dict):
        raise HTTPException(400, "Thông số bộ lọc không hợp lệ.")
    ket_qua: dict = {}
    for khoa, (thap, cao) in GIOI_HAN_THANH_TRUOT.items():
        v = d.get(khoa)
        if isinstance(v, bool) or not isinstance(v, (int, float)) or not thap <= v <= cao:
            raise HTTPException(400, f"Thông số '{khoa}' phải là số từ {thap} đến {cao}.")
        ket_qua[khoa] = v
    if d.get("boLoc") not in BO_LOC_HOP_LE:
        raise HTTPException(400, "Kiểu bộ lọc không hợp lệ.")
    ket_qua["boLoc"] = d["boLoc"]
    return ket_qua


async def _doc_tep_mau(tep: UploadFile) -> Image.Image:
    return await doc_tep_anh(tep, toi_da_mb=TEP_TOI_DA_MB, canh_toi_da=CANH_MAU_TOI_DA, cho_phep=DINH_DANG_MAU)


def _ghi_moi(db: Session, mau: MauThuVien, anh: Image.Image | None) -> MauThuVien:
    try:
        if anh is not None:
            mau.duong_dan_tai_nguyen = luu_tep_mau(mau.ma_mau, sang_rgba(anh))
        db.add(mau)
        db.commit()
        return mau
    except Exception:
        db.rollback()
        xoa_tep_mau(mau.ma_mau)
        log.exception("Thêm mẫu thất bại")
        raise


def _ghi_sua(db, mau, ten, doi_mua, mua, thong_so, anh) -> MauThuVien:
    try:
        if anh is not None:
            mau.duong_dan_tai_nguyen = luu_tep_mau(mau.ma_mau, sang_rgba(anh))
        if ten is not None:
            mau.ten_mau = ten
        if doi_mua:
            mau.mua_hoac_su_kien = mua
        if thong_so is not None:
            mau.tham_so = thong_so
        db.commit()
        return mau
    except Exception:
        db.rollback()
        log.exception("Sửa mẫu thất bại")
        raise


def _lay_mau(db: Session, ma_mau: str) -> MauThuVien:
    mau = db.get(MauThuVien, ma_mau)
    if mau is None:
        raise HTTPException(404, "Không tìm thấy mẫu.")
    return mau


@router.get("", response_model=list[MauQuanTriOut])
def danh_sach_mau(
    loai: MaLoaiMau | None = Query(None),
    trang_thai: Literal["cho_duyet", "da_duyet"] | None = Query(None),
    db: Session = Depends(get_db),
    _: NguoiDung = Depends(lay_admin_hien_tai),
):
    truy_van = select(MauThuVien)
    if loai is not None:
        truy_van = truy_van.where(MauThuVien.ma_loai_mau == loai.value)
    if trang_thai is not None:
        truy_van = truy_van.where(MauThuVien.da_duyet_dang.is_(trang_thai == "da_duyet"))
    return db.scalars(truy_van.order_by(MauThuVien.thoi_gian_them.desc()).limit(500)).all()


@router.post("", response_model=MauQuanTriOut, status_code=201)
async def them_mau(
    loai: MaLoaiMau = Form(...),
    ten_mau: str = Form(..., min_length=1, max_length=100),
    mua_hoac_su_kien: str | None = Form(None, max_length=100),
    tham_so: str | None = Form(None),
    tep: UploadFile | None = File(None),
    db: Session = Depends(get_db),
    admin: NguoiDung = Depends(lay_admin_hien_tai),
):
    ten = ten_mau.strip()
    if not ten:
        raise HTTPException(400, "Tên mẫu không được để trống.")
    thong_so = _doc_tham_so(tham_so) if loai == MaLoaiMau.BO_LOC_MAU else None
    anh = None
    if loai.value in LOAI_CO_TEP:
        if tep is None:
            raise HTTPException(400, "Hãy chọn tệp ảnh PNG hoặc WebP cho mẫu này.")
        anh = await _doc_tep_mau(tep)
    mau = MauThuVien(
        ma_mau=ma_moi(),
        ten_mau=ten,
        ma_loai_mau=loai.value,
        mua_hoac_su_kien=_sach(mua_hoac_su_kien),
        tham_so=thong_so,
        da_duyet_dang=False,  # chờ duyệt (A1 của UC08)
        ma_nguoi_them=admin.ma_nguoi_dung,
    )
    return await run_in_threadpool(_ghi_moi, db, mau, anh)


@router.put("/{ma_mau}", response_model=MauQuanTriOut)
async def sua_mau(
    ma_mau: str,
    ten_mau: str | None = Form(None, max_length=100),
    mua_hoac_su_kien: str | None = Form(None, max_length=100),  # None = giữ nguyên, "" = xóa
    tham_so: str | None = Form(None),
    tep: UploadFile | None = File(None),
    db: Session = Depends(get_db),
    _: NguoiDung = Depends(lay_admin_hien_tai),
):
    mau = _lay_mau(db, ma_mau)
    ten = None
    if ten_mau is not None:
        ten = ten_mau.strip()
        if not ten:
            raise HTTPException(400, "Tên mẫu không được để trống.")
    thong_so = _doc_tham_so(tham_so) if (tham_so is not None and mau.ma_loai_mau == MaLoaiMau.BO_LOC_MAU.value) else None
    anh = None
    if tep is not None:
        if mau.ma_loai_mau not in LOAI_CO_TEP:
            raise HTTPException(400, "Bộ lọc màu không có tệp ảnh.")
        anh = await _doc_tep_mau(tep)
    return await run_in_threadpool(
        _ghi_sua, db, mau, ten, mua_hoac_su_kien is not None, _sach(mua_hoac_su_kien), thong_so, anh
    )


@router.put("/{ma_mau}/duyet", response_model=MauQuanTriOut)
def duyet_mau(
    ma_mau: str,
    du_lieu: DuyetIn,
    db: Session = Depends(get_db),
    _: NguoiDung = Depends(lay_admin_hien_tai),
):
    mau = _lay_mau(db, ma_mau)
    mau.da_duyet_dang = du_lieu.da_duyet_dang
    db.commit()
    return mau


@router.delete("/{ma_mau}", status_code=204)
def xoa_mau(ma_mau: str, db: Session = Depends(get_db), _: NguoiDung = Depends(lay_admin_hien_tai)):
    mau = _lay_mau(db, ma_mau)
    db.delete(mau)  # DaiAnhPhotoStrip.ma_mau_khung tự về NULL
    db.commit()
    xoa_tep_mau(ma_mau)
    return Response(status_code=204)


@router.get("/{ma_mau}/file")
def tep_mau_quan_tri(
    ma_mau: str,
    kich_thuoc: Literal["goc", "nho"] = Query("nho"),
    db: Session = Depends(get_db),
    _: NguoiDung = Depends(lay_admin_hien_tai),
):
    """Xem cả mẫu chờ duyệt (đường công khai không cho xem)"""
    mau = _lay_mau(db, ma_mau)
    return FileResponse(duong_dan_tep(mau, kich_thuoc), media_type="image/png", headers={"Cache-Control": "no-cache"})