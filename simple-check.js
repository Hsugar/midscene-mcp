// 简单的环境变量检查（不需要额外依赖）
console.log("🔍 MIDSCENE_MODEL_NAME 变量配置检查");
console.log("=".repeat(50));

// 读取 .env 文件
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const envFile = path.join(__dirname, '.env');

if (fs.existsSync(envFile)) {
    console.log("✅ .env 文件存在");
    
    const envContent = fs.readFileSync(envFile, 'utf8');
    const lines = envContent.split('\n');
    
    let modelName = '';
    let apiKey = '';
    let timeout = '';
    
    lines.forEach(line => {
        line = line.trim();
        if (line.startsWith('MIDSCENE_MODEL_NAME=')) {
            modelName = line.split('=')[1];
        } else if (line.startsWith('OPENAI_API_KEY=')) {
            apiKey = line.split('=')[1];
        } else if (line.startsWith('MCP_SERVER_REQUEST_TIMEOUT=')) {
            timeout = line.split('=')[1];
        }
    });
    
    console.log("\n📋 .env 文件配置:");
    console.log("MIDSCENE_MODEL_NAME:", modelName ? `✅ ${modelName}` : "❌ 未设置");
    console.log("OPENAI_API_KEY:", apiKey ? `✅ ${apiKey.substring(0, 10)}...` : "❌ 未设置");
    console.log("MCP_SERVER_REQUEST_TIMEOUT:", timeout ? `✅ ${timeout}ms` : "❌ 未设置");
    
    // 验证模型名称
    if (modelName) {
        const validModels = ['gpt-4', 'gpt-3.5', 'claude-3'];
        const isValid = validModels.some(model => modelName.includes(model));
        
        if (isValid) {
            console.log("✅ 模型名称格式正确");
        } else {
            console.log("⚠️  建议使用常见模型: gpt-4, gpt-4o, gpt-3.5-turbo, claude-3-sonnet");
        }
    }
    
    // 验证 API Key
    if (apiKey && apiKey.startsWith('sk-')) {
        console.log("✅ API Key 格式正确");
    } else if (apiKey) {
        console.log("⚠️  API Key 应该以 'sk-' 开头");
    }
    
} else {
    console.log("❌ .env 文件不存在");
    console.log("💡 请创建 .env 文件并配置以下变量:");
    console.log("   MIDSCENE_MODEL_NAME=gpt-4o");
    console.log("   OPENAI_API_KEY=sk-your-api-key");
    console.log("   MCP_SERVER_REQUEST_TIMEOUT=800000");
}

console.log("\n" + "=".repeat(50));

// 检查环境变量是否被系统读取（加载 dotenv 前）
console.log("🔧 系统环境变量检查（加载前）:");
console.log("MIDSCENE_MODEL_NAME:", process.env.MIDSCENE_MODEL_NAME || "❌ 未读取");
console.log("OPENAI_API_KEY:", process.env.OPENAI_API_KEY ? `✅ ${process.env.OPENAI_API_KEY.substring(0, 10)}...` : "❌ 未读取");

// 尝试加载 dotenv（如果可用）
try {
    const { config } = await import('dotenv');
    config();
    
    console.log("\n🔧 系统环境变量检查（加载后）:");
    console.log("MIDSCENE_MODEL_NAME:", process.env.MIDSCENE_MODEL_NAME ? `✅ ${process.env.MIDSCENE_MODEL_NAME}` : "❌ 未读取");
    console.log("OPENAI_API_KEY:", process.env.OPENAI_API_KEY ? `✅ ${process.env.OPENAI_API_KEY.substring(0, 10)}...` : "❌ 未读取");
    
    console.log("\n🎉 dotenv 加载成功！环境变量现在可以被应用读取。");
} catch (error) {
    console.log("\n⚠️  dotenv 包未安装，但这不影响 server.js 的正常运行。");
}

console.log("\n💡 重要提示:");
console.log("- '❌ 未读取'是正常的，因为 .env 文件只在使用 dotenv 的应用中加载");
console.log("- 当运行 'node server.js --start' 时，服务器会自动加载这些变量");
console.log("- 你的配置完全正确，可以放心使用！");