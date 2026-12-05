from datetime import datetime
from typing import Annotated, Literal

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


class CauHinhCuChiOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    do_nhay_chum_ngon: float
    thoi_gian_dem_nguoc_giay: int
    kieu_cu_chi_chup: str
    thoi_gian_giu_on_dinh_ms: int
    khoang_nghi_giua_hai_lan_chup_ms: int
    nguong_nhan_biet_cu_chi: float


class CauHinhCuChiIn(BaseModel):
    # Khoảng giá trị phải khớp CAC_TRUONG_CAU_HINH ở frontend/src/gesture/cauHinhCuChi.ts
    do_nhay_chum_ngon: float = Field(ge=0.2, le=0.6)
    thoi_gian_dem_nguoc_giay: int = Field(ge=3, le=30)
    kieu_cu_chi_chup: Literal["V_SIGN"]
    thoi_gian_giu_on_dinh_ms: int = Field(ge=200, le=2000)
    khoang_nghi_giua_hai_lan_chup_ms: int = Field(ge=1000, le=10000)
    nguong_nhan_biet_cu_chi: float = Field(ge=0.5, le=0.95)


class MayXuLyOut(BaseModel):
    san_sang: bool
    dang_nap: bool
    lan_nap_cuoi: ThoiGianUTC | None = None
    so_lan_xu_ly: int  # số lần xử lý thành công từ lúc backend khởi động
    so_lan_loi: int
    thoi_gian_trung_binh_ms: int | None = None


class TrangThaiHeThongOut(BaseModel):
    may_xu_ly: MayXuLyOut
    thoi_gian_chay_giay: int
    so_tai_khoan: int
    so_anh_da_luu: int
    dung_luong_luu_tru_mb: float
    kich_thuoc_csdl_mb: float
    so_su_co_24h: int
    sao_luu_gan_nhat: ThoiGianUTC | None = None


class BanSaoLuuOut(BaseModel):
    ten: str
    kich_thuoc_mb: float
    thoi_gian: ThoiGianUTC


class NhatKySuCoOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    ma_nhat_ky: str
    thoi_gian_phat_sinh: ThoiGianUTC
    loai_su_co: str
    thong_bao_loi_tieng_viet: str
    thoi_gian_xu_ly_anh_ms: int | None = None
    ma_nguoi_dung: str | None = None


class DanhSachSuCoOut(BaseModel):
    tong: int
    muc: list[NhatKySuCoOut]