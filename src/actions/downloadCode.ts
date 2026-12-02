import { FlutterFlowApiClient } from "../api/FlutterFlowApiClient";
import { insertCustomFunctionBoilerplate } from "../fileUtils/addBoilerplate";
import { buildCustomCodeManifest } from "../fileUtils/customCodeManifest";
import { ffMetadataFromFile, ffMetadataToFile, setInitialFile } from "../ffState/FlutterFlowMetadata";
import { deserializeUpdateManager, UpdateManager } from "../ffState/UpdateManager";
import { getApiKeyWithSource, getCurrentApiUrl } from "../api/environment";
import { describeDownloadError } from "../api/downloadErrors";
import * as path from "path";
import * as vscode from "vscode";
import * as fs from "fs";

export async function downloadCode(destDir: string, apiClient: FlutterFlowApiClient): Promise<UpdateManager> {
    console.log(`Downloading code from FlutterFlow to ${destDir}, project ID: ${apiClient.projectId}, branch: ${apiClient.branchName}`);
    await apiClient.pullCode(destDir);
    const metadata = ffMetadataFromFile(path.join(destDir, ".vscode", "ff_metadata.json"));
    metadata.project_id = apiClient.projectId;
    metadata.branch_name = apiClient.branchName;
    metadata.environment_name = apiClient.environmentName;
    await ffMetadataToFile(path.join(destDir, ".vscode", "ff_metadata.json"), metadata);
    await initializeCodeFolder(destDir);
    const updateManager = await deserializeUpdateManager(destDir);
    await updateManager.serializeFileMap(destDir);
    return updateManager;
}


export async function initializeCodeFolder(destDir: string) {
    // Create or update settings.json with read-only access for non-custom code files
    const settingsPath = path.join(destDir, ".vscode", "settings.json");
    const readonlyExclude: Record<string, boolean> = {
        [`lib/custom_code/**`]: true,
        [`lib/flutter_flow/custom_functions.dart`]: true,
        "pubspec.yaml": true,
        [`lib/flutter_flow/function_changes.json`]: true,
        [`.vscode/settings.json`]: true,
    };
    // Folder-organized projects can have custom code files anywhere under lib/.
    for (const manifestPath of buildCustomCodeManifest(destDir).keys()) {
        readonlyExclude[manifestPath] = true;
    }
    const settings = {
        "files.readonlyInclude": {
            "**": true,
        },
        "files.readonlyExclude": readonlyExclude,
    };
    // make directory if it doesn't exist
    if (!fs.existsSync(path.join(destDir, ".vscode"))) {
        fs.mkdirSync(path.join(destDir, ".vscode"), { recursive: true });
    }
    // if the file does exist read it and merge the settings
    if (fs.existsSync(settingsPath)) {
        const existingSettings = JSON.parse(fs.readFileSync(settingsPath, "utf8"));
        const mergedSettings = { ...existingSettings, ...settings };
        await fs.promises.writeFile(settingsPath, JSON.stringify(mergedSettings, null, 2));
    } else {
        await fs.promises.writeFile(settingsPath, JSON.stringify(settings, null, 2));
    }

    const customCodePath = path.join(destDir, "lib", "custom_code");
    const functionsPath = path.join(
        destDir,
        "lib",
        "flutter_flow",
        "custom_functions.dart"
    );
    const actionsPath = path.join(customCodePath, "actions");
    const widgetsPath = path.join(customCodePath, "widgets");

    // TODO (make this a function)
    if (!fs.existsSync(customCodePath)) {
        fs.mkdirSync(customCodePath, { recursive: true });
        fs.mkdirSync(actionsPath);
        await fs.promises.writeFile(path.join(actionsPath, "index.dart"), "");
        fs.mkdirSync(widgetsPath);
        await fs.promises.writeFile(path.join(widgetsPath, "index.dart"), "");
    } else {
        if (!fs.existsSync(actionsPath)) {
            fs.mkdirSync(actionsPath);
            await fs.promises.writeFile(path.join(actionsPath, "index.dart"), "");
        }
        if (!fs.existsSync(widgetsPath)) {
            fs.mkdirSync(widgetsPath);
            await fs.promises.writeFile(path.join(widgetsPath, "index.dart"), "");
        }
    }
    if (!fs.existsSync(functionsPath)) {
        const customFunctionBoilerplate =
            insertCustomFunctionBoilerplate();
        await fs.promises.writeFile(functionsPath, customFunctionBoilerplate);
    }

}

export interface DownloadCodeArgs {
    projectId?: string;
    downloadLocation?: string;
    branchName?: string;
    environmentName?: string;
    skipOpen?: boolean;
    initialFile?: string;
}

