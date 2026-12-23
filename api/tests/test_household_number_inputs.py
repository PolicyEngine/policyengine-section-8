"""The calculate route gives the model numbers and refuses other text."""

import sys
from types import ModuleType, SimpleNamespace

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient

import app as server

client = TestClient(server.api, raise_server_exceptions=False)

REQUEST = {
    "year": 2026,
    "state_code": "CA",
    "county_fips": "06037",
    "filing_status": "JOINT",
    "people": [
        {"age": 40, "employment_income": 30_000, "is_head": True},
        {"age": 38, "is_spouse": True},
        {"age": 12, "is_dependent": True},
    ],
    "rent": 24_000,
    "utilities": 1_200,
}
HOUSEHOLD = {
    "people": [
        {
            "age": 40,
            "employment_income": 30_000,
            "pre_subsidy_rent": 24_000,
            "is_tax_unit_head": True,
        },
        {"age": 38, "employment_income": 0, "is_tax_unit_spouse": True},
        {"age": 12, "employment_income": 0, "is_tax_unit_dependent": True},
    ],
    "household": {
        "state_code_str": "CA",
        "county_fips": "06037",
        "safmr_used_for_hcv": True,
    },
    "spm_unit": {"utility_expense": 1_200},
    "tax_unit": {"filing_status": "JOINT"},
    "year": 2026,
}
OTHER_TEXT = ["abc", "12 apples", "1,200", "nan", ""]


def use_calculate_household(monkeypatch, calculate_household):
    """Give the route this function in place of policyengine.py's.

    It stands in for the whole module, which reads a release file from the web
    when it is imported.
    """
    module = ModuleType("policyengine.tax_benefit_models.us")
    module.calculate_household = calculate_household
    monkeypatch.setitem(sys.modules, module.__name__, module)


@pytest.fixture
def given_to_the_model(monkeypatch):
    """The households the route gives policyengine.py."""
    received = []

    def calculate_household(extra_variables, **household):
        received.append(household)
        income = household["people"][0]["employment_income"]
        return SimpleNamespace(
            spm_unit={"hud_annual_income": income}, household={}
        )

    use_calculate_household(monkeypatch, calculate_household)
    return received


def with_head(**changes):
    """The request, with these changes to its first person."""
    head, *others = REQUEST["people"]
    return REQUEST | {"people": [head | changes, *others]}


def call_the_route(request):
    """Call the route's own function, past the request's checks."""
    [calculate] = [
        route.endpoint for route in server.api.routes if route.path == "/calculate"
    ]
    people = [server.Person.model_construct(**p) for p in request["people"]]
    return calculate(
        server.CalculateRequest.model_construct(**request | {"people": people})
    )


def test_an_ordinary_request_is_unchanged(given_to_the_model):
    response = client.post("/calculate", json=REQUEST)
    assert response.status_code == 200
    assert response.json()["annual_income"] == 30_000
    assert given_to_the_model == [HOUSEHOLD]


def test_fields_left_out_stay_out_of_the_household(given_to_the_model):
    request = {"state_code": "TX", "people": [{"age": 40, "is_head": True}]}
    assert client.post("/calculate", json=request).status_code == 200
    assert given_to_the_model == [
        {
            "people": [
                {"age": 40, "employment_income": 0, "is_tax_unit_head": True}
            ],
            "household": {"state_code_str": "TX", "safmr_used_for_hcv": True},
            "year": 2026,
        }
    ]


@pytest.mark.parametrize(
    "request_with_text",
    [
        with_head(employment_income="30000"),
        with_head(age="40"),
        REQUEST | {"rent": "24000"},
        REQUEST | {"utilities": "1200"},
        REQUEST | {"year": "2026"},
    ],
)
def test_number_text_in_a_request_gives_the_same_answer(
    given_to_the_model, request_with_text
):
    text = client.post("/calculate", json=request_with_text)
    number = client.post("/calculate", json=REQUEST)
    assert text.status_code == 200
    assert text.json() == number.json()
    assert given_to_the_model == [HOUSEHOLD, HOUSEHOLD]


@pytest.mark.parametrize(
    "request_with_text",
    [
        with_head(employment_income="30000"),
        with_head(age="40"),
        REQUEST | {"rent": "24000"},
        REQUEST | {"utilities": "1200"},
    ],
)
def test_number_text_reaches_the_model_as_a_number(
    given_to_the_model, request_with_text
):
    call_the_route(request_with_text)
    assert given_to_the_model == [HOUSEHOLD]


@pytest.mark.parametrize(
    ("request_with_text", "place"),
    [
        *(
            (with_head(**{field: text}), f"people/0/{field}")
            for field in ("age", "employment_income")
            for text in OTHER_TEXT
        ),
        (REQUEST | {"rent": "abc"}, "people/0/pre_subsidy_rent"),
        (REQUEST | {"utilities": "abc"}, "spm_unit/utility_expense"),
    ],
)
def test_other_text_is_refused_before_the_model(
    given_to_the_model, request_with_text, place
):
    with pytest.raises(HTTPException) as error:
        call_the_route(request_with_text)
    assert error.value.status_code == 400
    assert error.value.detail == (
        f"Value at `{place}` must be a number, but it is text."
    )
    assert given_to_the_model == []


@pytest.mark.parametrize("text", OTHER_TEXT)
@pytest.mark.parametrize("field", ["rent", "utilities", "year"])
def test_a_request_with_other_text_gets_a_422(given_to_the_model, field, text):
    response = client.post("/calculate", json=REQUEST | {field: text})
    assert response.status_code == 422
    [error] = response.json()["detail"]
    assert error["loc"] == ["body", field]
    assert given_to_the_model == []


@pytest.mark.parametrize("text", OTHER_TEXT)
@pytest.mark.parametrize("field", ["age", "employment_income"])
def test_a_person_with_other_text_gets_a_422(given_to_the_model, field, text):
    response = client.post("/calculate", json=with_head(**{field: text}))
    assert response.status_code == 422
    [error] = response.json()["detail"]
    assert error["loc"] == ["body", "people", 0, field]
    assert given_to_the_model == []


@pytest.mark.parametrize("number", ["NaN", "1e999"])
@pytest.mark.parametrize(
    ("body", "place"),
    [
        ('{"state_code": "CA", "people": [], "rent": NUMBER}', ["rent"]),
        ('{"state_code": "CA", "people": [], "utilities": NUMBER}', ["utilities"]),
        (
            '{"state_code": "CA", "people": [{"age": 9, "employment_income": NUMBER}]}',
            ["people", 0, "employment_income"],
        ),
    ],
)
def test_a_number_that_is_not_finite_gets_a_422(
    given_to_the_model, body, place, number
):
    response = client.post(
        "/calculate",
        content=body.replace("NUMBER", number),
        headers={"content-type": "application/json"},
    )
    assert response.status_code == 422
    [error] = response.json()["detail"]
    assert error["loc"] == ["body", *place]
    assert "finite number" in error["msg"]
    assert given_to_the_model == []


def test_a_household_without_a_head_is_still_refused(given_to_the_model):
    response = client.post("/calculate", json=with_head(is_head=False))
    assert response.status_code == 400
    assert response.json() == {"detail": "At least one person must be is_head=True"}
    assert given_to_the_model == []


def test_the_models_own_errors_are_unchanged(monkeypatch):
    def fail(**_):
        raise ValueError("a detail of the calculation")

    use_calculate_household(monkeypatch, fail)
    response = client.post("/calculate", json=REQUEST)
    assert response.status_code == 400
    assert response.json() == {"detail": "a detail of the calculation"}
