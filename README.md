# 考研英语新题型练习

> 基于 React + TypeScript + Vite 的单页应用，涵盖“七选五 / 小标题 / 排序题”等新题型的真题练习与解析功能。
>
> 通过**考试类型 / 年份 / 题型**三级筛选，快速定位目标试题并查看对应解析。数据以 JSON 文件形式托管在 `public/` 目录，无需后端即可离线运行。

---

## 目录

1. [在线体验](#在线体验)
2. [功能特性](#功能特性)
3. [快速开始](#快速开始)
4. [脚本命令](#脚本命令)
5. [项目结构](#项目结构)
6. [题目 / 解析数据格式](#题目--解析数据格式)
7. [部署到生产环境](#部署到生产环境)
8. [常见问题](#常见问题)
9. [License](#license)

---

## 在线体验

```bash
npm run preview    # 先执行构建，再本地预览生产包（默认 <http://localhost:4173>）
```

如需部署到远程（GitHub Pages / Vercel / Netlify 等），请参考后文[部署到生产环境](#部署到生产环境)。

---

## 功能特性

- 📁 **离线数据**：试题与解析均存放于 `public/`，无需后端接口即可运行。
- ⚡ **极速启动**：得益于 Vite 的按需编译，开发服务器冷启动 <1s。
- 🛠 **TypeScript** 全量类型约束，数据格式一目了然。
- ♻️ **组件化**：`QuestionDisplay` / `AnswerAnalysis` 等核心组件灵活复用。
- 🗂 **智能分组**：按照**考试类型 + 年份 + 题型**自动聚合真题。

---

## 快速开始

1. **克隆仓库**
   ```bash
   git clone <repo-url>
   cd 新题型界面0805        # or your repo name
   ```
2. **安装依赖**（建议使用 Node ≥ 18）
   ```bash
   npm install
   # 或
   pnpm install
   ```
3. **启动开发服务器**
   ```bash
   npm run dev
   # 默认会在 http://localhost:5173 打开
   ```
4. 打开浏览器，即可开始开发 / 调试。

---

## 脚本命令

| 命令             | 说明                         |
| ---------------- | ---------------------------- |
| `npm run dev`    | 启动 Vite 开发服务器         |
| `npm run build`  | 生成生产包到 `dist/`         |
| `npm run preview`| 本地预览生产包               |
| `npm run lint`   | ESLint 代码规范检查          |

---

## 项目结构

```text
├─ public/                # 静态资源（直接复制至 dist）
│  ├─ 题目data/           # 练习题数据（JSON）
│  └─ 解析data/           # 解析数据（JSON，可选）
│
├─ src/
│  ├─ components/         # React 组件
│  │  ├─ QuestionDisplay.tsx
│  │  ├─ AnswerAnalysis.tsx
│  │  ├─ BlankedText.tsx
│  │  └─ FormattedText.tsx
│  ├─ data/
│  │  └─ types.ts         # 公共 TypeScript 类型声明
│  ├─ App.tsx             # 业务入口
│  ├─ main.tsx            # React DOM 渲染入口
│  └─ index.css           # 全局样式
│
├─ index.html             # SPA 容器
├─ package.json           # 项目元数据 & 脚本
└─ tsconfig.json          # TypeScript 配置（由 Vite 自动生成）
```

> 📌 **注意**：所有位于 `public/` 的文件都会在运行时通过相对路径 (`/xxx`) 被访问，而无需 import。

---

## 题目 / 解析数据格式

类型定义位于 `src/data/types.ts`，可在编辑器中获得智能提示。以下为简化示例：

```ts
export interface QuestionData {
  id: string;               // 唯一 ID
  questionType: '七选五' | '小标题题' | '排序题';
  questionSource: string;   // 例："2024 年考研英语（二）真题 阅读 B 篇"
  questionText: string;     // 原文，使用 `[blank]` 标记空白
  options: string[];        // 备选项（排序题则为段落）
  answer: string[];         // 正确答案
  explanation?: string;     // （可选）解析文本
}
```

### 新增题目

1. 在 `public/题目data/` 新建或追加 JSON 文件（文件名不限，建议使用题型命名）。
2. 确保数据符合 `QuestionData[]` 数组格式。
3. 若有解析，可在 `public/解析data/` 提供同样的 ID 对应关系，或直接在题目数据中写 `explanation` 字段。
4. 重新刷新页面即可看到新题目，无需重启服务器。

---

## 部署到生产环境

1. 打包：
   ```bash
   npm run build
   ```
2. 产物将输出至 `dist/` 目录，内容为纯静态文件，可托管至任意静态资源服务：
   - **GitHub Pages**
   - **Vercel / Netlify**（零配置）
   - Nginx / Apache 私有服务器
3. 将域名指向 `dist/` 根目录即可访问。

> 如果站点部署在非根路径，请修改 `vite.config.ts` 中的 `base` 选项（目前使用默认 `/`）。

---

## 常见问题

| 问题                         | 解决方案 |
| ---------------------------- | -------- |
| 页面空白 / 404               | 检查 `base` 配置或访问路径（需以 `/` 开头） |
| JSON 无法加载 (`fetch failed`)| 确认文件位于 `public/题目data/` 且命名正确 |
| 新增依赖后类型报错           | 删除 `node_modules` & 重新 `npm install` |

---

## License

MIT © 2024 考研英语新题型练习项目
