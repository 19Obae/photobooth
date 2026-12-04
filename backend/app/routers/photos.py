# ===== backend/app/routers/photos.py (FILE MỚI) =====
import json
import logging
from pathlib import Path
from typing import Literal

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, Response, UploadFile
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import FileResponse
from PIL import Image
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.config import cau_hinh
from app.db import get_db
from app.models import Anh, BuocChinhSua, LichSuChinhSua, MaLoaiThaoTac, MaTrangThaiAnh, NguoiDung, ma_moi
from app.schemas import AnhOut
from app.security import lay_nguoi_dung_hien_tai
from app.tien_ich_anh import doc_tep_anh

log = logging.getLogger(__name__)
router = APIRouter(prefix="/api/photos", tags=["Thư viện ảnh"])

SO_ANH_TOI_DA = 200
SO_BUOC_TOI_DA = 200
KICH_THUOC_BUOC_TOI_DA = 2_000_000  # ký tự JSON
CANH_ANH_NHO = 480

# Loại bước phía frontend -> mã loại thao tác trong CSDL
LOAI_THAO_TAC = {
    "MAU": MaLoaiThaoTac.CHINH_MAU.value,
    "CAT": MaLoaiThaoTac.CAT_ANH.value,
    "XOAY": MaLoaiThaoTac.XOAY_ANH.value,
    "VE": MaLoaiThaoTac.VE_NET.value,
    "STICKER": MaLoaiThaoTac.DAN_STICKER.value,
    "VUNG": MaLoaiThaoTac.CAT_VUNG_KHEP_KIN.value,
    "XOA_NEN": MaLoaiThaoTac.XOA_PHONG_NEN.value,
    "LAM_NET": MaLoaiThaoTac.LAM_NET_ANH.value,
}
_DA_LUU = MaTrangThaiAnh.DA_LUU.value


def _goc_luu_tru() -> Path:
    return Path(cau_hinh.STORAGE_DIR).resolve()


def _duong_dan_an_toan(tuong_doi: str) -> Path:
    goc = _goc_luu_tru()
    duong_dan = (goc / tuong_doi).resolve()
    if not duong_dan.is_relative_to(goc):  # chặn path traversal
        raise HTTPException(404, "Không tìm thấy ảnh.")
    return duong_dan


def _doc_danh_sach_buoc(chuoi: str) -> list[dict]:
    if len(chuoi) > KICH_THUOC_BUOC_TOI_DA:
        raise HTTPException(413, "Lịch sử chỉnh sửa quá lớn.")
    try:
        ds = json.loads(chuoi)
    except json.JSONDecodeError:
        raise HTTPException(400, "Lịch sử chỉnh sửa không hợp lệ.")
    if not isinstance(ds, list) or len(ds) > SO_BUOC_TOI_DA:
        raise HTTPException(400, "Lịch sử chỉnh sửa không hợp lệ.")
    for b in ds:
        if not isinstance(b, dict) or b.get("loai") not in LOAI_THAO_TAC:
            raise HTTPException(400, "Lịch sử chỉnh sửa có bước không hợp lệ.")
    return ds


def _sang_rgba(anh: Image.Image) -> Image.Image:
    try:
        return anh.convert("RGBA")
    except (OSError, ValueError):
        raise HTTPException(400, "Ảnh bị hỏng hoặc không đọc được.")


def _dem_anh(db: Session, ma_nguoi_dung: str) -> int:
    return db.scalar(
        select(func.count()).select_from(Anh).where(Anh.ma_nguoi_dung == ma_nguoi_dung, Anh.ma_trang_thai == _DA_LUU)
    ) or 0


def _luu_dong_bo(db: Session, nguoi_dung: NguoiDung, anh_cs_in, anh_goc_in, danh_sach_buoc: list[dict], con_tro: int) -> Anh:
    """Chạy trong threadpool: giải mã lại ảnh thành PNG sạch (bỏ metadata), ghi tệp và CSDL."""
    cs = _sang_rgba(anh_cs_in)
    goc = _sang_rgba(anh_goc_in)
    ma_anh = ma_moi()
    thu_muc = nguoi_dung.ma_nguoi_dung
    tuong_doi = {
        "goc": f"{thu_muc}/{ma_anh}_goc.png",
        "cs": f"{thu_muc}/{ma_anh}_chinh_sua.png",
        "nho": f"{thu_muc}/{ma_anh}_nho.png",
    }
    da_ghi: list[Path] = []
    try:
        (_goc_luu_tru() / thu_muc).mkdir(parents=True, exist_ok=True)
        nho = cs.copy()
        nho.thumbnail((CANH_ANH_NHO, CANH_ANH_NHO), Image.Resampling.LANCZOS)
        for khoa, anh in (("goc", goc), ("cs", cs), ("nho", nho)):
            duong_dan = _duong_dan_an_toan(tuong_doi[khoa])
            anh.save(duong_dan, "PNG")
            da_ghi.append(duong_dan)
        ban_ghi = Anh(
            ma_anh=ma_anh,
            ma_nguoi_dung=nguoi_dung.ma_nguoi_dung,
            duong_dan_anh_goc=tuong_doi["goc"],
            duong_dan_anh_chinh_sua=tuong_doi["cs"],
            ma_trang_thai=_DA_LUU,
            dong_y_luu_rieng_tu=True,
            lich_su=LichSuChinhSua(
                vi_tri_hien_tai=con_tro,
                buoc=[
                    BuocChinhSua(
                        so_thu_tu=i,
                        ma_loai_thao_tac=LOAI_THAO_TAC[b["loai"]],
                        tham_so_thay_doi={k: v for k, v in b.items() if k != "loai"},
                    )
                    for i, b in enumerate(danh_sach_buoc)
                ],
            ),
        )
        db.add(ban_ghi)
        db.commit()
        return ban_ghi
    except Exception:
        db.rollback()
        for duong_dan in da_ghi:
            duong_dan.unlink(missing_ok=True)
        log.exception("Lưu ảnh thất bại")
        raise


