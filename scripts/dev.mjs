import { execFileSync, spawn } from "node:child_process";

execFileSync("npm", ["run", "build", "--workspace=@briefready/shared"], {
  stdio: "inherit",
});

function startProcess(name, args) {
  const child = spawn("npm", args, {
    stdio: "inherit",
    shell: false,
  });

  child.on("exit", (code) => {
    if (code !== null && code !== 0) {
      console.error(`[${name}] exited with code ${String(code)}`);
      process.exitCode = code;
    }
  });

  return child;
}

const api = startProcess("api", ["run", "dev:api"]);
const web = startProcess("web", ["run", "dev:web"]);

function shutdown() {
  api.kill("SIGTERM");
  web.kill("SIGTERM");
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
