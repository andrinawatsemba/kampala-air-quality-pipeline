
"""Validate and clean hourly environmental data before storage."""

import logging

import numpy as np
import pandas as pd

log = logging.getLogger(__name__)

NUMERIC_COLUMNS = [
    "pm2_5",
    "pm10",
    "nitrogen_dioxide",
    "ozone",
    "temperature_2m",
    "relative_humidity_2m",
    "precipitation",
]

REQUIRED_COLUMNS = [
    "time",
    *NUMERIC_COLUMNS,
    "is_forecast",
]

NON_NEGATIVE_COLUMNS = [
    "pm2_5",
    "pm10",
    "nitrogen_dioxide",
    "ozone",
    "precipitation",
]


class DataValidationError(ValueError):
    """Raised when environmental data fails validation."""


def clean_data(df: pd.DataFrame) -> pd.DataFrame:
    """Validate, normalize and sort hourly environmental records."""

    if df.empty:
        raise DataValidationError("Dataset is empty")

    missing_columns = set(REQUIRED_COLUMNS) - set(df.columns)

    if missing_columns:
        raise DataValidationError(
            f"Missing required columns: {sorted(missing_columns)}"
        )

    # Work on a copy to preserve the original dataset.
    cleaned = df[REQUIRED_COLUMNS].copy()

    # Validate timestamps using an explicit ISO8601 format.
    try:
        cleaned["time"] = pd.to_datetime(
            cleaned["time"],
            format="ISO8601",
            errors="raise",
        )
    except (ValueError, TypeError) as exc:
        raise DataValidationError("Invalid timestamps") from exc

    if cleaned["time"].isna().any():
        raise DataValidationError("Missing timestamps")

    if cleaned["time"].dt.tz is not None:
        raise DataValidationError(
            "Expected timezone-naive Kampala timestamps"
        )

    if cleaned["time"].duplicated().any():
        raise DataValidationError("Duplicate timestamps detected")

    if (cleaned["time"] != cleaned["time"].dt.floor("h")).any():
        raise DataValidationError("Timestamps must be hourly")

    # Normalize numeric measurements.
    for column in NUMERIC_COLUMNS:
        try:
            cleaned[column] = pd.to_numeric(
                cleaned[column], errors="raise"
            )
        except (ValueError, TypeError) as exc:
            raise DataValidationError(
                f"Invalid numeric values in {column}"
            ) from exc

        if np.isinf(cleaned[column]).any():
            raise DataValidationError(
                f"Infinite values detected in {column}"
            )

    # Pollution concentrations and rainfall cannot be negative.
    for column in NON_NEGATIVE_COLUMNS:
        if (cleaned[column] < 0).any():
            raise DataValidationError(
                f"Negative values detected in {column}"
            )

    # Validate humidity.
    humidity = cleaned["relative_humidity_2m"]

    if ((humidity < 0) | (humidity > 100)).any():
        raise DataValidationError(
            "Relative humidity must be between 0 and 100"
        )

    if (humidity.dropna() % 1 != 0).any():
        raise DataValidationError(
            "Relative humidity must contain whole numbers"
        )

    # Nullable integer type matches our PostgreSQL schema.
    cleaned["relative_humidity_2m"] = humidity.astype("Int64")

    # Validate forecast labels.
    if (
        not pd.api.types.is_bool_dtype(cleaned["is_forecast"])
        or cleaned["is_forecast"].isna().any()
    ):
        raise DataValidationError(
            "is_forecast must contain valid boolean values"
        )

    # Preserve missing measurements but report them.
    for column in NUMERIC_COLUMNS:
        missing_count = int(cleaned[column].isna().sum())

        if missing_count:
            log.warning(
                "%s contains %d missing values",
                column,
                missing_count,
            )

    # Report gaps without inventing replacement records.
    expected_hours = pd.date_range(
        start=cleaned["time"].min(),
        end=cleaned["time"].max(),
        freq="h",
    )

    missing_hours = expected_hours.difference(cleaned["time"])

    if len(missing_hours):
        log.warning(
            "Dataset contains %d missing hours",
            len(missing_hours),
        )

    cleaned = cleaned.sort_values("time").reset_index(drop=True)

    log.info("Validated and cleaned %d hourly rows", len(cleaned))

    return cleaned
