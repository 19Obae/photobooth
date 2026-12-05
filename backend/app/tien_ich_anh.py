import io
from pathlib import Path

from fastapi import HTTPException, UploadFile
from PIL import Image, UnidentifiedImageError

from app.config import cau_hinh

CANH_TOI_DA = 4096  # px mỗi cạnh (mặc định)
DINH_DANG_MAC_DINH = ("PNG", "JPEG", "WEBP")


def goc_luu_tru() -> Path:
    return Path(cau_hinh.STORAGE_DIR).resolve()


def duong_dan_an_toan(tuong_doi: str) -> Path:
    goc = goc_luu_tru()
    duong_dan = (goc / tuong_doi).resolve()
    if not duong_dan.is_relative_to(goc):  # chặn path traversal
        raise HTTPException(404, "Không tìm thấy ảnh.")
    return duong_dan


def _liet_ke(ds: tuple[str, ...]) -> str:
    return ds[0] if len(ds) == 1 else ", ".join(ds[:-1]) + " hoặc " + ds[-1]


async def doc_tep_anh(
    tep: UploadFile,
    *,
    toi_da_mb: int | None = None,
    canh_toi_da: int = CANH_TOI_DA,
    cho_phep: tuple[str, ...] = DINH_DANG_MAC_DINH,
) -> Image.Image:
    """Kiểm tra dung lượng, định dạng, kích thước; trả về ảnh PIL đã mở (đọc lười)."""
    mb = toi_da_mb or cau_hinh.MAX_UPLOAD_MB
    gioi_han = mb * 1024 * 1024
    du_lieu = await tep.read(gioi_han + 1)
    if len(du_lieu) > gioi_han:
        raise HTTPException(413, f"Ảnh quá lớn, tối đa {mb} MB.")
    if not du_lieu:
        raise HTTPException(400, "Tệp ảnh rỗng.")
    try:
        anh = Image.open(io.BytesIO(du_lieu))
        dinh_dang = anh.format
        rong, cao = anh.size
    except (UnidentifiedImageError, OSError):
        raise HTTPException(400, "Ảnh bị hỏng hoặc không đọc được.")
    if dinh_dang not in cho_phep:
        raise HTTPException(415, f"Chỉ nhận ảnh {_liet_ke(cho_phep)}.")
    if max(rong, cao) > canh_toi_da:
        raise HTTPException(413, f"Ảnh quá lớn, tối đa {canh_toi_da} px mỗi cạnh.")
    return anh


def sang_rgba(anh: Image.Image) -> Image.Image:
    try:
        return anh.convert("RGBA")
    except (OSError, ValueError):
        raise HTTPException(400, "Ảnh bị hỏng hoặc không đọc được.")