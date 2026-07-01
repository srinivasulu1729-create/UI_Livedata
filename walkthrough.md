# Trading Charts Application Completed

I have successfully built and started the trading charts application according to the updated plan.

## Architecture Highlights
- **Backend (FastAPI)**: Running on port `8000`. It utilizes `duckdb` for extremely fast querying of the historical Parquet files directly from your `market_data` and `1min_data` directories. DataFrames are cached in memory so the 1-minute poll is efficient.
- **Frontend (React + Vite)**: Running on port `5173`. We used `lightweight-charts` for high-performance canvas rendering.
- **Auto-Sync Timer**: The app triggers a data refresh strictly at `05` seconds past every minute.

## UI / UX
- **Premium Aesthetics**: A responsive dark theme with subtle glassmorphism and the `Inter` font.
- **Dual Charts**: Every symbol added appears as a row with two synchronized charts. 
- **Synchronization**: Hovering or zooming on one chart mirrors exactly on the adjacent chart, allowing for easy multi-timeframe analysis.
- **Indicators**: The charts cleanly display the 4 EMAs: 10 (Blue), 20 (Red), 50 (Green), and 200 (White).

## How to Test
1. Open your browser and navigate to `http://localhost:5173`.
2. In the "Add Symbol" input box, type a symbol exactly as it appears in the folder/file names (e.g., `20MICRONS`).
3. Click **Add**.
4. You will see the Weekly & Daily charts load side-by-side.
5. Use the **W + D / 5m + 1m** toggle at the top right to switch timeframes.
6. Observe the network tab or just wait; the app will automatically fetch fresh data every minute at `HH:MM:05`.

> [!TIP]
> The servers are currently running in the background. You can start using the application immediately!
