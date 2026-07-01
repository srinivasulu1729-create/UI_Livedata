import os
import duckdb
import pandas as pd
import datetime

# Directories
DAILY_DATA_DIR = r"C:\Z_Srinu\WorkingDat\StocksDatabase\NSE Data\Day\market_data"
INTRADAY_DATA_DIR = r"C:\Z_Srinu\WorkingDat\Antigravity\Flyers Streaming\1min_data"

# Cache structures
# { symbol: {"df_daily": pd.DataFrame, "df_weekly": pd.DataFrame, "last_updated": datetime} }
cache_daily = {}
# { symbol: {"df_1min": pd.DataFrame, "df_5min": pd.DataFrame, "last_updated": datetime, "last_timestamp": datetime} }
cache_intraday = {}

def calculate_emas(df, column='close'):
    if df is None or df.empty or column not in df.columns:
        return df
    
    df['ema_10'] = df[column].ewm(span=10, adjust=False).mean()
    df['ema_20'] = df[column].ewm(span=20, adjust=False).mean()
    df['ema_50'] = df[column].ewm(span=50, adjust=False).mean()
    df['ema_200'] = df[column].ewm(span=200, adjust=False).mean()
    return df

def get_daily_data(symbol: str):
    global cache_daily
    now = datetime.datetime.now()

    # For daily data, we assume it updates once a day. We can cache it for the current day.
    # To be safe, let's refresh if it's been more than an hour since last load.
    if symbol in cache_daily:
        if (now - cache_daily[symbol]['last_updated']).total_seconds() < 3600:
            return cache_daily[symbol]['df_daily'], cache_daily[symbol]['df_weekly']

    symbol_dir = os.path.join(DAILY_DATA_DIR, f"symbol={symbol}")
    if not os.path.exists(symbol_dir):
        return None, None

    # Query all parquet files for this symbol using DuckDB
    query = f"""
        SELECT "Date" as time, "Open Price" as open, "High Price" as high, 
               "Low Price" as low, "Close Price" as close, "Total Traded Quantity" as volume,
               "Deliverable Qty" as delivery_volume
        FROM read_parquet('{symbol_dir}/*.parquet', union_by_name=true)
    """
    try:
        conn = duckdb.connect()
        df = conn.execute(query).df()
        conn.close()
    except Exception as e:
        print(f"Error reading daily data for {symbol}: {e}")
        return None, None

    if df.empty:
        return None, None

    # Clean numeric columns (they might be strings with commas due to schema union)
    for col in ['open', 'high', 'low', 'close', 'volume', 'delivery_volume']:
        df[col] = pd.to_numeric(df[col].astype(str).str.replace(',', '').str.replace('-', ''), errors='coerce').fillna(0)

    df['time'] = pd.to_datetime(df['time'])
    df = df.sort_values('time').set_index('time')
    
    # Calculate EMAs for Daily
    df = calculate_emas(df)
    
    # Calculate rolling max volumes
    df['vol_max_90d'] = df['volume'].rolling('90D').max()
    df['vol_max_1y'] = df['volume'].rolling('365D').max()
    df['vol_max_3y'] = df['volume'].rolling('1095D').max()

    df['is_max_90d'] = (df['volume'] >= df['vol_max_90d']) & (df['volume'] > 0)
    df['is_max_1y'] = (df['volume'] >= df['vol_max_1y']) & (df['volume'] > 0)
    df['is_max_3y'] = (df['volume'] >= df['vol_max_3y']) & (df['volume'] > 0)
    
    # Resample to Weekly
    # 'W-FRI' resamples to weekly ending on Friday
    df_weekly = df.resample('W-FRI').agg({
        'open': 'first',
        'high': 'max',
        'low': 'min',
        'close': 'last',
        'volume': 'sum',
        'delivery_volume': 'sum'
    }).dropna()
    
    # Calculate EMAs for Weekly
    df_weekly = calculate_emas(df_weekly)
    
    # Calculate rolling max volumes for Weekly
    df_weekly['vol_max_90d'] = df_weekly['volume'].rolling('90D').max()
    df_weekly['vol_max_1y'] = df_weekly['volume'].rolling('365D').max()
    df_weekly['vol_max_3y'] = df_weekly['volume'].rolling('1095D').max()

    df_weekly['is_max_90d'] = (df_weekly['volume'] >= df_weekly['vol_max_90d']) & (df_weekly['volume'] > 0)
    df_weekly['is_max_1y'] = (df_weekly['volume'] >= df_weekly['vol_max_1y']) & (df_weekly['volume'] > 0)
    df_weekly['is_max_3y'] = (df_weekly['volume'] >= df_weekly['vol_max_3y']) & (df_weekly['volume'] > 0)

    # Format for JSON response
    df_daily_out = df.reset_index()
    df_daily_out['time'] = df_daily_out['time'].dt.strftime('%Y-%m-%d')
    df_daily_out = df_daily_out.drop_duplicates(subset=['time'], keep='last')
    
    df_weekly_out = df_weekly.reset_index()
    df_weekly_out['time'] = df_weekly_out['time'].dt.strftime('%Y-%m-%d')
    df_weekly_out = df_weekly_out.drop_duplicates(subset=['time'], keep='last')

    cache_daily[symbol] = {
        'df_daily': df_daily_out,
        'df_weekly': df_weekly_out,
        'last_updated': now
    }

    return df_daily_out, df_weekly_out

