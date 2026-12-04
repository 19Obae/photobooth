import sqlite3
from pathlib import Path

duong_dan = Path(__file__).parent / "storage" / "app.db"
print("Tệp CSDL:", duong_dan, "| tồn tại:", duong_dan.exists())

with sqlite3.connect(duong_dan) as c:
    cac_bang = [r[0] for r in c.execute("SELECT name FROM sqlite_master WHERE type='table' ORDER BY 1")]
    print(len(cac_bang), "bảng:", cac_bang)
    print("Người dùng:", list(c.execute("SELECT email, ma_vai_tro FROM NguoiDung")))