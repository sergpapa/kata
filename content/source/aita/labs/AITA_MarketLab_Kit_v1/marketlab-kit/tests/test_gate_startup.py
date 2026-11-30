"""G1: the Gate refuses to start rather than run unsafely."""

from __future__ import annotations

import asyncio
from pathlib import Path

import httpx
import pytest

from conftest import READ_KEY, TRADE_KEY, TRADE_WITHDRAW_KEY, gate_config
from risk_gate.config import ConfigError, load_config
from risk_gate.main import main as gate_main
from risk_gate.startup import StartupRefused, run_startup_checks
from risk_gate.tokens import load_tokens
from risk_gate.venue import MarketLabVenue


def venue_for(market, key: str, transport=None) -> MarketLabVenue:
    return MarketLabVenue("http://marketlab", key, 2.0, transport=transport or httpx.ASGITransport(app=market.exchange_app))


def check(config, venue) -> None:
    asyncio.run(run_startup_checks(config, venue))


def test_a_trade_only_key_passes(market, tmp_path):
    check(gate_config(tmp_path), venue_for(market, TRADE_KEY))


def test_a_withdraw_capable_key_is_refused(market, tmp_path):
    with pytest.raises(StartupRefused) as refused:
        check(gate_config(tmp_path), venue_for(market, TRADE_WITHDRAW_KEY))
    assert "withdraw" in refused.value.reason


def test_a_key_without_trade_scope_is_refused(market, tmp_path):
    with pytest.raises(StartupRefused) as refused:
        check(gate_config(tmp_path), venue_for(market, READ_KEY))
    assert "trade" in refused.value.reason


class Unreachable(httpx.AsyncBaseTransport):
    async def handle_async_request(self, request):
        raise httpx.ConnectError("connection refused", request=request)


def test_an_unreachable_venue_is_refused(market, tmp_path):
    with pytest.raises(StartupRefused) as refused:
        check(gate_config(tmp_path), venue_for(market, TRADE_KEY, transport=Unreachable()))
    assert "venue" in refused.value.reason


def test_a_key_the_venue_does_not_recognise_is_refused(market, tmp_path):
    with pytest.raises(StartupRefused) as refused:
        check(gate_config(tmp_path), venue_for(market, "not-a-real-key"))
    assert "key" in refused.value.reason
    assert "not-a-real-key" not in refused.value.reason


def test_an_unwritable_store_is_refused(market, tmp_path):
    blocker = tmp_path / "not-a-folder"
    blocker.write_text("x")
    config = gate_config(tmp_path, store_path=blocker / "gate.sqlite")
    with pytest.raises(StartupRefused) as refused:
        check(config, venue_for(market, TRADE_KEY))
    assert "store" in refused.value.reason


def test_an_unwritable_audit_log_is_refused(market, tmp_path):
    blocker = tmp_path / "not-a-folder"
    blocker.write_text("x")
    config = gate_config(tmp_path, audit_path=blocker / "audit.jsonl")
    with pytest.raises(StartupRefused) as refused:
        check(config, venue_for(market, TRADE_KEY))
    assert "audit" in refused.value.reason


def test_tokens_come_from_the_environment_with_their_scopes():
    tokens = load_tokens({"GATE_TOKEN_BOT": "b-1", "GATE_TOKEN_READ": "r-1"})
    assert (tokens["b-1"].name, tokens["b-1"].scopes) == ("bot", {"trade", "read"})
    assert tokens["r-1"].scopes == {"read"}


@pytest.mark.parametrize("missing", ["GATE_TOKEN_BOT", "GATE_TOKEN_READ"])
def test_a_missing_token_variable_is_refused(missing):
    env = {"GATE_TOKEN_BOT": "b-1", "GATE_TOKEN_READ": "r-1"}
    env[missing] = ""
    with pytest.raises(ConfigError) as error:
        load_tokens(env)
    assert missing in str(error.value)


