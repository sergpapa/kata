"""GN1-GN7: regimes, the crisis, the split, the dividend, the delistings and price adjustment."""

from __future__ import annotations

import math
import statistics
from datetime import UTC, date, datetime, timedelta
from decimal import ROUND_HALF_EVEN, Decimal

import pytest

from marketlab.adjust import adjusted_bars
from marketlab.generator import HISTORY_END, HISTORY_START, corporate_actions, daily_history, live_segment, regimes
from marketlab.instruments import load_instruments
from marketlab.models import CorporateAction
from handmade import day, series

SEEDS = [7, 8, 9]
ORDER = ["trending", "ranging", "crisis", "trending", "ranging", "trending"]
SPLIT_DAY = date(2024, 6, 3)
DIVIDEND_DAY = date(2023, 5, 15)
DELISTINGS = {"GLDN.ML": date(2022, 9, 15), "CSKT.ML": date(2024, 3, 14)}


@pytest.fixture(scope="module")
def histories():
    return {seed: daily_history(seed) for seed in SEEDS}


def _closes_between(bars, start: date, end: date) -> list[float]:
    return [float(b.close) for b in bars if start <= b.ts.date() < end]


def _returns(closes: list[float]) -> list[float]:
    return [b / a - 1 for a, b in zip(closes, closes[1:])]


# GN1 regimes


@pytest.mark.parametrize("seed", SEEDS)
def test_regimes_tile_the_history_in_the_fixed_order(seed):
    periods = regimes(seed)
    assert [p.kind for p in periods] == ORDER
    assert periods[0].start == HISTORY_START
    assert periods[-1].end == HISTORY_END + timedelta(days=1)
    for earlier, later in zip(periods, periods[1:]):
        assert earlier.end == later.start


@pytest.mark.parametrize("seed", SEEDS)
def test_regime_lengths_stay_in_their_bounds(seed):
    for period in regimes(seed):
        length = (period.end - period.start).days
        if period.kind == "crisis":
            assert 45 <= length <= 90
        else:
            assert length >= 120


def test_regime_boundaries_are_seeded():
    assert regimes(7) == regimes(7)
    boundaries = {tuple(p.start for p in regimes(seed)) for seed in SEEDS}
    assert len(boundaries) == 3


# GN2 the crisis


@pytest.mark.parametrize("seed", SEEDS)
@pytest.mark.parametrize("symbol", ["USX5.ML", "EUX6.ML"])
def test_crisis_volatility_is_at_least_twice_the_ranging_volatility(histories, seed, symbol):
    bars = histories[seed][symbol]
    crisis = [p for p in regimes(seed) if p.kind == "crisis"][0]
    ranging = [p for p in regimes(seed) if p.kind == "ranging"]
    crisis_returns = _returns(_closes_between(bars, crisis.start, crisis.end))
    ranging_returns = [r for p in ranging for r in _returns(_closes_between(bars, p.start, p.end))]
    assert statistics.stdev(crisis_returns) >= 2 * statistics.stdev(ranging_returns)


@pytest.mark.parametrize("seed", SEEDS)
@pytest.mark.parametrize("symbol", ["USX5.ML", "EUX6.ML"])
def test_crisis_falls_at_least_fifteen_percent(histories, seed, symbol):
    bars = histories[seed][symbol]
    crisis = [p for p in regimes(seed) if p.kind == "crisis"][0]
    before = [b for b in bars if b.ts.date() < crisis.start][-1].close
    lowest = min(Decimal(str(c)) for c in _closes_between(bars, crisis.start, crisis.end))
    assert lowest <= before * Decimal("0.85")


# GN4 split, GN5 dividend


def _bar_on(bars, when: date):
    index = next(i for i, b in enumerate(bars) if b.ts.date() == when)
    return bars[index - 1], bars[index]


@pytest.mark.parametrize("seed", SEEDS)
def test_raw_rhnm_halves_on_the_split_day(histories, seed):
    previous, split_day = _bar_on(histories[seed]["RHNM.ML"], SPLIT_DAY)
    assert Decimal("0.4") <= split_day.close / previous.close <= Decimal("0.6")


@pytest.mark.parametrize("seed", SEEDS)
def test_corporate_actions_are_one_split_and_one_dividend(histories, seed):
    actions = corporate_actions(seed, histories[seed])
    assert {s for s, a in actions.items() if a} == {"RHNM.ML", "AEGS.ML"}
    (split,) = actions["RHNM.ML"]
    assert (split.kind, split.ex_date, split.ratio) == ("split", SPLIT_DAY, Decimal(2))
    (dividend,) = actions["AEGS.ML"]
    previous, _ = _bar_on(histories[seed]["AEGS.ML"], DIVIDEND_DAY)
    expected = (previous.close * Decimal("0.04")).quantize(Decimal("0.01"), rounding=ROUND_HALF_EVEN)
    assert (dividend.kind, dividend.ex_date, dividend.amount, dividend.currency) == ("dividend", DIVIDEND_DAY, expected, "EUR")


@pytest.mark.parametrize("seed", SEEDS)
def test_raw_aegs_opens_near_the_previous_close_minus_the_dividend(histories, seed):
    previous, ex_day = _bar_on(histories[seed]["AEGS.ML"], DIVIDEND_DAY)
    (dividend,) = corporate_actions(seed, histories[seed])["AEGS.ML"]
    after_dividend = previous.close - dividend.amount
    assert abs(math.log(ex_day.open / after_dividend)) < 0.015, "only the overnight gap separates them"


