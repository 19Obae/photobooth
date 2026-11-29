from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import cau_hinh
from app.routers import health


@asynccontextmanager
async def vong_doi(app: FastAPI):
    # Tạo thư mục lưu trữ; B2 sẽ nạp model Rembg 1 lần tại đây
    Path(cau_hinh.STORAGE_DIR).mkdir(parents=True, exist_ok=True)
    yield


app = FastAPI(title="Photo Booth API", lifespan=vong_doi)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in cau_hinh.CORS_ORIGINS.split(",")],
    allow_methods=["GET", "POST", "PUT", "DELETE"],
    allow_headers=["*"],
)

app.include_router(health.router)


# Lỗi thống nhất dạng {"detail": "..."} bằng tiếng Việt
@app.exception_handler(RequestValidationError)
async def loi_du_lieu(_: Request, __: RequestValidationError):
    return JSONResponse(status_code=400, content={"detail": "Dữ liệu gửi lên không hợp lệ."})


@app.exception_handler(Exception)
async def loi_he_thong(_: Request, __: Exception):
    return JSONResponse(status_code=500, content={"detail": "Lỗi hệ thống, vui lòng thử lại."})