export async function downloadCodeWithPrompt(context: vscode.ExtensionContext, args: DownloadCodeArgs = {}): Promise<{ projectId: string, projectPath: string } | undefined> {
    // Read project id from existing data and prompt user if not found.
    let projectId;
    if (args.projectId) {
        projectId = args.projectId;
    } else {
        const defaultProjectId = vscode.workspace.getConfiguration("flutterflow").get<string>("projectId") || "";
        projectId = await vscode.window.showInputBox({
            prompt: "Enter your project ID",
            placeHolder: "e.g. PROJECT-123",
            value: defaultProjectId,
            ignoreFocusOut: true,
        });
    }
    if (projectId) {
        vscode.window.showInformationMessage(
            `Project ID saved: ${projectId}`
        );
    } else {
        return;
    }

    const { key: token, source: tokenSource } = getApiKeyWithSource();

    let branchName: string | undefined;
    if (args.branchName !== undefined) {
        branchName = args.branchName;
    } else {
        branchName =
            process.env.FLUTTERFLOW_BRANCH_NAME ||
            vscode.workspace.getConfiguration("flutterflow").get("branchName");
        const branchNameInput = await vscode.window.showInputBox({
            prompt: "Enter the desired branch name (leave blank for main)",
            placeHolder: "e.g. mybranch",
            value: branchName || "",
            ignoreFocusOut: true,
        });
        if (branchNameInput) {
            // Save the branch name
            branchName = branchNameInput;
            vscode.window.showInformationMessage(
                `Branch name saved: ${branchNameInput}`
            );
        }
    }

    let environmentName: string | undefined;
    if (args.environmentName !== undefined) {
        environmentName = args.environmentName;
    } else {
        environmentName =
            process.env.FLUTTERFLOW_ENVIRONMENT_NAME ||
            vscode.workspace.getConfiguration("flutterflow").get("environmentName");
        const environmentNameInput = await vscode.window.showInputBox({
            prompt: "Enter the environment name (leave blank for the currently-selected environment)",
            placeHolder: "e.g. Production",
            value: environmentName || "",
            ignoreFocusOut: true,
        });
        if (environmentNameInput !== undefined) {
            environmentName = environmentNameInput;
            if (environmentNameInput) {
                vscode.window.showInformationMessage(
                    `Environment name saved: ${environmentNameInput}`
                );
            }
        }
    }
    let downloadLocation: string | undefined;
    let folderUri: vscode.Uri[] | undefined;
    if (args.downloadLocation) {
        downloadLocation = args.downloadLocation;
        folderUri = [
            vscode.Uri.file(downloadLocation)
        ];
    } else {
        downloadLocation =
            process.env.FLUTTERFLOW_DOWNLOAD_LOCATION ||
            vscode.workspace.getConfiguration("flutterflow").get("downloadLocation");
        const options: vscode.OpenDialogOptions = {
            defaultUri: vscode.Uri.file(vscode.workspace.getConfiguration("flutterflow").get<string>("downloadLocation") || ""),
            canSelectMany: false,
            openLabel: "Select Download Location",
            canSelectFiles: false,
            canSelectFolders: true,
        };
        folderUri = await vscode.window.showOpenDialog(options);
    }
    let projectPath = "";
    if (folderUri && folderUri[0]) {
        const selectedPath = folderUri[0].fsPath;
        projectPath = path.join(selectedPath, projectId);

        // Create the project folder
        fs.mkdirSync(projectPath, { recursive: true });

        vscode.window.showInformationMessage(
            `Download location set to: ${selectedPath}`
        );
    } else {
        vscode.window.showInformationMessage("Download cancelled.");
        return undefined;
    }
    await vscode.window.withProgress({
        location: vscode.ProgressLocation.Notification,
        title: "Downloading FlutterFlow Project",
        cancellable: false
    }, async (progress) => {
        try {
            // Indeterminate progress
            progress.report({ increment: -1 });
            if (token === "" || token === undefined) {
                vscode.window.showErrorMessage(
                    "Your FlutterFlow API token is not set. Please set in vscode settings."
                );
                const err = "FlutterFlow API token not set";
                throw err;
            }
            if (projectId === "" || projectId === undefined) {
                vscode.window.showErrorMessage("Please set project ID to download.");
            }
            if (branchName === "" || branchName === undefined) {
                branchName = "";
            }

            const updateManager = await downloadCode(projectPath, new FlutterFlowApiClient(token, getCurrentApiUrl(), projectId, branchName, environmentName || ""));
            if (args.initialFile) {
                await setInitialFile(projectPath, args.initialFile);
            }

            // context.globalState.update("downloadsPath", projectPath);
            // context.globalState.update("projectId", projectId);
            // context.globalState.update("branchName", branchName);
            context.workspaceState.update("updateManager", updateManager);

            if (!args.skipOpen) {
                await vscode.commands.executeCommand("vscode.openFolder", vscode.Uri.file(projectPath));
            }
            vscode.window.showInformationMessage("Code download successful");
        } catch (error) {
            vscode.window.showErrorMessage(`Error downloading project: ${describeDownloadError(error, tokenSource)}`);
        }
    });
    return { projectId, projectPath };
};

export async function verifyDownloadLocation(downloadPath: string): Promise<boolean> {
    try {
        // Check if path exists
        if (!fs.existsSync(downloadPath)) {
            return false;
        }

        // Check if it's a directory
        const stats = await fs.promises.stat(downloadPath);
        if (!stats.isDirectory()) {
            return false;
        }

        // Check if we have write permissions
        await fs.promises.access(downloadPath, fs.constants.W_OK);

        return true;
    } catch (error) {
        console.error(`Error verifying download location: ${error}`);
        return false;
    }
}

