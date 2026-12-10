"""Shared pytest fixtures for the FreshLanka tests.

* The ML service code is imported from "ML Services" (read-only).
* POST /prices writes to a TEMPORARY copy of data/price_updates.csv, so the real
  data file is never changed.
* record_actual(id, text) stores the "Actual Result" text used in the Excel file.
* Live tests (tests that call real running services) are skipped unless RUN_LIVE_TESTS=1.
"""
import json
import os
import sys
import tempfile

import pytest

TESTING = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(TESTING)
ML_DIR = os.path.join(ROOT, "ML Services")
REPORTS = os.environ.get("FL_REPORT_DIR", os.path.join(TESTING, "reports"))
TEST_DATA = os.path.join(TESTING, "test_data")
sys.path.insert(0, ML_DIR)

os.environ.setdefault("LOKY_MAX_CPU_COUNT", str(max(1, (os.cpu_count() or 2) - 1)))
os.environ.pop("ML_ADMIN_KEY", None)          # price upload is off unless a test turns it on

_ACTUALS = {}


def pytest_collection_modifyitems(config, items):
    live = os.environ.get("RUN_LIVE_TESTS") == "1"
    skip_live = pytest.mark.skip(reason="live test: set RUN_LIVE_TESTS=1 and start the services")
    for item in items:
        if "live" in item.keywords and not live:
            item.add_marker(skip_live)


def pytest_sessionfinish(session, exitstatus):
    if _ACTUALS:
        os.makedirs(os.path.join(REPORTS, "actual"), exist_ok=True)
        with open(os.path.join(REPORTS, "actual", f"python_{os.getpid()}.json"), "w", encoding="utf-8") as f:
            json.dump(_ACTUALS, f, indent=1, ensure_ascii=False)


@pytest.fixture
def record_actual():
    def _rec(test_id, text):
        _ACTUALS[test_id] = " ".join(str(text).split())[:300]
    return _rec


@pytest.fixture(scope="session")
def pf():
    import price_features
    return price_features


@pytest.fixture(scope="session")
def ml_api(pf):
    """The real FastAPI app with the real trained model (loaded once)."""
    real_updates = pf.UPDATES_FILE
    tmp = tempfile.mkdtemp(prefix="fl_test_")
    pf.UPDATES_FILE = os.path.join(tmp, "price_updates.csv")
    if os.path.exists(real_updates):                  # start from the same data as the real service
        import shutil
        shutil.copy(real_updates, pf.UPDATES_FILE)
    import predict_api
    predict_api.reload_data()
    yield predict_api
    pf.UPDATES_FILE = real_updates


@pytest.fixture(scope="session")
def client(ml_api):
    from fastapi.testclient import TestClient
    return TestClient(ml_api.app)


@pytest.fixture
def restore_ml_data(ml_api, pf):
    """For tests that upload prices: put the temporary data file back afterwards."""
    before = open(pf.UPDATES_FILE, "rb").read() if os.path.exists(pf.UPDATES_FILE) else None
    yield
    if before is None:
        if os.path.exists(pf.UPDATES_FILE):
            os.remove(pf.UPDATES_FILE)
    else:
        open(pf.UPDATES_FILE, "wb").write(before)
    os.environ.pop("ML_ADMIN_KEY", None)
    os.environ.pop("FRESHLANKA_TODAY", None)
    ml_api.reload_data()
