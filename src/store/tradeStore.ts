import { create } from 'zustand';
import { KlineData, TradeBlock } from '../services/binance';

export interface MinuteBlock {
  minuteTimestamp: number; // 分钟时间戳（整分钟）
  price: number;
  blocks: Array<{
    id: string;
    price: number;
    value: number;
    change: number;
    volume: number;
  }>;
}

interface TradeState {
  // 当前交易对
  symbol: string;
  setSymbol: (symbol: string) => void;

  // 当前价格
  currentPrice: number;
  setCurrentPrice: (price: number) => void;

  // K 线数据（按分钟组织）
  klines: KlineData[];
  setKlines: (klines: KlineData[]) => void;
  addKline: (kline: KlineData) => void;

  // 按分钟组织的交易块
  minuteBlocks: MinuteBlock[];
  addMinuteBlock: (block: MinuteBlock) => void;
  updateMinuteBlock: (minuteTimestamp: number, price: number) => void;

  // 交易块数据（保留兼容）
  tradeBlocks: TradeBlock[];
  setTradeBlocks: (blocks: TradeBlock[]) => void;

  // 价格历史（用于图表）
  priceHistory: { time: number; price: number }[];
  addPricePoint: (time: number, price: number) => void;

  // 交易历史
  tradeHistory: Array<{
    id: string;
    symbol: string;
    side: 'BUY' | 'SELL';
    price: number;
    quantity: number;
    time: number;
    blockId?: string; // 关联的交易块ID
  }>;
  addTrade: (trade: TradeState['tradeHistory'][0]) => void;
  
  // 已下单的块ID集合
  orderedBlockIds: Set<string>;
  addOrderedBlockId: (blockId: string) => void;

  // UI 状态
  isLoading: boolean;
  setLoading: (loading: boolean) => void;
}

export const useTradeStore = create<TradeState>((set) => ({
  symbol: 'BTCUSDT',
  setSymbol: (symbol) => set({ symbol }),

  currentPrice: 0,
  setCurrentPrice: (price) => set({ currentPrice: price }),

  klines: [],
  setKlines: (klines) => set({ klines }),
  addKline: (kline) =>
    set((state) => {
      const newKlines = [...state.klines];
      // 检查是否已存在相同时间的K线
      const existingIndex = newKlines.findIndex(
        (k) => k.openTime === kline.openTime
      );
      if (existingIndex >= 0) {
        newKlines[existingIndex] = kline;
      } else {
        newKlines.push(kline);
      }
      // 按时间排序并保留最近100条
      return {
        klines: newKlines
          .sort((a, b) => a.openTime - b.openTime)
          .slice(-100),
      };
    }),

  minuteBlocks: [],
  addMinuteBlock: (block) =>
    set((state) => {
      const existing = state.minuteBlocks.find(
        (b) => b.minuteTimestamp === block.minuteTimestamp
      );
      if (existing) {
        // 只有当价格真正变化时才更新
        if (Math.abs(existing.price - block.price) > 0.01) {
          return {
            minuteBlocks: state.minuteBlocks.map((b) =>
              b.minuteTimestamp === block.minuteTimestamp ? block : b
            ),
          };
        }
        // 价格没有变化，不更新状态
        return state;
      }
      // 新块，直接添加
      return {
        minuteBlocks: [...state.minuteBlocks, block]
          .sort((a, b) => a.minuteTimestamp - b.minuteTimestamp)
          .slice(-60), // 保留最近60分钟
      };
    }),
  updateMinuteBlock: (minuteTimestamp, price) =>
    set((state) => {
      const existing = state.minuteBlocks.find(
        (b) => b.minuteTimestamp === minuteTimestamp
      );
      // 只有当价格真正变化时才更新
      if (existing && Math.abs(existing.price - price) > 0.01) {
        return {
          minuteBlocks: state.minuteBlocks.map((block) =>
            block.minuteTimestamp === minuteTimestamp
              ? { ...block, price }
              : block
          ),
        };
      }
      // 没有变化，返回原状态
      return state;
    }),

  tradeBlocks: [],
  setTradeBlocks: (blocks) => set({ tradeBlocks: blocks }),

  priceHistory: [],
  addPricePoint: (time, price) =>
    set((state) => ({
      priceHistory: [...state.priceHistory.slice(-199), { time, price }], // 保留最近 200 个点
    })),

  tradeHistory: [],
  addTrade: (trade) =>
    set((state) => ({
      tradeHistory: [trade, ...state.tradeHistory].slice(0, 50), // 保留最近 50 笔
    })),

  orderedBlockIds: new Set<string>(),
  addOrderedBlockId: (blockId) =>
    set((state) => {
      const newSet = new Set(state.orderedBlockIds);
      newSet.add(blockId);
      return { orderedBlockIds: newSet };
    }),

  isLoading: false,
  setLoading: (loading) => set({ isLoading: loading }),
}));

