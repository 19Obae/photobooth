# ===== backend/app/routers/xu_ly_anh.py (FILE MỚI; tạo __init__.py nếu thư mục routers chưa có) =====
import asyncio
import io
import logging

import cv2
import numpy as np
from fastapi import APIRouter, File, HTTPException, Query, UploadFile
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import Response
from PIL import Image, UnidentifiedImageError
from rembg import new_session, remove

log = logging.getLogger(__name__)
router = APIRouter(prefix="/api", tags=["Xử lý ảnh"])

DUNG_LUONG_TOI_DA = 10 * 1024 * 1024  # 10 MB
CANH_TOI_DA = 4096  # px mỗi cạnh
DINH_DANG_CHO_PHEP = {"PNG", "JPEG", "WEBP"}

_phien_rembg = None  # nạp 1 lần lúc khởi động
_gioi_han_dong_thoi = asyncio.Semaphore(2)  # tối đa 2 ảnh xử lý cùng lúc


def nap_mo_hinh() -> None:
    """Gọi trong lifespan của app (chạy trong threadpool)."""
    global _phien_rembg
    _phien_rembg = new_session("u2net")
    log.info("Đã nạp mô hình Rembg.")


def san_sang() -> bool:
    return _phien_rembg is not None


async def _doc_anh(tep: UploadFile) -> Image.Image:
    du_lieu = await tep.read(DUNG_LUONG_TOI_DA + 1)
    if len(du_lieu) > DUNG_LUONG_TOI_DA:
        raise HTTPException(413, "Ảnh quá lớn, tối đa 10 MB.")
    if not du_lieu:
        raise HTTPException(400, "Tệp ảnh rỗng.")
    try:
        anh = Image.open(io.BytesIO(du_lieu))  # đọc lười: chưa giải mã toàn bộ
        dinh_dang = anh.format
        rong, cao = anh.size
    except (UnidentifiedImageError, OSError):
        raise HTTPException(400, "Ảnh bị hỏng hoặc không đọc được.")
    if dinh_dang not in DINH_DANG_CHO_PHEP:
        raise HTTPException(415, "Chỉ nhận ảnh PNG, JPEG hoặc WEBP.")
    if max(rong, cao) > CANH_TOI_DA:
        raise HTTPException(413, f"Ảnh quá lớn, tối đa {CANH_TOI_DA} px mỗi cạnh.")
    try:
        return anh.convert("RGBA")
    except (OSError, ValueError):
        raise HTTPException(400, "Ảnh bị hỏng hoặc không đọc được.")


def _sang_png(anh: Image.Image) -> Response:
    bo_dem = io.BytesIO()
    anh.save(bo_dem, format="PNG")
    return Response(content=bo_dem.getvalue(), media_type="image/png")


def _tach_nen(anh: Image.Image) -> Image.Image:
    return remove(anh, session=_phien_rembg)  # RGBA, cùng kích thước đầu vào


def _lam_net(anh: Image.Image, amount: float) -> Image.Image:
    """Unsharp mask trên kênh màu, giữ nguyên kênh alpha."""
    mang = np.array(anh)  # RGBA uint8
    mau = np.ascontiguousarray(mang[:, :, :3])
    mo = cv2.GaussianBlur(mau, (0, 0), sigmaX=1.2)
    mang[:, :, :3] = cv2.addWeighted(mau, 1.0 + amount, mo, -amount, 0)
    return Image.fromarray(mang, "RGBA")


@router.post("/remove-bg")
async def xoa_phong_nen(file: UploadFile = File(...)):
    if not san_sang():
        raise HTTPException(503, "Mô hình đang được nạp, hãy thử lại sau ít giây.")
    anh = await _doc_anh(file)
    try:
        async with _gioi_han_dong_thoi:
            ket_qua = await run_in_threadpool(_tach_nen, anh)
    except Exception:
        log.exception("Lỗi xóa phông nền")
        raise HTTPException(500, "Xóa phông nền thất bại.")
    return _sang_png(ket_qua)


@router.post("/sharpen")
async def lam_net(file: UploadFile = File(...), amount: float = Query(1.0, ge=0, le=3)):
    anh = await _doc_anh(file)
    try:
        async with _gioi_han_dong_thoi:
            ket_qua = await run_in_threadpool(_lam_net, anh, amount)
    except Exception:
        log.exception("Lỗi làm nét")
        raise HTTPException(500, "Làm nét ảnh thất bại.")
    return _sang_png(ket_qua)