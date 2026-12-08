from contextlib import asynccontextmanager
import logging
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request
from fastapi.concurrency import run_in_threadpool
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import cau_hinh
from app.khoi_tao import khoi_tao_csdl
from app.nhat_ky import MaLoaiSuCo, ghi_su_co
from app.routers import (
    admin_giam_sat, admin_mau, admin_tai_khoan, auth, cau_hinh_cu_chi, mau_cong_khai, photos, xu_ly_anh,
)

log = logging.getLogger(__name__)

@asynccontextmanager
async def vong_doi(app: FastAPI):
    Path(cau_hinh.STORAGE_DIR).mkdir(parents=True, exist_ok=True)
    await run_in_threadpool(khoi_tao_csdl)
    try:
        await run_in_threadpool(xu_ly_anh.nap_mo_hinh)
    except Exception:
        # Backend vẫn chạy, máy xử lý ở trạng thái dừng; admin khởi động lại từ trang giám sát (UC10 A1)
        log.exception("Không nạp được mô hình xử lý ảnh khi khởi động")
        await run_in_threadpool(
            ghi_su_co, MaLoaiSuCo.MAY_XU_LY, "Không nạp được mô hình xử lý ảnh khi khởi động."
        )
    yield


app = FastAPI(
    title="Photo Booth API",
    lifespan=vong_doi,
    docs_url="/docs" if cau_hinh.BAT_DOCS else None,
    redoc_url="/redoc" if cau_hinh.BAT_DOCS else None,
    openapi_url="/openapi.json" if cau_hinh.BAT_DOCS else None,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in cau_hinh.CORS_ORIGINS.split(",")],
    allow_methods=["GET", "POST", "PUT", "DELETE"],
    allow_headers=["*"],
)

app.include_router(xu_ly_anh.router)
app.include_router(auth.router)
app.include_router(photos.router)
app.include_router(admin_tai_khoan.router)
app.include_router(mau_cong_khai.router)
app.include_router(admin_mau.router)
app.include_router(cau_hinh_cu_chi.router)
app.include_router(admin_giam_sat.router)


_NHAN_TRUONG = {
    "file": "thiếu tệp ảnh",
    "amount": "mức làm nét phải từ 0 đến 3",
    "email": "email không hợp lệ",
    "mat_khau": "mật khẩu phải từ 8 đến 128 ký tự",
    "ho_ten": "họ tên phải từ 1 đến 100 ký tự",
    "anh_chinh_sua": "thiếu ảnh chỉnh sửa",
    "anh_goc": "thiếu ảnh gốc",
    "con_tro": "vị trí lịch sử không hợp lệ",
    "q": "từ khóa tìm kiếm tối đa 100 ký tự",
    "bi_khoa": "thiếu trạng thái khóa",
    "loai": "loại mẫu không hợp lệ",
    "ten_mau": "tên mẫu phải từ 1 đến 100 ký tự",
    "mua_hoac_su_kien": "mùa hoặc sự kiện tối đa 100 ký tự",
    "tep": "tệp ảnh không hợp lệ",
    "trang_thai": "trạng thái lọc không hợp lệ",
    "kich_thuoc": "kích thước ảnh không hợp lệ",
    "da_duyet_dang": "thiếu trạng thái duyệt",
    "do_nhay_chum_ngon": "độ nhạy chụm ngón phải từ 0,2 đến 0,6",
    "thoi_gian_dem_nguoc_giay": "thời gian đếm ngược phải là số nguyên từ 3 đến 30 giây",
    "kieu_cu_chi_chup": "kiểu cử chỉ chụp chỉ hỗ trợ V_SIGN",
    "thoi_gian_giu_on_dinh_ms": "thời gian giữ ổn định phải là số nguyên từ 200 đến 2000 ms",
    "khoang_nghi_giua_hai_lan_chup_ms": "khoảng nghỉ phải là số nguyên từ 1000 đến 10000 ms",
    "nguong_nhan_biet_cu_chi": "ngưỡng nhận biết phải từ 0,5 đến 0,95",
    "loai_su_co": "loại sự cố không hợp lệ",
}


@app.exception_handler(RequestValidationError)
async def loi_du_lieu(_: Request, loi: RequestValidationError):
    cac_y: list[str] = []
    for e in loi.errors():
        ten = str(e["loc"][-1]) if e.get("loc") else ""
        if e.get("type") == "missing":
            y = f"thiếu trường '{ten}'"
        else:
            y = _NHAN_TRUONG.get(ten, "dữ liệu không hợp lệ")
        if y not in cac_y:
            cac_y.append(y)
    return JSONResponse(
        status_code=422,
        content={"detail": "Yêu cầu không hợp lệ: " + "; ".join(cac_y) + "."},
    )


@app.exception_handler(Exception)
async def loi_he_thong(request: Request, loi: Exception):
    log.exception("Lỗi hệ thống khi xử lý yêu cầu", exc_info=loi)
    await run_in_threadpool(
        ghi_su_co, MaLoaiSuCo.HE_THONG, f"Lỗi hệ thống ở {request.method} {request.url.path}."
    )
    return JSONResponse(status_code=500, content={"detail": "Lỗi hệ thống, vui lòng thử lại."})


@app.get("/health")
def health():
    if not xu_ly_anh.san_sang():
        raise HTTPException(503, "Mô hình xử lý ảnh đang được nạp.")
    return {"status": "ok"}