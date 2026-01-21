# 币安快速交易系统

基于币安 K 线数据的实时交易界面，支持快速点击交易功能。

## 功能特点

- ✅ **实时 K 线数据**：从币安 API 获取实时价格和 K 线数据
- ✅ **价格趋势图表**：左侧显示价格波动趋势（波浪线图）
- ✅ **价格数据网格**：右侧显示价格数据矩阵
- ✅ **快速交易块**：中心区域可点击的交易块，快速执行交易
- ✅ **深色主题**：类似图片的深色科技风格界面
- ✅ **WebSocket 实时更新**：价格数据实时更新

## 技术栈

- **前端框架**：React 18 + TypeScript
- **构建工具**：Vite
- **样式**：Tailwind CSS
- **图表**：Chart.js + react-chartjs-2
- **状态管理**：Zustand
- **HTTP 客户端**：Axios
- **API**：币安 REST API + WebSocket

## 快速开始

### 安装依赖

```bash
npm install
```

### 启动开发服务器

```bash
npm run dev
```

访问 http://localhost:3000

### 构建生产版本

```bash
npm run build
```

## 项目结构

```
pay-web/
├── src/
│   ├── components/          # React 组件
│   │   ├── Header.tsx      # 顶部标题栏
│   │   ├── PriceChart.tsx  # 价格趋势图表
│   │   ├── PriceGrid.tsx   # 价格数据网格
│   │   └── TradeBlocks.tsx # 交易块组件
│   ├── services/           # 服务层
│   │   └── binance.ts     # 币安 API 服务
│   ├── store/             # 状态管理
│   │   └── tradeStore.ts  # 交易状态管理
│   ├── App.tsx            # 主应用组件
│   ├── main.tsx           # 入口文件
│   └── index.css          # 全局样式
├── package.json
├── vite.config.ts
├── tailwind.config.js
└── tsconfig.json
```

## 主要功能说明

### 1. 币安 API 集成

`src/services/binance.ts` 提供了完整的币安 API 封装：

- `getKlines()` - 获取 K 线数据
- `getPrice()` - 获取当前价格
- `subscribePrice()` - 订阅实时价格更新
- `subscribeKline()` - 订阅 K 线数据流
- `executeTrade()` - 执行交易（需要 API 密钥）

### 2. 实时数据更新

系统通过 WebSocket 实时接收币安的价格更新，自动更新：
- 价格趋势图表
- 当前价格显示
- 交易块价格

### 3. 快速交易

点击中心的交易块可以快速执行交易：
- 显示价格、数量、涨跌幅
- 点击后执行交易（当前为模拟）
- 交易历史记录

### 4. 界面布局

- **左侧**：价格趋势图表（波浪线）
- **中间**：可点击的交易块（6 个发光块）
- **右侧**：价格数据网格（10x10 矩阵）
- **顶部**：当前价格和涨跌幅

## 配置说明

### 修改交易对

在 `src/store/tradeStore.ts` 中修改默认交易对：

```typescript
symbol: 'BTCUSDT', // 改为其他交易对，如 'ETHUSDT'
```

### 修改 K 线周期

在 `src/App.tsx` 中修改 K 线周期：

```typescript
const klines = await binanceService.getKlines(symbol, '1m', 100);
// '1m', '5m', '15m', '1h', '1d' 等
```

### 实际交易集成

要连接真实的币安交易 API，需要：

1. 在币安创建 API 密钥
2. 修改 `src/services/binance.ts` 中的 `executeTrade()` 方法
3. 添加 API 密钥和签名逻辑

**注意**：实际交易需要：
- API 密钥和密钥
- HMAC SHA256 签名
- 请求时间戳
- 正确的权限设置

## 安全提示

⚠️ **重要**：当前版本为演示版本，交易功能为模拟。

如果要在生产环境使用：
1. 不要在客户端存储 API 密钥
2. 使用后端服务代理交易请求
3. 实现适当的权限控制
4. 添加交易确认机制
5. 实现风险控制（止损、限价等）

## 浏览器兼容性

- Chrome/Edge (推荐)
- Firefox
- Safari

## 开发建议

1. **性能优化**：
   - 限制历史数据数量（已实现）
   - 使用 React.memo 优化组件渲染
   - 防抖/节流处理频繁更新

2. **功能扩展**：
   - 添加更多交易对选择
   - 实现卖出功能
   - 添加交易历史查看
   - 实现止损/止盈设置

3. **UI 改进**：
   - 添加加载动画
   - 优化移动端适配
   - 添加主题切换
   - 改进响应式布局

## 许可证

MIT

## 联系方式

如有问题或建议，请提交 Issue 或 Pull Request。

