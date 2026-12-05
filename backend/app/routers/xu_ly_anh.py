import asyncio
import io
import logging
import threading
import time

import cv2
import numpy as np
from fastapi import APIRouter, File, HTTPException, Query, UploadFile
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import Response
from PIL import Image
from rembg import new_session, remove

from app.models import bay_gio
from app.nhat_ky import MaLoaiSuCo, ghi_su_co
from app.tien_ich_anh import doc_tep_anh

log = logging.getLogger(__name__)
router = APIRouter(prefix="/api", tags=["Xử lý ảnh"])

_phien_rembg = None  # nạp lúc khởi động, có thể nạp lại từ trang giám sát
_gioi_han_dong_thoi = asyncio.Semaphore(2)  # tối đa 2 ảnh xử lý cùng lúc
_khoa_nap = threading.Lock()
_khoa_so_lieu = threading.Lock()
_so_lieu: dict = {"dang_nap": False, "lan_nap_cuoi": None, "so_lan": 0, "so_loi": 0, "tong_ms": 0}


class DangNapMoHinh(RuntimeError):
    pass


def nap_mo_hinh() -> None:
    """Nạp hoặc nạp lại mô hình (chạy trong threadpool). Tạo phiên mới xong mới thay phiên cũ,
    nên nạp lại không làm gián đoạn người đang dùng; nạp lỗi thì phiên cũ được giữ nguyên."""
    global _phien_rembg
    if not _khoa_nap.acquire(blocking=False):
        raise DangNapMoHinh("Mô hình đang được nạp.")
    try:
        with _khoa_so_lieu:
            _so_lieu["dang_nap"] = True
        moi = new_session("u2net")
        _phien_rembg = moi
        with _khoa_so_lieu:
            _so_lieu["lan_nap_cuoi"] = bay_gio()
        log.info("Đã nạp mô hình Rembg.")
    finally:
        with _khoa_so_lieu:
            _so_lieu["dang_nap"] = False
        _khoa_nap.release()


def san_sang() -> bool:
    return _phien_rembg is not None


def thong_tin_may() -> dict:
    with _khoa_so_lieu:
        so_lan = _so_lieu["so_lan"]
        return {
            "san_sang": san_sang(),
            "dang_nap": _so_lieu["dang_nap"],
            "lan_nap_cuoi": _so_lieu["lan_nap_cuoi"],
            "so_lan_xu_ly": so_lan,
            "so_lan_loi": _so_lieu["so_loi"],
            "thoi_gian_trung_binh_ms": round(_so_lieu["tong_ms"] / so_lan) if so_lan else None,
        }


def _ghi_so_lieu(ms: int, loi: bool) -> None:
    with _khoa_so_lieu:
        if loi:
            _so_lieu["so_loi"] += 1
        else:
            _so_lieu["so_lan"] += 1
            _so_lieu["tong_ms"] += ms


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


async def _chay_xu_ly(ham, thong_bao_loi: str, *tham_so) -> Image.Image:
    """Chạy một tác vụ nặng, đo thời gian, ghi số liệu; lỗi thì ghi nhật ký sự cố"""
    async with _gioi_han_dong_thoi:
        bat_dau = time.perf_counter()  # chỉ tính thời gian xử lý, không tính thời gian chờ lượt
        try:
            ket_qua = await run_in_threadpool(ham, *tham_so)
        except Exception:
            ms = round((time.perf_counter() - bat_dau) * 1000)
            _ghi_so_lieu(ms, loi=True)
            log.exception(thong_bao_loi)
            await run_in_threadpool(ghi_su_co, MaLoaiSuCo.XU_LY_ANH, thong_bao_loi, thoi_gian_xu_ly_ms=ms)
            raise HTTPException(500, thong_bao_loi)
    _ghi_so_lieu(round((time.perf_counter() - bat_dau) * 1000), loi=False)
    return ket_qua


@router.post("/remove-bg")
async def xoa_phong_nen(file: UploadFile = File(...)):
    if not san_sang():
        raise HTTPException(503, "Mô hình đang được nạp, hãy thử lại sau ít giây.")
    anh = await _doc_anh(file)
    return _sang_png(await _chay_xu_ly(_tach_nen, "Xóa phông nền thất bại.", anh))


@router.post("/sharpen")
async def lam_net(file: UploadFile = File(...), amount: float = Query(1.0, ge=0, le=3)):
    anh = await _doc_anh(file)
    return _sang_png(await _chay_xu_ly(_lam_net, "Làm nét ảnh thất bại.", anh, amount))