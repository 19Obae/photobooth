from fastapi import APIRouter

router = APIRouter(tags=["Hệ thống"])


@router.get("/health")
def kiem_tra_suc_khoe() -> dict:
    return {"status": "ok"}