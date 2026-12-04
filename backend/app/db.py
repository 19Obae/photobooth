# ===== backend/app/db.py (FILE MỚI) =====
from collections.abc import Iterator

from sqlalchemy import create_engine, event
from sqlalchemy.orm import Session, sessionmaker

from app.config import cau_hinh

la_sqlite = cau_hinh.DATABASE_URL.startswith("sqlite")

engine = create_engine(
    cau_hinh.DATABASE_URL,
    connect_args={"check_same_thread": False} if la_sqlite else {},
    pool_pre_ping=True,
)

if la_sqlite:

    @event.listens_for(engine, "connect")
    def _bat_khoa_ngoai(dbapi_conn, _):
        # SQLite mặc định KHÔNG kiểm tra khóa ngoại
        cur = dbapi_conn.cursor()
        cur.execute("PRAGMA foreign_keys=ON")
        cur.close()


PhienLamViec = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


def get_db() -> Iterator[Session]:
    db = PhienLamViec()
    try:
        yield db
    finally:
        db.close()