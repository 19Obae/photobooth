FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    U2NET_HOME=/opt/u2net \
    STORAGE_DIR=/srv/storage \
    DATABASE_URL=sqlite:////srv/storage/app.db \
    BAT_DOCS=false
WORKDIR /srv

# Cache lớp thư viện: chỉ cài lại khi requirements.txt đổi
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Tải sẵn mô hình xóa nền vào image: khởi động không cần mạng, không tải lại mỗi lần dựng container
RUN python -c "from rembg import new_session; new_session('u2net')" \
    && chmod -R a+rX /opt/u2net

COPY app ./app
COPY dat_lai_mat_khau.py ./

# Chạy bằng user thường; thư mục storage thuộc appuser để volume mới tạo kế thừa quyền
RUN useradd -m appuser && mkdir -p /srv/storage && chown -R appuser /srv
USER appuser

EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
    CMD python -c "import urllib.request as u; u.urlopen('http://localhost:8000/health')" || exit 1

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
