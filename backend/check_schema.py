import duckdb
conn = duckdb.connect()
df = conn.execute("DESCRIBE SELECT * FROM read_parquet('C:/Z_Srinu/WorkingDat/StocksDatabase/NSE Data/Day/market_data/symbol=IDBI/*.parquet')").df()
print([col.encode('ascii', 'ignore').decode() for col in df['column_name'].tolist()])
