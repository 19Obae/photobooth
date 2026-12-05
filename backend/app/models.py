import uuid
from datetime import datetime, timezone
from enum import StrEnum
from typing import Optional

from sqlalchemy import JSON, Boolean, DateTime, Float, ForeignKey, Integer, String, UniqueConstraint
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


def ma_moi() -> str:
    return uuid.uuid4().hex


def bay_gio() -> datetime:
    """UTC không kèm múi giờ (SQLite không lưu tzinfo); API tự thêm 'Z' khi trả về."""
    return datetime.now(timezone.utc).replace(tzinfo=None)


class MaVaiTro(StrEnum):
    KHACH_HANG = "KHACH_HANG"
    ADMIN = "ADMIN"


class MaTrangThaiAnh(StrEnum):
    TAM_THOI = "TAM_THOI"
    DA_LUU = "DA_LUU"
    DA_XOA = "DA_XOA"


class MaLoaiThaoTac(StrEnum):
    CHINH_MAU = "CHINH_MAU"
    CAT_ANH = "CAT_ANH"
    XOAY_ANH = "XOAY_ANH"
    VE_NET = "VE_NET"
    DAN_STICKER = "DAN_STICKER"
    CAT_VUNG_KHEP_KIN = "CAT_VUNG_KHEP_KIN"
    XOA_PHONG_NEN = "XOA_PHONG_NEN"
    LAM_NET_ANH = "LAM_NET_ANH"
    PHONG_TO_THU_NHO = "PHONG_TO_THU_NHO"


class MaLoaiMau(StrEnum):
    KHUNG_ANH = "KHUNG_ANH"
    STICKER = "STICKER"
    BO_LOC_MAU = "BO_LOC_MAU"


class Base(DeclarativeBase):
    pass


# ---- Bảng danh mục (khóa chính là chính giá trị, khỏi tra mã) ----
class VaiTro(Base):
    __tablename__ = "VaiTro"
    ten: Mapped[str] = mapped_column(String(40), primary_key=True)


class TrangThaiAnh(Base):
    __tablename__ = "TrangThaiAnh"
    ten: Mapped[str] = mapped_column(String(40), primary_key=True)


class LoaiThaoTac(Base):
    __tablename__ = "LoaiThaoTac"
    ten: Mapped[str] = mapped_column(String(40), primary_key=True)


class LoaiMau(Base):
    __tablename__ = "LoaiMau"
    ten: Mapped[str] = mapped_column(String(40), primary_key=True)


# ---- Tài khoản ----
class NguoiDung(Base):
    __tablename__ = "NguoiDung"
    ma_nguoi_dung: Mapped[str] = mapped_column(String(32), primary_key=True, default=ma_moi)
    ho_ten: Mapped[str] = mapped_column(String(100))
    email: Mapped[str] = mapped_column(String(254), unique=True, index=True)
    mat_khau: Mapped[str] = mapped_column(String(255))  # băm argon2, không lưu mật khẩu thô
    ma_vai_tro: Mapped[str] = mapped_column(ForeignKey("VaiTro.ten"), default=MaVaiTro.KHACH_HANG.value)
    ngay_tao: Mapped[datetime] = mapped_column(DateTime, default=bay_gio)
    bi_khoa: Mapped[bool] = mapped_column(Boolean, default=False)  # UC07: khóa tài khoản


class LichSuDangNhap(Base):
    __tablename__ = "LichSuDangNhap"
    ma_lich_su: Mapped[str] = mapped_column(String(32), primary_key=True, default=ma_moi)
    ma_nguoi_dung: Mapped[str] = mapped_column(ForeignKey("NguoiDung.ma_nguoi_dung", ondelete="CASCADE"), index=True)
    thoi_gian_dang_nhap: Mapped[datetime] = mapped_column(DateTime, default=bay_gio)
    thiet_bi_trinh_duyet: Mapped[str] = mapped_column(String(255), default="")
    trang_thai_thanh_cong: Mapped[bool] = mapped_column(Boolean)


# ---- Thư viện mẫu ----
class MauThuVien(Base):
    __tablename__ = "MauThuVien"
    ma_mau: Mapped[str] = mapped_column(String(32), primary_key=True, default=ma_moi)
    ten_mau: Mapped[str] = mapped_column(String(100))
    ma_loai_mau: Mapped[str] = mapped_column(ForeignKey("LoaiMau.ten"))
    duong_dan_tai_nguyen: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)  # bộ lọc màu không có tệp
    tham_so: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)  # thông số bộ lọc: sang, tuongPhan, baoHoa, boLoc
    mua_hoac_su_kien: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    thoi_gian_them: Mapped[datetime] = mapped_column(DateTime, default=bay_gio)
    da_duyet_dang: Mapped[bool] = mapped_column(Boolean, default=False)
    ma_nguoi_them: Mapped[Optional[str]] = mapped_column(
        ForeignKey("NguoiDung.ma_nguoi_dung", ondelete="SET NULL"), nullable=True
    )


