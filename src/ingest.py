
"""Fetch hourly air quality and weather data for Kampala from Open-Meteo."""

import logging

import pandas as pd
import requests
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry


LAT, LON = 0.3476, 32.5825
TIMEZONE = "Africa/Kampala"

AIR_URL = "https://air-quality-api.open-meteo.com/v1/air-quality"
WEATHER_URL = "https://api.open-meteo.com/v1/forecast"

REQUEST_TIMEOUT = 30
MAX_RETRIES = 3

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(message)s",
)

log = logging.getLogger(__name__)


def create_session() -> requests.Session:
    """Create an HTTP session with automatic retries."""

    retry = Retry(
        total=MAX_RETRIES,
        backoff_factor=1,
        status_forcelist=[429, 500, 502, 503, 504],
        allowed_methods=["GET"],
        respect_retry_after_header=True,
    )

    adapter = HTTPAdapter(max_retries=retry)

    session = requests.Session()
    session.mount("https://", adapter)

    return session


def _fetch_hourly(
    url: str,
    variables: list[str],
    past_days: int,
) -> pd.DataFrame:
    """Fetch and validate hourly data from an Open-Meteo endpoint."""

    params = {
        "latitude": LAT,
        "longitude": LON,
        "hourly": ",".join(variables),
        "past_days": past_days,
        "forecast_days": 1,
        "timezone": TIMEZONE,
    }

    try:
        with create_session() as session:
            response = session.get(
                url,
                params=params,
                timeout=REQUEST_TIMEOUT,
            )

            response.raise_for_status()
            payload = response.json()

    except requests.RequestException as exc:
        log.error("API request failed for %s: %s", url, exc)
        raise

    if not isinstance(payload, dict):
        raise ValueError("Invalid API response format")

    hourly = payload.get("hourly")

    if not isinstance(hourly, dict) or not hourly:
        raise ValueError("API response contains no hourly data")

    expected_columns = {"time", *variables}
    missing_columns = expected_columns - set(hourly)

    if missing_columns:
        raise ValueError(
            f"Missing API fields: {sorted(missing_columns)}"
        )

    df = pd.DataFrame(hourly)

    if df.empty:
        raise ValueError("API returned an empty dataset")

    df["time"] = pd.to_datetime(df["time"], errors="raise")

    if df["time"].isna().any():
        raise ValueError("API returned missing timestamps")

    if df["time"].duplicated().any():
        raise ValueError("API returned duplicate timestamps")

    log.info("Fetched %d rows from %s", len(df), url)

    return df


def fetch_kampala_data(past_days: int = 2) -> pd.DataFrame:
    """Combine hourly air quality and weather data."""

    air = _fetch_hourly(
        AIR_URL,
        ["pm2_5", "pm10", "nitrogen_dioxide", "ozone"],
        past_days,
    )

    weather = _fetch_hourly(
        WEATHER_URL,
        ["temperature_2m", "relative_humidity_2m", "precipitation"],
        past_days,
    )

    merged = air.merge(
        weather,
        on="time",
        how="inner",
        validate="one_to_one",
    )

    if merged.empty:
        raise ValueError("No matching air quality and weather records")

    if len(merged) != len(air) or len(merged) != len(weather):
        log.warning(
            "Timestamp mismatch: air=%d, weather=%d, merged=%d",
            len(air),
            len(weather),
            len(merged),
        )

    merged = merged.sort_values("time").reset_index(drop=True)

    now = pd.Timestamp.now(tz=TIMEZONE).tz_localize(None)
    merged["is_forecast"] = merged["time"] > now

    log.info(
        "Fetched %d hourly rows (%s to %s)",
        len(merged),
        merged["time"].min(),
        merged["time"].max(),
    )

    return merged


if __name__ == "__main__":
    data = fetch_kampala_data()

    print(data.head())
    print(data.dtypes)
    print("Missing values per column:\n", data.isna().sum())
