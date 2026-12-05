import math

from PIL import Image, ImageDraw
from sqlalchemy import select

from app.db import PhienLamViec
from app.khoi_tao import khoi_tao_csdl
from app.models import MaLoaiMau, MauThuVien, ma_moi
from app.tien_ich_mau import luu_tep_mau

K = 4  # vẽ gấp 4 lần rồi thu nhỏ cho mịn cạnh
VANG, CAM, DO = (255, 214, 0, 255), (255, 150, 0, 255), (230, 40, 80, 255)


def _khung(w: int, h: int, mau_vien: tuple[int, int, int, int]) -> Image.Image:
    anh = Image.new("RGBA", (w * K, h * K), (0, 0, 0, 0))
    d = ImageDraw.Draw(anh)
    d.rounded_rectangle([0, 0, w * K - 1, h * K - 1], radius=40 * K, outline=mau_vien, width=22 * K)
    r = 20 * K
    for cx, cy in ((44, 44), (w - 44, 44), (44, h - 44), (w - 44, h - 44)):  # chấm trang trí ở 4 góc
        d.ellipse([cx * K - r, cy * K - r, cx * K + r, cy * K + r], fill=(255, 255, 255, 255), outline=mau_vien, width=4 * K)
    return anh.resize((w, h), Image.Resampling.LANCZOS)


def _sticker(ve) -> Image.Image:
    anh = Image.new("RGBA", (1024, 1024), (0, 0, 0, 0))
    ve(ImageDraw.Draw(anh))
    return anh.resize((256, 256), Image.Resampling.LANCZOS)


def _ve_sao(d):
    diem = [
        (512 + (460 if i % 2 == 0 else 190) * math.cos(-math.pi / 2 + i * math.pi / 5),
         540 + (460 if i % 2 == 0 else 190) * math.sin(-math.pi / 2 + i * math.pi / 5))
        for i in range(10)
    ]
    d.polygon(diem, fill=VANG)
    d.line(diem + [diem[0]], fill=CAM, width=24, joint="curve")


def _ve_tim(d):
    d.ellipse([112, 180, 532, 600], fill=DO)
    d.ellipse([492, 180, 912, 600], fill=DO)
    d.polygon([(130, 470), (894, 470), (512, 900)], fill=DO)


def _ve_mat_cuoi(d):
    d.ellipse([60, 60, 964, 964], fill=VANG, outline=CAM, width=24)
    d.ellipse([320, 330, 420, 480], fill=(60, 40, 20, 255))
    d.ellipse([604, 330, 704, 480], fill=(60, 40, 20, 255))
    d.arc([260, 330, 764, 800], 20, 160, fill=(60, 40, 20, 255), width=40)


def _ve_bong_bong(d):
    d.ellipse([100, 100, 924, 924], fill=(120, 200, 255, 150), outline=(60, 150, 230, 255), width=20)
    d.ellipse([260, 220, 420, 340], fill=(255, 255, 255, 200))


MAU_THU = [
    (MaLoaiMau.KHUNG_ANH, "Viền hồng (dải 3 khung)", lambda: _khung(768, 1716, (255, 105, 180, 255))),
    (MaLoaiMau.KHUNG_ANH, "Viền xanh (ảnh đơn)", lambda: _khung(768, 588, (0, 170, 255, 255))),
    (MaLoaiMau.KHUNG_ANH, "Viền vàng (dải 4 khung)", lambda: _khung(768, 2280, (255, 200, 0, 255))),
    (MaLoaiMau.STICKER, "Ngôi sao", lambda: _sticker(_ve_sao)),
    (MaLoaiMau.STICKER, "Trái tim", lambda: _sticker(_ve_tim)),
    (MaLoaiMau.STICKER, "Mặt cười", lambda: _sticker(_ve_mat_cuoi)),
    (MaLoaiMau.STICKER, "Bong bóng", lambda: _sticker(_ve_bong_bong)),
]


def main() -> None:
    khoi_tao_csdl()
    with PhienLamViec() as db:
        for loai, ten, tao_anh in MAU_THU:
            if db.scalar(select(MauThuVien.ma_mau).where(MauThuVien.ten_mau == ten, MauThuVien.ma_loai_mau == loai.value)):
                print("Bỏ qua (đã có):", ten)
                continue
            mau = MauThuVien(ma_mau=ma_moi(), ten_mau=ten, ma_loai_mau=loai.value, da_duyet_dang=True)
            mau.duong_dan_tai_nguyen = luu_tep_mau(mau.ma_mau, tao_anh())
            db.add(mau)
            db.commit()
            print("Đã thêm:", ten)


if __name__ == "__main__":
    main()