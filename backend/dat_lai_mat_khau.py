import getpass

from sqlalchemy import select

from app.db import PhienLamViec
from app.models import NguoiDung
from app.security import bam_mat_khau

email = input("Email tài khoản: ").strip().lower()
mat_khau = getpass.getpass("Mật khẩu mới (8-128 ký tự): ")
if not 8 <= len(mat_khau) <= 128:
    raise SystemExit("Mật khẩu phải từ 8 đến 128 ký tự.")
if mat_khau != getpass.getpass("Nhập lại mật khẩu: "):
    raise SystemExit("Mật khẩu nhập lại không khớp.")

with PhienLamViec() as db:
    nguoi_dung = db.scalar(select(NguoiDung).where(NguoiDung.email == email))
    if nguoi_dung is None:
        raise SystemExit("Không tìm thấy tài khoản với email này.")
    nguoi_dung.mat_khau = bam_mat_khau(mat_khau)
    db.commit()
print("Đã đổi mật khẩu cho", email)