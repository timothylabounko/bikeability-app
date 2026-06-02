from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from bike_safety import analyze_city

app = FastAPI(title="BikeabilityApp API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class CityRequest(BaseModel):
    city: str
    weights: dict[str, float] | None = None
    accident_year: int | None = None
    recalculate: bool = False


@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.post("/api/city")
def city_analysis(request: CityRequest):
    return analyze_city(
        request.city,
        weights=request.weights,
        accident_year=request.accident_year,
        recalculate=request.recalculate,
    )
