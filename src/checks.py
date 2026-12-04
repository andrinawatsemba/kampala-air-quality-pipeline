
"""Monitor the quality of hourly environmental model estimates."""

import sys
from contextlib import closing

import pandas as pd

from load import get_connection


TZ = "Africa/Kampala"
WINDOW_HOURS = 48
MAX_STALE_HOURS = 6
MAX_NULL_SHARE = 0.10

# Project-specific plausibility thresholds,
# not official health or regulatory limits.
VALUE_RANGES = {
    "pm2_5": (0, 500),
    "pm10": (0, 600),
    "nitrogen_dioxide": (0, 500),
    "ozone": (0, 600),
    "temperature_2m": (5, 40),
    "relative_humidity_2m": (0, 100),
    "precipitation": (0, 100),
}


def current_time():
    """Return the current timezone-naive Kampala timestamp."""

    return pd.Timestamp.now(tz=TZ).tz_localize(None)


def load_recent() -> pd.DataFrame:
    """Retrieve the latest 48 hours of non-forecast records."""

    sql = """
        SELECT *
        FROM air_quality_hourly
        WHERE is_forecast = false
          AND time >= %s
          AND time <= %s
        ORDER BY time
    """

    end = current_time().floor("h")
    start = end - pd.Timedelta(hours=WINDOW_HOURS - 1)

    with closing(get_connection()) as conn:
        with conn.cursor() as cur:
            cur.execute(
                sql,
                (
                    start.to_pydatetime(),
                    end.to_pydatetime(),
                ),
            )

            columns = [c.name for c in cur.description]

            return pd.DataFrame(
                cur.fetchall(),
                columns=columns,
            )


def check_freshness(df):
    """Check whether the latest record is sufficiently recent."""

    if df.empty:
        return False, "no non-forecast records available"

    now = current_time()

    age = (
        now - df["time"].max()
    ).total_seconds() / 3600

    passed = 0 <= age <= MAX_STALE_HOURS

    return passed, (
        f"newest record is {age:.1f} hours old "
        f"(limit {MAX_STALE_HOURS})"
    )


def check_no_gaps(df):
    """Check completeness across the entire expected window."""

    if df.empty:
        return False, "no data to check"

    end = current_time().floor("h")
    start = end - pd.Timedelta(hours=WINDOW_HOURS - 1)

    expected = pd.date_range(
        start=start,
        end=end,
        freq="h",
    )

    missing = expected.difference(df["time"])

    return len(missing) == 0, (
        f"{len(missing)} missing hours "
        f"out of {WINDOW_HOURS} expected"
    )


def check_nulls(df):
    """Check that missing measurements remain below the limit."""

    if df.empty:
        return False, "no data to check"

    shares = df[list(VALUE_RANGES)].isna().mean()

    bad = shares[shares > MAX_NULL_SHARE]

    detail = (
        "all columns OK"
        if bad.empty
        else "too many nulls in: " + ", ".join(bad.index)
    )

    return bad.empty, detail


def check_ranges(df):
    """Identify measurements outside plausible ranges."""

    if df.empty:
        return False, "no data to check"

    problems = []

    for col, (low, high) in VALUE_RANGES.items():
        n_bad = int(
            ((df[col] < low) | (df[col] > high)).sum()
        )

        if n_bad:
            problems.append(
                f"{col}: {n_bad} values outside {low}-{high}"
            )

    return (
        not problems,
        "; ".join(problems) or "all values in range",
    )


CHECKS = [
    ("Freshness", check_freshness),
    ("No missing hours", check_no_gaps),
    ("Null share", check_nulls),
    ("Value ranges", check_ranges),
]


def main() -> int:
    """Execute all quality checks and report their results."""

    df = load_recent()
    failed = 0

    for name, check in CHECKS:
        passed, detail = check(df)

        status = "PASS" if passed else "FAIL"

        print(f"[{status}] {name}: {detail}")

        failed += not passed

    print(
        f"\n{len(CHECKS) - failed}/{len(CHECKS)} checks passed"
    )

    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
