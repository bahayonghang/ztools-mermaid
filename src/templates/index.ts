import type { TemplateItem } from '../types';

export const BUILTIN_TEMPLATES: TemplateItem[] = [
  {
    id: 'flow-basic',
    name: '流程图 · 基础决策',
    type: 'flowchart',
    description: '适合流程梳理、判断分支和审批链路。',
    code: `flowchart TD
    A[开始] --> B{是否满足条件?}
    B -->|是| C[执行主流程]
    B -->|否| D[转人工处理]
    C --> E[结束]
    D --> E`,
  },
  {
    id: 'flow-swimlane',
    name: '流程图 · 跨角色协作',
    type: 'flowchart',
    description: '适合描述产品、研发、测试之间的协作流程。',
    code: `flowchart LR
    subgraph 产品
      A[需求澄清]
      B[方案评审]
    end
    subgraph 研发
      C[开发实现]
      D[联调]
    end
    subgraph 测试
      E[测试验证]
      F[上线确认]
    end
    A --> B --> C --> D --> E --> F`,
  },
  {
    id: 'sequence-api',
    name: '时序图 · API 请求',
    type: 'sequence',
    description: '展示客户端、服务端、数据库之间的调用链。',
    code: `sequenceDiagram
    autonumber
    participant Client as 客户端
    participant API as API 服务
    participant DB as 数据库
    Client->>API: 发起请求
    API->>DB: 查询数据
    DB-->>API: 返回结果
    API-->>Client: 响应数据`,
  },
  {
    id: 'class-domain',
    name: '类图 · 领域模型',
    type: 'class',
    description: '快速起一个实体与服务的类图。',
    code: `classDiagram
    class Order {
      +string id
      +OrderStatus status
      +submit()
      +cancel()
    }
    class OrderService {
      +createOrder()
      +payOrder()
    }
    class PaymentGateway {
      +charge()
    }
    OrderService --> Order
    OrderService --> PaymentGateway`,
  },
  {
    id: 'state-task',
    name: '状态图 · 任务流转',
    type: 'state',
    description: '适合工单、任务、审批状态流转。',
    code: `stateDiagram-v2
    [*] --> 待处理
    待处理 --> 处理中: 接单
    处理中 --> 待确认: 完成执行
    待确认 --> 已关闭: 验收通过
    待确认 --> 处理中: 验收退回
    已关闭 --> [*]`,
  },
  {
    id: 'er-system',
    name: 'ER 图 · 基础业务库',
    type: 'er',
    description: '用来展示常见用户、订单、商品关系。',
    code: `erDiagram
    USER ||--o{ ORDER : places
    ORDER ||--|{ ORDER_ITEM : contains
    PRODUCT ||--o{ ORDER_ITEM : appears_in
    USER {
      string id
      string name
      string email
    }
    ORDER {
      string id
      string status
      date created_at
    }
    PRODUCT {
      string id
      string name
      number price
    }`,
  },
  {
    id: 'journey-onboarding',
    name: '用户旅程 · 新手引导',
    type: 'journey',
    description: '适合梳理新用户首次体验路径。',
    code: `journey
    title 新用户上手旅程
    section 发现产品
      搜索解决方案: 3: 用户
      访问官网: 4: 用户
    section 体验产品
      创建账号: 5: 用户
      运行首个示例: 5: 用户,产品
    section 转化
      邀请团队: 4: 用户
      升级套餐: 3: 用户`,
  },
  {
    id: 'gantt-release',
    name: '甘特图 · 发布节奏',
    type: 'gantt',
    description: '适合安排两周或月度发布计划。',
    code: `gantt
    title 版本发布排期
    dateFormat  YYYY-MM-DD
    section 设计
    需求澄清           :done, 2026-03-01, 3d
    方案评审           :done, 2026-03-04, 2d
    section 开发
    核心实现           :active, 2026-03-06, 6d
    集成联调           :2026-03-13, 3d
    section 发布
    回归测试           :2026-03-16, 2d
    正式上线           :milestone, 2026-03-18, 0d`,
  },
  {
    id: 'mindmap-architecture',
    name: '思维导图 · 系统拆解',
    type: 'mindmap',
    description: '适合做模块拆解和会议发散。',
    code: `mindmap
      root((超级 Mermaid))
        工作台
          编辑器
          预览
          导出
        数据
          历史
          模板
          草稿
        体验
          布局
          主题
          指南`,
  },
  {
    id: 'timeline-launch',
    name: '时间线 · 项目里程碑',
    type: 'timeline',
    description: '适合展示阶段目标和上线节点。',
    code: `timeline
      title 项目里程碑
      03/16 : 完成规划
      03/18 : 完成编辑器与预览
      03/20 : 打通模板与历史
      03/22 : 完成导出与手工验证`,
  },
];
