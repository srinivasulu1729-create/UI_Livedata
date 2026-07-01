import { useState, useEffect, useRef, useCallback } from 'react';
import SymbolRow from './components/SymbolRow';
import { Plus, RefreshCw } from 'lucide-react';

function App() {
  const [symbols, setSymbols] = useState(() => {
    const saved = localStorage.getItem('trading_symbols');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        // ignore
      }
    }
    return ['IDBI'];
  });

  useEffect(() => {
    localStorage.setItem('trading_symbols', JSON.stringify(symbols));
  }, [symbols]);
  const [timeframe, setTimeframe] = useState('weekly_daily'); // 'weekly_daily' or '5min_1min'
  const [newSymbol, setNewSymbol] = useState('');
  const [globalTick, setGlobalTick] = useState(0);
  
  // Timer for HH:MM:05
  useEffect(() => {
    const checkTime = () => {
      const now = new Date();
      // If it's exactly 5 seconds past the minute, trigger a global tick
      if (now.getSeconds() === 5) {
        setGlobalTick(prev => prev + 1);
      }
    };

    // Check every second
    const intervalId = setInterval(checkTime, 1000);
    return () => clearInterval(intervalId);
  }, []);

  const handleAddSymbol = (e) => {
    e.preventDefault();
    if (!newSymbol.trim()) return;

    // Split by comma, trim whitespace, uppercase, and drop empty items
    const newSymbolsArray = newSymbol
      .split(',')
      .map(s => s.trim().toUpperCase())
      .filter(s => s !== '');

    if (newSymbolsArray.length > 0) {
      setSymbols(prevSymbols => {
        const updatedSymbols = [...prevSymbols];
        newSymbolsArray.forEach(sym => {
          if (!updatedSymbols.includes(sym)) {
            updatedSymbols.push(sym);
          }
        });
        return updatedSymbols;
      });
      setNewSymbol('');
    }
  };

  const handleRemoveSymbol = useCallback((symbolToRemove) => {
    setSymbols(prev => prev.filter(s => s !== symbolToRemove));
  }, []);

  const handleManualRefresh = () => {
    setGlobalTick(prev => prev + 1);
  };

  return (
    <>
      <header className="app-header">
        <div className="header-left">
          <div className="brand">TradingView Pro</div>
          
          <form className="symbol-input" onSubmit={handleAddSymbol}>
            <input 
              type="text" 
              placeholder="Add Symbol (e.g. 20MICRONS)" 
              value={newSymbol}
              onChange={(e) => setNewSymbol(e.target.value)}
            />
            <button type="submit" className="btn">
              <Plus size={18} /> Add
            </button>
          </form>
        </div>

        <div className="header-right">
          <button className="btn outline" onClick={handleManualRefresh} style={{ marginRight: '16px', display: 'flex', alignItems: 'center', gap: '6px' }} title="Force Refresh All">
            <RefreshCw size={16} /> Refresh
          </button>
          <div className="toggle-group">
            <button 
              className={`toggle-btn ${timeframe === 'weekly_daily' ? 'active' : ''}`}
              onClick={() => setTimeframe('weekly_daily')}
            >
              W + D
            </button>
            <button 
              className={`toggle-btn ${timeframe === '5min_1min' ? 'active' : ''}`}
              onClick={() => setTimeframe('5min_1min')}
            >
              5m + 1m
            </button>
          </div>
        </div>
      </header>

      <main className="main-content">
        {symbols.length === 0 ? (
          <div className="empty">
            No symbols added. Add a symbol above to start viewing charts.
          </div>
        ) : (
          symbols.map(symbol => (
            <SymbolRow 
              key={symbol} 
              symbol={symbol} 
              timeframe={timeframe} 
              onRemove={handleRemoveSymbol}
              globalTick={globalTick}
            />
          ))
        )}
      </main>
    </>
  );
}

export default App;
