# DeFi Oracle 系统项目

基于 RedStone DeFi Oracle 的模块化价格预言机系统。

## 📚 文档导航

- **[需求文档](./requirements.md)** - 完整的功能需求、技术需求、安全需求等
- **[产品需求文档（PRD）](./PRD.md)** - 产品定位、用户故事、功能优先级、发布计划
- **[技术架构设计](./architecture.md)** - 系统架构、数据流、数据库设计、API 设计

## 🎯 项目概述

这是一个模块化的 DeFi 价格预言机系统，主要特点：

- ✅ **模块化架构**：支持 Push 和 Pull 两种数据交付模型
- ✅ **多链支持**：支持 EVM 和非 EVM 链
- ✅ **复杂资产**：支持 LST、LRT、LP Tokens、RWA 等
- ✅ **成本优化**：Pull 模型大幅降低 Gas 成本
- ✅ **高可用性**：多节点、多数据源、高可用架构

## 🚀 快速开始

### 项目结构（建议）

```
pay-web/
├── docs/                    # 文档
│   ├── requirements.md
│   ├── PRD.md
│   └── architecture.md
├── services/                # 微服务
│   ├── data-sourcing/      # 数据采集服务
│   ├── aggregation/        # 数据聚合服务
│   ├── distribution/       # 数据分发服务
│   └── on-chain/          # 链上服务
├── contracts/              # 智能合约
│   ├── push-oracle/       # Push 模型合约
│   └── pull-oracle/       # Pull 模型合约
├── sdk/                    # SDK
│   ├── js/                # JavaScript/TypeScript SDK
│   └── solidity/          # Solidity 库
├── api/                    # API 服务
│   ├── rest/              # REST API
│   └── graphql/           # GraphQL API
└── infrastructure/         # 基础设施
    ├── docker/
    └── k8s/
```

## 📋 开发路线图

### Phase 1: MVP（3-4 个月）

**目标**：验证核心功能

- [ ] 基础数据采集（5 个数据源：Binance, Coinbase, Uniswap V2/V3, Chainlink）
- [ ] 中位数聚合算法
- [ ] Push 模型实现（Ethereum 主网）
- [ ] 基础 REST API
- [ ] 基础文档和 SDK

**里程碑**：获得 3-5 个早期用户

### Phase 2: Beta（6-8 个月）

**目标**：正式对外发布

- [ ] 10+ 数据源支持
- [ ] Pull 模型实现
- [ ] 多链支持（Ethereum, Polygon, Arbitrum）
- [ ] GraphQL API
- [ ] 完整 SDK（JS/TS, Python, Go）
- [ ] 监控和告警系统
- [ ] 安全审计

**里程碑**：10+ 协议集成

### Phase 3: v1.0（12 个月）

**目标**：成为主流 Oracle 解决方案

- [ ] 复杂资产支持（LST, LP Tokens）
- [ ] 混合模式（X 模式）
- [ ] 高级聚合算法（TWAP, 流动性加权）
- [ ] 经济激励机制
- [ ] 治理系统
- [ ] 更多链支持（Solana, Cosmos 等）

## 🛠️ 技术栈建议

### 后端
- **主要语言**：TypeScript/Node.js
- **高性能计算**：Go（聚合服务）
- **智能合约**：Solidity（EVM）

### 数据库
- **主数据库**：PostgreSQL + TimescaleDB
- **缓存**：Redis

### 消息队列
- **主要**：Kafka
- **备选**：RabbitMQ

### 基础设施
- **容器**：Docker
- **编排**：Kubernetes
- **监控**：Prometheus + Grafana
- **日志**：ELK Stack 或 Loki

## 📊 核心功能

### 1. 数据采集
- 支持 CEX（Binance, Coinbase 等）
- 支持 DEX（Uniswap, Curve 等）
- 支持链上数据读取

### 2. 数据聚合
- 中位数聚合
- TWAP（时间加权平均）
- 流动性加权平均
- 异常值检测

### 3. 数据交付
- **Push 模型**：定时/阈值触发更新
- **Pull 模型**：按需获取签名数据
- **混合模式**：结合两者优势

### 4. 多链支持
- EVM 链（Ethereum, Polygon, Arbitrum 等）
- 非 EVM 链（Solana, Cosmos 等）

## 🔒 安全考虑

- ✅ 多节点签名验证
- ✅ 数据源冗余
- ✅ 智能合约安全审计
- ✅ 密钥安全管理
- ✅ DDoS 防护
- ✅ MEV 防护

## 📈 成功指标

### 技术指标
- 系统可用性 > 99.9%
- API 响应时间 < 100ms（P95）
- 数据准确性 > 99.9%

### 业务指标
- 集成协议数量 > 10（6 个月内）
- 日 API 调用量 > 100 万次
- 开发者社区 > 500 人

## 🤝 贡献指南

1. Fork 项目
2. 创建功能分支 (`git checkout -b feature/AmazingFeature`)
3. 提交更改 (`git commit -m 'Add some AmazingFeature'`)
4. 推送到分支 (`git push origin feature/AmazingFeature`)
5. 开启 Pull Request

## 📝 许可证

[待定]

## 📞 联系方式

- 项目负责人：[待填写]
- 技术负责人：[待填写]
- 产品负责人：[待填写]

## 🔗 相关资源

- [RedStone Oracles](https://redstone.finance/)
- [Chainlink](https://chain.link/)
- [Band Protocol](https://bandprotocol.com/)

---

**注意**：这是一个从零开始的项目规划文档。建议先阅读 [需求文档](./requirements.md) 和 [PRD](./PRD.md) 了解详细需求，然后参考 [架构设计](./architecture.md) 开始技术实现。

