"""Section 8 household calculator API.

Local: ``uvicorn app:api --port 8009 --reload``
Modal: ``modal deploy app.py``
"""

from __future__ import annotations

import os
import warnings

# Patch policyengine.py before the wrapper module is imported anywhere.
# Two workarounds for known upstream issues:
#   1. ``PolicyEngineUSLatest`` is a pydantic model with forward refs to
#      ``Variable`` / ``Parameter`` etc. that don't resolve in subclasses on
#      pydantic ≥2.8. We call ``model_rebuild()`` after importing those
#      types into the subclass module's globals.
#   2. ``certify_data_release_compatibility`` raises when the installed
#      ``policyengine-us`` version is newer than the manifest pin. We need
#      1.696.0 (national HUD FMR coverage) but the manifest pins 1.691.12
#      (LA-only). The bypass env var skips that check with a warning.
def _bootstrap_policyengine() -> None:
    os.environ.setdefault("POLICYENGINE_BYPASS_CERTIFICATION", "1")

    import importlib
    import importlib.abc
    import importlib.util
    import sys

    _MODEL_MOD = "policyengine.tax_benefit_models.us.model"
    _MANIFEST_MOD = "policyengine.provenance.manifest"
    _PATCH = (
        "\nfrom policyengine.core import (\n"
        "    Variable, Parameter, ParameterNode, ParameterValue,\n"
        "    Region, RegionRegistry, Simulation,\n"
        ")\nPolicyEngineUSLatest.model_rebuild()\n"
    )

    class _RewriteLoader(importlib.abc.Loader):
        def __init__(self, spec, rewrite):
            self._spec = spec
            self._rewrite = rewrite

        def create_module(self, spec):
            return None

        def exec_module(self, module):
            with open(self._spec.origin, "r") as f:
                source = f.read()
            source = self._rewrite(source)
            code = compile(source, self._spec.origin, "exec")
            exec(code, module.__dict__)

    def _patch_model_source(source: str) -> str:
        target = "us_latest = PolicyEngineUSLatest()"
        return source.replace(target, _PATCH + target, 1)

    def _patch_manifest_source(source: str) -> str:
        # Insert env-var bypass: if POLICYENGINE_BYPASS_CERTIFICATION=1,
        # return None instead of raising. This survives older policyengine
        # versions that don't have the bypass built in.
        target = (
            '    raise ValueError(\n'
            '        "Data release manifest is not certified for the runtime model version "\n'
            "        f\"{runtime_model_version} in country '{country_id}'.\"\n"
            "    )"
        )
        replacement = (
            "    import os, warnings\n"
            "    if os.environ.get('POLICYENGINE_BYPASS_CERTIFICATION') == '1':\n"
            "        warnings.warn(\n"
            "            f'Bypassing data-release certification (model '\n"
            "            f'{runtime_model_version} not certified for {country_id})',\n"
            "            UserWarning, stacklevel=2,\n"
            "        )\n"
            "        return None\n"
            + target
        )
        return source.replace(target, replacement, 1)

    _REWRITES = {
        _MODEL_MOD: _patch_model_source,
        _MANIFEST_MOD: _patch_manifest_source,
    }

    class _Finder(importlib.abc.MetaPathFinder):
        def find_spec(self, name, path, target=None):
            rewrite = _REWRITES.get(name)
            if rewrite is None:
                return None
            sys.meta_path.remove(self)
            real_spec = importlib.util.find_spec(name)
            sys.meta_path.insert(0, self)
            if real_spec is None or real_spec.origin is None:
                return None
            real_spec.loader = _RewriteLoader(real_spec, rewrite)
            return real_spec

    # Install the hook *before* any policyengine.* import.
    if not any(isinstance(f, _Finder) for f in sys.meta_path):
        sys.meta_path.insert(0, _Finder())


_bootstrap_policyengine()


from fastapi import FastAPI, HTTPException
from fastapi.exception_handlers import request_validation_exception_handler
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field
from typing import Literal, Optional

from number_inputs import read_number_inputs


