import { spawn } from "child_process";
import http from "http";
import process from "process";
import { setTimeout as delay } from "timers/promises";
import { config } from "dotenv";

// 加载环境变量
config();

const NPX_CMD = "npx";
const NPX_ARGS = ["-y", "@midscene/mcp"];
const READY_REGEX = /(listening|ready|started|server)/i;
const PROBE_PORTS = [3000, 3333, 8080, 8765];
const PROBE_TIMEOUT_MS = 1000;
const PROBE_RETRY_INTERVAL_MS = 2000;
const MANAGEMENT_PORT = process.env.MCP_MANAGE_PORT
	? Number(process.env.MCP_MANAGE_PORT)
	: 4000;

let child = null;
let ready = false;
let readyPort = null;
let stdoutBuffer = "";
let stderrBuffer = "";
let startedAt = null;

function startMcpCli() {
	if (child) {
		console.log("MCP CLI already started, pid:", child.pid);
		return;
	}

	const env = {
		...process.env,
		MIDSCENE_MODEL_NAME: process.env.MIDSCENE_MODEL_NAME,
		OPENAI_API_KEY: process.env.OPENAI_API_KEY,
		MCP_SERVER_REQUEST_TIMEOUT: process.env.MCP_SERVER_REQUEST_TIMEOUT || "800000",
	};

	console.log('MIDSCENE_MODEL_NAME: ', process.env.MIDSCENE_MODEL_NAME);
	child = spawn(NPX_CMD, NPX_ARGS, {
		env,
		stdio: ["ignore", "pipe", "pipe"],
		shell: false,
	});

	startedAt = Date.now();

	child.stdout.setEncoding("utf8");
	child.stdout.on("data", (chunk) => {
		stdoutBuffer += chunk;
		process.stdout.write(`[mcp stdout] ${chunk}`);
		if (!ready && READY_REGEX.test(chunk)) {
			ready = true;
			console.log("[mcp] Ready message detected in stdout.");
		}
	});

	child.stderr.setEncoding("utf8");
	child.stderr.on("data", (chunk) => {
		stderrBuffer += chunk;
		process.stderr.write(`[mcp stderr] ${chunk}`);
	});

	child.on("exit", (code, signal) => {
		console.warn(`[mcp] exited with code=${code} signal=${signal}`);
		child = null;
		ready = false;
		readyPort = null;
	});

	child.on("error", (err) => {
		console.error("[mcp] spawn error:", err);
	});

	probeLoop().catch((e) => console.error("[probeLoop] error:", e));
}

async function probePort(port, timeoutMs = PROBE_TIMEOUT_MS) {
	return new Promise((resolve) => {
		const req = http.request(
			{ method: "GET", hostname: "127.0.0.1", port, path: "/", timeout: timeoutMs },
			(res) => {
				res.resume();
				resolve(true);
			}
		);
		req.on("error", () => resolve(false));
		req.on("timeout", () => {
			req.destroy();
			resolve(false);
		});
		req.end();
	});
}

let probing = false;
async function probeLoop() {
	if (probing) return;
	probing = true;
	while (child) {
		if (!readyPort) {
			for (const p of PROBE_PORTS) {
				const ok = await probePort(p);
				if (ok) {
					readyPort = p;
					console.log(`[probe] detected service responding on port ${p}`);
					break;
				}
			}
		}
		await delay(PROBE_RETRY_INTERVAL_MS);
	}
	probing = false;
}

// 管理 HTTP server
const mgmtServer = http.createServer(async (req, res) => {
	const { method, url } = req;
	if (method === "GET" && url === "/health") {
		const running = !!child;
		const uptimeMs = startedAt ? Date.now() - startedAt : 0;
		res.writeHead(200, { "Content-Type": "application/json" });
		res.end(
			JSON.stringify({
				running,
				ready,
				pid: child ? child.pid : null,
				readyPort,
				uptimeMs,
				sampleStdoutTail: stdoutBuffer.slice(-2000),
				sampleStderrTail: stderrBuffer.slice(-2000),
				probePorts: PROBE_PORTS,
			})
		);
		return;
	}

	if (method === "POST" && url === "/stop") {
		if (!child) {
			res.writeHead(400, { "Content-Type": "application/json" });
			res.end(JSON.stringify({ error: "not running" }));
			return;
		}
		res.writeHead(200, { "Content-Type": "application/json" });
		res.end(JSON.stringify({ stopping: true, pid: child.pid }));
		gracefulStop();
		return;
	}

	res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" });
	res.end(
		`MCP Manager
GET /health -> show status
POST /stop -> stop MCP child process
To start MCP: run node server.js --start`
	);
});

function gracefulStop() {
	if (!child) return;
	console.log("[manager] stopping child pid", child.pid);
	try {
		child.kill("SIGINT");
		setTimeout(() => {
			if (child) {
				try { child.kill("SIGKILL"); } catch (e) { }
			}
		}, 5000);
	} catch (e) {
		console.warn("[manager] error killing child", e);
	}
}

process.on("SIGINT", () => {
	console.log("Received SIGINT. Shutting down...");
	gracefulStop();
	mgmtServer.close(() => process.exit(0));
});
process.on("SIGTERM", () => {
	console.log("Received SIGTERM. Shutting down...");
	gracefulStop();
	mgmtServer.close(() => process.exit(0));
});

const args = process.argv.slice(2);
const autoStart = args.includes("--start") || args.includes("-s");

mgmtServer.listen(MANAGEMENT_PORT, () => {
	console.log(`[manager] HTTP management server listening on http://127.0.0.1:${MANAGEMENT_PORT}`);
	if (autoStart) startMcpCli();
});

if (!autoStart) {
	console.log("Run with `node server.js --start` to spawn MCP CLI automatically.");
}

export { startMcpCli, gracefulStop };
