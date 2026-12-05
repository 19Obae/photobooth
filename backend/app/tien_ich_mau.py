import logging
import os
from pathlib import Path

from fastapi import HTTPException
from PIL import Image

from app.models import MauThuVien
from app.tien_ich_anh import duong_dan_an_toan, goc_luu_tru

log = logging.getLogger(__name__)
THU_MUC_MAU = "mau"
CANH_NHO = 256


def _tuong_doi(ma_mau: str, nho: bool) -> str:
    return f"{THU_MUC_MAU}/{ma_mau}{'_nho' if nho else ''}.png"


def _ghi_png_an_toan(anh: Image.Image, duong_dan: Path) -> None:
    tam = duong_dan.with_suffix(".tmp")  # ghi tạm rồi đổi tên, tránh để lại tệp hỏng nửa chừng
    anh.save(tam, "PNG")
    os.replace(tam, duong_dan)


def luu_tep_mau(ma_mau: str, anh_rgba: Image.Image) -> str:
    """Ghi ảnh gốc và ảnh thu nhỏ 256 px; trả về đường dẫn tương đối của ảnh gốc."""
    (goc_luu_tru() / THU_MUC_MAU).mkdir(parents=True, exist_ok=True)
    nho = anh_rgba.copy()
    nho.thumbnail((CANH_NHO, CANH_NHO), Image.Resampling.LANCZOS)
    _ghi_png_an_toan(anh_rgba, duong_dan_an_toan(_tuong_doi(ma_mau, False)))
    _ghi_png_an_toan(nho, duong_dan_an_toan(_tuong_doi(ma_mau, True)))
    return _tuong_doi(ma_mau, False)


def xoa_tep_mau(ma_mau: str) -> None:
    for nho in (False, True):
        try:
            duong_dan_an_toan(_tuong_doi(ma_mau, nho)).unlink(missing_ok=True)
        except OSError:
            log.warning("Không xóa được tệp mẫu %s", ma_mau)


def duong_dan_tep(mau: MauThuVien, kich_thuoc: str) -> Path:
    if not mau.duong_dan_tai_nguyen:
        raise HTTPException(404, "Mẫu này không có tệp ảnh.")
    duong_dan = duong_dan_an_toan(_tuong_doi(mau.ma_mau, kich_thuoc == "nho"))
    if not duong_dan.is_file():
        raise HTTPException(404, "Tệp ảnh mẫu không còn tồn tại.")
    return duong_dan