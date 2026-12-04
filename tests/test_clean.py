
"""Unit tests for the environmental data cleaning module."""

import sys
import unittest
from pathlib import Path

import pandas as pd

sys.path.insert(
    0,
    str(Path(__file__).resolve().parents[1] / "src"),
)

from clean import clean_data, DataValidationError


class TestCleanData(unittest.TestCase):

    def setUp(self):
        """Create a fresh sample dataset before each test."""

        self.df = pd.DataFrame({
            "time": [
                "2026-12-04 08:00:00",
                "2026-12-04 09:00:00",
            ],
            "pm2_5": [18.3, 20.2],
            "pm10": [22.1, 25.4],
            "nitrogen_dioxide": [6.1, 8.4],
            "ozone": [30.0, 32.5],
            "temperature_2m": [21.3, 22.0],
            "relative_humidity_2m": [86, 80],
            "precipitation": [0.0, 0.2],
            "is_forecast": [False, False],
        })

    def test_valid_data(self):
        result = clean_data(self.df)
        self.assertEqual(len(result), 2)

    def test_empty_dataset(self):
        with self.assertRaises(DataValidationError):
            clean_data(pd.DataFrame())

    def test_missing_column(self):
        df = self.df.drop(columns=["pm2_5"])

        with self.assertRaises(DataValidationError):
            clean_data(df)

    def test_duplicate_timestamp(self):
        self.df.loc[1, "time"] = self.df.loc[0, "time"]

        with self.assertRaises(DataValidationError):
            clean_data(self.df)

    def test_invalid_timestamp(self):
        self.df.loc[0, "time"] = "invalid-date"

        with self.assertRaises(DataValidationError):
            clean_data(self.df)

    def test_negative_pollution(self):
        self.df.loc[0, "pm2_5"] = -10

        with self.assertRaises(DataValidationError):
            clean_data(self.df)

    def test_invalid_humidity(self):
        self.df.loc[0, "relative_humidity_2m"] = 110

        with self.assertRaises(DataValidationError):
            clean_data(self.df)

    def test_negative_precipitation(self):
        self.df.loc[0, "precipitation"] = -1

        with self.assertRaises(DataValidationError):
            clean_data(self.df)

    def test_numeric_conversion(self):
        self.df["pm2_5"] = ["18.3", "20.2"]

        result = clean_data(self.df)

        self.assertTrue(
            pd.api.types.is_numeric_dtype(result["pm2_5"])
        )

    def test_missing_values_preserved(self):
        self.df.loc[0, "pm2_5"] = None

        with self.assertLogs("clean", level="WARNING"):
            result = clean_data(self.df)

        self.assertTrue(pd.isna(result.loc[0, "pm2_5"]))

    def test_invalid_forecast_label(self):
        self.df["is_forecast"] = ["yes", "no"]

        with self.assertRaises(DataValidationError):
            clean_data(self.df)

    def test_chronological_sorting(self):
        df = self.df.iloc[::-1]

        result = clean_data(df)

        self.assertTrue(
            result["time"].is_monotonic_increasing
        )

    def test_original_data_not_modified(self):
        original = self.df.copy(deep=True)

        clean_data(self.df)

        pd.testing.assert_frame_equal(self.df, original)

    def test_infinite_value(self):
        self.df.loc[0, "pm2_5"] = float("inf")

        with self.assertRaises(DataValidationError):
            clean_data(self.df)


if __name__ == "__main__":
    unittest.main()
