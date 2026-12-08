"""Runs the price-forecast service tests (ML-01 to ML-16), which now live with the
service in "ML Services/tests/test_ml_service.py", and copies the results here
(Backend/tests/ml_results.json) for Appendix A.

Run from anywhere:  python Backend/tests/test_ml_service.py
(use the Python environment of "ML Services", where its requirements are installed)
"""
import os
import shutil
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ML = os.path.normpath(os.path.join(HERE, "..", "..", "ML Services"))
code = subprocess.call([sys.executable, os.path.join(ML, "tests", "test_ml_service.py")], cwd=ML)
src = os.path.join(ML, "model", "ml_service_test_results.json")
if os.path.exists(src):
    shutil.copy(src, os.path.join(HERE, "ml_results.json"))
sys.exit(code)