# Mapping from hud_income_level enum index -> label
def _county_name_to_fips(name: str, state: str) -> Optional[str]:
    """Look up FIPS for a 'Foo County' name in a state. Cached on first use."""
    global _COUNTY_LOOKUP
    if _COUNTY_LOOKUP is None:
        from policyengine_us.tools.geography.county_helpers import (
            load_county_fips_dataset,
        )
        df = load_county_fips_dataset()
        _COUNTY_LOOKUP = {
            (str(r.state).upper(), str(r.county_name).lower()): str(r.county_fips)
            for r in df.itertuples()
        }
    return _COUNTY_LOOKUP.get((state.upper(), name.lower()))


_COUNTY_LOOKUP: Optional[dict] = None


INCOME_LEVEL_LABELS = {
    0: "Above moderate income",
    1: "Moderate income (≤120% AMI)",
    2: "Low income (≤80% AMI)",
    3: "Very low income (≤50% AMI)",
    4: "Extremely low income (≤30% AMI)",
}


# -------------------- request / response models --------------------


class Person(BaseModel):
    model_config = ConfigDict(allow_inf_nan=False)

    age: int = Field(..., ge=0, le=120)
    employment_income: float = 0
    is_head: bool = False
    is_spouse: bool = False
    is_dependent: bool = False


class CalculateRequest(BaseModel):
    model_config = ConfigDict(allow_inf_nan=False)

    year: int = 2026
    state_code: str
    county_fips: Optional[str] = Field(
        None, description="5-digit county FIPS code (preferred)"
    )
    county: Optional[str] = Field(
        None, description="Friendly county name; ignored if county_fips set"
    )
    filing_status: Literal["SINGLE", "JOINT", "HEAD_OF_HOUSEHOLD", "SEPARATE"] = (
        "SINGLE"
    )
    people: list[Person]
    rent: float = Field(0, ge=0, description="Annual contract rent in dollars")
    utilities: float = Field(
        0, ge=0, description="Annual tenant-paid utilities in dollars"
    )


class CalculateResponse(BaseModel):
    eligible: bool
    income_level: str
    voucher_annual: float
    voucher_monthly: float
    ttp_annual: float
    ttp_monthly: float
    fair_market_rent_annual: float
    fair_market_rent_monthly: float
    payment_standard_annual: float
    payment_standard_monthly: float
    gross_rent_annual: float
    adjusted_income: float
    annual_income: float
    coverage_notice: Optional[str] = None


# -------------------- FastAPI app factory --------------------


def read_household(kwargs: dict, system) -> dict:
    """Return calculate_household's arguments with number inputs as numbers."""
    household = {
        name: kwargs[name]
        for name in ("household", "spm_unit", "tax_unit")
        if name in kwargs
    }
    household["people"] = dict(enumerate(kwargs["people"]))
    household = read_number_inputs(household, system)
    return kwargs | household | {"people": list(household["people"].values())}


