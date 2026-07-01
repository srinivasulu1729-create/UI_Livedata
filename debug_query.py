import duckdb
query = """
SELECT "Date" as time, "Open Price" as open, "High Price" as high, 
       "Low Price" as low, "Close Price" as close, "Total Traded Quantity" as volume
FROM read_parquet('C:/Z_Srinu/WorkingDat/StocksDatabase/NSE Data/Day/market_data/symbol=KEC/*.parquet', union_by_name=true)
ORDER BY "Date" ASC
"""
try:
    df = duckdb.execute(query).df()
    print("Success")
    print(df.head())
except Exception as e:
    print("Error:", e)