def get_intraday_data(symbol: str):
    global cache_intraday
    now = datetime.datetime.now()
    
    symbol_formatted = f"NSE:{symbol}-EQ"
    symbol_formatted_fallback = f"NSE:{symbol}"

    # We need to fetch intraday data.
    # We maintain the cache and only fetch new records to avoid re-calculating EMAs on everything if possible,
    # OR simply re-query using duckdb for the last 5 days. DuckDB is fast enough that querying 5 days of 1min 
    # data for one symbol might take only a few milliseconds. Let's try DuckDB on the last 5 days first.
    # If performance is an issue, we can optimize. The user specifically suggested duckdb.
    
    # Let's get the list of parquet files and sort them.
    if not os.path.exists(INTRADAY_DATA_DIR):
        return None, None

    files = [f for f in os.listdir(INTRADAY_DATA_DIR) if f.endswith('.parquet')]
    files.sort()
    # Take the last 5 days
    recent_files = files[-5:] if len(files) >= 5 else files
    file_paths = [os.path.join(INTRADAY_DATA_DIR, f).replace('\\', '/') for f in recent_files]
    
    if not file_paths:
        return None, None

    # Construct the file paths list string for duckdb
    files_str = ', '.join([f"'{fp}'" for fp in file_paths])
    
    query = f"""
        SELECT timestamp as time, open, high, low, close, volume
        FROM read_parquet([{files_str}])
        WHERE symbol IN ('{symbol_formatted}', '{symbol_formatted_fallback}')
        ORDER BY timestamp ASC
    """
    
    try:
        conn = duckdb.connect()
        df = conn.execute(query).df()
        conn.close()
    except Exception as e:
        print(f"Error reading intraday data for {symbol}: {e}")
        return None, None

    if df.empty:
        return None, None

    df['time'] = pd.to_datetime(df['time'])
    
    # We only care about data if it has changed. But DuckDB query takes maybe 10-50ms.
    # For now, let's process the whole 5 days. We can optimize to true incremental cache later if needed.
    
    df = df.set_index('time')
    
    # Clean duplicates if any
    df = df[~df.index.duplicated(keep='last')]
    
    # Calculate 1min EMAs
    df_1min = calculate_emas(df.copy())
    
    # Resample to 5min
    df_5min = df.resample('5min').agg({
        'open': 'first',
        'high': 'max',
        'low': 'min',
        'close': 'last',
        'volume': 'sum'
    }).dropna()
    
    # Calculate 5min EMAs
    df_5min = calculate_emas(df_5min)

    # Convert timestamp to unix timestamp (seconds) for lightweight-charts
    df_1min_out = df_1min.reset_index()
    df_1min_out['time'] = df_1min_out['time'].apply(lambda x: int(x.timestamp()))
    df_1min_out = df_1min_out.drop_duplicates(subset=['time'], keep='last')
    
    df_5min_out = df_5min.reset_index()
    df_5min_out['time'] = df_5min_out['time'].apply(lambda x: int(x.timestamp()))
    df_5min_out = df_5min_out.drop_duplicates(subset=['time'], keep='last')

    cache_intraday[symbol] = {
        'df_1min': df_1min_out,
        'df_5min': df_5min_out,
        'last_updated': now
    }

    return df_1min_out, df_5min_out
