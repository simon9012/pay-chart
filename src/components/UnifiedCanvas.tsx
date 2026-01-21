import { useEffect, useRef } from 'react';
import { useTradeStore } from '../store/tradeStore';

// 常量定义
const COLUMN_WIDTH = 100; // 每列宽度（一个时间格）
const ROW_HEIGHT = 100;   // 每行高度
const GRID_INTERVAL = 10 * 1000; // 每列代表 10 秒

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
            // 左侧 K 线区域宽度（1/3），右侧下单区域宽度（2/3）
            const klineAreaWidth = width / 3;
            const orderAreaStartX = klineAreaWidth;
            const mousePos = mousePosRef.current;

            // 1. 计算时间进度和偏移（按绝对时间映射到连续世界坐标）
            const now = Date.now();
            const worldXFromTime = (time: number) =>
                (time / GRID_INTERVAL) * COLUMN_WIDTH; // 每 10 秒一个格子

            // 当前时间所在的列索引（10 秒一列）
            const currentColIndex = Math.floor(now / GRID_INTERVAL);

            // Head 在世界坐标系中的 X 位置（当前时间）
            const headWorldX = worldXFromTime(now);

            // 我们希望 Head 位于 K 线区域最右侧（即 1/3 处，位置不变）
            const targetScreenX = klineAreaWidth;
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

            // 2. 绘制网格背景（包括 K 线区域和下单区域）
            const startColIndex = Math.floor(scrollX / COLUMN_WIDTH);
            const endColIndex = Math.floor((scrollX + width) / COLUMN_WIDTH) + 1;
            const rows = Math.ceil(height / ROW_HEIGHT);

            // 先绘制 K 线区域的网格背景
            for (let c = startColIndex; c <= endColIndex; c++) {
                const colX = c * COLUMN_WIDTH - scrollX;
                
                // 只绘制在 K 线区域内的网格
                if (colX >= 0 && colX < klineAreaWidth) {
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
                        ctx.lineTo(Math.min(colX + COLUMN_WIDTH, klineAreaWidth), rowY);
                        ctx.stroke();
                    }
                }
            }

            // 3. 绘制下单区域的网格和区块
            for (let c = startColIndex; c <= endColIndex; c++) {
                // 使用与 K 线相同的世界坐标 → 屏幕坐标映射
                const colX = c * COLUMN_WIDTH - scrollX;

                // 只有当这一列落在下单区域（右侧 2/3）且仍在屏幕内时才绘制
                if (colX + COLUMN_WIDTH <= orderAreaStartX || colX >= width) {
                    continue;
                }

                // 绘制下单区域的网格列线
                ctx.beginPath();
                ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
                ctx.lineWidth = 1;
                ctx.moveTo(colX, 0);
                ctx.lineTo(colX, height);
                ctx.stroke();

                // 绘制下单区域的网格行线
                for (let r = 0; r < rows; r++) {
                    const rowY = r * ROW_HEIGHT;
                    ctx.beginPath();
                    ctx.moveTo(colX, rowY);
                    ctx.lineTo(colX + COLUMN_WIDTH, rowY);
                    ctx.stroke();
                }

                // 只有当这一列在当前时间之后时才显示下单块
                if (c >= currentColIndex) {
                    const blocks = getBlocksForColumn(c, rows);

                    blocks.forEach((block) => {
                        const rowY = block.rowIndex * ROW_HEIGHT;

                        // 绘制区块背景
                        const isOrdered = orderedBlockIds.has(block.id);
                        const isHovered = mousePos &&
                            mousePos.x >= colX && mousePos.x < colX + COLUMN_WIDTH &&
                            mousePos.y >= rowY && mousePos.y < rowY + ROW_HEIGHT;

                        // 显示规则：
                        // 1）当前时间所在列以及其右侧两列（c in [currentColIndex, currentColIndex+2]）：
                        //    只显示已下单的格子（未下单的隐藏）
                        // 2）当前时间之前的所有列（c < currentColIndex）：外层条件已排除，不渲染任何格子
                        // 3）当前时间右侧第 3 列及以后（c >= currentColIndex+3）：正常显示可下单格子
                        const inNearFutureWindow =
                            c >= currentColIndex && c <= currentColIndex + 2;
                        if (inNearFutureWindow && !isOrdered) {
                            // 当前列及右侧两列，只保留已下单格子
                            return;
                        }
                        
                        // 确保所有未来列都显示格子（除了当前列及右侧两列只显示已下单的）
                        // 这样就不会有空列了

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

                // 绘制时间轴标签（只在下单区域内）
                const date = new Date(c * GRID_INTERVAL);
                const timeStr = `${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`;

                ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
                ctx.font = '10px monospace';
                ctx.textAlign = 'center';
                ctx.fillText(timeStr, colX + COLUMN_WIDTH / 2, height - 10);
            }

            // 4. 绘制 K 线 (Overlay)
            let minPrice = Infinity;
            let maxPrice = -Infinity;

            const visibleKlines = klines.filter(k => {
                const kX = worldXFromTime(k.openTime) - scrollX;
                // 只考虑落在左侧 K 线区域内的点
                return kX > -COLUMN_WIDTH && kX < klineAreaWidth;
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

                // 找到第一根可见的 K 线
                let firstVisibleIndex = 0;
                for (let i = 0; i < klines.length; i++) {
                    const kX = worldXFromTime(klines[i].openTime) - scrollX;
                    if (kX >= -COLUMN_WIDTH) {
                        firstVisibleIndex = i;
                        break;
                    }
                }

                // 从屏幕最左侧（x=0）开始画 K 线（限制在 K 线区域内）
                const firstK = klines[firstVisibleIndex];
                const firstKX = worldXFromTime(firstK.openTime) - scrollX;
                const startY = mapPriceToY(parseFloat(firstK.close));

                // 如果第一根 K 线不在最左侧，从 x=0 开始，使用第一根 K 线的价格
                if (firstKX > 0) {
                    ctx.moveTo(0, startY);
                } else {
                    ctx.moveTo(firstKX, startY);
                }

                // 绘制所有可见的 K 线
                for (let i = firstVisibleIndex; i < klines.length; i++) {
                    const k = klines[i];
                    let x = worldXFromTime(k.openTime) - scrollX;
                    let y = mapPriceToY(parseFloat(k.close));

                    // 最后一根 K 线末端使用当前时间 & 当前价格
                    if (i === klines.length - 1) {
                        x = headWorldX - scrollX;
                        y = mapPriceToY(currentPrice);
                    }

                    // 如果是第一根点且从 x=0 开始画的，直接 lineTo 到实际位置
                    if (i === firstVisibleIndex && firstKX > 0) {
                        ctx.lineTo(x, y);
                    } else if (i > firstVisibleIndex) {
                        // 贝塞尔曲线平滑连接
                        const prevK = klines[i - 1];
                        const prevX = worldXFromTime(prevK.openTime) - scrollX;
                        const prevY = mapPriceToY(parseFloat(prevK.close));

                        const cp1x = (prevX + x) / 2;
                        ctx.bezierCurveTo(cp1x, prevY, cp1x, y, x, y);
                    }
                }
                ctx.stroke();

                // 绘制最新价格点 (Head) —— 固定在 K 线区域最右侧附近
                const headX = headWorldX - scrollX;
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

                // 绘制当前价格线 (水平虚线) —— 从屏幕最左侧到最右侧
                ctx.beginPath();
                ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
                ctx.lineWidth = 1;
                ctx.setLineDash([5, 5]);
                ctx.moveTo(0, headY);
                ctx.lineTo(width, headY);
                ctx.stroke();
                ctx.setLineDash([]);

                // 绘制当前价格标签 —— 显示在屏幕最右侧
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

        // 左侧 1/3 为 K 线区域，右侧 2/3 为下单区域
        const klineAreaWidth = rect.width / 3;
        // 如果点击在 K 线区域内，不触发下单交互
        if (x < klineAreaWidth) {
            return;
        }

        // 转换回世界坐标：
        // 注意：下单区域的绘制使用的是与 K 线相同的 worldX → 屏幕坐标映射：
        //   colX = c * COLUMN_WIDTH - scrollX
        // 只是通过判断 colX 是否落在右侧 2/3 来决定是否绘制。
        // 因此这里点击时也应该直接用相同的映射，不能再减去 klineAreaWidth 偏移。
        const worldX = x + scrollOffsetRef.current;
        const colIndex = Math.floor(worldX / COLUMN_WIDTH);
        const rowIndex = Math.floor(y / ROW_HEIGHT);

        // 只能交互未来的块
        const now = Date.now();
        const currentColIndex = Math.floor(now / GRID_INTERVAL);

        if (colIndex >= currentColIndex) {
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
