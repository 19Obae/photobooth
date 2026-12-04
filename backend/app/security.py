from datetime import datetime, timedelta, timezone

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.config import cau_hinh
from app.db import get_db
from app.models import MaVaiTro, NguoiDung

_bam = PasswordHasher()
# Băm giả để thời gian phản hồi giống nhau dù email có tồn tại hay không (chống dò email)
HASH_GIA = _bam.hash("mat-khau-gia-khong-ai-biet")
_bearer = HTTPBearer(auto_error=False)
_THUAT_TOAN = "HS256"


def bam_mat_khau(mat_khau: str) -> str:
    return _bam.hash(mat_khau)


def kiem_tra_mat_khau(mat_khau: str, ma_bam: str) -> bool:
    try:
        return _bam.verify(ma_bam, mat_khau)
    except (VerificationError, InvalidHashError):
        return False


def tao_token(ma_nguoi_dung: str) -> str:
    bay_gio = datetime.now(timezone.utc)
    payload = {
        "sub": ma_nguoi_dung,
        "iat": bay_gio,
        "exp": bay_gio + timedelta(minutes=cau_hinh.JWT_EXPIRE_MINUTES),
    }
    return jwt.encode(payload, cau_hinh.JWT_SECRET, algorithm=_THUAT_TOAN)


def _loi_401(thong_diep: str) -> HTTPException:
    return HTTPException(401, thong_diep, headers={"WWW-Authenticate": "Bearer"})


def lay_nguoi_dung_hien_tai(
    thong_tin: HTTPAuthorizationCredentials | None = Depends(_bearer),
    db: Session = Depends(get_db),
) -> NguoiDung:
    if thong_tin is None:
        raise _loi_401("Bạn chưa đăng nhập.")
    try:
        payload = jwt.decode(
            thong_tin.credentials,
            cau_hinh.JWT_SECRET,
            algorithms=[_THUAT_TOAN],
            options={"require": ["exp", "sub"]},
        )
    except jwt.ExpiredSignatureError:
        raise _loi_401("Phiên đăng nhập đã hết hạn, hãy đăng nhập lại.")
    except jwt.InvalidTokenError:
        raise _loi_401("Phiên đăng nhập không hợp lệ.")
    ma = payload.get("sub")
    nguoi_dung = db.get(NguoiDung, ma) if isinstance(ma, str) else None
    if nguoi_dung is None or nguoi_dung.bi_khoa:
        raise _loi_401("Tài khoản không còn hiệu lực.")
    return nguoi_dung


def lay_admin_hien_tai(nguoi_dung: NguoiDung = Depends(lay_nguoi_dung_hien_tai)) -> NguoiDung:
    if nguoi_dung.ma_vai_tro != MaVaiTro.ADMIN.value:
        raise HTTPException(403, "Bạn không có quyền quản trị.")
    return nguoi_dung