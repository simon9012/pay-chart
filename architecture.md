# DeFi Oracle 系统技术架构设计

## 1. 架构概述

### 1.1 整体架构
```
┌─────────────────────────────────────────────────────────────┐
│                     客户端层 (Client Layer)                   │
│  Web App  │  Mobile App  │  SDK  │  Smart Contracts        │
└─────────────────────────────────────────────────────────────┘
                            │
┌─────────────────────────────────────────────────────────────┐
│                    API 网关层 (API Gateway)                   │
│  REST API  │  GraphQL API  │  WebSocket  │  Rate Limiting   │
└─────────────────────────────────────────────────────────────┘
                            │
┌─────────────────────────────────────────────────────────────┐
│                  业务逻辑层 (Business Layer)                  │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐   │
│  │数据采集  │  │数据聚合  │  │数据分发  │  │链上服务  │   │
│  │ Service  │  │ Service  │  │ Service  │  │ Service  │   │
│  └──────────┘  └──────────┘  └──────────┘  └──────────┘   │
└─────────────────────────────────────────────────────────────┘
                            │
┌─────────────────────────────────────────────────────────────┐
│                   数据层 (Data Layer)                        │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐   │
│  │PostgreSQL│  │  Redis   │  │  Kafka   │  │  IPFS    │   │
│  │(主数据库)│  │ (缓存)   │  │(消息队列)│  │(分布式)  │   │
│  └──────────┘  └──────────┘  └──────────┘  └──────────┘   │
└─────────────────────────────────────────────────────────────┘
                            │
┌─────────────────────────────────────────────────────────────┐
│                 基础设施层 (Infrastructure)                   │
│  Kubernetes  │  Docker  │  Monitoring  │  Logging          │
└─────────────────────────────────────────────────────────────┘
                            │
┌─────────────────────────────────────────────────────────────┐
│                   外部服务层 (External)                      │
│  CEX APIs  │  DEX APIs  │  Blockchain RPCs  │  IPFS Nodes  │
└─────────────────────────────────────────────────────────────┘
```

### 1.2 核心组件

#### 1.2.1 数据采集服务 (Data Sourcing Service)
- **职责**：从多个数据源采集价格数据
- **技术栈**：Node.js/TypeScript
- **部署**：多实例部署，负载均衡

#### 1.2.2 数据聚合服务 (Aggregation Service)
- **职责**：聚合多源数据，生成最终价格
- **技术栈**：Go/Rust（高性能计算）
- **部署**：独立服务，可水平扩展

#### 1.2.3 数据分发服务 (Distribution Service)
- **职责**：管理离线缓存，数据签名和广播
- **技术栈**：Node.js/TypeScript
- **部署**：分布式节点网络

#### 1.2.4 链上服务 (On-chain Service)
- **职责**：与区块链交互，Push/Pull 模型实现
- **技术栈**：Node.js/TypeScript, Solidity
- **部署**：多链部署

---

## 2. 数据流设计

### 2.1 Push 模型数据流
```
数据源 → 采集服务 → 聚合服务 → 分发服务 → 链上服务 → 智能合约
  ↓         ↓          ↓          ↓          ↓
缓存     缓存       缓存       签名       存储
```

### 2.2 Pull 模型数据流
```
用户请求 → API Gateway → 分发服务 → 返回签名数据
                              ↓
                        智能合约验证 → 使用价格
```

### 2.3 混合模式数据流
```
Push 模型（基础价格） + Pull 模型（实时更新）
```

---

## 3. 数据库设计

### 3.1 主数据库（PostgreSQL）

#### 3.1.1 资产表 (assets)
```sql
CREATE TABLE assets (
    id SERIAL PRIMARY KEY,
    asset_id VARCHAR(100) UNIQUE NOT NULL,
    symbol VARCHAR(50) NOT NULL,
    chain_id INTEGER NOT NULL,
    asset_type VARCHAR(50) NOT NULL,
    decimals INTEGER DEFAULT 18,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_assets_asset_id ON assets(asset_id);
CREATE INDEX idx_assets_chain_id ON assets(chain_id);
```

#### 3.1.2 价格表 (prices)
```sql
CREATE TABLE prices (
    id SERIAL PRIMARY KEY,
    asset_id VARCHAR(100) NOT NULL,
    price DECIMAL(30, 18) NOT NULL,
    timestamp BIGINT NOT NULL,
    source VARCHAR(100) NOT NULL,
    created_at TIMESTAMP DEFAULT NOW(),
    FOREIGN KEY (asset_id) REFERENCES assets(asset_id)
);

CREATE INDEX idx_prices_asset_timestamp ON prices(asset_id, timestamp DESC);
CREATE INDEX idx_prices_timestamp ON prices(timestamp DESC);
```

