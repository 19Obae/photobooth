from pydantic_settings import BaseSettings, SettingsConfigDict


class CauHinh(BaseSettings):
    """Cấu hình đọc từ biến môi trường / .env."""
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    DATABASE_URL: str = "sqlite:///./storage/app.db"
    STORAGE_DIR: str = "./storage"
    CORS_ORIGINS: str = "http://localhost:5173"  # phân tách bằng dấu phẩy
    MAX_UPLOAD_MB: int = 10
    JWT_SECRET: str = "doi-gia-tri-nay-trong-env"  # BẮT BUỘC đổi khi triển khai thật
    JWT_EXPIRE_MINUTES: int = 60
    ADMIN_EMAIL: str = ""
    ADMIN_PASSWORD: str = ""
    ADMIN_HO_TEN: str = "Quản trị viên"
    BAT_DOCS: bool = True  # False ở môi trường triển khai: tắt /docs, /redoc, /openapi.json

cau_hinh = CauHinh()