# ---- Ảnh và chỉnh sửa ----
class Anh(Base):
    __tablename__ = "Anh"
    ma_anh: Mapped[str] = mapped_column(String(32), primary_key=True, default=ma_moi)
    ma_nguoi_dung: Mapped[str] = mapped_column(ForeignKey("NguoiDung.ma_nguoi_dung", ondelete="CASCADE"), index=True)
    duong_dan_anh_goc: Mapped[str] = mapped_column(String(500))  # tương đối so với STORAGE_DIR
    duong_dan_anh_chinh_sua: Mapped[str] = mapped_column(String(500))
    thoi_gian_chup: Mapped[datetime] = mapped_column(DateTime, default=bay_gio)
    ma_trang_thai: Mapped[str] = mapped_column(ForeignKey("TrangThaiAnh.ten"), default=MaTrangThaiAnh.TAM_THOI.value)
    dong_y_luu_rieng_tu: Mapped[bool] = mapped_column(Boolean, default=False)
    lich_su: Mapped[Optional["LichSuChinhSua"]] = relationship(
        back_populates="anh", cascade="all, delete-orphan", uselist=False
    )


class DaiAnhPhotoStrip(Base):
    """Là một loại ảnh (quan hệ 1-1 với Anh). F6 chưa điền dữ liệu."""

    __tablename__ = "DaiAnhPhotoStrip"
    ma_dai_anh: Mapped[str] = mapped_column(String(32), primary_key=True, default=ma_moi)
    ma_anh: Mapped[str] = mapped_column(ForeignKey("Anh.ma_anh", ondelete="CASCADE"), unique=True)
    so_khung_hinh: Mapped[int] = mapped_column(Integer)
    ma_mau_khung: Mapped[Optional[str]] = mapped_column(
        ForeignKey("MauThuVien.ma_mau", ondelete="SET NULL"), nullable=True
    )


class KhungAnhDon(Base):
    __tablename__ = "KhungAnhDon"
    ma_khung_don: Mapped[str] = mapped_column(String(32), primary_key=True, default=ma_moi)
    ma_dai_anh: Mapped[str] = mapped_column(ForeignKey("DaiAnhPhotoStrip.ma_dai_anh", ondelete="CASCADE"), index=True)
    thu_tu_khung: Mapped[int] = mapped_column(Integer)
    duong_dan_anh_khung: Mapped[str] = mapped_column(String(500))
    thoi_gian_chup: Mapped[datetime] = mapped_column(DateTime, default=bay_gio)


class LichSuChinhSua(Base):
    __tablename__ = "LichSuChinhSua"
    ma_lich_su: Mapped[str] = mapped_column(String(32), primary_key=True, default=ma_moi)
    ma_anh: Mapped[str] = mapped_column(ForeignKey("Anh.ma_anh", ondelete="CASCADE"), unique=True)
    vi_tri_hien_tai: Mapped[int] = mapped_column(Integer, default=0)
    anh: Mapped["Anh"] = relationship(back_populates="lich_su")
    buoc: Mapped[list["BuocChinhSua"]] = relationship(
        back_populates="lich_su", cascade="all, delete-orphan", order_by="BuocChinhSua.so_thu_tu"
    )


class BuocChinhSua(Base):
    __tablename__ = "BuocChinhSua"
    __table_args__ = (UniqueConstraint("ma_lich_su", "so_thu_tu"),)
    ma_buoc: Mapped[str] = mapped_column(String(32), primary_key=True, default=ma_moi)
    ma_lich_su: Mapped[str] = mapped_column(ForeignKey("LichSuChinhSua.ma_lich_su", ondelete="CASCADE"), index=True)
    so_thu_tu: Mapped[int] = mapped_column(Integer)
    ma_loai_thao_tac: Mapped[str] = mapped_column(ForeignKey("LoaiThaoTac.ten"))
    tham_so_thay_doi: Mapped[dict] = mapped_column(JSON)  # nét vẽ, vùng cắt... lưu thẳng JSON, không bảng phụ
    thoi_gian_thuc_hien: Mapped[datetime] = mapped_column(DateTime, default=bay_gio)
    lich_su: Mapped["LichSuChinhSua"] = relationship(back_populates="buoc")


# ---- Cấu hình và nhật ký (B5 sẽ dùng) ----
class CauHinhCuChi(Base):
    __tablename__ = "CauHinhCuChi"
    ma_cau_hinh: Mapped[str] = mapped_column(String(32), primary_key=True, default=ma_moi)
    do_nhay_chum_ngon: Mapped[float] = mapped_column(Float)
    thoi_gian_dem_nguoc_giay: Mapped[int] = mapped_column(Integer)
    kieu_cu_chi_chup: Mapped[str] = mapped_column(String(40))
    thoi_gian_giu_on_dinh_ms: Mapped[int] = mapped_column(Integer)
    khoang_nghi_giua_hai_lan_chup_ms: Mapped[int] = mapped_column(Integer)
    nguong_nhan_biet_cu_chi: Mapped[float] = mapped_column(Float)


class NhatKySuCo(Base):
    __tablename__ = "NhatKySuCo"
    ma_nhat_ky: Mapped[str] = mapped_column(String(32), primary_key=True, default=ma_moi)
    thoi_gian_phat_sinh: Mapped[datetime] = mapped_column(DateTime, default=bay_gio)
    thong_bao_loi_tieng_viet: Mapped[str] = mapped_column(String(500))
    thoi_gian_xu_ly_anh_ms: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    loai_su_co: Mapped[str] = mapped_column(String(50))
    ma_nguoi_dung: Mapped[Optional[str]] = mapped_column(
        ForeignKey("NguoiDung.ma_nguoi_dung", ondelete="SET NULL"), nullable=True
    )