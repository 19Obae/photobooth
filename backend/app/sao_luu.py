import logging
import os
import re
import sqlite3
import tempfile
import threading
import zipfile
from datetime import datetime, timezone
from pathlib import Path

from fastapi import HTTPException
from sqlalchemy.engine import make_url

from app.config import cau_hinh
from app.tien_ich_anh import goc_luu_tru

log = logging.getLogger(__name__)
THU_MUC = "backups"
SO_BAN_GIU = 5
_TEN_HOP_LE = re.compile(r"^photobooth-\d{8}-\d{6}\.zip$")
_khoa = threading.Lock()


class DangSaoLuu(RuntimeError):
    pass


class KhongHoTro(RuntimeError):
    pass


def thu_muc_sao_luu() -> Path:
    thu_muc = goc_luu_tru() / THU_MUC
    thu_muc.mkdir(parents=True, exist_ok=True)
    return thu_muc


def _duong_dan_csdl() -> Path:
    url = make_url(cau_hinh.DATABASE_URL)
    if url.get_backend_name() != "sqlite" or not url.database:
        raise KhongHoTro("sao lưu tự động chỉ hỗ trợ cơ sở dữ liệu SQLite")
    return Path(url.database).resolve()


def kich_thuoc_csdl_mb() -> float:
    try:
        return round(_duong_dan_csdl().stat().st_size / 1024 / 1024, 2)
    except (KhongHoTro, OSError):
        return 0.0


def mo_ta(duong_dan: Path) -> dict:
    st = duong_dan.stat()
    return {
        "ten": duong_dan.name,
        "kich_thuoc_mb": round(st.st_size / 1024 / 1024, 2),
        "thoi_gian": datetime.fromtimestamp(st.st_mtime, timezone.utc).replace(tzinfo=None),
    }


def liet_ke() -> list[dict]:
    thu_muc = thu_muc_sao_luu()
    cac_tep = sorted((p for p in thu_muc.glob("photobooth-*.zip") if _TEN_HOP_LE.match(p.name)), reverse=True)
    return [mo_ta(p) for p in cac_tep]


def duong_dan_ban(ten: str) -> Path:
    if not _TEN_HOP_LE.match(ten):  # chặn path traversal: chỉ nhận đúng mẫu tên do hệ thống tạo
        raise HTTPException(404, "Không tìm thấy bản sao lưu.")
    duong_dan = thu_muc_sao_luu() / ten
    if not duong_dan.is_file():
        raise HTTPException(404, "Không tìm thấy bản sao lưu.")
    return duong_dan


def _them_tep_luu_tru(z: zipfile.ZipFile, duong_dan_csdl: Path) -> None:
    goc = goc_luu_tru()
    for p in goc.rglob("*"):
        if not p.is_file():
            continue
        rel = p.relative_to(goc)
        if rel.parts[0] == THU_MUC or p.suffix == ".tmp":
            continue
        if p.parent == duong_dan_csdl.parent and p.name.startswith(duong_dan_csdl.name):
            continue  # CSDL đang chạy (và tệp -wal, -journal): dùng bản chụp riêng bên dưới
        z.write(p, f"storage/{rel.as_posix()}")


def _don_ban_cu(thu_muc: Path) -> None:
    cac_tep = sorted((p for p in thu_muc.glob("photobooth-*.zip") if _TEN_HOP_LE.match(p.name)), reverse=True)
    for p in cac_tep[SO_BAN_GIU:]:
        try:
            p.unlink()
        except OSError:
            log.warning("Không xóa được bản sao lưu cũ %s", p.name)


def tao_ban_sao_luu() -> Path:
    """Zip gồm app.db (bản chụp nhất quán) và storage/ (ảnh, mẫu). Chạy trong threadpool."""
    if not _khoa.acquire(blocking=False):
        raise DangSaoLuu("Đang có một lần sao lưu khác chạy, hãy đợi nó xong.")
    tam: Path | None = None
    try:
        duong_dan_csdl = _duong_dan_csdl()
        thu_muc = thu_muc_sao_luu()
        dich = thu_muc / f"photobooth-{datetime.now(timezone.utc):%Y%m%d-%H%M%S}.zip"
        tam = dich.with_suffix(".tmp")  # ghi tạm rồi đổi tên: không để lại zip hỏng nếu lỗi giữa chừng
        with tempfile.TemporaryDirectory() as tmp:
            ban_csdl = Path(tmp) / "app.db"
            nguon = sqlite3.connect(duong_dan_csdl)
            dich_db = sqlite3.connect(ban_csdl)
            try:
                nguon.backup(dich_db)  # nhất quán dù CSDL đang được dùng
            finally:
                dich_db.close()
                nguon.close()
            with zipfile.ZipFile(tam, "w", zipfile.ZIP_DEFLATED) as z:
                z.write(ban_csdl, "app.db")
                _them_tep_luu_tru(z, duong_dan_csdl)
        os.replace(tam, dich)
        _don_ban_cu(thu_muc)
        return dich
    except Exception:
        if tam is not None:
            tam.unlink(missing_ok=True)
        raise
    finally:
        _khoa.release()