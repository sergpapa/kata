"""BT7: the metric definitions, on a four-point equity curve worked out by hand."""

from __future__ import annotations

import math
from datetime import date, timedelta

import pytest

from marketlab.backtest import compute_metrics

D0 = date(2022, 1, 3)
CURVE = [(D0, 100.0), (D0 + timedelta(days=1), 110.0), (D0 + timedelta(days=2), 99.0), (D0 + timedelta(days=3), 108.9)]
# Returns +10%, -10%, +10%. Three days is 3/365.25 years, so 365.25 periods a year.
PERIODS = 365.25
MEAN = 0.1 / 3
SAMPLE_SD = math.sqrt(((0.1 - MEAN) ** 2 * 2 + (-0.1 - MEAN) ** 2) / 2)
DOWNSIDE = math.sqrt(0.01 / 3)


def test_sharpe_uses_the_sample_deviation_annualised_by_periods_per_year():
    assert compute_metrics(CURVE, [])["sharpe"] == pytest.approx(MEAN / SAMPLE_SD * math.sqrt(PERIODS))


def test_sortino_uses_downside_deviation_over_all_periods():
    assert compute_metrics(CURVE, [])["sortino"] == pytest.approx(MEAN / DOWNSIDE * math.sqrt(PERIODS))


def test_max_drawdown_is_the_deepest_fall_from_a_peak():
    assert compute_metrics(CURVE, [])["max_drawdown"] == pytest.approx(0.1)


def test_max_drawdown_spans_several_days():
    # 100 to 80 over two days is a 20% drawdown; no single day falls more than 11.1%.
    curve = [(D0 + timedelta(days=n), v) for n, v in enumerate([100.0, 90.0, 80.0, 120.0, 110.0])]
    assert compute_metrics(curve, [])["max_drawdown"] == pytest.approx(0.2)


def test_cagr_compounds_over_calendar_years():
    assert compute_metrics(CURVE, [])["cagr"] == pytest.approx(1.089 ** (365.25 / 3) - 1)


def test_profit_factor_is_gross_profit_over_gross_loss():
    assert compute_metrics(CURVE, [10.0, -5.0, 5.0])["profit_factor"] == pytest.approx(3.0)


def test_profit_factor_is_zero_without_a_winning_sale():
    assert compute_metrics(CURVE, [-5.0, -3.0])["profit_factor"] == 0


def test_undefined_ratios_are_null():
    flat = [(D0 + timedelta(days=n), 100.0) for n in range(5)]
    metrics = compute_metrics(flat, [4.0])
    assert metrics["sharpe"] is None and metrics["sortino"] is None and metrics["profit_factor"] is None
    assert metrics["max_drawdown"] == 0 and metrics["cagr"] == 0


def test_rising_curve_has_no_sortino():
    rising = [(D0 + timedelta(days=n), 100.0 + n) for n in range(5)]
    assert compute_metrics(rising, [])["sortino"] is None
