# SchemaForge

SchemaForge 是一个面向 Oracle Database 11g Express Edition 的自助数据库实验环境管理平台。

每个实验环境对应一个 Oracle schema/user。平台用户使用学号登录，管理员导入用户并重置平台密码，普通用户管理自己的数据库环境。

## 技术栈

- Nuxt 4 + Nuxt UI
- `node-oracledb` thick mode
- Drizzle ORM + SQLite
- `docker compose`

## 当前范围

- SQLite 只保存平台用户、登录会话和轻量审计日志
- Oracle schema 不落平台库，统一以 Oracle 实时查询为准
- schema 命名规则为 `S<学号>_<随机后缀>`
- 单用户最大环境数默认 `4`
- 单环境 quota 默认 `50MB`

详细设计见 [docs/init.md](./docs/init.md) 和 [docs/env.md](./docs/env.md)。

## 本地开发

1. 安装依赖

```bash
pnpm install
```

2. 复制环境变量

```bash
cp .env.example .env
```

3. 启动开发服务器

```bash
pnpm dev
```

## Docker Compose

项目提供 `docker-compose.yml`，用于同时启动：

- `oracle-xe-11g`
- `schemaforge`

其中：

- `oracle-data-init` 会在 Oracle 启动前把 `./data/oracle` 修正为 `1000:1000`
- `schemaforge` 以 `uid 1000` 运行
- 应用镜像使用 multi-stage 构建，运行时只保留生产依赖和 Nuxt 产物

首次部署前请先根据 [docs/env.md](./docs/env.md) 配置 `.env`，并确认应用容器内可用 Oracle Client 库以支持 thick mode。
