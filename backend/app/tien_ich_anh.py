import io
from pathlib import Path

from fastapi import HTTPException, UploadFile
from PIL import Image, UnidentifiedImageError

from app.config import cau_hinh

CANH_TOI_DA = 4096  # px mỗi cạnh
DINH_DANG_CHO_PHEP = {"PNG", "JPEG", "WEBP"}


def goc_luu_tru() -> Path:
    return Path(cau_hinh.STORAGE_DIR).resolve()


def duong_dan_an_toan(tuong_doi: str) -> Path:
    goc = goc_luu_tru()
    duong_dan = (goc / tuong_doi).resolve()
    if not duong_dan.is_relative_to(goc):
        raise HTTPException(404, "Không tìm thấy ảnh.")
    return duong_dan


async def doc_tep_anh(tep: UploadFile) -> Image.Image:
    """Kiểm tra dung lượng, định dạng, kích thước; trả về ảnh PIL đã mở (đọc lười)."""
    gioi_han = cau_hinh.MAX_UPLOAD_MB * 1024 * 1024
    du_lieu = await tep.read(gioi_han + 1)
    if len(du_lieu) > gioi_han:
        raise HTTPException(413, f"Ảnh quá lớn, tối đa {cau_hinh.MAX_UPLOAD_MB} MB.")
    if not du_lieu:
        raise HTTPException(400, "Tệp ảnh rỗng.")
    try:
        anh = Image.open(io.BytesIO(du_lieu))
        dinh_dang = anh.format
        rong, cao = anh.size
    except (UnidentifiedImageError, OSError):
        raise HTTPException(400, "Ảnh bị hỏng hoặc không đọc được.")
    if dinh_dang not in DINH_DANG_CHO_PHEP:
        raise HTTPException(415, "Chỉ nhận ảnh PNG, JPEG hoặc WEBP.")
    if max(rong, cao) > CANH_TOI_DA:
        raise HTTPException(413, f"Ảnh quá lớn, tối đa {CANH_TOI_DA} px mỗi cạnh.")
    return anh