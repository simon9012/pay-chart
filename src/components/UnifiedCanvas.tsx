import { useEffect, useRef, useState } from 'react';
import { useTradeStore } from '../store/tradeStore';

// 常量定义
const COLUMN_WIDTH = 100; // 每列宽度
const ROW_HEIGHT = 100;   // 每行高度
const KLINE_INTERVAL = 60 * 1000; // 1分钟

export const UnifiedCanvas = () => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const { klines, currentPrice, orderedBlockIds, addOrderedBlockId } = useTradeStore();

    // 鼠标位置Ref (避免 React 重渲染导致闪烁)
    const mousePosRef = useRef<{ x: number, y: number } | null>(null);

    // 视口偏移量 (用于平滑滚动)
    const scrollOffsetRef = useRef(0);

    // 生成未来区块数据的缓存
    // key: column_index, value: array of blocks
    const futureBlocksRef = useRef<Map<number, any[]>>(new Map());

    // 辅助函数：获取或生成区块数据
    const getBlocksForColumn = (colIndex: number, rows: number) => {
        if (!futureBlocksRef.current.has(colIndex)) {
            const blocks = Array.from({ length: rows }).map((_, r) => ({
                id: `col_${colIndex}_row_${r}`,
                multiplier: (Math.random() * 5 + 1).toFixed(2) + 'X',
                rowIndex: r,
                colIndex: colIndex
            }));
            futureBlocksRef.current.set(colIndex, blocks);
        }
        return futureBlocksRef.current.get(colIndex)!;
    };

    useEffect(() => {
        const canvas = canvasRef.current;
        const container = containerRef.current;
        if (!canvas || !container) return;

        let animationFrameId: number;

        // 尺寸处理
        const updateSize = () => {
            const { width, height } = container.getBoundingClientRect();
            const dpr = window.devicePixelRatio || 1;
            canvas.width = width * dpr;
            canvas.height = height * dpr;
            canvas.style.width = `${width}px`;
            canvas.style.height = `${height}px`;
        };

        const resizeObserver = new ResizeObserver(updateSize);
        resizeObserver.observe(container);

        // 渲染循环
        const render = () => {
            const ctx = canvas.getContext('2d');
            if (!ctx) return;

            const dpr = window.devicePixelRatio || 1;
            const width = canvas.width / dpr;
            const height = canvas.height / dpr;
            const mousePos = mousePosRef.current;

            // 1. 计算时间进度和偏移
            const now = Date.now();
            let currentKlineIndex = 0;
            let progress = 0;

            if (klines.length > 0) {
                const lastKline = klines[klines.length - 1];
                // 确保 openTime 是毫秒
                const openTime = lastKline.openTime;
                // 计算当前 K 线是第几个
                currentKlineIndex = Math.floor(openTime / KLINE_INTERVAL);
                progress = Math.min(1, Math.max(0, (now - openTime) / KLINE_INTERVAL));
            } else {
                currentKlineIndex = Math.floor(now / KLINE_INTERVAL);
            }

            // Head 在世界坐标系中的 X 位置
            const headWorldX = (currentKlineIndex + progress) * COLUMN_WIDTH;

            // 我们希望 Head 位于屏幕右侧约 60% 处
            const targetScreenX = width * 0.6;
            const targetScrollX = headWorldX - targetScreenX;

            // 平滑滚动
            if (Math.abs(scrollOffsetRef.current - targetScrollX) > 1000) {
                scrollOffsetRef.current = targetScrollX;
            } else {
                scrollOffsetRef.current += (targetScrollX - scrollOffsetRef.current) * 0.1;
            }

            const scrollX = scrollOffsetRef.current;

            // 清空画布
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            ctx.save();
            ctx.scale(dpr, dpr);

            // 2. 绘制网格和区块 (Order Blocks)
            const startColIndex = Math.floor(scrollX / COLUMN_WIDTH);
            const endColIndex = Math.floor((scrollX + width) / COLUMN_WIDTH) + 1;
            const rows = Math.ceil(height / ROW_HEIGHT);

            for (let c = startColIndex; c <= endColIndex; c++) {
                const colX = c * COLUMN_WIDTH - scrollX;

                // 绘制网格列线
                ctx.beginPath();
                ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
                ctx.lineWidth = 1;
                ctx.moveTo(colX, 0);
                ctx.lineTo(colX, height);
                ctx.stroke();

                // 绘制网格行线
                for (let r = 0; r < rows; r++) {
                    const rowY = r * ROW_HEIGHT;
                    ctx.beginPath();
                    ctx.moveTo(colX, rowY);
                    ctx.lineTo(colX + COLUMN_WIDTH, rowY);
                    ctx.stroke();
                }

                // 只有当这一列的时间大于当前 K 线时间时才显示下单块
                if (c > currentKlineIndex) {
                    const blocks = getBlocksForColumn(c, rows);

                    blocks.forEach((block) => {
                        const rowY = block.rowIndex * ROW_HEIGHT;

                        // 绘制区块背景
                        const isOrdered = orderedBlockIds.has(block.id);
                        const isHovered = mousePos &&
                            mousePos.x >= colX && mousePos.x < colX + COLUMN_WIDTH &&
                            mousePos.y >= rowY && mousePos.y < rowY + ROW_HEIGHT;

                        ctx.beginPath();
                        ctx.rect(colX + 1, rowY + 1, COLUMN_WIDTH - 2, ROW_HEIGHT - 2);

                        if (isOrdered) {
                            ctx.fillStyle = '#FEF9C3'; // yellow-100
                            ctx.strokeStyle = '#FACC15';
                        } else if (isHovered) {
                            ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
                            ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
                        } else {
                            ctx.fillStyle = 'rgba(255, 255, 255, 0.02)'; // 非常淡的背景
                            ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
                        }

                        ctx.fill();
                        ctx.stroke();

                        // 绘制文字
                        ctx.fillStyle = isOrdered ? '#713F12' : (isHovered ? '#D1D5DB' : '#6B7280');
                        ctx.font = '12px monospace';
                        ctx.textAlign = 'center';
                        ctx.textBaseline = 'middle';
                        ctx.fillText(block.multiplier, colX + COLUMN_WIDTH / 2, rowY + ROW_HEIGHT / 2);

                        if (isOrdered) {
                            ctx.font = 'bold 14px sans-serif';
                            ctx.fillText('$5', colX + COLUMN_WIDTH / 2, rowY + ROW_HEIGHT / 2 - 15);
                        }
                    });
                }

                // 绘制时间轴标签
                const date = new Date(c * KLINE_INTERVAL);
                const timeStr = `${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`;

                ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
                ctx.font = '10px monospace';
                ctx.textAlign = 'center';
                ctx.fillText(timeStr, colX + COLUMN_WIDTH / 2, height - 10);
            }

            // 3. 绘制 K 线 (Overlay)
            let minPrice = Infinity;
            let maxPrice = -Infinity;

            const visibleKlines = klines.filter(k => {
                const kIndex = Math.floor(k.openTime / KLINE_INTERVAL);
                const kX = kIndex * COLUMN_WIDTH - scrollX;
                return kX > -COLUMN_WIDTH && kX < width;
            });

            if (visibleKlines.length > 0) {
                visibleKlines.forEach(k => {
                    const low = parseFloat(k.low);
                    const high = parseFloat(k.high);
                    if (low < minPrice) minPrice = low;
                    if (high > maxPrice) maxPrice = high;
                });

                // 确保当前价格也参与缩放，否则末端价格线可能在可视区域之外
                if (currentPrice < minPrice) minPrice = currentPrice;
                if (currentPrice > maxPrice) maxPrice = currentPrice;
            } else {
                minPrice = currentPrice * 0.99;
                maxPrice = currentPrice * 1.01;
            }

            // 增加 Padding
            const priceRange = maxPrice - minPrice || 1;
            minPrice -= priceRange * 0.2;
            maxPrice += priceRange * 0.2;

            const mapPriceToY = (price: number) => {
                return height - ((price - minPrice) / (maxPrice - minPrice)) * height;
            };

            if (klines.length > 0) {
                ctx.beginPath();
                ctx.strokeStyle = '#FF69B4';
                ctx.lineWidth = 2;
                ctx.lineJoin = 'round';

                klines.forEach((k, i) => {
                    const kIndex = Math.floor(k.openTime / KLINE_INTERVAL);
                    // 如果这是最后一个 K 线（当前正在形成的 K 线），X 位置使用 Head 的动态位置，
                    // Y 位置直接使用 currentPrice 来保证末端点跟随最新价格
                    let x;
                    let y;
                    if (i === klines.length - 1) {
                        x = (currentKlineIndex + progress) * COLUMN_WIDTH - scrollX;
                        y = mapPriceToY(currentPrice);
                    } else {
                        x = (kIndex + 0.5) * COLUMN_WIDTH - scrollX;
                        y = mapPriceToY(parseFloat(k.close));
                    }

                    if (i === 0) {
                        ctx.moveTo(x, y);
                    } else {
                        // 贝塞尔曲线平滑
                        const prevK = klines[i - 1];
                        // 同样，如果前一个点也是动态的（不应该发生，除非只有一个点），逻辑是一样的
                        // 但历史点通常是静态居中
                        const prevIndex = Math.floor(prevK.openTime / KLINE_INTERVAL);
                        const prevX = (prevIndex + 0.5) * COLUMN_WIDTH - scrollX;
                        const prevY = mapPriceToY(parseFloat(prevK.close));

                        const cp1x = (prevX + x) / 2;
                        ctx.bezierCurveTo(cp1x, prevY, cp1x, y, x, y);
                    }
                });
                ctx.stroke();

                // 绘制最新价格点 (Head)
                const headX = (currentKlineIndex + progress) * COLUMN_WIDTH - scrollX;
                const headY = mapPriceToY(currentPrice);

                ctx.beginPath();
                ctx.arc(headX, headY, 4, 0, Math.PI * 2);
                ctx.fillStyle = '#FFF';
                ctx.fill();

                // 光晕
                ctx.beginPath();
                ctx.arc(headX, headY, 10, 0, Math.PI * 2);
                ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
                ctx.fill();

                // 绘制当前价格线 (水平虚线)
                ctx.beginPath();
                ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
                ctx.lineWidth = 1;
                ctx.setLineDash([5, 5]);
                ctx.moveTo(0, headY);
                ctx.lineTo(width, headY);
                ctx.stroke();
                ctx.setLineDash([]);

                // 绘制当前价格标签
                ctx.fillStyle = '#FF69B4';
                ctx.fillRect(width - 60, headY - 10, 60, 20);
                ctx.fillStyle = '#FFF';
                ctx.font = '12px sans-serif';
                ctx.fillText(currentPrice.toFixed(2), width - 30, headY);
            }

            ctx.restore();
            animationFrameId = requestAnimationFrame(render);
        };

        animationFrameId = requestAnimationFrame(render);

        return () => {
            cancelAnimationFrame(animationFrameId);
            resizeObserver.disconnect();
        };
    }, [klines, currentPrice, orderedBlockIds]); // 移除了 mousePos 依赖

    // 处理交互
    const handleInteraction = (clientX: number, clientY: number, isClick: boolean) => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const rect = canvas.getBoundingClientRect();
        const x = clientX - rect.left;
        const y = clientY - rect.top;

        // 转换回世界坐标
        const worldX = x + scrollOffsetRef.current;

        const colIndex = Math.floor(worldX / COLUMN_WIDTH);
        const rowIndex = Math.floor(y / ROW_HEIGHT);

        // 只能交互未来的块
        const now = Date.now();
        const currentKlineIndex = Math.floor(now / KLINE_INTERVAL);

        if (colIndex > currentKlineIndex) {
            if (isClick) {
                const blockId = `col_${colIndex}_row_${rowIndex}`;
                if (!orderedBlockIds.has(blockId)) {
                    addOrderedBlockId(blockId);
                }
            }
        }
    };

    const onMouseMove = (e: React.MouseEvent) => {
        const rect = e.currentTarget.getBoundingClientRect();
        mousePosRef.current = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    };

    const onClick = (e: React.MouseEvent) => {
        handleInteraction(e.clientX, e.clientY, true);
    };

    return (
        <div ref={containerRef} className="w-full h-full bg-[#1a1a1a] relative overflow-hidden">
            {/* 统一背景色 */}
            <canvas
                ref={canvasRef}
                className="block cursor-crosshair"
                onMouseMove={onMouseMove}
                onMouseLeave={() => mousePosRef.current = null}
                onClick={onClick}
            />

            {/* 顶部标题 */}
            <div className="absolute top-0 right-0 p-4 z-10 pointer-events-none">
                <div className="text-xs text-gray-400 text-right">Balance</div>
                <div className="text-xl font-bold text-white">$2,992.00</div>
            </div>
        </div>
    );
};
