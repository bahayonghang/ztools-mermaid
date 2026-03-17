# ZTools Mermaid Editor - Justfile
# 用于快速构建、打包和安装到 ZTools

# 默认目标：完整构建流程
default:
    @just build
    @just package
    @just install

# 开发模式启动
dev:
    @echo "🚀 启动开发服务器..."
    pnpm dev

# 安装依赖
install-deps:
    @echo "📦 安装项目依赖..."
    pnpm install

# 类型检查
typecheck:
    @echo "🔍 运行类型检查..."
    pnpm typecheck

# 代码格式化
format:
    @echo "✨ 格式化代码..."
    pnpm format

# 代码检查
lint:
    @echo "🔍 运行 ESLint 检查..."
    pnpm lint

# 构建生产版本
build: typecheck lint
    @echo "🔨 构建生产版本..."
    pnpm build
    @echo "✅ 构建完成！输出目录：dist/"

# 打包为 .zip 文件（Windows - ZTools 支持格式）
# 注意：构建阶段已生成 dist/plugin.json、dist/preload.js 和 dist/assets/logo.png
package-win: build
    @echo "📦 打包为 ZIP 文件 (Windows)..."
    @echo "   创建 ZIP 文件..."
    @powershell -Command "if (Test-Path mermaid-editor-1.0.0.zip) { Remove-Item mermaid-editor-1.0.0.zip -Force }"
    cd dist && powershell -Command "Compress-Archive -Path * -DestinationPath ../mermaid-editor-1.0.0.zip"
    @echo "✅ 打包完成！文件：mermaid-editor-1.0.0.zip"

# 打包为 .zip 文件（macOS/Linux）
# 注意：构建阶段已生成 dist/plugin.json、dist/preload.js 和 dist/assets/logo.png
package-unix: build
    @echo "📦 打包为 ZIP 文件 (Unix)..."
    @echo "   创建 ZIP 文件..."
    rm -f mermaid-editor-1.0.0.zip
    cd dist && zip -r ../mermaid-editor-1.0.0.zip .
    @echo "✅ 打包完成！文件：mermaid-editor-1.0.0.zip"

# 自动检测系统并打包（Windows 默认）
package:
    @echo "📦 打包为 ZIP 文件..."
    @just package-win

# CI 检查（类型检查 + lint + 构建验证）
ci: typecheck lint
    @echo "🔨 验证构建..."
    pnpm build
    @echo "✅ CI 全部通过！"

# 清理构建产物
clean:
    @echo "🧹 清理构建产物..."
    @powershell -Command "Remove-Item -Recurse -Force dist -ErrorAction SilentlyContinue; Remove-Item -Force mermaid-editor-1.0.0.zip -ErrorAction SilentlyContinue"
    @echo "✅ 清理完成！"

# 完整重建
rebuild: clean default

# 安装到 ZTools（本地开发模式 - 推荐）
install:
    @echo "📥 安装到 ZTools（本地开发模式）..."
    @echo ""
    @echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    @echo "  方式一：本地开发模式（推荐开发时使用）"
    @echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    @echo ""
    @echo "步骤："
    @echo "1. 打开 ZTools 主界面"
    @echo "2. 点击右上角 ⚙️ 设置"
    @echo "3. 进入「插件中心」→ 「本地插件开发」"
    @echo "4. 点击「添加本地插件」"
    @echo "5. 选择项目文件夹："
    @echo "   D:\Documents\Code\Web\Exp\ztools-mermaid"
    @echo "6. 确保先执行 just build，使 dist/ 目录已生成"
    @echo "7. 根目录 plugin.json 会引用 dist/index.html 与 dist/preload.js"
    @echo "7. 启用插件并测试"
    @echo ""
    @echo "💡 优势：修改代码后自动重载，无需重复打包"
    @echo ""
    @echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    @echo "  方式二：导入打包文件（推荐分发时使用）"
    @echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    @echo ""
    @echo "先运行：just package"
    @echo "然后："
    @echo "1. 打开 ZTools 主界面"
    @echo "2. 点击右上角 ⚙️ 设置"
    @echo "3. 进入「插件中心」→ 「安装插件」"
    @echo "4. 选择文件：mermaid-editor-1.0.0.zip"
    @echo "5. 确认安装并启用插件"
    @echo ""
    @echo "💡 优势：独立文件，便于分享和安装"
    @echo ""

# 快速安装（打包后导入）
install-package: package
    @echo "📥 安装打包文件到 ZTools..."
    @echo ""
    @echo "请按照以下步骤安装："
    @echo "1. 打开 ZTools 设置页面"
    @echo "2. 进入「插件中心」→ 「安装插件」"
    @echo "3. 选择项目目录中的 mermaid-editor-1.0.0.zip 文件"
    @echo "4. 确认安装并启用插件"
    @echo ""

# 预览构建结果
preview: build
    @echo "👁️ 预览构建结果..."
    pnpm preview

# 运行所有测试（如果有）
test:
    @echo "🧪 运行测试..."
    @echo "（暂无测试配置）"

# 显示帮助信息
help:
    @echo "🐱 ZTools Mermaid Editor - 构建命令帮助"
    @echo ""
    @echo "用法：just [命令]"
    @echo ""
    @echo "可用命令："
    @echo "  default      - 完整构建流程（构建 + 打包 + 安装说明）"
    @echo "  dev          - 启动开发服务器"
    @echo "  install-deps - 安装项目依赖"
    @echo "  typecheck    - 运行类型检查"
    @echo "  format       - 格式化代码"
    @echo "  lint         - 运行 ESLint 检查"
    @echo "  build        - 构建生产版本"
    @echo "  package      - 打包为 .zip 文件（自动检测系统）"
    @echo "  package-win  - 打包为 .zip 文件（Windows）"
    @echo "  package-unix - 打包为 .zip 文件（macOS/Linux）"
    @echo "  ci           - CI 检查（类型检查 + lint + 构建验证）"
    @echo "  clean        - 清理构建产物"
    @echo "  rebuild      - 完整重建"
    @echo "  install      - 安装到 ZTools（本地开发模式）"
    @echo "  install-package - 安装打包文件到 ZTools"
    @echo "  preview      - 预览构建结果"
    @echo "  test         - 运行测试"
    @echo "  help         - 显示帮助信息"
    @echo ""
    @echo "快速开始："
    @echo "  just install-deps  # 首次使用安装依赖"
    @echo "  just dev           # 开发模式"
    @echo "  just               # 构建并打包"
    @echo ""
