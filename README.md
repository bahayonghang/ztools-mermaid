# ZTools Mermaid 插件

专业的 Mermaid 图表编辑器：实时编辑预览流程图、架构图、时序图，支持导出为 PNG/SVG。

## 构建与安装

1. 安装依赖

```bash
pnpm install
```

2. 构建并校验打包产物

```bash
pnpm build
```

这一步会同时完成：

- 构建前端产物到 `dist/`
- 原样复制 `src/preload.js` 到 `dist/preload.js`
- 生成安装包专用的 `dist/plugin.json`
- 校验根目录与 `dist/` 目录下的 `plugin.json` 均可解析且文件路径有效

3. 打包

```bash
just package
```

4. 安装插件

- 本地开发模式：选择项目根目录下的 `plugin.json`
- 打包导入模式：导入 `mermaid-editor-1.0.0.zip`

## 安装失败修复摘要

2026-03-16 的安装失败已定位并修复，详见 [INSTALL-FAILURE-REPORT.md](./INSTALL-FAILURE-REPORT.md)。

关键修复点：

- 修复 `plugin.json` 中非法的 JSON 转义
- 补齐官方要求的 `logo` 字段和 `assets/logo.png`
- 按官方目录规范生成 `dist/plugin.json`
- 改为原样复制 `preload.js`，避免与普通前端打包产物混用
- 在构建流程中增加自动校验，防止再次产出不可安装包

## 官方文档对照

- `plugin.json` 配置：https://ztoolscenter.github.io/ZTools-doc/plugin-json.html
- 插件目录结构：https://ztoolscenter.github.io/ZTools-doc/file-structure.html
- preload 规范：https://ztoolscenter.github.io/ZTools-doc/preload-js.html

## 功能特性

- ✅ 实时编辑预览 Mermaid 图表
- ✅ 支持多种图表类型：流程图、架构图、时序图、类图等
- ✅ 从剪贴板导入 Mermaid 代码
- ✅ 打开 Mermaid 文件进行编辑
- ✅ 支持导出为 PNG/SVG 格式

## 技术栈

- TypeScript
- Vite
- Mermaid
- Monaco Editor

## 开发命令

- `pnpm dev`：启动开发服务器
- `pnpm build`：构建并校验 ZTools 安装产物
- `pnpm validate:package`：重新校验 `plugin.json` 和包内文件结构
- `pnpm lint`：代码检查
- `pnpm format`：代码格式化
- `pnpm typecheck`：类型检查
