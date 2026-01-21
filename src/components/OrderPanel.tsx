import { useEffect, useRef, useMemo, useState } from 'react';
import { useTradeStore } from '../store/tradeStore';

export const OrderPanel = () => {
  const orderedBlockIds = useTradeStore((state) => state.orderedBlockIds);
  const addOrderedBlockId = useTradeStore((state) => state.addOrderedBlockId);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // 鼠标悬停状态
  const [hoveredBlockIndex, setHoveredBlockIndex] = useState<number | null>(null);

  const totalItems = 200;
  // 固定方块大小和间距
  const BLOCK_SIZE = 100;
  const GAP = 2; // m-[1px] * 2

  const gridItems = useMemo(() => {
    return Array.from({ length: totalItems }).map((_, i) => {
      const multiplier = (Math.random() * 5 + 1).toFixed(2);
      return {
        id: `block_${i}`,
        index: i,
        multiplier: `${multiplier}X`,
      };
    });
  }, []);

  // 1. 处理 Resize
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const resizeObserver = new ResizeObserver(entries => {
      const { width, height } = entries[0].contentRect;
      const dpr = window.devicePixelRatio || 1;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;

      // Resize 后请求重绘
      render();
    });
    resizeObserver.observe(container);

    return () => resizeObserver.disconnect();
  }, []);

  // 2. 绘制函数
  const render = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const width = canvas.width / dpr;

    // 计算列数
    // p-[1px] => padding 1
    const padding = 1;
    const availableWidth = width - padding * 2;
    // 每个块实际占用空间: 100 + 2 (margin)
    const itemFullSize = BLOCK_SIZE + GAP;
    const cols = Math.floor(availableWidth / itemFullSize);

    // 清空画布
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.translate(padding, padding); // 考虑 padding

    gridItems.forEach((item, i) => {
      const row = Math.floor(i / cols);
      const col = i % cols;
      const x = col * itemFullSize + 1; // +1 for margin-left
      const y = row * itemFullSize + 1; // +1 for margin-top

      const isOrdered = orderedBlockIds.has(item.id);
      const isHovered = hoveredBlockIndex === i;

      // 绘制方块背景
      ctx.beginPath();
      // 使用 roundRect 绘制圆角 (如果浏览器支持，否则用 rect)
      if (ctx.roundRect) {
        ctx.roundRect(x, y, BLOCK_SIZE, BLOCK_SIZE, isOrdered ? 4 : 0);
      } else {
        ctx.rect(x, y, BLOCK_SIZE, BLOCK_SIZE);
      }

      if (isOrdered) {
        ctx.fillStyle = '#FEF9C3'; // bg-yellow-100
        ctx.strokeStyle = '#FACC15'; // border-yellow-400
        ctx.lineWidth = 1;
        ctx.fill();
        ctx.stroke();

        // Shadow effect simulation (simple)
        // Canvas shadow is expensive, maybe skip for performance or use simple one
        // ctx.shadowColor = 'rgba(250, 204, 21, 0.2)';
        // ctx.shadowBlur = 10;
      } else {
        if (isHovered) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.1)'; // hover:bg-white/10
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)'; // hover:border-white/20
        } else {
          ctx.fillStyle = 'transparent';
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)'; // border-white/5
        }
        ctx.lineWidth = 1;
        ctx.fill();
        ctx.stroke();
      }

      // 绘制文字
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const centerX = x + BLOCK_SIZE / 2;
      const centerY = y + BLOCK_SIZE / 2;

      if (isOrdered) {
        // Amount ($5)
        ctx.fillStyle = '#713F12'; // text-yellow-900
        ctx.font = 'bold 12px ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont';
        ctx.fillText('$5', centerX, centerY - 8);

        // Multiplier
        ctx.fillStyle = 'rgba(113, 63, 18, 0.7)'; // opacity-70
        ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas';
        ctx.fillText(item.multiplier, centerX, centerY + 8);
      } else {
        // Multiplier only
        ctx.fillStyle = isHovered ? '#D1D5DB' : '#6B7280'; // gray-300 : gray-500
        ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas';
        ctx.fillText(item.multiplier, centerX, centerY);
      }
    });

    ctx.restore();
  };

  // 3. 监听状态变化重绘
  useEffect(() => {
    render();
  }, [orderedBlockIds, hoveredBlockIndex, gridItems]);

  // 4. 处理点击和悬停
  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const index = getBlockIndexAt(x, y);
    if (index !== -1 && index < gridItems.length) {
      const item = gridItems[index];
      if (!orderedBlockIds.has(item.id)) {
        addOrderedBlockId(item.id);
      }
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const index = getBlockIndexAt(x, y);
    if (index !== hoveredBlockIndex) {
      setHoveredBlockIndex(index);
    }
  };

  const handleMouseLeave = () => {
    setHoveredBlockIndex(null);
  };

  const getBlockIndexAt = (mouseX: number, mouseY: number): number => {
    const canvas = canvasRef.current;
    if (!canvas) return -1;

    // Reverse calculation of layout
    const width = canvas.offsetWidth; // use offsetWidth for CSS pixels
    const padding = 1;
    const availableWidth = width - padding * 2;
    const itemFullSize = BLOCK_SIZE + GAP;
    const cols = Math.floor(availableWidth / itemFullSize);

    // Adjust for padding
    const relX = mouseX - padding;
    const relY = mouseY - padding;

    if (relX < 0 || relY < 0) return -1;

    const col = Math.floor(relX / itemFullSize);
    const row = Math.floor(relY / itemFullSize);

    // Check if within the actual block area (exclude gap/margin)
    const blockRelX = relX % itemFullSize;
    const blockRelY = relY % itemFullSize;

    // margin is 1px on each side of the block effectively in the gap calculation
    // In render: x = col * itemFullSize + 1
    // So block starts at +1 and ends at +1+100
    if (blockRelX < 1 || blockRelX > 1 + BLOCK_SIZE) return -1;
    if (blockRelY < 1 || blockRelY > 1 + BLOCK_SIZE) return -1;

    return row * cols + col;
  };

  return (
    <div className="h-full w-full flex flex-col bg-black/20 backdrop-blur-sm relative overflow-hidden">
      {/* 顶部标题 - 固定 */}
      <div className="h-8 flex-none flex items-center justify-end px-2 text-xs text-gray-400 bg-gradient-to-b from-black/40 to-transparent z-20">
        <span>Payout</span>
      </div>

      {/* Canvas 区域 */}
      <div ref={containerRef} className="flex-1 overflow-hidden relative z-10 cursor-pointer">
        <canvas
          ref={canvasRef}
          onClick={handleCanvasClick}
          onMouseMove={handleMouseMove}
          onMouseLeave={handleMouseLeave}
          className="block w-full h-full"
        />
      </div>

      {/* 底部操作栏 - 固定 */}
      <div className="h-12 flex-none flex items-center justify-between px-4 border-t border-white/10 bg-black/80 backdrop-blur-md z-20">
        <div className="text-xs text-gray-400">
          Balance: <span className="text-white font-bold">$2,992.0</span>
        </div>
        <button className="bg-pink-600 hover:bg-pink-500 text-white text-xs px-4 py-1.5 rounded-full transition-colors shadow-lg shadow-pink-600/20">
          Deposit
        </button>
      </div>
    </div>
  );
};
