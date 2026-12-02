export type ApiKeySource = "setting" | "env" | "none";

/** Thrown when the export API answers with a non-2xx status. */
export class ExportCodeError extends Error {
    constructor(public readonly status: number, public readonly reason: string | undefined) {
        super(`status: ${status} Message: ${reason}`);
        this.name = "ExportCodeError";
    }
}

/**
 * Turns a download failure into the text shown to the user. For 401/403 it
 * says which API key source was used, so a stale environment variable is easy to spot.
 */
export function describeDownloadError(error: unknown, source: ApiKeySource): string {
    const message = error instanceof Error ? error.message : String(error);
    if (error instanceof ExportCodeError && (error.status === 401 || error.status === 403)) {
        const where =
            source === "env"
                ? "the FLUTTERFLOW_API_TOKEN environment variable"
                : source === "setting"
                    ? "the flutterflow.userApiToken setting"
                    : "the request";
        const fix =
            source === "env"
                ? "Update or remove that variable, or check the key in Settings > FlutterFlow."
                : "Check the key in Settings > FlutterFlow.";
        return `FlutterFlow rejected the API key from ${where} (${error.status}). ${fix}`;
    }
    return message;
}