#### 3.1.3 聚合价格表 (aggregated_prices)
```sql
CREATE TABLE aggregated_prices (
    id SERIAL PRIMARY KEY,
    asset_id VARCHAR(100) NOT NULL,
    price DECIMAL(30, 18) NOT NULL,
    timestamp BIGINT NOT NULL,
    sources TEXT[], -- 数据源列表
    confidence DECIMAL(5, 4), -- 置信度 0-1
    created_at TIMESTAMP DEFAULT NOW(),
    FOREIGN KEY (asset_id) REFERENCES assets(asset_id)
);

CREATE UNIQUE INDEX idx_agg_prices_asset_timestamp 
ON aggregated_prices(asset_id, timestamp DESC);
```

#### 3.1.4 节点表 (nodes)
```sql
CREATE TABLE nodes (
    id SERIAL PRIMARY KEY,
    node_id VARCHAR(100) UNIQUE NOT NULL,
    public_key TEXT NOT NULL,
    status VARCHAR(20) DEFAULT 'active',
    reputation_score DECIMAL(5, 2) DEFAULT 100.0,
    staked_amount DECIMAL(30, 18) DEFAULT 0,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);
```

#### 3.1.5 签名表 (signatures)
```sql
CREATE TABLE signatures (
    id SERIAL PRIMARY KEY,
    price_id INTEGER NOT NULL,
    node_id VARCHAR(100) NOT NULL,
    signature TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT NOW(),
    FOREIGN KEY (price_id) REFERENCES aggregated_prices(id),
    FOREIGN KEY (node_id) REFERENCES nodes(node_id)
);
```

### 3.2 缓存数据库（Redis）

#### 3.2.1 最新价格缓存
```
Key: price:{asset_id}:latest
Value: JSON {price, timestamp, sources, signatures}
TTL: 60 seconds
```

#### 3.2.2 价格历史缓存
```
Key: price:{asset_id}:history:{timeframe}
Value: JSON Array of prices
TTL: 1 hour
```

#### 3.2.3 资产列表缓存
```
Key: assets:list
Value: JSON Array of assets
TTL: 1 hour
```

---

## 4. 微服务设计

### 4.1 数据采集服务

#### 4.1.1 服务接口
```typescript
interface DataSourcingService {
  // 采集单个资产价格
  fetchPrice(assetId: string, source: string): Promise<PriceData>;
  
  // 批量采集价格
  fetchPrices(assetIds: string[]): Promise<PriceData[]>;
  
  // 获取数据源状态
  getSourceStatus(source: string): Promise<SourceStatus>;
}
```

#### 4.1.2 数据源适配器模式
```typescript
interface DataSourceAdapter {
  fetchPrice(assetId: string): Promise<PriceData>;
  validate(data: PriceData): boolean;
  getSourceName(): string;
}

class BinanceAdapter implements DataSourceAdapter { ... }
class UniswapAdapter implements DataSourceAdapter { ... }
class ChainlinkAdapter implements DataSourceAdapter { ... }
```

### 4.2 数据聚合服务

#### 4.2.1 聚合算法接口
```typescript
interface AggregationAlgorithm {
  aggregate(prices: PriceData[]): AggregatedPrice;
  getName(): string;
}

class MedianAlgorithm implements AggregationAlgorithm { ... }
class TWAPAlgorithm implements AggregationAlgorithm { ... }
class WeightedAverageAlgorithm implements AggregationAlgorithm { ... }
```

#### 4.2.2 异常检测
```typescript
class OutlierDetection {
  detectOutliers(prices: PriceData[]): PriceData[];
  calculateZScore(price: number, mean: number, std: number): number;
}
```

### 4.3 数据分发服务

#### 4.3.1 签名服务
```typescript
class SigningService {
  signPrice(price: AggregatedPrice, nodeId: string): Signature;
  verifySignature(price: AggregatedPrice, signature: Signature): boolean;
  aggregateSignatures(signatures: Signature[]): AggregatedSignature;
}
```

#### 4.3.2 缓存管理
```typescript
class CacheManager {
  setPrice(assetId: string, price: AggregatedPrice): Promise<void>;
  getPrice(assetId: string): Promise<AggregatedPrice | null>;
  invalidatePrice(assetId: string): Promise<void>;
}
```

### 4.4 链上服务

#### 4.4.1 Push 模型实现
```typescript
class PushService {
  async updatePriceOnChain(
    assetId: string, 
    price: AggregatedPrice,
    chainId: number
  ): Promise<TransactionReceipt>;
  
  async shouldUpdate(
    assetId: string,
    currentPrice: number,
    newPrice: number
  ): boolean;
}
```

