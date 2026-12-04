# ===== backend/app/routers/admin_tai_khoan.py (FILE MỚI) =====
import logging
import shutil

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.db import get_db
from app.models import Anh, LichSuDangNhap, MaTrangThaiAnh, NguoiDung
from app.schemas import DanhSachTaiKhoanOut, DoiKhoaIn, NguoiDungQuanTriOut
from app.security import lay_admin_hien_tai
from app.tien_ich_anh import duong_dan_an_toan

log = logging.getLogger(__name__)
router = APIRouter(prefix="/api/admin/users", tags=["Quản trị - Tài khoản"])

_so_anh = (
    select(func.count(Anh.ma_anh))
    .where(Anh.ma_nguoi_dung == NguoiDung.ma_nguoi_dung, Anh.ma_trang_thai == MaTrangThaiAnh.DA_LUU.value)
    .scalar_subquery()
)
_dang_nhap_cuoi = (
    select(func.max(LichSuDangNhap.thoi_gian_dang_nhap))
    .where(LichSuDangNhap.ma_nguoi_dung == NguoiDung.ma_nguoi_dung, LichSuDangNhap.trang_thai_thanh_cong.is_(True))
    .scalar_subquery()
)


def _truy_van():
    return select(NguoiDung, _so_anh.label("so_anh"), _dang_nhap_cuoi.label("dang_nhap_cuoi"))


def _sang_dau_ra(dong) -> NguoiDungQuanTriOut:
    nd, so_anh, dang_nhap_cuoi = dong
    return NguoiDungQuanTriOut(
        ma_nguoi_dung=nd.ma_nguoi_dung,
        ho_ten=nd.ho_ten,
        email=nd.email,
        ma_vai_tro=nd.ma_vai_tro,
        ngay_tao=nd.ngay_tao,
        bi_khoa=nd.bi_khoa,
        so_anh=so_anh or 0,
        lan_dang_nhap_cuoi=dang_nhap_cuoi,
    )


def _lay_mot(db: Session, ma_nguoi_dung: str) -> NguoiDungQuanTriOut:
    dong = db.execute(_truy_van().where(NguoiDung.ma_nguoi_dung == ma_nguoi_dung)).first()
    if dong is None:
        raise HTTPException(404, "Không tìm thấy tài khoản.")
    return _sang_dau_ra(dong)


@router.get("", response_model=DanhSachTaiKhoanOut)
def danh_sach_tai_khoan(
    q: str = Query("", max_length=100),
    limit: int = Query(20, ge=1, le=100),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
    _: NguoiDung = Depends(lay_admin_hien_tai),
):
    dieu_kien = []
    tu_khoa = q.strip()
    if tu_khoa:
        # Thoát ký tự đại diện của LIKE để tìm đúng chuỗi người dùng gõ
        mau = "%" + tu_khoa.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%"
        dieu_kien.append(or_(NguoiDung.email.ilike(mau, escape="\\"), NguoiDung.ho_ten.ilike(mau, escape="\\")))
    tong = db.scalar(select(func.count()).select_from(NguoiDung).where(*dieu_kien)) or 0
    dong = db.execute(
        _truy_van().where(*dieu_kien).order_by(NguoiDung.ngay_tao.desc()).limit(limit).offset(offset)
    ).all()
    return DanhSachTaiKhoanOut(tong=tong, muc=[_sang_dau_ra(d) for d in dong])


@router.put("/{ma_nguoi_dung}/khoa", response_model=NguoiDungQuanTriOut)
def doi_trang_thai_khoa(
    ma_nguoi_dung: str,
    du_lieu: DoiKhoaIn,
    db: Session = Depends(get_db),
    admin: NguoiDung = Depends(lay_admin_hien_tai),
):
    # UC07 E1: không cho tự khóa chính mình
    if du_lieu.bi_khoa and ma_nguoi_dung == admin.ma_nguoi_dung:
        raise HTTPException(409, "Bạn không thể tự khóa tài khoản của mình.")
    nguoi_dung = db.get(NguoiDung, ma_nguoi_dung)
    if nguoi_dung is None:
        raise HTTPException(404, "Không tìm thấy tài khoản.")
    nguoi_dung.bi_khoa = du_lieu.bi_khoa
    db.commit()
    return _lay_mot(db, ma_nguoi_dung)


@router.delete("/{ma_nguoi_dung}", status_code=204)
def xoa_tai_khoan(
    ma_nguoi_dung: str,
    db: Session = Depends(get_db),
    admin: NguoiDung = Depends(lay_admin_hien_tai),
):
    if ma_nguoi_dung == admin.ma_nguoi_dung:
        raise HTTPException(409, "Bạn không thể xóa chính tài khoản của mình.")
    nguoi_dung = db.get(NguoiDung, ma_nguoi_dung)
    if nguoi_dung is None:
        raise HTTPException(404, "Không tìm thấy tài khoản.")
    db.delete(nguoi_dung)  # khóa ngoại ON DELETE CASCADE xóa ảnh, lịch sử, bước chỉnh sửa
    db.commit()
    shutil.rmtree(duong_dan_an_toan(ma_nguoi_dung), ignore_errors=True)  # xóa tệp ảnh trong storage/
    return Response(status_code=204)