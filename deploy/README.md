# Deploy

使用预构建的 Docker 镜像部署，适合生产环境。

## 使用方式

1. 进入部署目录

```bash
cd deploy
```

2. 准备环境变量

```bash
cp .env.example .env
```

这个模板是最小版本，只保留必填项：

- `APP_URL`
- `APP_SECRET`
- `INIT_ADMIN_PASS`
- `ORA_PASS`
- `ORA_PUB_HOST`

3. 启动

```bash
docker compose pull
docker compose up -d
```

4. 查看状态

```bash
docker compose ps
docker compose logs -f
```