#### 4.4.2 Pull 模型实现
```typescript
class PullService {
  async getSignedPrice(assetId: string): Promise<SignedPriceData>;
  async verifyOnChain(
    signedPrice: SignedPriceData,
    contractAddress: string
  ): Promise<boolean>;
}
```

---

## 5. 智能合约设计

### 5.1 Push 模型合约

#### 5.1.1 价格存储合约
```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

contract PriceOracle {
    struct PriceData {
        uint256 price;
        uint256 timestamp;
        uint256 blockNumber;
    }
    
    mapping(string => PriceData) public prices;
    address public owner;
    uint256 public priceUpdateThreshold; // 价格更新阈值
    
    event PriceUpdated(string indexed assetId, uint256 price, uint256 timestamp);
    
    function updatePrice(
        string memory assetId,
        uint256 price,
        bytes[] memory signatures
    ) external {
        require(verifySignatures(assetId, price, signatures), "Invalid signatures");
        require(shouldUpdate(assetId, price), "Price change too small");
        
        prices[assetId] = PriceData({
            price: price,
            timestamp: block.timestamp,
            blockNumber: block.number
        });
        
        emit PriceUpdated(assetId, price, block.timestamp);
    }
    
    function getPrice(string memory assetId) external view returns (uint256) {
        PriceData memory priceData = prices[assetId];
        require(priceData.timestamp > 0, "Price not available");
        require(block.timestamp - priceData.timestamp < 3600, "Price too old");
        return priceData.price;
    }
    
    function shouldUpdate(string memory assetId, uint256 newPrice) 
        internal view returns (bool) {
        PriceData memory current = prices[assetId];
        if (current.timestamp == 0) return true;
        
        uint256 change = newPrice > current.price 
            ? newPrice - current.price 
            : current.price - newPrice;
        uint256 changePercent = (change * 10000) / current.price;
        
        return changePercent >= priceUpdateThreshold;
    }
    
    function verifySignatures(
        string memory assetId,
        uint256 price,
        bytes[] memory signatures
    ) internal pure returns (bool) {
        // 实现多签验证逻辑
        return true;
    }
}
```

### 5.2 Pull 模型合约

#### 5.2.1 价格验证合约
```solidity
contract PullPriceOracle {
    struct SignedPrice {
        string assetId;
        uint256 price;
        uint256 timestamp;
        bytes[] signatures;
    }
    
    mapping(address => bool) public authorizedSigners;
    uint256 public maxTimestampAge = 300; // 5 分钟
    
    function verifyAndUsePrice(SignedPrice memory signedPrice) 
        external view returns (uint256) {
        require(
            block.timestamp - signedPrice.timestamp <= maxTimestampAge,
            "Price data too old"
        );
        require(
            verifySignatures(signedPrice),
            "Invalid signatures"
        );
        return signedPrice.price;
    }
    
    function verifySignatures(SignedPrice memory signedPrice) 
        internal view returns (bool) {
        bytes32 messageHash = keccak256(
            abi.encodePacked(
                signedPrice.assetId,
                signedPrice.price,
                signedPrice.timestamp
            )
        );
        
        uint256 validSignatures = 0;
        for (uint i = 0; i < signedPrice.signatures.length; i++) {
            address signer = recoverSigner(messageHash, signedPrice.signatures[i]);
            if (authorizedSigners[signer]) {
                validSignatures++;
            }
        }
        
        return validSignatures >= 3; // 至少 3 个签名
    }
    
    function recoverSigner(bytes32 hash, bytes memory signature) 
        internal pure returns (address) {
        // ECDSA 签名恢复
        return ecrecover(hash, v, r, s);
    }
}
```

---

## 6. API 设计

### 6.1 REST API

#### 6.1.1 获取价格
```
GET /api/v1/price/{assetId}

Response:
{
  "assetId": "ETH-1-native",
  "price": "2500.50",
  "timestamp": 1234567890,
  "sources": ["binance", "uniswap", "coinbase"],
  "confidence": 0.99
}
```

#### 6.1.2 获取价格历史
```
GET /api/v1/price/{assetId}/history?from={timestamp}&to={timestamp}&interval={1m|5m|1h|1d}

Response:
{
  "assetId": "ETH-1-native",
  "prices": [
    {"price": "2500.50", "timestamp": 1234567890},
    {"price": "2501.20", "timestamp": 1234567950}
  ]
}
```

#### 6.1.3 获取 Pull 模型签名数据
```
GET /api/v1/price/{assetId}/signed

Response:
{
  "assetId": "ETH-1-native",
  "price": "2500.50",
  "timestamp": 1234567890,
  "signatures": [
    {"nodeId": "node1", "signature": "0x..."},
    {"nodeId": "node2", "signature": "0x..."}
  ]
}
```

