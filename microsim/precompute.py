"""Precompute Section 8 microsimulation outputs.

Runs the US Enhanced CPS simulation once per target year and writes
baseline aggregates, decile distribution, poverty impact (with vs.
without Section 8), and state-level breakdown to
``frontend/public/data/microsim_<year>.json``.

This is a one-off script — re-run when ``policyengine-us`` updates or
new years become available.
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Iterable

import numpy as np

from policyengine.core import Simulation
from policyengine.tax_benefit_models.us import ensure_datasets, us_latest


OUT_DIR = Path(__file__).resolve().parents[1] / "frontend" / "public" / "data"
DEFAULT_YEARS = [2026]


def _decile_breakdown(income: np.ndarray, weight: np.ndarray, value: np.ndarray):
    """Average ``value`` per household within deciles of (weighted) ``income``."""
    order = np.argsort(income)
    inc_sorted = income[order]
    w_sorted = weight[order]
    v_sorted = value[order]

    cum_w = np.cumsum(w_sorted)
    total_w = cum_w[-1]
    cutoffs = [total_w * d / 10 for d in range(1, 11)]

    deciles = []
    start_idx = 0
    for d, cut in enumerate(cutoffs, start=1):
        end_idx = int(np.searchsorted(cum_w, cut, side="right"))
        end_idx = max(end_idx, start_idx + 1)
        w_slice = w_sorted[start_idx:end_idx]
        v_slice = v_sorted[start_idx:end_idx]
        weighted_total = float((w_slice * v_slice).sum())
        n_hh = float(w_slice.sum())
        deciles.append(
            {
                "decile": d,
                "avg_voucher": weighted_total / n_hh if n_hh else 0,
                "share_assisted": float(
                    (w_slice * (v_slice > 0)).sum() / n_hh
                )
                if n_hh
                else 0,
                "households": n_hh,
            }
        )
        start_idx = end_idx
    return deciles


def _spm_poverty_rate(income: np.ndarray, threshold: np.ndarray, weight: np.ndarray):
    in_poverty = income < threshold
    return float((weight * in_poverty).sum() / weight.sum())


def _state_breakdown(state: np.ndarray, weight: np.ndarray, value: np.ndarray):
    rows = []
    for code in np.unique(state):
        mask = state == code
        w = weight[mask]
        v = value[mask]
        total_w = float(w.sum())
        assisted_w = float((w * (v > 0)).sum())
        rows.append(
            {
                "state": str(int(code)),
                "households_assisted": assisted_w,
                "total_voucher_spending": float((w * v).sum()),
                "avg_voucher_assisted": float((w * v).sum() / assisted_w)
                if assisted_w
                else 0,
                "share_assisted": assisted_w / total_w if total_w else 0,
            }
        )
    rows.sort(key=lambda r: r["total_voucher_spending"], reverse=True)
    return rows


def run_year(year: int, data_folder: Path):
    print(f"=== Computing Section 8 microsim for {year} ===")
    datasets = ensure_datasets(data_folder=str(data_folder), years=[year])
    # ensure_datasets returns the most recent enhanced_cps dataset that
    # uprates to the requested year; key contains the year suffix.
    key = next(k for k in datasets if k.endswith(f"_{year}"))
    dataset = datasets[key]

    sim = Simulation(
        dataset=dataset,
        tax_benefit_model_version=us_latest,
        extra_variables={
            "spm_unit": [
                "hud_hap",
                "hud_ttp",
                "is_eligible_for_housing_assistance",
                "spm_unit_spm_threshold",
                "spm_unit_state_fips",
            ],
            "household": [
                "hud_fair_market_rent",
                "pha_payment_standard",
            ],
        },
    )
    sim.ensure()
    out = sim.output_dataset.data

    spm = out.spm_unit
    hh = out.household

    weight = np.asarray(spm["spm_unit_weight"])
    hap = np.asarray(spm["hud_hap"])
    spm_net = np.asarray(spm["spm_unit_net_income"])
    spm_threshold = np.asarray(spm["spm_unit_spm_threshold"])
    spm_state = np.asarray(spm["spm_unit_state_fips"])

    total_spending = float((weight * hap).sum())
    households_assisted = float((weight * (hap > 0)).sum())
    avg_assisted = total_spending / households_assisted if households_assisted else 0

    # Poverty: baseline vs. counterfactual where HAP = 0
    baseline_income = spm_net
    no_voucher_income = spm_net - hap
    poverty_baseline = _spm_poverty_rate(baseline_income, spm_threshold, weight)
    poverty_no_voucher = _spm_poverty_rate(no_voucher_income, spm_threshold, weight)

    # Deep poverty (< 50% of threshold)
    deep_baseline = _spm_poverty_rate(
        baseline_income, 0.5 * spm_threshold, weight
    )
    deep_no_voucher = _spm_poverty_rate(
        no_voucher_income, 0.5 * spm_threshold, weight
    )

    # Deciles by SPM unit net income
    deciles = _decile_breakdown(baseline_income, weight, hap)

    # State breakdown (FIPS code mapping handled on frontend)
    states = _state_breakdown(spm_state, weight, hap)

    payload = {
        "year": year,
        "aggregate": {
            "total_voucher_spending": total_spending,
            "households_assisted": households_assisted,
            "avg_voucher_assisted": avg_assisted,
        },
        "poverty": {
            "poverty_rate_baseline": poverty_baseline,
            "poverty_rate_no_voucher": poverty_no_voucher,
            "poverty_rate_reduction": poverty_no_voucher - poverty_baseline,
            "deep_poverty_baseline": deep_baseline,
            "deep_poverty_no_voucher": deep_no_voucher,
            "deep_poverty_reduction": deep_no_voucher - deep_baseline,
        },
        "deciles": deciles,
        "states": states,
    }

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    out_path = OUT_DIR / f"microsim_{year}.json"
    with out_path.open("w") as f:
        json.dump(payload, f, indent=2)
    print(f"  → wrote {out_path}")
    return payload


def main(years: Iterable[int], data_folder: Path):
    summaries = []
    for y in years:
        summaries.append(run_year(y, data_folder))

    index = {
        "years": sorted({s["year"] for s in summaries}),
    }
    with (OUT_DIR / "microsim_index.json").open("w") as f:
        json.dump(index, f, indent=2)
    print(f"  → wrote {OUT_DIR / 'microsim_index.json'}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--years",
        type=int,
        nargs="+",
        default=DEFAULT_YEARS,
        help="Years to compute (default: 2026)",
    )
    parser.add_argument(
        "--data-folder",
        type=Path,
        default=Path(__file__).resolve().parent / "data",
        help="Local folder for downloaded datasets",
    )
    args = parser.parse_args()
    main(args.years, args.data_folder)