def _lay_anh_cua_toi(db: Session, nguoi_dung: NguoiDung, ma_anh: str) -> Anh:
    anh = db.get(Anh, ma_anh)
    # Không phải chủ sở hữu cũng trả 404 để không lộ ảnh có tồn tại
    if anh is None or anh.ma_nguoi_dung != nguoi_dung.ma_nguoi_dung or anh.ma_trang_thai != _DA_LUU:
        raise HTTPException(404, "Không tìm thấy ảnh.")
    return anh


def _duong_dan_nho(anh: Anh) -> str:
    return anh.duong_dan_anh_chinh_sua.replace("_chinh_sua.png", "_nho.png")


@router.post("", response_model=AnhOut, status_code=201)
async def luu_anh(
    anh_chinh_sua: UploadFile = File(...),
    anh_goc: UploadFile = File(...),
    dong_y: bool = Form(False),
    buoc: str = Form("[]"),
    con_tro: int = Form(0, ge=0),
    db: Session = Depends(get_db),
    nguoi_dung: NguoiDung = Depends(lay_nguoi_dung_hien_tai),
):
    if not dong_y:
        raise HTTPException(400, "Cần đồng ý lưu ảnh vào tài khoản trước khi lưu.")
    danh_sach_buoc = _doc_danh_sach_buoc(buoc)
    if await run_in_threadpool(_dem_anh, db, nguoi_dung.ma_nguoi_dung) >= SO_ANH_TOI_DA:
        raise HTTPException(409, f"Thư viện đã đủ {SO_ANH_TOI_DA} ảnh, hãy xóa bớt trước khi lưu thêm.")
    anh_cs = await doc_tep_anh(anh_chinh_sua)
    anh_g = await doc_tep_anh(anh_goc)
    return await run_in_threadpool(
        _luu_dong_bo, db, nguoi_dung, anh_cs, anh_g, danh_sach_buoc, min(con_tro, len(danh_sach_buoc))
    )


@router.get("", response_model=list[AnhOut])
def danh_sach_anh(
    limit: int = Query(100, ge=1, le=200),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
    nguoi_dung: NguoiDung = Depends(lay_nguoi_dung_hien_tai),
):
    truy_van = (
        select(Anh)
        .where(Anh.ma_nguoi_dung == nguoi_dung.ma_nguoi_dung, Anh.ma_trang_thai == _DA_LUU)
        .order_by(Anh.thoi_gian_chup.desc())
        .limit(limit)
        .offset(offset)
    )
    return db.scalars(truy_van).all()


@router.get("/{ma_anh}/file")
def lay_tep_anh(
    ma_anh: str,
    loai: Literal["chinh_sua", "goc", "nho"] = Query("chinh_sua"),
    db: Session = Depends(get_db),
    nguoi_dung: NguoiDung = Depends(lay_nguoi_dung_hien_tai),
):
    anh = _lay_anh_cua_toi(db, nguoi_dung, ma_anh)
    tuong_doi = {
        "chinh_sua": anh.duong_dan_anh_chinh_sua,
        "goc": anh.duong_dan_anh_goc,
        "nho": _duong_dan_nho(anh),
    }[loai]
    duong_dan = _duong_dan_an_toan(tuong_doi)
    if not duong_dan.is_file():
        raise HTTPException(404, "Tệp ảnh không còn tồn tại.")
    return FileResponse(duong_dan, media_type="image/png", headers={"Cache-Control": "private, max-age=3600"})


@router.delete("/{ma_anh}", status_code=204)
def xoa_anh(
    ma_anh: str,
    db: Session = Depends(get_db),
    nguoi_dung: NguoiDung = Depends(lay_nguoi_dung_hien_tai),
):
    anh = _lay_anh_cua_toi(db, nguoi_dung, ma_anh)
    cac_tep = [anh.duong_dan_anh_goc, anh.duong_dan_anh_chinh_sua, _duong_dan_nho(anh)]
    anh.ma_trang_thai = MaTrangThaiAnh.DA_XOA.value
    db.commit()
    for tuong_doi in cac_tep:
        try:
            _duong_dan_an_toan(tuong_doi).unlink(missing_ok=True)
        except OSError:
            log.warning("Không xóa được tệp %s", tuong_doi)
    return Response(status_code=204)