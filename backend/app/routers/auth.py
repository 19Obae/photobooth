# ===== backend/app/routers/auth.py (FILE MỚI) =====
from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.db import get_db
from app.models import LichSuDangNhap, MaVaiTro, NguoiDung
from app.schemas import DangKyIn, DangNhapIn, NguoiDungOut, TokenOut
from app.security import (
    HASH_GIA, bam_mat_khau, kiem_tra_mat_khau, lay_nguoi_dung_hien_tai, tao_token,
)

router = APIRouter(prefix="/api/auth", tags=["Tài khoản"])


def _phan_hoi_token(nguoi_dung: NguoiDung) -> TokenOut:
    return TokenOut(
        access_token=tao_token(nguoi_dung.ma_nguoi_dung),
        nguoi_dung=NguoiDungOut.model_validate(nguoi_dung),
    )


@router.post("/register", response_model=TokenOut, status_code=201)
def dang_ky(du_lieu: DangKyIn, db: Session = Depends(get_db)):
    # Đăng ký công khai chỉ tạo KHACH_HANG; admin tạo từ .env
    nguoi_dung = NguoiDung(
        ho_ten=du_lieu.ho_ten,
        email=du_lieu.email,
        mat_khau=bam_mat_khau(du_lieu.mat_khau),
        ma_vai_tro=MaVaiTro.KHACH_HANG.value,
    )
    db.add(nguoi_dung)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Email này đã được đăng ký.")
    return _phan_hoi_token(nguoi_dung)


@router.post("/login", response_model=TokenOut)
def dang_nhap(du_lieu: DangNhapIn, request: Request, db: Session = Depends(get_db)):
    nguoi_dung = db.scalar(select(NguoiDung).where(NguoiDung.email == du_lieu.email))
    dung_mat_khau = kiem_tra_mat_khau(du_lieu.mat_khau, nguoi_dung.mat_khau if nguoi_dung else HASH_GIA)
    thanh_cong = nguoi_dung is not None and dung_mat_khau and not nguoi_dung.bi_khoa
    if nguoi_dung is not None:
        db.add(
            LichSuDangNhap(
                ma_nguoi_dung=nguoi_dung.ma_nguoi_dung,
                thiet_bi_trinh_duyet=request.headers.get("user-agent", "")[:255],
                trang_thai_thanh_cong=thanh_cong,
            )
        )
        db.commit()
    if nguoi_dung is None or not dung_mat_khau:
        raise HTTPException(401, "Sai email hoặc mật khẩu.")
    if nguoi_dung.bi_khoa:
        raise HTTPException(403, "Tài khoản đã bị khóa.")
    return _phan_hoi_token(nguoi_dung)


@router.get("/me", response_model=NguoiDungOut)
def thong_tin_cua_toi(nguoi_dung: NguoiDung = Depends(lay_nguoi_dung_hien_tai)):
    return nguoi_dung