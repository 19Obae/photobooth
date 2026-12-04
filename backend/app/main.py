from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request
from fastapi.concurrency import run_in_threadpool
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import cau_hinh
from app.routers import xu_ly_anh


@asynccontextmanager
async def vong_doi(app: FastAPI):
    # Tạo thư mục lưu trữ trước khi nạp model Rembg 1 lần.
    Path(cau_hinh.STORAGE_DIR).mkdir(parents=True, exist_ok=True)
    await run_in_threadpool(xu_ly_anh.nap_mo_hinh)
    yield


app = FastAPI(title="Photo Booth API", lifespan=vong_doi)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in cau_hinh.CORS_ORIGINS.split(",")],
    allow_methods=["GET", "POST", "PUT", "DELETE"],
    allow_headers=["*"],
)

app.include_router(xu_ly_anh.router)


# Lỗi thống nhất dạng {"detail": "..."} bằng tiếng Việt
@app.exception_handler(RequestValidationError)
async def loi_du_lieu(_: Request, __: RequestValidationError):
    return JSONResponse(
        status_code=422,
        content={
            "detail": "Yêu cầu không hợp lệ: thiếu tệp ảnh hoặc mức làm nét ngoài khoảng 0–3."
        },
    )


@app.exception_handler(Exception)
async def loi_he_thong(_: Request, __: Exception):
    return JSONResponse(status_code=500, content={"detail": "Lỗi hệ thống, vui lòng thử lại."})


@app.get("/health")
def health():
    if not xu_ly_anh.san_sang():
        raise HTTPException(503, "Mô hình xử lý ảnh đang được nạp.")
    return {"status": "ok"}