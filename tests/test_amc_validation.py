import sys
from pathlib import Path

# Keep the repository root importable in GitHub Actions and local pytest runs.

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from amc_api import DEFAULT_WEIGHTS, _normalise_objective, _normalise_weights


def test_all_ten_objectives_normalize():
    objectives = {
        "conservacion": "conservacion",
        "restauracion": "restauracion",
        "aptitud urbana": "expansion_urbana",
        "riesgo de deforestacion": "riesgo_deforestacion",
        "conectividad ecologica": "conectividad_ecologica",
        "aptitud agroforestal": "aptitud_agroforestal",
        "conservacion hidrica": "priorizacion_hidrica",
        "degradacion vegetal": "degradacion_vegetal",
        "presion antropica": "presion_antropica",
        "susceptibilidad a inundaciones": "susceptibilidad_inundaciones",
    }
    for raw, expected in objectives.items():
        assert _normalise_objective(raw) == expected


def test_weight_normalization_includes_hand():
    selected = ["clc", "water", "slope", "hand"]
    normalized = _normalise_weights(
        {"clc": 20, "water": 30, "slope": 20, "hand": 30},
        selected,
    )
    assert set(normalized) == set(selected)
    assert abs(sum(normalized.values()) - 1.0) < 1e-12
    assert normalized["hand"] == 0.30


def test_zero_weight_allowed_but_two_positive_required():
    selected = ["clc", "protected", "water"]
    normalized = _normalise_weights(
        {"clc": 50, "protected": 0, "water": 50},
        selected,
    )
    assert normalized["protected"] == 0
    try:
        _normalise_weights({"clc": 100, "protected": 0}, ["clc", "protected"])
    except ValueError:
        pass
    else:
        raise AssertionError("Debe rechazar menos de dos criterios con peso positivo")


def test_unknown_objective_is_rejected():
    try:
        _normalise_objective("modelo inventado")
    except ValueError:
        pass
    else:
        raise AssertionError("Debe rechazar objetivos no reconocidos")