def build_api() -> FastAPI:
    api = FastAPI(title="PolicyEngine Section 8 API")
    api.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @api.exception_handler(RequestValidationError)
    async def refuse_request(request, error):
        """FastAPI's own 422, without the inputs when JSON can't hold one of
        them, such as NaN."""
        try:
            return await request_validation_exception_handler(request, error)
        except ValueError:
            detail = [
                {key: item[key] for key in ("type", "loc", "msg")}
                for item in error.errors()
            ]
            return JSONResponse(status_code=422, content={"detail": detail})

    @api.get("/")
    def root():
        return {"service": "policyengine-section-8-api", "ok": True}

    @api.get("/health")
    def health():
        return {"ok": True}

    @api.post("/calculate", response_model=CalculateResponse)
    def calculate(req: CalculateRequest):
        from policyengine.tax_benefit_models.us import calculate_household
        from policyengine_us import Simulation

        if not any(p.is_head for p in req.people):
            raise HTTPException(
                status_code=400,
                detail="At least one person must be is_head=True",
            )

        head_idx = next(i for i, p in enumerate(req.people) if p.is_head)
        people_payload = []
        for i, p in enumerate(req.people):
            entry: dict = {
                "age": p.age,
                "employment_income": p.employment_income,
            }
            if i == head_idx and req.rent:
                # pre_subsidy_rent lives on the head person.
                entry["pre_subsidy_rent"] = req.rent
            if p.is_head:
                entry["is_tax_unit_head"] = True
            if p.is_spouse:
                entry["is_tax_unit_spouse"] = True
            if p.is_dependent:
                entry["is_tax_unit_dependent"] = True
            people_payload.append(entry)

        household_payload: dict = {"state_code_str": req.state_code}
        county_fips = req.county_fips
        if not county_fips and req.county:
            county_fips = _county_name_to_fips(req.county, req.state_code)
        if county_fips:
            household_payload["county_fips"] = county_fips
        # Use small-area FMR-driven payment standard where available.
        household_payload["safmr_used_for_hcv"] = True

        spm_unit_payload: dict = {}
        if req.utilities:
            spm_unit_payload["utility_expense"] = req.utilities

        kwargs: dict = dict(
            people=people_payload,
            household=household_payload,
            year=req.year,
            extra_variables=[
                "hud_hap",
                "hud_ttp",
                "hud_gross_rent",
                "hud_adjusted_income",
                "hud_annual_income",
                "hud_income_level",
                "hud_max_subsidy",
                "is_eligible_for_housing_assistance",
                "pha_payment_standard",
                "hud_fair_market_rent",
            ],
        )
        if spm_unit_payload:
            kwargs["spm_unit"] = spm_unit_payload
        if req.filing_status != "SINGLE":
            kwargs["tax_unit"] = {"filing_status": req.filing_status}

        try:
            kwargs = read_household(
                kwargs, Simulation.default_tax_benefit_system_instance
            )
            r = calculate_household(**kwargs)
        except Exception as e:  # surface model errors as 400 rather than 500
            raise HTTPException(status_code=400, detail=str(e))

        spm = r.spm_unit
        hh = r.household

        hap = float(spm.get("hud_hap") or 0)
        ttp = float(spm.get("hud_ttp") or 0)
        payment_standard = float(hh.get("pha_payment_standard") or 0)
        fmr = float(hh.get("hud_fair_market_rent") or 0)
        gross_rent = float(spm.get("hud_gross_rent") or 0)
        adjusted_income = float(spm.get("hud_adjusted_income") or 0)
        annual_income = float(spm.get("hud_annual_income") or 0)
        income_level_idx = int(spm.get("hud_income_level") or 0)
        eligible = bool(spm.get("is_eligible_for_housing_assistance") or False)

        notice = None
        if payment_standard == 0 and eligible and not county_fips:
            notice = (
                "Voucher amount needs a county to look up the Fair Market "
                "Rent. Select a county to see the dollar value."
            )

        return CalculateResponse(
            eligible=eligible,
            income_level=INCOME_LEVEL_LABELS.get(
                income_level_idx, "Unknown income level"
            ),
            voucher_annual=hap,
            voucher_monthly=hap / 12,
            ttp_annual=ttp,
            ttp_monthly=ttp / 12,
            fair_market_rent_annual=fmr,
            fair_market_rent_monthly=fmr / 12,
            payment_standard_annual=payment_standard,
            payment_standard_monthly=payment_standard / 12,
            gross_rent_annual=gross_rent,
            adjusted_income=adjusted_income,
            annual_income=annual_income,
            coverage_notice=notice,
        )

    return api


# Module-level app for uvicorn.
api = build_api()


# -------------------- Modal deployment --------------------

try:
    import modal

    image = (
        modal.Image.debian_slim(python_version="3.11")
        .pip_install(
            "policyengine==4.8.0",
            "policyengine-us==1.696.0",
            "policyengine-core>=3.26.1",
            "fastapi==0.115.0",
            "pydantic>=2.10",
            "uvicorn",
        )
        .env({"POLICYENGINE_BYPASS_CERTIFICATION": "1"})
        .add_local_python_source("number_inputs")
    )

    # Modal CLI expects the App to be assigned to ``app``.
    app = modal.App("policyengine-section-8-api", image=image)

    @app.function(
        cpu=2,
        memory=4096,
        min_containers=0,
        scaledown_window=300,
    )
    @modal.asgi_app()
    def fastapi_app():
        return build_api()

except ImportError:
    app = None
