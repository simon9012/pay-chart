import { useEffect, useRef, useMemo } from 'react';
import { useTradeStore } from '../store/tradeStore';

// 工具函数：将价格映射到 Canvas Y 轴
const mapPriceToY = (price: number, minPrice: number, maxPrice: number, height: number, padding: number) => {
    if (maxPrice === minPrice) return height / 2;
    const range = maxPrice - minPrice;
    // 价格越高，Y 越小（Canvas 原点在左上角）
    return height - padding - ((price - minPrice) / range) * (height - 2 * padding);
};

// 工具函数：将时间映射到 Canvas X 轴
const mapTimeToX = (time: number, minTime: number, maxTime: number, width: number, padding: number) => {
    if (maxTime === minTime) return width / 2;
    const range = maxTime - minTime;
    return padding + ((time - minTime) / range) * (width - 2 * padding);
};

export const CanvasKLineChart = () => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const { klines, currentPrice } = useTradeStore();

    // 动画状态引用
    const animationRef = useRef<number>();
    const currentDrawPriceRef = useRef<number>(currentPrice);

    // 这里的 klines 可能是分钟级别的，我们需要把它们转换成连续的点
    // 为了简单起见，我们取 closePrice 作为连线点
    const points = useMemo(() => {
        return klines.map(k => ({
            time: k.openTime,
            price: parseFloat(k.close)
        }));
    }, [klines]);

    useEffect(() => {
        const canvas = canvasRef.current;
        const container = containerRef.current;
        if (!canvas || !container) return;

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        // 处理 Canvas 尺寸和 DPI
        const resizeObserver = new ResizeObserver(entries => {
            const { width, height } = entries[0].contentRect;
            const dpr = window.devicePixelRatio || 1;
            canvas.width = width * dpr;
            canvas.height = height * dpr;
            canvas.style.width = `${width}px`;
            canvas.style.height = `${height}px`;
            ctx.scale(dpr, dpr);
        });
        resizeObserver.observe(container);

        return () => resizeObserver.disconnect();
    }, []);

    // 渲染循环
    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        // 动画平滑因子
        const smoothingFactor = 0.1;

        const render = () => {
            // 1. 更新当前绘制价格（实现平滑动画）
            if (currentDrawPriceRef.current === 0) {
                currentDrawPriceRef.current = currentPrice;
            } else {
                const diff = currentPrice - currentDrawPriceRef.current;
                if (Math.abs(diff) > 0.0001) {
                    currentDrawPriceRef.current += diff * smoothingFactor;
                } else {
                    currentDrawPriceRef.current = currentPrice;
                }
            }

            // 清空画布
            const width = canvas.width / (window.devicePixelRatio || 1);
            const height = canvas.height / (window.devicePixelRatio || 1);
            ctx.clearRect(0, 0, width, height);

            // 如果没有数据，直接返回
            if (points.length === 0) {
                animationRef.current = requestAnimationFrame(render);
                return;
            }

            // 2. 计算可视区域和极值
            // 我们显示所有数据点，加上当前正在“画”的点
            // 为了让图表看起来在向左移动，我们可以固定显示最近 N 个点，或者显示特定时间窗口

            // 构造绘图数据：历史点 + 当前动态点
            const drawPoints = [...points];
            if (drawPoints.length > 0) {
                // 替换最后一个点的价格为平滑价格
                drawPoints[drawPoints.length - 1] = {
                    ...drawPoints[drawPoints.length - 1],
                    price: currentDrawPriceRef.current
                };
            }

            // 计算 Min/Max
            let minPrice = Infinity;
            let maxPrice = -Infinity;
            let minTime = Infinity;
            let maxTime = -Infinity;

            drawPoints.forEach(p => {
                if (p.price < minPrice) minPrice = p.price;
                if (p.price > maxPrice) maxPrice = p.price;
                if (p.time < minTime) minTime = p.time;
                if (p.time > maxTime) maxTime = p.time;
            });

            // 增加一些 Padding
            const pricePadding = (maxPrice - minPrice) * 0.2; // 上下留白 20%
            minPrice -= pricePadding;
            maxPrice += pricePadding;

            // 时间轴通常固定显示一定数量，比如最近 30 分钟
            // 如果数据很少，就用实际范围

            // 绘制背景网格 (与设计稿一致的方格) - 已移至 CSS 背景层实现
            // ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
            // ...

            // 3. 绘制曲线
            ctx.beginPath();
            const padding = 0; // 全屏铺满，不留边距，网格已经提供了视觉参考

            // 生成路径
            drawPoints.forEach((p, i) => {
                const x = mapTimeToX(p.time, minTime, maxTime, width, padding);
                const y = mapPriceToY(p.price, minPrice, maxPrice, height, padding);

                if (i === 0) {
                    ctx.moveTo(x, y);
                } else {
                    // 使用贝塞尔曲线使线条更平滑（可选）
                    ctx.lineTo(x, y);
                }
            });

            // 设置线条样式 - 渐变色
            const gradientStroke = ctx.createLinearGradient(0, 0, width, 0);
            gradientStroke.addColorStop(0, '#FF69B4'); // 粉色
            gradientStroke.addColorStop(1, '#FFF');    // 白色高亮最新处

            ctx.strokeStyle = gradientStroke;
            ctx.lineWidth = 3;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.stroke();

            // 4. 绘制填充区域（渐变）
            // 闭合路径到底部
            ctx.lineTo(mapTimeToX(drawPoints[drawPoints.length - 1].time, minTime, maxTime, width, padding), height);
            ctx.lineTo(mapTimeToX(drawPoints[0].time, minTime, maxTime, width, padding), height);
            ctx.closePath();

            const gradientFill = ctx.createLinearGradient(0, 0, 0, height);
            gradientFill.addColorStop(0, 'rgba(255, 105, 180, 0.2)'); // 顶部半透明粉
            gradientFill.addColorStop(1, 'rgba(255, 105, 180, 0.0)'); // 底部完全透明

            ctx.fillStyle = gradientFill;
            ctx.fill();

            // 5. 在最新点画一个发光圆点
            const lastX = mapTimeToX(drawPoints[drawPoints.length - 1].time, minTime, maxTime, width, padding);
            const lastY = mapPriceToY(currentDrawPriceRef.current, minPrice, maxPrice, height, padding);

            ctx.beginPath();
            ctx.arc(lastX, lastY, 4, 0, Math.PI * 2);
            ctx.fillStyle = '#FFF';
            ctx.fill();

            // 光晕
            ctx.beginPath();
            ctx.arc(lastX, lastY, 10, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
            ctx.fill();

            animationRef.current = requestAnimationFrame(render);
        };

        animationRef.current = requestAnimationFrame(render);

        return () => {
            if (animationRef.current) {
                cancelAnimationFrame(animationRef.current);
            }
        };
    }, [points, currentPrice]); // 依赖项：当数据结构变化时重建 loop，但 currentPrice 变化由 ref 处理以避免重置动画

    // 生成背景网格
    const backgroundGrid = useMemo(() => (
        <div className="absolute inset-0 z-0 flex flex-wrap content-start p-[1px] pointer-events-none">
            {Array.from({ length: 200 }).map((_, i) => (
                <div
                    key={i}
                    className="w-[100px] h-[100px] flex-none border border-white/5 m-[1px]"
                />
            ))}
        </div>
    ), []);

    return (
        <div ref={containerRef} className="w-full h-full relative bg-black/20 backdrop-blur-sm overflow-hidden">
            {backgroundGrid}
            <canvas ref={canvasRef} className="block relative z-10" />
            {/* 可以在这里叠加 HTML 元素，例如最高/最低价标签 */}
        </div>
    );
};
