import { useEffect, useRef, useImperativeHandle, forwardRef } from 'react';
import { createChart, CrosshairMode, CandlestickSeries, LineSeries, HistogramSeries, createSeriesMarkers } from 'lightweight-charts';

const ChartComponent = forwardRef(({ data, title, primaryScale = true, defaultVisibleCandles }, ref) => {
  const chartContainerRef = useRef();
  const chartRef = useRef(null);
  const seriesRefs = useRef({});
  const hasInitializedZoom = useRef(false);

  useImperativeHandle(ref, () => ({
    getChart: () => chartRef.current,
  }));

  // Initialize Chart ONCE
  useEffect(() => {
    if (!chartContainerRef.current) return;

    const chart = createChart(chartContainerRef.current, {
      layout: {
        background: { type: 'solid', color: '#ffffff' },
        textColor: '#1e293b',
      },
      grid: {
        vertLines: { color: 'rgba(51, 65, 85, 0.4)' },
        horzLines: { color: 'rgba(51, 65, 85, 0.4)' },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
      },
      rightPriceScale: {
        visible: primaryScale,
        borderColor: 'rgba(51, 65, 85, 0.8)',
      },
      timeScale: {
        borderColor: 'rgba(51, 65, 85, 0.8)',
        timeVisible: true,
        secondsVisible: false,
        rightOffset: defaultVisibleCandles ? Math.ceil(defaultVisibleCandles * 0.1) : 10,
      },
      autoSize: true,
    });

    chartRef.current = chart;



    const candlestickSeries = chart.addSeries(CandlestickSeries, {
      upColor: '#26a69a',
      downColor: '#ef5350',
      borderVisible: false,
      wickUpColor: '#26a69a',
      wickDownColor: '#ef5350',
    });

    const ema10Series = chart.addSeries(LineSeries, { color: '#3b82f6', lineWidth: 1, crosshairMarkerVisible: false, lastValueVisible: false, priceLineVisible: false });
    const ema20Series = chart.addSeries(LineSeries, { color: '#ef4444', lineWidth: 1, crosshairMarkerVisible: false, lastValueVisible: false, priceLineVisible: false });
    const ema50Series = chart.addSeries(LineSeries, { color: '#22c55e', lineWidth: 1, crosshairMarkerVisible: false, lastValueVisible: false, priceLineVisible: false });
    const ema200Series = chart.addSeries(LineSeries, { color: '#000000', lineWidth: 2, crosshairMarkerVisible: false, lastValueVisible: false, priceLineVisible: false });

    const volumeSeries = chart.addSeries(HistogramSeries, {
      color: '#add8e6', // light blue
      priceFormat: { type: 'volume' },
      priceScaleId: '', // overlay
    });

    const deliverySeries = chart.addSeries(HistogramSeries, {
      color: '#00008b', // dark blue
      priceFormat: { type: 'volume' },
      priceScaleId: '', // overlay
    });

    // Apply overlay margins AFTER series are added to the overlay scale
    chart.priceScale('').applyOptions({
      scaleMargins: {
        top: 0.85, // Only use the bottom 15% for volume bars
        bottom: 0,
      },
    });

    seriesRefs.current = { candlestickSeries, ema10Series, ema20Series, ema50Series, ema200Series, volumeSeries, deliverySeries };

    return () => {
      chart.remove();
      chartRef.current = null;
    };
  }, [primaryScale]);

  // Update Data when data changes
  useEffect(() => {
    if (!chartRef.current || !data || data.length === 0) return;

    const { candlestickSeries, ema10Series, ema20Series, ema50Series, ema200Series, volumeSeries, deliverySeries } = seriesRefs.current;

    const formattedData = data.map(item => ({
      time: item.time,
      open: item.open,
      high: item.high,
      low: item.low,
      close: item.close,
    })).filter(d => d.open !== 'null' && d.time !== 'null');

    candlestickSeries.setData(formattedData);

    const volData = [];
    const delData = [];
    const markers = [];

    data.forEach(item => {
      if (item.time === 'null' || item.time == null) return;
      
      const time = item.time;
      if (item.volume !== undefined && item.volume !== null && item.volume !== 'null' && !isNaN(item.volume)) {
         volData.push({ time, value: item.volume });
         
         if (item.is_max_3y || item.is_max_1y || item.is_max_90d) {
            let markerColor = '#000000'; // black for 90d
            if (item.is_max_3y) markerColor = '#ef4444'; // red
            else if (item.is_max_1y) markerColor = '#22c55e'; // green

            let volM = (item.volume / 1000000).toFixed(1) + 'M';
            markers.push({
               time,
               position: 'aboveBar',
               color: markerColor,
               shape: 'text',
               text: volM,
               size: 1, 
            });
         }
      }
      if (item.delivery_volume !== undefined && item.delivery_volume !== null && item.delivery_volume !== 'null' && !isNaN(item.delivery_volume)) {
         delData.push({ time, value: item.delivery_volume });
      }
    });

    volumeSeries.setData(volData);
    deliverySeries.setData(delData);
    
    if (markers.length > 0) {
      if (!seriesRefs.current.volumeMarkers) {
        seriesRefs.current.volumeMarkers = createSeriesMarkers(volumeSeries);
      }
      seriesRefs.current.volumeMarkers.setMarkers(markers);
    } else if (seriesRefs.current.volumeMarkers) {
      seriesRefs.current.volumeMarkers.setMarkers([]);
    }

    const formatEMA = (emaKey) => {
      return data
        .map(item => ({ time: item.time, value: item[emaKey] }))
        .filter(d => d.value !== 'null' && d.value != null && !isNaN(d.value) && d.time !== 'null');
    };

    ema10Series.setData(formatEMA('ema_10'));
    ema20Series.setData(formatEMA('ema_20'));
    ema50Series.setData(formatEMA('ema_50'));
    ema200Series.setData(formatEMA('ema_200'));

    if (!hasInitializedZoom.current) {
      if (defaultVisibleCandles && formattedData.length > 0) {
        const total = formattedData.length;
        chartRef.current.timeScale().setVisibleLogicalRange({
          from: Math.max(0, total - defaultVisibleCandles),
          to: total - 1,
        });
      } else {
        chartRef.current.timeScale().fitContent();
      }
      hasInitializedZoom.current = true;
    }
  }, [data, defaultVisibleCandles]);

  return (
    <div className="chart-wrapper">
      <div className="chart-title">{title}</div>
      {/* Legend */}
      <div className="legend">
        <div className="legend-item"><div className="legend-color" style={{backgroundColor: '#3b82f6'}}></div>10 EMA</div>
        <div className="legend-item"><div className="legend-color" style={{backgroundColor: '#ef4444'}}></div>20 EMA</div>
        <div className="legend-item"><div className="legend-color" style={{backgroundColor: '#22c55e'}}></div>50 EMA</div>
        <div className="legend-item"><div className="legend-color" style={{backgroundColor: '#000000'}}></div>200 EMA</div>
      </div>
      <div ref={chartContainerRef} className="chart-container" />
    </div>
  );
});

export default ChartComponent;
