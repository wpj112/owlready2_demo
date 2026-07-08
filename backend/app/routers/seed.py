from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.seed.demo_military import seed_demo_military


router = APIRouter(prefix="/api/seed", tags=["seed"])


@router.post("/demo-military")
def seed_demo(db: Session = Depends(get_db)):
    ontology_id = seed_demo_military(db)
    return {"ontology_id": ontology_id}