def test_corporate_actions_without_history_match_with_history(histories):
    assert corporate_actions(7) == corporate_actions(7, histories[7])


# GN6 delistings


def test_delisted_instruments_carry_their_dates():
    instruments = load_instruments()
    assert {s: i.delisted_on for s, i in instruments.items() if i.delisted_on} == DELISTINGS


@pytest.mark.parametrize("seed", SEEDS)
@pytest.mark.parametrize("symbol", sorted(DELISTINGS))
def test_delisted_stock_has_no_bar_from_its_delisting(histories, seed, symbol):
    bars = histories[seed][symbol]
    assert bars[-1].ts.date() < DELISTINGS[symbol]
    assert (DELISTINGS[symbol] - bars[-1].ts.date()).days <= 7


@pytest.mark.parametrize("seed", SEEDS)
@pytest.mark.parametrize("symbol", sorted(DELISTINGS))
def test_delisted_stock_collapses_before_it_goes(histories, seed, symbol):
    gone = DELISTINGS[symbol]
    final_year = [b for b in histories[seed][symbol] if gone - timedelta(days=365) <= b.ts.date() < gone]
    assert final_year[-1].close <= max(b.close for b in final_year) * Decimal("0.3")


def test_live_segments_have_no_bars_for_delisted_stocks(histories):
    segment = live_segment(7, datetime(2026, 1, 12, 14, 0, tzinfo=UTC), 120, history=histories[7])
    assert segment.get("GLDN.ML", []) == [] and segment.get("CSKT.ML", []) == []
    assert segment["NWRB.ML"], "a listed US stock still trades after 14:30Z"


# GN7 adjustment (hand-made bars: day 0..5, closes 100..105)


def _split(n: int, ratio: str = "2") -> CorporateAction:
    return CorporateAction("RHNM.ML", "split", day(n), ratio=Decimal(ratio))


def _dividend(n: int, amount: str) -> CorporateAction:
    return CorporateAction("RHNM.ML", "dividend", day(n), amount=Decimal(amount), currency="EUR")


RAW = series([100, 101, 102, 51, 52, 53])


def test_split_halves_earlier_prices_and_doubles_earlier_volume():
    adjusted = adjusted_bars(RAW, [_split(3)], as_of=day(5))
    for raw, adj in zip(RAW[:3], adjusted[:3]):
        assert (adj.open, adj.high, adj.low, adj.close) == tuple((p / 2).quantize(Decimal("0.0001")) for p in (raw.open, raw.high, raw.low, raw.close))
        assert adj.volume == raw.volume * 2
    assert adjusted[3:] == RAW[3:]


def test_dividend_scales_earlier_prices_by_one_minus_yield():
    adjusted = adjusted_bars(RAW, [_dividend(4, "2.04")], as_of=day(5))
    factor = 1 - Decimal("2.04") / RAW[3].close
    assert adjusted[0].close == (RAW[0].close * factor).quantize(Decimal("0.0001"))
    assert adjusted[3].close == (RAW[3].close * factor).quantize(Decimal("0.0001"))
    assert adjusted[3].volume == RAW[3].volume
    assert adjusted[4:] == RAW[4:]


def test_actions_compound():
    adjusted = adjusted_bars(RAW, [_split(3), _dividend(4, "2.04")], as_of=day(5))
    factor = (1 - Decimal("2.04") / RAW[3].close) / 2
    assert adjusted[1].close == (RAW[1].close * factor).quantize(Decimal("0.0001"))


def test_actions_after_as_of_are_ignored():
    assert adjusted_bars(RAW, [_split(3)], as_of=day(2)) == RAW


def test_an_action_on_the_as_of_day_applies():
    assert adjusted_bars(RAW, [_split(3)], as_of=day(3))[0].close == Decimal("50.0000")


def test_bars_after_as_of_are_kept_unchanged():
    adjusted = adjusted_bars(RAW, [_split(3)], as_of=day(4))
    assert len(adjusted) == len(RAW) and adjusted[5] == RAW[5]


def test_adjusted_prices_round_half_even_to_four_places():
    # 1 - 1.00/51 = 50/51, which never terminates: 100 * 50/51 = 98.039215...
    adjusted = adjusted_bars(RAW, [_dividend(4, "1.00")], as_of=day(5))
    assert adjusted[0].close == Decimal("98.0392")
    assert adjusted[1].close == Decimal("99.0196"), "101 * 50/51 = 99.019607..."


def test_a_three_for_one_split_divides_by_three():
    adjusted = adjusted_bars(RAW, [_split(3, "3")], as_of=day(5))
    assert adjusted[0].close == Decimal("33.3333") and adjusted[0].volume == 3000


def test_a_dividend_before_a_split_uses_the_raw_previous_close():
    # The dividend on day 2 is measured against day 1's raw close of 101, not an adjusted one.
    adjusted = adjusted_bars(RAW, [_dividend(2, "1.01"), _split(3)], as_of=day(5))
    assert adjusted[0].close == (RAW[0].close * (1 - Decimal("1.01") / 101) / 2).quantize(Decimal("0.0001"))
    assert adjusted[2].close == (RAW[2].close / 2).quantize(Decimal("0.0001"))


def test_adjusted_series_has_no_split_jump(histories):
    rhnm = histories[7]["RHNM.ML"]
    adjusted = adjusted_bars(rhnm, corporate_actions(7, histories[7])["RHNM.ML"], as_of=HISTORY_END)
    previous, split_day = _bar_on(adjusted, SPLIT_DAY)
    assert Decimal("0.8") <= split_day.close / previous.close <= Decimal("1.2")
