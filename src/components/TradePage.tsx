import { UnifiedCanvas } from './UnifiedCanvas';

export const TradePage = () => {
  return (
    <div className="h-full w-full relative">
      <UnifiedCanvas />

      {/* 可以在这里添加浮动 UI 元素，如果 Canvas 无法满足复杂的 HTML 需求 */}
      <div className="absolute top-4 left-4 z-10 flex items-center gap-2 pointer-events-none">
        <div className="bg-black/40 backdrop-blur-md border border-white/10 rounded-full px-4 py-1.5 flex items-center gap-2 text-white">
          <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse"></span>
          <span className="font-mono font-bold text-lg">BTC/USDT</span>
        </div>
      </div>
    </div>
  );
};
