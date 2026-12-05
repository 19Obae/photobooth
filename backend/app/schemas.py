from datetime import datetime
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, PlainSerializer, field_validator

EMAIL_REGEX = r"^[^@\s]+@[^@\s]+\.[^@\s]+$"
ThoiGianUTC = Annotated[datetime, PlainSerializer(lambda v: v.isoformat() + "Z", return_type=str)]


class DangKyIn(BaseModel):
    ho_ten: str = Field(min_length=1, max_length=100)
    email: str = Field(max_length=254, pattern=EMAIL_REGEX)
    mat_khau: str = Field(min_length=8, max_length=128)

    @field_validator("ho_ten", mode="before")
    @classmethod
    def _cat_ho_ten(cls, v):
        return v.strip() if isinstance(v, str) else v

    @field_validator("email", mode="before")
    @classmethod
    def _chuan_hoa_email(cls, v):
        return v.strip().lower() if isinstance(v, str) else v


class DangNhapIn(BaseModel):
    email: str = Field(max_length=254, pattern=EMAIL_REGEX)
    mat_khau: str = Field(min_length=1, max_length=128)

    @field_validator("email", mode="before")
    @classmethod
    def _chuan_hoa_email(cls, v):
        return v.strip().lower() if isinstance(v, str) else v


class NguoiDungOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    ma_nguoi_dung: str
    ho_ten: str
    email: str
    ma_vai_tro: str
    ngay_tao: ThoiGianUTC


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    nguoi_dung: NguoiDungOut


class AnhOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    ma_anh: str
    thoi_gian_chup: ThoiGianUTC
    ma_trang_thai: str
    dong_y_luu_rieng_tu: bool


class NguoiDungQuanTriOut(NguoiDungOut):
    bi_khoa: bool
    so_anh: int
    lan_dang_nhap_cuoi: ThoiGianUTC | None = None


class DanhSachTaiKhoanOut(BaseModel):
    tong: int
    muc: list[NguoiDungQuanTriOut]


class DoiKhoaIn(BaseModel):
    bi_khoa: bool


class MauCongKhaiOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    ma_mau: str
    ten_mau: str
    ma_loai_mau: str
    mua_hoac_su_kien: str | None = None
    tham_so: dict | None = None


class MauQuanTriOut(MauCongKhaiOut):
    da_duyet_dang: bool
    thoi_gian_them: ThoiGianUTC


class DuyetIn(BaseModel):
    da_duyet_dang: bool