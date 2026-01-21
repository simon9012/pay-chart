import { useEffect } from 'react';
import { useTradeStore } from './store/tradeStore';
import { binanceService } from './services/binance';
import { TradePage } from './components/TradePage';

function App() {
  const {
    symbol,
    setCurrentPrice,
    setKlines,
    addKline,
    addPricePoint,
    setLoading,
  } = useTradeStore();

  useEffect(() => {
    setLoading(true);

    // 初始化：获取 K 线数据（改为 1 秒 K 线）
    const initData = async () => {
      try {
        const klines = await binanceService.getKlines(symbol, '1s', 100);
        setKlines(klines);

        // 初始化价格历史
        klines.forEach((kline) => {
          addPricePoint(kline.openTime, parseFloat(kline.close));
        });

        // 设置当前价格
        if (klines.length > 0) {
          const currentPrice = parseFloat(klines[klines.length - 1].close);
          setCurrentPrice(currentPrice);
        }
      } catch (error) {
        console.error('初始化数据失败:', error);
      } finally {
        setLoading(false);
      }
    };

    initData();

    // 订阅实时价格
    binanceService.subscribePrice(symbol, (price) => {
      const priceNum = parseFloat(price);
      setCurrentPrice(priceNum);
      addPricePoint(Date.now(), priceNum);
    });

    // 订阅 K 线更新（1 秒 K 线）
    binanceService.subscribeKline(symbol, '1s', (kline) => {
      addKline(kline);
      const price = parseFloat(kline.close);
      setCurrentPrice(price);
      addPricePoint(kline.closeTime, price);
    });

    return () => {
      binanceService.disconnect();
    };
  }, [symbol, setCurrentPrice, setKlines, addKline, addPricePoint, setLoading]);

  return (
    <div className="h-screen w-screen bg-[#2D1B2E] text-white overflow-hidden">
      <TradePage />
    </div>
  );
}

export default App;
