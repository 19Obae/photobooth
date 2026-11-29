from pydantic_settings import BaseSettings, SettingsConfigDict


class CauHinh(BaseSettings):
    """Cấu hình đọc từ biến môi trường / .env."""
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    DATABASE_URL: str = "sqlite:///./storage/app.db"
    STORAGE_DIR: str = "./storage"
    CORS_ORIGINS: str = "http://localhost:5173"  # phân tách bằng dấu phẩy
    MAX_UPLOAD_MB: int = 10
    JWT_SECRET: str = "doi-gia-tri-nay-trong-env"  # BẮT BUỘC đổi khi triển khai thật


cau_hinh = CauHinh()