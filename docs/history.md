# Optional historical inputs

Ordinary use requires only the first-run download. This optional source utility can enrich historical earnings and announcement dates from files you already have permission to use. The release contains no historical supplement.

- Place compatible [ZipLime earnings calendar](https://huggingface.co/datasets/ZipLime/earnings-calendar) files named `earnings.parquet` and `announcements.parquet` in an input folder.
- Place [SEC EDGAR](https://www.sec.gov/search-filings/edgar-application-programming-interfaces) annual and quarterly `us-gaap/EarningsPerShareDiluted/USD-per-shares` JSON frames inside its `frames` subfolder, with their original names such as `CY2021Q2.json`.
- Close StockLens. Point `STOCKLENS_HOME` to a test library using the same environment variable for both the importer and desktop app. The importer otherwise defaults to `~/.stocklens`, which can differ from the desktop's application data location.
- In the project environment run `python import_history.py PATH_TO_INPUT_FOLDER`. The script writes three local Parquet tables to the library's `history` folder. Launch StockLens and select **Update data** to recalculate.
- Use only trusted files. An issuer, filing, period and currency match is required for many historical observations. Estimated figures can contain gaps and should be checked against the issuer.
