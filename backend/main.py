from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from data_service import get_daily_data, get_intraday_data

app = FastAPI(title="Trading Charts API")

# Allow CORS for local frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/api/data/daily")
def daily_data(symbol: str):
    df_daily, df_weekly = get_daily_data(symbol)
    if df_daily is None or df_weekly is None:
        raise HTTPException(status_code=404, detail="Data not found")
    
    # NaN replacement for JSON
    df_daily = df_daily.fillna('null')
    df_weekly = df_weekly.fillna('null')

    return {
        "daily": df_daily.to_dict(orient='records'),
        "weekly": df_weekly.to_dict(orient='records')
    }

@app.get("/api/data/intraday")
def intraday_data(symbol: str):
    df_1min, df_5min = get_intraday_data(symbol)
    if df_1min is None or df_5min is None:
        raise HTTPException(status_code=404, detail="Data not found")
    
    df_1min = df_1min.fillna('null')
    df_5min = df_5min.fillna('null')

    return {
        "1min": df_1min.to_dict(orient='records'),
        "5min": df_5min.to_dict(orient='records')
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
