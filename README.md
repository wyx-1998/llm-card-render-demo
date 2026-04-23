# LLM卡片渲染Demo站点

## 项目定位

这是一个 **cardtype 创作与 schema 验证工具**，用于验证：
- 不同 cardtype 如何约束模型输出结构化 JSON
- 后端如何基于 registry 做 prompt、schema、normalize、validation、fallback
- 前端如何基于 cardtype 定义渲染不同类型的卡片

当前内置两种 cardtype：
- `summary`
- `metric`

## 目录结构

- `cardtype-registry.js`：cardtype 注册表，统一维护提示词规则、schema、字段定义、渲染说明
- `server.js`：本地代理服务，负责模型调用、流式转发、schema 校验、normalize 与 fallback
- `index.html`：前端页面入口
- `llm-card-demo.js`：前端交互逻辑
- `llm-card-demo.css`：前端样式
- `site.css` / `site.js`：基础页面壳样式与通用交互
- `assets/`：静态资源

## 启动方式

1. 复制 `.env.example` 为 `.env`
2. 填入实际模型接口配置
3. 运行：

```bash
npm install
npm start
```

默认访问：

```text
http://localhost:3000
```

## 当前产品结构

### 模块 A：创作 cardtype
- 选择 cardtype
- 查看/编辑提示词约束
- 查看 schema 示例
- 查看字段说明
- 查看渲染说明

### 模块 B：验证 schema
- 输入测试文本
- 发起真实模型流式调用
- 查看 raw / parsed / normalized / validation
- 查看最终卡片结果
- 验证异常与 fallback

## 当前能力边界

### 已具备
- registry 驱动的 prompt 构造
- registry 驱动的 schema 校验和默认值补齐
- 流式模型调用
- summary / metric 两种卡片渲染
- 前端 cardtype 定义展示

### 待继续完善
- 创作模块的可编辑态与导出
- 前端 renderer map 进一步 registry 化
- 新增第三种 cardtype 的扩展能力

## 使用建议

这个项目更适合用于：
- AI 产品原型验证
- cardtype 设计方法讨论
- schema 与 renderer 协议联调
- 向开发解释“模型输出如何稳定接前端”的产品方案
