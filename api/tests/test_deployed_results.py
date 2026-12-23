"""Made-up households give the results the deployed server gave on 2026-12-23.

These need the versions in modal-requirements.txt, which are the ones it runs.
"""

import json
from importlib.metadata import version
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

import app as server

CASES = json.loads(Path(__file__).with_name("deployed_results.json").read_text())


def test_the_model_is_the_deployed_one():
    assert version("policyengine-us") == "1.696.0"


@pytest.mark.parametrize("case", CASES)
def test_results_match_the_deployed_server(case):
    answer = TestClient(server.api).post("/calculate", json=case["request"])
    assert answer.status_code == 200
    result = answer.json()
    assert result.keys() == case["response"].keys()
    for name, expected in case["response"].items():
        if isinstance(expected, float):
            expected = pytest.approx(expected, rel=1e-6, abs=0.01)
        assert result[name] == expected, name