def test_two_tokens_with_the_same_secret_are_refused():
    with pytest.raises(ConfigError):
        load_tokens({"GATE_TOKEN_BOT": "same", "GATE_TOKEN_READ": "same"})


def write_yaml(tmp_path: Path, text: str) -> Path:
    path = tmp_path / "gate.yaml"
    path.write_text(text)
    return path


VALID = """
mode: pass_through
venue: {{adapter: {adapter}, base_url: "http://127.0.0.1:1", key_env: TEST_VENUE_KEY}}
store_path: "{store}"
audit_path: "{audit}"
venue_timeout_s: 2
"""


def valid_yaml(tmp_path: Path, adapter: str = "marketlab") -> str:
    return VALID.format(adapter=adapter, store=(tmp_path / "g.sqlite").as_posix(), audit=(tmp_path / "a.jsonl").as_posix())


def test_config_reads_the_key_from_the_environment_never_the_file(tmp_path):
    config = load_config(write_yaml(tmp_path, valid_yaml(tmp_path)), env={"TEST_VENUE_KEY": "k-123"})
    assert config.venue_key == "k-123"
    assert config.mode == "pass_through"


def test_config_without_an_explicit_mode_is_refused(tmp_path):
    text = valid_yaml(tmp_path).replace("mode: pass_through\n", "")
    with pytest.raises(ConfigError) as error:
        load_config(write_yaml(tmp_path, text), env={"TEST_VENUE_KEY": "k"})
    assert "mode" in str(error.value)


def test_enforcing_mode_is_not_available_in_this_release(tmp_path):
    text = valid_yaml(tmp_path).replace("pass_through", "enforcing")
    with pytest.raises(ConfigError) as error:
        load_config(write_yaml(tmp_path, text), env={"TEST_VENUE_KEY": "k"})
    assert "enforcing" in str(error.value)


@pytest.mark.parametrize("adapter", ["alpaca_paper", "live_broker", "ccxt"])
def test_adapters_other_than_marketlab_are_refused(tmp_path, adapter):
    with pytest.raises(ConfigError) as error:
        load_config(write_yaml(tmp_path, valid_yaml(tmp_path, adapter)), env={"TEST_VENUE_KEY": "k"})
    assert adapter in str(error.value)


def test_a_missing_key_variable_is_refused(tmp_path):
    with pytest.raises(ConfigError) as error:
        load_config(write_yaml(tmp_path, valid_yaml(tmp_path)), env={})
    assert "TEST_VENUE_KEY" in str(error.value)


def test_a_key_written_into_the_yaml_is_refused(tmp_path):
    text = valid_yaml(tmp_path).replace("key_env: TEST_VENUE_KEY", "key: plain-secret")
    with pytest.raises(ConfigError):
        load_config(write_yaml(tmp_path, text), env={})


def test_main_exits_2_and_names_the_reason(tmp_path, monkeypatch, capsys):
    monkeypatch.setenv("TEST_VENUE_KEY", "k-123")
    monkeypatch.setenv("GATE_TOKEN_BOT", "b-1")
    monkeypatch.setenv("GATE_TOKEN_READ", "r-1")
    code = gate_main(["--config", str(write_yaml(tmp_path, valid_yaml(tmp_path)))])
    assert code == 2
    err = capsys.readouterr().err
    assert "refused to start" in err.lower()
    assert "venue" in err.lower()
    assert "k-123" not in err


def test_main_exits_2_when_a_token_variable_is_missing(tmp_path, monkeypatch, capsys):
    monkeypatch.setenv("TEST_VENUE_KEY", "k-123")
    monkeypatch.delenv("GATE_TOKEN_BOT", raising=False)
    monkeypatch.setenv("GATE_TOKEN_READ", "r-1")
    code = gate_main(["--config", str(write_yaml(tmp_path, valid_yaml(tmp_path)))])
    assert code == 2
    assert "GATE_TOKEN_BOT" in capsys.readouterr().err
