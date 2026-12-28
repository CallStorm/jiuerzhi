import {
  existsSync,
  statSync,
  realpathSync,
  accessSync,
  constants,
} from "node:fs";
import { delimiter, join, isAbsolute, dirname } from "node:path";
import { homedir } from "node:os";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
const windows = process.platform === "win32";
export function locate(env = process.env) {
  const dirs = [
    ...(env.PATH ?? env.Path ?? "").split(delimiter),
    join(homedir(), ".local", "bin"),
    ...(windows
      ? [join(env.APPDATA ?? "", "npm")]
      : ["/opt/homebrew/bin", "/usr/local/bin"]),
  ];
  const files = env.JIUERZHI_CLAUDE_PATH
    ? [env.JIUERZHI_CLAUDE_PATH]
    : dirs
        .filter(isAbsolute)
        .flatMap((dir) => [
          join(dir, windows ? "claude.exe" : "claude"),
          ...(windows
            ? [
                join(
                  dir,
                  "node_modules",
                  "@anthropic-ai",
                  "claude-code",
                  "bin",
                  "claude.exe",
                ),
                join(
                  dir,
                  "node_modules",
                  "@anthropic-ai",
                  "claude-code-win32-" + process.arch,
                  "claude.exe",
                ),
              ]
            : []),
          join(dir, "node_modules", "@anthropic-ai", "claude-code", "cli.js"),
        ]);
  for (const file of files) {
    if (!isAbsolute(file) || !existsSync(file)) continue;
    try {
      const path = realpathSync(file);
      if (!statSync(path).isFile()) continue;
      if (path.endsWith(".js")) {
        const node = [dirname(path), ...dirs]
          .filter(isAbsolute)
          .map((d) => join(d, windows ? "node.exe" : "node"))
          .find(existsSync);
        if (node) return { path, node };
      } else if (!windows || /\.exe$/i.test(path)) {
        accessSync(path, constants.X_OK);
        return { path };
      }
    } catch {
      continue;
    }
  }
}
export async function detect() {
  const bin = locate();
  if (!bin) return;
  try {
    const { stdout } = await promisify(execFile)(
      bin.node ?? bin.path,
      bin.node ? [bin.path, "--version"] : ["--version"],
      { timeout: 8000, windowsHide: true },
    );
    const version = stdout.match(/\d+\.\d+\.\d+/)?.[0];
    if (version) return { ...bin, version };
  } catch {
    return;
  }
}
