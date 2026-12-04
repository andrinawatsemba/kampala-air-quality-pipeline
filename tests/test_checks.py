
"""Unit tests for environmental data quality monitoring."""

import sys
import unittest
from pathlib import Path
from unittest.mock import patch, MagicMock

import pandas as pd

sys.path.insert(
    0,
    str(Path(__file__).resolve().parents[1] / "src"),
)

from checks import (
    check_freshness,
    check_no_gaps,
    check_nulls,
    check_ranges,
    load_recent,
    main,
    WINDOW_HOURS,
    MAX_STALE_HOURS,
)


class TestQualityChecks(unittest.TestCase):

    def setUp(self):
        """Use a fixed clock to make tests reproducible."""

        self.now = pd.Timestamp("2026-12-04 16:30:00")

        self.clock = patch(
            "checks.current_time",
            return_value=self.now,
        )

        self.clock.start()
        self.addCleanup(self.clock.stop)

        self.df = pd.DataFrame({
            "time": pd.date_range(
                end=self.now.floor("h"),
                periods=WINDOW_HOURS,
                freq="h",
            ),
            "pm2_5": 18.3,
            "pm10": 22.1,
            "nitrogen_dioxide": 6.1,
            "ozone": 30.0,
            "temperature_2m": 21.3,
            "relative_humidity_2m": 86,
            "precipitation": 0.0,
            "is_forecast": False,
        })

    def test_fresh_data(self):
        passed, detail = check_freshness(self.df)

        self.assertTrue(passed)

    def test_stale_data(self):
        self.df["time"] -= pd.Timedelta(
            hours=MAX_STALE_HOURS + 1
        )

        passed, detail = check_freshness(self.df)

        self.assertFalse(passed)

    def test_future_timestamp(self):
        self.df["time"] += pd.Timedelta(hours=2)

        passed, detail = check_freshness(self.df)

        self.assertFalse(passed)

    def test_complete_hourly_window(self):
        passed, detail = check_no_gaps(self.df)

        self.assertTrue(passed)

    def test_missing_internal_hour(self):
        df = self.df.drop(index=10)

        passed, detail = check_no_gaps(df)

        self.assertFalse(passed)
        self.assertIn("1 missing hours", detail)

    def test_missing_start_of_window(self):
        df = self.df.iloc[3:]

        passed, detail = check_no_gaps(df)

        self.assertFalse(passed)
        self.assertIn("3 missing hours", detail)

    def test_missing_end_of_window(self):
        df = self.df.iloc[:-2]

        passed, detail = check_no_gaps(df)

        self.assertFalse(passed)
        self.assertIn("2 missing hours", detail)

    def test_no_null_values(self):
        passed, detail = check_nulls(self.df)

        self.assertTrue(passed)

    def test_acceptable_null_share(self):
        self.df.loc[0, "pm2_5"] = None

        passed, detail = check_nulls(self.df)

        self.assertTrue(passed)

    def test_excessive_null_share(self):
        self.df.loc[:10, "pm2_5"] = None

        passed, detail = check_nulls(self.df)

        self.assertFalse(passed)
        self.assertIn("pm2_5", detail)

    def test_valid_measurement_ranges(self):
        passed, detail = check_ranges(self.df)

        self.assertTrue(passed)

    def test_invalid_pollution_range(self):
        self.df.loc[0, "pm2_5"] = -10

        passed, detail = check_ranges(self.df)

        self.assertFalse(passed)
        self.assertIn("pm2_5", detail)

    def test_invalid_humidity_range(self):
        self.df.loc[0, "relative_humidity_2m"] = 120

        passed, detail = check_ranges(self.df)

        self.assertFalse(passed)

    def test_empty_dataset(self):
        empty = self.df.iloc[:0]

        checks = [
            check_freshness,
            check_no_gaps,
            check_nulls,
            check_ranges,
        ]

        for check in checks:
            with self.subTest(check=check.__name__):
                passed, detail = check(empty)

                self.assertFalse(passed)

    @patch("checks.load_recent")
    @patch("builtins.print")
    def test_success_exit_code(self, mock_print, mock_load):
        mock_load.return_value = self.df

        self.assertEqual(main(), 0)

    @patch("checks.load_recent")
    @patch("builtins.print")
    def test_failure_exit_code(self, mock_print, mock_load):
        mock_load.return_value = self.df.iloc[:2]

        self.assertEqual(main(), 1)

    @patch("checks.get_connection")
    def test_database_connection_closed(self, mock_connect):
        conn = MagicMock()
        cursor = conn.cursor.return_value.__enter__.return_value

        column = MagicMock()
        column.name = "time"

        cursor.description = [column]
        cursor.fetchall.return_value = [
            (self.now.floor("h").to_pydatetime(),)
        ]

        mock_connect.return_value = conn

        result = load_recent()

        self.assertEqual(len(result), 1)
        conn.close.assert_called_once()

    @patch("checks.get_connection")
    def test_query_uses_expected_window(self, mock_connect):
        conn = MagicMock()
        cursor = conn.cursor.return_value.__enter__.return_value

        column = MagicMock()
        column.name = "time"

        cursor.description = [column]
        cursor.fetchall.return_value = []

        mock_connect.return_value = conn

        load_recent()

        sql, params = cursor.execute.call_args.args

        start, end = params

        self.assertIn("is_forecast = false", sql)

        self.assertEqual(
            pd.Timestamp(end),
            self.now.floor("h"),
        )

        self.assertEqual(
            pd.Timestamp(end) - pd.Timestamp(start),
            pd.Timedelta(hours=WINDOW_HOURS - 1),
        )


if __name__ == "__main__":
    unittest.main()