### 6.2 GraphQL API

```graphql
type Query {
  price(assetId: String!): Price
  prices(assetIds: [String!]!): [Price!]!
  priceHistory(
    assetId: String!
    from: Int!
    to: Int!
    interval: Interval
  ): [PricePoint!]!
}

type Price {
  assetId: String!
  price: String!
  timestamp: Int!
  sources: [String!]!
  confidence: Float!
}

type PricePoint {
  price: String!
  timestamp: Int!
}

enum Interval {
  ONE_MINUTE
  FIVE_MINUTES
  ONE_HOUR
  ONE_DAY
}
```

---

## 7. 安全设计

### 7.1 数据安全
- **传输加密**：TLS 1.3
- **存储加密**：数据库加密、密钥管理（Vault）
- **访问控制**：API 密钥、OAuth 2.0

### 7.2 智能合约安全
- **代码审计**：第三方审计
- **形式化验证**：关键逻辑验证
- **升级机制**：可升级代理模式
- **访问控制**：多签、时间锁

### 7.3 基础设施安全
- **网络安全**：防火墙、VPC、安全组
- **密钥管理**：HSM、密钥轮换
- **DDoS 防护**：Cloudflare、限流

---

## 8. 部署架构

### 8.1 容器化部署
```yaml
# docker-compose.yml
version: '3.8'
services:
  api-gateway:
    image: oracle/api-gateway:latest
    ports:
      - "80:80"
      - "443:443"
  
  data-sourcing:
    image: oracle/data-sourcing:latest
    replicas: 3
  
  aggregation:
    image: oracle/aggregation:latest
    replicas: 2
  
  distribution:
    image: oracle/distribution:latest
    replicas: 5
  
  postgres:
    image: postgres:15
    volumes:
      - postgres-data:/var/lib/postgresql/data
  
  redis:
    image: redis:7
    volumes:
      - redis-data:/data
```

### 8.2 Kubernetes 部署
```yaml
# k8s/deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: oracle-api
spec:
  replicas: 3
  selector:
    matchLabels:
      app: oracle-api
  template:
    metadata:
      labels:
        app: oracle-api
    spec:
      containers:
      - name: api
        image: oracle/api:latest
        resources:
          requests:
            memory: "256Mi"
            cpu: "250m"
          limits:
            memory: "512Mi"
            cpu: "500m"
```

---

## 9. 监控和日志

### 9.1 监控指标
- **系统指标**：CPU、内存、网络、磁盘
- **业务指标**：价格更新频率、API 调用量、错误率
- **链上指标**：Gas 消耗、交易成功率

### 9.2 日志管理
- **集中式日志**：ELK Stack 或 Loki
- **日志级别**：DEBUG、INFO、WARN、ERROR
- **日志保留**：30 天

### 9.3 告警规则
- **系统告警**：CPU > 80%, 内存 > 80%
- **业务告警**：价格更新失败、API 错误率 > 1%
- **链上告警**：交易失败、Gas 价格异常

---

## 10. 扩展性设计

### 10.1 水平扩展
- **无状态服务**：所有服务设计为无状态
- **负载均衡**：使用负载均衡器分发请求
- **数据库分片**：按资产或时间分片

### 10.2 垂直扩展
- **资源优化**：优化算法和数据结构
- **缓存策略**：多级缓存
- **异步处理**：使用消息队列异步处理

---

## 11. 技术选型建议

### 11.1 后端技术
- **主要语言**：TypeScript/Node.js（快速开发）
- **高性能计算**：Go/Rust（聚合服务）
- **智能合约**：Solidity（EVM）、Rust（Solana）

### 11.2 数据库
- **主数据库**：PostgreSQL（关系型数据）
- **时序数据**：TimescaleDB（价格历史）
- **缓存**：Redis（热点数据）

### 11.3 消息队列
- **主要**：Kafka（高吞吐量）
- **备选**：RabbitMQ（简单场景）

### 11.4 基础设施
- **容器**：Docker
- **编排**：Kubernetes
- **云服务**：AWS/GCP/Azure

---

## 12. 开发规范

### 12.1 代码规范
- **语言**：TypeScript（严格模式）
- **风格**：ESLint + Prettier
- **测试**：Jest（单元测试）、Supertest（集成测试）

### 12.2 Git 工作流
- **分支策略**：Git Flow
- **提交规范**：Conventional Commits
- **代码审查**：Pull Request 必须审查

### 12.3 CI/CD
- **持续集成**：GitHub Actions / GitLab CI
- **自动化测试**：单元测试、集成测试
- **自动化部署**：测试环境自动部署，生产环境手动审批

