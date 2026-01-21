import axios from 'axios';

export interface KlineData {
  openTime: number;
  open: string;
  high: string;
  low: string;
  close: string;
  volume: string;
  closeTime: number;
  quoteVolume: string;
  trades: number;
  takerBuyBaseVolume: string;
  takerBuyQuoteVolume: string;
}

export interface TickerPrice {
  symbol: string;
  price: string;
}

export interface TradeBlock {
  id: string;
  price: number;
  value: number;
  change: number;
  volume: number;
}

class BinanceService {
  private baseUrl = 'https://api.binance.com/api/v3';
  private ws: WebSocket | null = null;
  private wsConnections: Map<string, WebSocket> = new Map();

  /**
   * 获取 K 线数据
   */
  async getKlines(
    symbol: string,
    interval: string = '1m',
    limit: number = 100
  ): Promise<KlineData[]> {
    try {
      const response = await axios.get(`${this.baseUrl}/klines`, {
        params: {
          symbol: symbol.toUpperCase(),
          interval,
          limit,
        },
      });

      return response.data.map((kline: any[]) => ({
        openTime: kline[0],
        open: kline[1],
        high: kline[2],
        low: kline[3],
        close: kline[4],
        volume: kline[5],
        closeTime: kline[6],
        quoteVolume: kline[7],
        trades: kline[8],
        takerBuyBaseVolume: kline[9],
        takerBuyQuoteVolume: kline[10],
      }));
    } catch (error) {
      console.error('获取 K 线数据失败:', error);
      throw error;
    }
  }

  /**
   * 获取当前价格
   */
  async getPrice(symbol: string): Promise<string> {
    try {
      const response = await axios.get(`${this.baseUrl}/ticker/price`, {
        params: {
          symbol: symbol.toUpperCase(),
        },
      });
      return response.data.price;
    } catch (error) {
      console.error('获取价格失败:', error);
      throw error;
    }
  }

  /**
   * 获取多个交易对价格
   */
  async getPrices(symbols: string[]): Promise<TickerPrice[]> {
    try {
      const response = await axios.get(`${this.baseUrl}/ticker/price`);
      const allPrices = response.data as TickerPrice[];
      return allPrices.filter((p) =>
        symbols.some((s) => p.symbol === s.toUpperCase())
      );
    } catch (error) {
      console.error('获取价格列表失败:', error);
      throw error;
    }
  }

  /**
   * 订阅 WebSocket 实时价格
   */
  subscribePrice(symbol: string, callback: (price: string) => void) {
    const streamName = `${symbol.toLowerCase()}@ticker`;
    const streamId = `price_${symbol}`;

    // 使用币安流式 API（更简单直接）
    const ws = new WebSocket(`wss://stream.binance.com:9443/ws/${streamName}`);

    ws.onopen = () => {
      console.log(`价格流已连接: ${symbol}`);
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.c) {
          callback(data.c); // c 是当前价格
        }
      } catch (error) {
        console.error('解析价格数据失败:', error);
      }
    };

    ws.onerror = (error) => {
      console.error('价格流错误:', error);
    };

    ws.onclose = () => {
      console.log('价格流已关闭，尝试重连...');
      setTimeout(() => {
        this.subscribePrice(symbol, callback);
      }, 3000);
    };

    // 保存 WebSocket 引用以便清理
    if (!this.wsConnections.has(streamId)) {
      this.wsConnections.set(streamId, ws);
    }
  }

  /**
   * 订阅 K 线数据流
   */
  subscribeKline(
    symbol: string,
    interval: string,
    callback: (kline: KlineData) => void
  ) {
    const streamName = `${symbol.toLowerCase()}@kline_${interval}`;
    const streamId = `kline_${symbol}_${interval}`;

    // 使用币安流式 API
    const ws = new WebSocket(`wss://stream.binance.com:9443/ws/${streamName}`);

    ws.onopen = () => {
      console.log(`K 线流已连接: ${symbol} ${interval}`);
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.k && data.k.x) {
          // x 为 true 表示 K 线已关闭
          const k = data.k;
          callback({
            openTime: k.t,
            open: k.o,
            high: k.h,
            low: k.l,
            close: k.c,
            volume: k.v,
            closeTime: k.T,
            quoteVolume: k.q,
            trades: k.n,
            takerBuyBaseVolume: k.V,
            takerBuyQuoteVolume: k.Q,
          });
        }
      } catch (error) {
        console.error('解析 K 线数据失败:', error);
      }
    };

    ws.onerror = (error) => {
      console.error('K 线流错误:', error);
    };

    ws.onclose = () => {
      console.log('K 线流已关闭，尝试重连...');
      setTimeout(() => {
        this.subscribeKline(symbol, interval, callback);
      }, 3000);
    };

    // 保存 WebSocket 引用以便清理
    if (!this.wsConnections.has(streamId)) {
      this.wsConnections.set(streamId, ws);
    }
  }

  /**
   * 断开 WebSocket
   */
  disconnect() {
    // 关闭所有 WebSocket 连接
    this.wsConnections.forEach((ws) => {
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.close();
      }
    });
    this.wsConnections.clear();
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }

  /**
   * 模拟交易（实际项目中需要连接币安交易 API）
   */
  async executeTrade(
    symbol: string,
    side: 'BUY' | 'SELL',
    quantity: number,
    price: number
  ): Promise<{ success: boolean; orderId?: string; message?: string }> {
    // 注意：实际交易需要 API 密钥和签名
    // 这里只是模拟
    console.log(`执行交易: ${side} ${quantity} ${symbol} @ ${price}`);

    return new Promise((resolve) => {
      setTimeout(() => {
        resolve({
          success: true,
          orderId: `ORDER_${Date.now()}`,
          message: '交易成功（模拟）',
        });
      }, 500);
    });
  }
}

export const binanceService = new BinanceService();

