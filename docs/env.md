# 1. 平台基础配置

用于运行 SchemaForge 本身。

```
APP_PORT
APP_URL
APP_SECRET
INIT_ADMIN_ID
INIT_ADMIN_PASS
```

说明：

| 变量              | 用途                  |
| --------------- | ------------------- |
| APP_PORT        | Web 服务端口            |
| APP_URL         | 平台访问地址（生成链接）        |
| APP_SECRET      | session / cookie 加密 |
| INIT_ADMIN_ID   | 首次启动管理员学号 / 账号      |
| INIT_ADMIN_PASS | 首次启动管理员密码           |

---

# 2. Oracle 管理连接（SchemaForge 使用）

**SchemaForge 后端操作数据库使用的连接**。

```
ORA_HOST
ORA_PORT
ORA_SERVICE
ORA_USER
ORA_PASS
```

示例：

```
ORA_HOST=oracle-xe-11g
ORA_PORT=1521
ORA_SERVICE=XE
ORA_USER=system
ORA_PASS=123456
```

说明：

* 这个连接用于：

  * `CREATE USER`
  * `DROP USER`
  * 查询用户
  * 修改 quota

---

# 3. 用户连接信息（展示给用户）

用户连接数据库可能走 **不同地址**（Docker / NAT / 域名）。

所以必须单独配置：

```
ORA_PUB_HOST
ORA_PUB_PORT
ORA_PUB_SERVICE
```

示例：

```
ORA_PUB_HOST=db.example.com
ORA_PUB_PORT=1521
ORA_PUB_SERVICE=XE
```

用户看到的连接：

```
jdbc:oracle:thin:@//db.example.com:1521/XE
```

而 SchemaForge 内部连接：

```
//oracle-xe-11g:1521/XE
```

---

# 4. 环境规则配置

控制 schema 创建策略。

```
ENV_PREFIX
ENV_MAX_PER_USER
ENV_QUOTA_MB
ENV_PASS_LEN
ENV_SUFFIX_LEN
ORA_TABLESPACE
ORA_TEMP_TABLESPACE
ORA_CLIENT_LIB_DIR
```

示例：

```
ENV_PREFIX=S
ENV_MAX_PER_USER=4
ENV_QUOTA_MB=50
ENV_PASS_LEN=12
ENV_SUFFIX_LEN=4
ORA_TABLESPACE=USERS
ORA_TEMP_TABLESPACE=TEMP
ORA_CLIENT_LIB_DIR=/opt/oracle/instantclient
```

说明：

| 变量                 | 作用                         |
| ------------------ | -------------------------- |
| ENV_PREFIX         | schema 前缀                  |
| ENV_MAX_PER_USER   | 每人最大环境数                    |
| ENV_QUOTA_MB       | 单环境 quota 大小（MB）           |
| ENV_PASS_LEN       | 自动生成 Oracle 密码长度           |
| ENV_SUFFIX_LEN     | schema 随机后缀长度              |
| ORA_TABLESPACE     | 业务 schema 默认表空间            |
| ORA_TEMP_TABLESPACE | 业务 schema 临时表空间           |
| ORA_CLIENT_LIB_DIR | thick mode Oracle Client 库路径 |

---

# 5. SQLite 配置

```
DB_PATH
```

示例：

```
DB_PATH=/data/schemaforge.db
```

Docker volume 可以挂这里。

---

# 6. CSV 导入

管理员页面上传 CSV 导入普通用户。

当前建议格式：

```csv
id,password
abc123,abc123
20230001,123456
```

规则：

* 只允许导入普通用户
* `id` 必须唯一，重复行报错
* 已存在用户执行覆盖密码
* 不在 CSV 中的用户不会被删除
