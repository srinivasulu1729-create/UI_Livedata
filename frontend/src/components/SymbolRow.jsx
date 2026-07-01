import { useEffect, useState, useRef } from 'react';
import ChartComponent from './ChartComponent';
import { X, RefreshCw } from 'lucide-react';

const SymbolRow = ({ symbol, timeframe, onRemove, globalTick }) => {
  const [dailyData, setDailyData] = useState({ daily: [], weekly: [] });
  const [intradayData, setIntradayData] = useState({ '1min': [], '5min': [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const chartLeftRef = useRef();
  const chartRightRef = useRef();

  // Fetch data
  const fetchData = async () => {
    try {
      setLoading(true);
      setError(null);
      const urlBase = 'http://localhost:8000/api/data';
      
      const [resDaily, resIntra] = await Promise.all([
        fetch(`${urlBase}/daily?symbol=${encodeURIComponent(symbol)}`),
        fetch(`${urlBase}/intraday?symbol=${encodeURIComponent(symbol)}`)
      ]);

      if (!resDaily.ok || !resIntra.ok) {
        throw new Error('Failed to fetch data');
      }

      const dailyJson = await resDaily.json();
      const intraJson = await resIntra.json();

      setDailyData(dailyJson);
      setIntradayData(intraJson);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Initial fetch and on global tick
  useEffect(() => {
    fetchData();
  }, [symbol, globalTick]);

  // Synchronize charts
  useEffect(() => {
    if (loading || error) return;
    
    const chartLeft = chartLeftRef.current?.getChart();
    const chartRight = chartRightRef.current?.getChart();

    if (!chartLeft || !chartRight) return;

    let isSyncingLeft = false;
    let isSyncingRight = false;

    const syncCrosshair = (source, target) => (param) => {
      if (!param.point) return;
      if (source === chartLeft) {
        if (isSyncingRight) return;
        isSyncingLeft = true;
        target.setCrosshairPosition(param.point.x, param.point.y, target.series()[0]);
        isSyncingLeft = false;
      } else {
        if (isSyncingLeft) return;
        isSyncingRight = true;
        target.setCrosshairPosition(param.point.x, param.point.y, target.series()[0]);
        isSyncingRight = false;
      }
    };

    const syncLogicalRange = (source, target) => (logicalRange) => {
      if (!logicalRange) return;
      if (source === chartLeft) {
        if (isSyncingRight) return;
        isSyncingLeft = true;
        target.timeScale().setVisibleLogicalRange(logicalRange);
        isSyncingLeft = false;
      } else {
        if (isSyncingLeft) return;
        isSyncingRight = true;
        target.timeScale().setVisibleLogicalRange(logicalRange);
        isSyncingRight = false;
      }
    };

    const leftCrosshairHandler = syncCrosshair(chartLeft, chartRight);
    const rightCrosshairHandler = syncCrosshair(chartRight, chartLeft);
    const leftRangeHandler = syncLogicalRange(chartLeft, chartRight);
    const rightRangeHandler = syncLogicalRange(chartRight, chartLeft);

    chartLeft.subscribeCrosshairMove(leftCrosshairHandler);
    chartRight.subscribeCrosshairMove(rightCrosshairHandler);
    chartLeft.timeScale().subscribeVisibleLogicalRangeChange(leftRangeHandler);
    chartRight.timeScale().subscribeVisibleLogicalRangeChange(rightRangeHandler);

    return () => {
      chartLeft.unsubscribeCrosshairMove(leftCrosshairHandler);
      chartRight.unsubscribeCrosshairMove(rightCrosshairHandler);
      chartLeft.timeScale().unsubscribeVisibleLogicalRangeChange(leftRangeHandler);
      chartRight.timeScale().unsubscribeVisibleLogicalRangeChange(rightRangeHandler);
    };
  }, [loading, error, timeframe]);

  const renderContent = () => {
    if (loading && dailyData.daily.length === 0) {
      return <div className="loading"><RefreshCw className="lucide-spin" style={{marginRight: '8px'}}/> Loading {symbol}...</div>;
    }
    if (error && dailyData.daily.length === 0) {
      return <div className="error">Error loading {symbol}: {error}</div>;
    }

    const dataLeft = timeframe === 'weekly_daily' ? dailyData.weekly : intradayData['5min'];
    const titleLeft = timeframe === 'weekly_daily' ? 'Weekly' : '5 Min';
    const candlesLeft = timeframe === 'weekly_daily' ? 52 : 75;
    
    const dataRight = timeframe === 'weekly_daily' ? dailyData.daily : intradayData['1min'];
    const titleRight = timeframe === 'weekly_daily' ? 'Daily' : '1 Min';
    const candlesRight = timeframe === 'weekly_daily' ? 252 : 75;

    return (
      <div className="charts-container">
        <ChartComponent key={`${timeframe}-left`} ref={chartLeftRef} data={dataLeft} title={titleLeft} defaultVisibleCandles={candlesLeft} />
        <ChartComponent key={`${timeframe}-right`} ref={chartRightRef} data={dataRight} title={titleRight} defaultVisibleCandles={candlesRight} />
      </div>
    );
  };

  return (
    <div className="symbol-row">
      <div className="row-header">
        <div className="symbol-title">{symbol}</div>
        <button className="btn danger" onClick={() => onRemove(symbol)} title="Remove this symbol">
          <X size={18} /> Delete
        </button>
      </div>
      {renderContent()}
    </div>
  );
};

export default SymbolRow;
