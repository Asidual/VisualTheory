"""Visual Theory exercise driver: runs learner code and test functions in a fresh namespace.

Loaded once into Pyodide; called as vt_run(user_code, tests_code) -> JSON string.

Each run gets a fresh globals dict, and the interpreter-wide state a learner is most likely to change
(builtins, replaced entries of sys.modules, the recursion limit, NumPy error and print settings) is put back afterwards, so
one experiment cannot change the outcome of a later "Check". Attributes set on other modules are not reset.
"""
import builtins
import io
import json
import sys
import traceback

try:
    import numpy as _np
except ImportError:  # CPython without NumPy (driver unit tests)
    _np = None

USER_FILE = "<exercise>"
TESTS_FILE = "<tests>"
MAX_OUTPUT_CHARS = 40_000

_NP_ERR = _np.geterr() if _np else None
_NP_PRINT = _np.get_printoptions() if _np else None


def _error_info(exc, filename):
    frames = [f for f in traceback.extract_tb(exc.__traceback__) if f.filename == filename]
    line = frames[-1].lineno if frames else getattr(exc, "lineno", None)
    message = "".join(traceback.format_exception_only(type(exc), exc)).strip()
    return {"line": line, "message": message}


def _limit_output(text):
    """Keeps the head and the tail of very long output (a print inside a long loop)."""
    if len(text) <= MAX_OUTPUT_CHARS:
        return text
    half = MAX_OUTPUT_CHARS // 2
    omitted = len(text) - 2 * half
    return text[:half] + f"\n... ({omitted} characters omitted / caratteri omessi) ...\n" + text[-half:]


def _snapshot():
    return dict(vars(builtins)), dict(sys.modules), sys.getrecursionlimit()


def _restore(snapshot):
    saved_builtins, saved_modules, recursion_limit = snapshot
    sys.setrecursionlimit(recursion_limit)
    current = vars(builtins)
    for name in [n for n in current if n not in saved_builtins]:
        del current[name]
    for name, value in saved_builtins.items():
        if current.get(name) is not value:
            current[name] = value
    # Modules imported during the run stay (re-importing extension modules such as NumPy is unsafe);
    # only entries that were replaced or removed are put back.
    for name, module in saved_modules.items():
        if sys.modules.get(name) is not module:
            sys.modules[name] = module
    if _np is not None:
        _np.seterr(**_NP_ERR)
        _np.set_printoptions(**_NP_PRINT)


def vt_run(user_code, tests_code=""):
    buffer = io.StringIO()
    saved = sys.stdout, sys.stderr
    snapshot = _snapshot()
    sys.stdout = sys.stderr = buffer
    namespace = {"__name__": "__main__"}
    result = {"status": "ok", "stdout": "", "error": None, "tests": []}
    try:
        try:
            exec(compile(user_code, USER_FILE, "exec"), namespace)
        except BaseException as exc:
            result["status"] = "error"
            result["error"] = _error_info(exc, USER_FILE)
        if result["status"] == "ok" and tests_code:
            before = set(namespace)
            try:
                exec(compile(tests_code, TESTS_FILE, "exec"), namespace)
            except BaseException as exc:
                result["status"] = "error"
                result["error"] = _error_info(exc, TESTS_FILE)
            else:
                tests = [(n, f) for n, f in namespace.items()
                         if n.startswith("test_") and callable(f) and n not in before]
                for name, fn in tests:
                    entry = {"name": name, "doc": (fn.__doc__ or "").strip(), "passed": True, "message": ""}
                    try:
                        fn()
                    except AssertionError as exc:
                        entry["passed"] = False
                        entry["message"] = str(exc)
                    except BaseException as exc:
                        entry["passed"] = False
                        entry["message"] = _error_info(exc, USER_FILE)["message"]
                    result["tests"].append(entry)
    finally:
        sys.stdout, sys.stderr = saved
        _restore(snapshot)
    result["stdout"] = _limit_output(buffer.getvalue())
    return json.dumps(result)
