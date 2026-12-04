
"""Unit tests for the Open-Meteo ingestion module."""

import sys
import unittest
from pathlib import Path
from unittest.mock import patch, MagicMock

import pandas as pd
import requests

sys.path.insert(
    0,
    str(Path(__file__).resolve().parents[1] / "src"),
)

from ingest import (
    _fetch_hourly,
    fetch_kampala_data,
    create_session,
    AIR_URL,
    MAX_RETRIES,
)


class TestIngestion(unittest.TestCase):

    def setUp(self):
        self.variables = ["pm2_5", "pm10"]

        self.payload = {
            "hourly": {
                "time": [
                    "2026-12-04T08:00",
                    "2026-12-04T09:00",
                ],
                "pm2_5": [18.3, 20.2],
                "pm10": [22.1, 25.4],
            }
        }

    def mock_response(self, mock_session, payload):
        """Configure a simulated API response."""

        response = MagicMock()
        response.json.return_value = payload

        session = mock_session.return_value.__enter__.return_value
        session.get.return_value = response

        return response

    @patch("ingest.create_session")
    def test_valid_api_response(self, mock_session):
        self.mock_response(mock_session, self.payload)

        result = _fetch_hourly(
            AIR_URL, self.variables, 2
        )

        self.assertEqual(len(result), 2)
        self.assertIn("pm2_5", result.columns)

        self.assertTrue(
            pd.api.types.is_datetime64_any_dtype(
                result["time"]
            )
        )

    @patch("ingest.create_session")
    def test_network_timeout(self, mock_session):
        session = mock_session.return_value.__enter__.return_value

        session.get.side_effect = requests.Timeout(
            "Simulated timeout"
        )

        with self.assertLogs("ingest", level="ERROR"):
            with self.assertRaises(requests.Timeout):
                _fetch_hourly(AIR_URL, self.variables, 2)

    @patch("ingest.create_session")
    def test_http_error(self, mock_session):
        response = self.mock_response(
            mock_session, self.payload
        )

        response.raise_for_status.side_effect = (
            requests.HTTPError("Simulated server error")
        )

        with self.assertLogs("ingest", level="ERROR"):
            with self.assertRaises(requests.HTTPError):
                _fetch_hourly(AIR_URL, self.variables, 2)

    @patch("ingest.create_session")
    def test_missing_hourly_data(self, mock_session):
        self.mock_response(mock_session, {})

        with self.assertRaises(ValueError):
            _fetch_hourly(AIR_URL, self.variables, 2)

    @patch("ingest.create_session")
    def test_missing_required_field(self, mock_session):
        del self.payload["hourly"]["pm2_5"]

        self.mock_response(mock_session, self.payload)

        with self.assertRaises(ValueError):
            _fetch_hourly(AIR_URL, self.variables, 2)

    @patch("ingest.create_session")
    def test_empty_dataset(self, mock_session):
        payload = {
            "hourly": {
                "time": [],
                "pm2_5": [],
                "pm10": [],
            }
        }

        self.mock_response(mock_session, payload)

        with self.assertRaises(ValueError):
            _fetch_hourly(AIR_URL, self.variables, 2)

    @patch("ingest.create_session")
    def test_duplicate_timestamps(self, mock_session):
        self.payload["hourly"]["time"] = [
            "2026-12-04T08:00",
            "2026-12-04T08:00",
        ]

        self.mock_response(mock_session, self.payload)

        with self.assertRaises(ValueError):
            _fetch_hourly(AIR_URL, self.variables, 2)

    @patch("ingest.create_session")
    def test_invalid_timestamp(self, mock_session):
        self.payload["hourly"]["time"] = [
            "2026-12-04T08:00",
            "invalid-date",
        ]

        self.mock_response(mock_session, self.payload)

        with self.assertRaises(ValueError):
            _fetch_hourly(AIR_URL, self.variables, 2)

    def test_retry_configuration(self):
        with create_session() as session:
            adapter = session.get_adapter(AIR_URL)
            retry = adapter.max_retries

            self.assertEqual(retry.total, MAX_RETRIES)
            self.assertIn(429, retry.status_forcelist)
            self.assertIn(503, retry.status_forcelist)
            self.assertIn("GET", retry.allowed_methods)
            self.assertGreater(retry.backoff_factor, 0)

    def sample_frames(self):
        times = pd.to_datetime([
            "2026-12-04 08:00:00",
            "2026-12-04 09:00:00",
        ])

        air = pd.DataFrame({
            "time": times,
            "pm2_5": [18.3, 20.2],
            "pm10": [22.1, 25.4],
            "nitrogen_dioxide": [6.1, 8.4],
            "ozone": [30.0, 32.5],
        })

        weather = pd.DataFrame({
            "time": times,
            "temperature_2m": [21.3, 22.0],
            "relative_humidity_2m": [86, 80],
            "precipitation": [0.0, 0.2],
        })

        return air, weather

    @patch("ingest._fetch_hourly")
    def test_successful_merge(self, mock_fetch):
        air, weather = self.sample_frames()

        mock_fetch.side_effect = [air, weather]

        result = fetch_kampala_data()

        self.assertEqual(len(result), 2)
        self.assertEqual(len(result.columns), 9)
        self.assertIn("is_forecast", result.columns)
        self.assertEqual(mock_fetch.call_count, 2)

    @patch("ingest._fetch_hourly")
    def test_partial_timestamp_match(self, mock_fetch):
        air, weather = self.sample_frames()

        weather = weather.iloc[:1]

        mock_fetch.side_effect = [air, weather]

        with self.assertLogs("ingest", level="WARNING"):
            result = fetch_kampala_data()

        self.assertEqual(len(result), 1)

    @patch("ingest._fetch_hourly")
    def test_no_matching_timestamps(self, mock_fetch):
        air, weather = self.sample_frames()

        weather["time"] += pd.Timedelta(days=1)

        mock_fetch.side_effect = [air, weather]

        with self.assertRaises(ValueError):
            fetch_kampala_data()


if __name__ == "__main__":
    unittest.main()
