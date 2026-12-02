# Change Log

## Unreleased

- Fix "Download code" using an old `FLUTTERFLOW_API_TOKEN` environment variable instead of the API key saved in settings. The setting now wins everywhere, and the environment variable is only a fallback.
- API keys are trimmed and surrounding quotes are removed before use.
- A 401/403 on download now says whether the key came from the setting or the environment variable.
- Requests to the FlutterFlow API now send `User-Agent: flutterflow-vscode/<version>`.

## 1.4.0

- Sync standalone Custom Code Files: edits to files in `lib/custom_code/` now push to FlutterFlow (previously only custom functions, actions, and widgets synced).

## 1.3.0

- Support the folder-organized custom code structure: custom functions, actions, and widgets are now synced wherever they live under `lib/` (not just `lib/custom_code/`), discovered from the generated barrel files.
- Pull a specific environment when downloading code, via the new `flutterflow.environmentName` setting.
- Confirm before a push that would delete custom code from FlutterFlow, and keep local changes tracked when a push fails.
- Renaming a custom code file is now blocked (FlutterFlow generates file names from the function/action/widget name) — rename in FlutterFlow or change the declared name instead.
- Various custom code sync reliability fixes.

## 1.2.0

- Removed requirement to run "Start Code Editing Session" command. Environment initialization (Flutter setup and package installation) now happens automatically after downloading code.

## 1.1.9

- Fix issue with downloading assets on Windows.

## 1.1.5

- Added branch name info to status bar.

## 1.1.3

- Fix issue with multi-line exports in generated index.dart files.

## 1.1.2

- Add separate FlutterFlow panel containing the modified files and problems panels
- use FVM to support multiple Flutter versions.
- Various bugfixes

## 1.0.9

- Less destructive pull: Top level files and folders that are not part of the FlutterFlow
  generated project code are not deleted when pulling the latest code.

## 1.0.8

- Better error reporting when downloading code

## 1.0.6

- Fix some sync issues related to multi-file export statements in index.dart files
- Add overrideUrl option for using extension in other environments.

## 1.0.2

- Initial release
