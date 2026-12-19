# zhinengxitongkaifaqimo

## LabFlow 智能实验室排程台

课程作业申报：**轨道 B（AI 辅助开发）**  
作者：<span style="color: purple"><del>陈远航</del> → <ins>李琪琪</ins></span><br>
学号：<span style="color: purple"><del>待填写</del> → <ins>241411040146</ins></span><br>
Git 仓库：~~待填写~~ **https://github.com/liqiqi-1/zhinengxitongkaifaqimo**

LabFlow 面向高校共享实验室，把设备预约、资源状态、冲突检测和可解释排程建议放进同一个工作台。系统根据目标设备、日期、时长、优先级和已有预约计算候选时段，返回评分、可用状态和原因。基础 CRUD 之外，智能能力直接服务于预约业务流程。

## 技术栈

- 后端：Java 17、Spring Boot 3.3.5、Spring MVC、MyBatis Spring Boot Starter、MySQL 8
- 前端：原生 HTML、CSS、JavaScript，由 Spring Boot 托管静态资源
- 数据库：`db/labflow.sql`，含建库、建表、索引、哈希账号、测试设备和预约数据

## 质量复核

- 同设备预约先锁定设备行再检查冲突，避免并发请求重复占用同一时段。
- 审批只更新待审核申请，申请人只能撤销自己的待审核预约。
- 后端校验营业时间、当天已过时段、优先级和目的字段长度。
- 登录成功后轮换 HTTP 会话 ID，前端渲染接口文本前进行 HTML 转义。
- 页面和 API 同源提供，不开放任意跨站会话请求。
- `mvn clean test package` 包含预约和密码校验测试。

## 运行

1. 准备 JDK 17、Maven 3.9+、MySQL 8。
2. 执行 `db/labflow.sql`。
3. 设置 `DB_URL`、`DB_USERNAME`、`DB_PASSWORD`，或修改 `src/main/resources/application.yml`。
4. 执行 `mvn spring-boot:run`，打开 `http://localhost:8080`。

演示账号：`student / labflow123`。管理员账号：`teacher / labflow123`。

## API

- `POST /api/auth/login` 登录
- `GET /api/dashboard?date=yyyy-MM-dd` 概览
- `GET /api/equipment` 设备列表
- <span style="color: purple"><del>`GET /api/bookings?status=&date=&page=&size=` 预约列表</del><br>`GET /api/bookings?keyword=&status=&date=&page=&size=` 按条件搜索分页预约记录，返回记录、总数、当前页和分页大小</span>
- `POST /api/bookings` 提交预约
- `PUT /api/bookings/{id}/status` 管理员审批
- `GET /api/suggestions?equipmentId=&date=&duration=&priority=` 获取排程建议

## 目录

`controller` 负责 REST 接口，`service` 负责预约校验、冲突检测和建议评分，`mapper` 负责 MyBatis 数据访问，`entity` 保存实体和响应模型，`common` 提供统一响应和异常处理，`src/main/resources/static` 保存前端工作台。

<del>按课程要求补充学号和公开仓库地址后，将源码、SQL 和 `docs/代码说明文档.docx` 一起提交。</del>
<span style="color: purple"><del>仓库已创建并推送。提交前仍需补充本人学号，并使用保留原稿的仓库地址修订版说明文档。</del><ins>作者李琪琪、学号 241411040146 已补入 README 和修订版说明文档。提交时请使用 docs/代码说明文档_身份与仓库地址修订版.docx，原说明文档保留不变。</ins></span>
源码包不包含 `target` 等编译产物。
