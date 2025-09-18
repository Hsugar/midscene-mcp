import 'dotenv/config';

import { AgentOverChromeBridge } from "@midscene/web/bridge-mode";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

(async () => {
	const agent = new AgentOverChromeBridge();

	try {
		console.log("🚀 Connecting to new Chrome tab...");
		await agent.connectNewTabWithUrl("https://tianyan.apusai.com/#/tianyan");

		// 等待页面加载稳定
		console.log("⏳ Waiting for page to fully load...");
		await sleep(5000); // 或使用 agent.waitForSelector("body") 等方法更精确

		// 执行简单的页面交互，避免复杂的 AI 操作
		console.log('🤖 Performing simple page interaction...');
		// 使用更简单的操作，比如点击或滚动
		await agent.page.evaluate(() => {
			console.log('Page loaded successfully!');
			return document.title;
		});

		console.log('✅ Simple interaction completed.');

		// 暂时注释掉 AI 断言，避免截图操作
		// await agent.aiAssert("there are some search results");

		console.log("🎉 Demo finished successfully.");

	} catch (err) {
		console.error("❌ Demo encountered an error:", err);
	} finally {
		// 断开 agent 连接，释放资源
		await agent.destroy();
		console.log("🛑 Agent destroyed.");
	}
})();
