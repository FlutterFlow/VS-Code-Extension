function readVersion(): string {
    try {
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const version = require("../../package.json").version;
        return typeof version === "string" ? version : "unknown";
    } catch {
        return "unknown";
    }
}

/** Identifies the extension (and its version) in FlutterFlow API request logs. */
export const USER_AGENT = `flutterflow-vscode/${readVersion()}`;
