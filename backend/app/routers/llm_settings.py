from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.schemas.llm_setting import LlmSettingOut, LlmSettingUpdate
from app.services.llm_settings import get_or_create_llm_settings, serialize_llm_settings, update_llm_settings


router = APIRouter(tags=["llm-settings"])


@router.get("/api/llm-settings", response_model=LlmSettingOut)
def get_llm_settings(db: Session = Depends(get_db)):
    settings = get_or_create_llm_settings(db)
    return LlmSettingOut(**serialize_llm_settings(settings))


@router.put("/api/llm-settings", response_model=LlmSettingOut)
def put_llm_settings(body: LlmSettingUpdate, db: Session = Depends(get_db)):
    settings = update_llm_settings(
        db,
        provider=body.provider,
        model=body.model,
        temperature=body.temperature,
        base_url=body.base_url,
        api_key=body.api_key,
    )
    return LlmSettingOut(**serialize_llm_settings(settings))
