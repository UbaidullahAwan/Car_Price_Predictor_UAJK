from typing import Dict, List

from pydantic import BaseModel, Field


class CarInput(BaseModel):
    model: str = Field(..., examples=["Civic"])
    age: float = Field(..., ge=0, le=40, description="Age of the car in years")
    km: float = Field(..., ge=0, le=1_000_000, description="Kilometres driven")
    cng: bool = Field(False, description="CNG kit fitted")


class FeatureRow(BaseModel):
    feature: str
    label: str
    value: float
    coef: float
    contribution: float


class Step(BaseModel):
    label: str
    value: float


class TrendSeries(BaseModel):
    x: List[float]
    series: Dict[str, List[float]]


class Trends(BaseModel):
    age: TrendSeries
    km: TrendSeries


class PredictionOut(BaseModel):
    price_lakh: float
    price_pkr: int
    below_zero: bool
    raw_lakh: float
    intercept: float
    features: List[FeatureRow]
    waterfall: List[Step]
    trends: Trends
    compare: Dict[str, float]
