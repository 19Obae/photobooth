# ===== backend/app/routers/xu_ly_anh.py (FILE MỚI; tạo __init__.py nếu thư mục routers chưa có) =====
import asyncio
import io
import logging

import cv2
import numpy as np
from fastapi import APIRouter, File, HTTPException, Query, UploadFile
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import Response
from PIL import Image
from rembg import new_session, remove

from app.tien_ich_anh import doc_tep_anh

log = logging.getLogger(__name__)
router = APIRouter(prefix="/api", tags=["Xử lý ảnh"])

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
    anh = await doc_tep_anh(tep)
    try:
        return anh.convert("RGBA")
    except (OSError, ValueError):
        raise HTTPException(400, "Ảnh bị hỏng hoặc không đọc được.")


def _sang_png(anh: Image.Image) -> Response:
    bo_dem = io.BytesIO()
    anh.save(bo_dem, format="PNG")
    return Response(content=bo_dem.getvalue(), media_type="image/png")

def _tach_nen(anh: Image.Image) -> Image.Image:
    ket_qua = remove(anh, session=_phien_rembg)
    if not isinstance(ket_qua, Image.Image):  # rembg trả đúng kiểu đầu vào (PIL), kiểm tra để thu hẹp kiểu
        raise TypeError("Rembg trả về kiểu dữ liệu không mong đợi.")
    return ket_qua.convert("RGBA")  # luôn RGBA, cùng kích thước đầu vào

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