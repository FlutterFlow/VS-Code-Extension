import * as vscode from "vscode";
import type { ApiKeySource } from "./downloadErrors";

enum Environment {
  Prod = "prod",
  Dev = "dev",
  Alpha = "alpha",
  Beta = "beta",
}

const currentEnv = Environment.Prod;

const envToApiUrl = {
  [Environment.Prod]: "https://api.flutterflow.io/v1",
  [Environment.Dev]: "https://api.quoteboard.io/v1",
  [Environment.Alpha]: "https://api-alpha.flutterflow.io/v1",
  [Environment.Beta]: "https://api.flutterflow.io/v1-staging",
}

const apiUrlToWebAppUrl = new Map<string, string>([
  ["https://api.flutterflow.io/v1", "app.flutterflow.io"],
  ["https://api.quoteboard.io/v1", "flutterflowdev.web.app"],
  ["https://api-alpha.flutterflow.io/v1", "alpha.flutterflow.io"],
  ["https://api.flutterflow.io/v1-staging", "beta.flutterflow.io"],
  ["https://api-enterprise-us-central.flutterflow.io/v1", "enterprise-us-central.flutterflow.io"],
  ["https://api-enterprise-india.flutterflow.io/v1", "enterprise-india.flutterflow.io"],
  ["https://api-enterprise-europe.flutterflow.io/v1", "enterprise-europe.flutterflow.io"],
  ["https://api-enterprise-apac.flutterflow.io/v1", "enterprise-apac.flutterflow.io"],
]);

function getCurrentApiUrl(): string {
  const urlOverride = vscode.workspace.getConfiguration("flutterflow").get<string>("urlOverride");
  if (urlOverride) {
    return urlOverride;
  }
  return envToApiUrl[currentEnv];

}

function getCurrentWebAppUrl(): string {
  const apiUrl = getCurrentApiUrl();
  return apiUrlToWebAppUrl.get(apiUrl) || "app.flutterflow.io";
}

/**
 * Trims whitespace and strips one pair of matching surrounding quotes
 * (single or double), which are easy to paste in by accident.
 */
function normalizeApiKey(raw: string | undefined | null): string {
  let key = (raw ?? "").trim();
  if (key.length >= 2 && (key[0] === '"' || key[0] === "'") && key[key.length - 1] === key[0]) {
    key = key.slice(1, -1).trim();
  }
  return key;
}

/**
 * Resolves the API key: the `flutterflow.userApiToken` setting first, then the
 * FLUTTERFLOW_API_TOKEN environment variable. Also reports where it came from.
 */
function getApiKeyWithSource(): { key: string; source: ApiKeySource } {
  const configKey = normalizeApiKey(
    vscode.workspace.getConfiguration("flutterflow").get<string>("userApiToken")
  );
  if (configKey !== "") {
    return { key: configKey, source: "setting" };
  }
  const envKey = normalizeApiKey(process.env.FLUTTERFLOW_API_TOKEN);
  if (envKey !== "") {
    return { key: envKey, source: "env" };
  }
  return { key: "", source: "none" };
}

function getApiKey(): string {
  return getApiKeyWithSource().key;
}

export { getCurrentApiUrl, getCurrentWebAppUrl, getApiKey, getApiKeyWithSource, normalizeApiKey };
