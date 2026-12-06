Language Server and Debug Adapter for use with the UnrealEngine-Angelscript plugin from https://angelscript.hazelight.se

## Getting Started
After building or downloading the Unreal Editor version with Angelscript
enabled from the github page linked above, start the editor and use visual
studio code to open the 'Script' folder created in your project directory.
Your 'Script' folder must be set as the root/opened folder for the extension to
function.

## Features
### Editor Connection
The unreal-angelscript extension automatically makes a connection to the
running Unreal Editor instance for most of its functionality. If the editor
is not running, certain features will not be available.

### Code Completion
The extension will try to complete your angelscript code as you type it
using normal visual studio code language server features.

### Error Display
When saving a file the unreal editor automatically compiles and reloads it,
sending any errors to the visual code extension. Errors will be highlighted
in the code display and in the problems window.

### Debugging
You can start debugging from the Debug sidebar or by pressing F5. While
debug mode is active, breakpoints can be set in angelscript files and
the unreal editor will automatically break and stop execution when
they are reached.

Hitting 'Stop' on the debug toolbar will not close the unreal editor,
it merely stops the debug connection, causing breakpoints to be ignored.

When the debug connection is active, any exceptions that occur during
angelscript execution will automatically cause the editor and visual
studio code to pause execution and show the exception.

### Debugger REST API
The extension can expose a small REST API that lets an external tool (such as
an AI agent) inspect and control the VS Code debugger. It binds to `localhost`
only, with no authentication, so it is intended for local tooling.

By default it starts automatically in any workspace that contains an Unreal
project (`.uproject`), and the extension activates as soon as such a workspace
opens, without waiting for an `.as` file. So a script can open the project's
`.code-workspace` with the `code` CLI and drive it with no manual step.
`UnrealAngelscript.debuggerServer.autoStart` controls this: `"projects"`
(default), `"always"`, or `"never"`.

Start it by hand with the **Angelscript: Start Debugger Server** command, and
stop it with **Angelscript: Stop Debugger Server**. It also stops automatically
when VS Code closes. The listen port defaults to `20500`
(`UnrealAngelscript.debuggerServer.port`).

Several VS Code windows (one per Unreal project) can run the server at once: if
the configured port is taken, the server takes any free port. Either way, it
writes the port to `<Project>/Saved/AngelscriptDebugger/server.json` for every
workspace folder that contains a `.uproject`, and removes it on stop. Tools
should read the port from there, and check that `GET /state`'s
`workspace.projectRoots` lists their project.

### Multiple projects: which editor the extension connects to
In a workspace with a `.uproject`, the language server and debugger connect to
the port the project's own editor publishes in
`<Project>/Saved/Angelscript/DebugServer.json` (written by the Incanta
AngelscriptCode plugin, which moves off `27099` when another editor holds it).
While that editor isn't running, the extension stays disconnected instead of
attaching to another project's editor. Setting
`UnrealAngelscript.unrealConnectionPort` explicitly turns this off and always
uses that port. Workspaces without a `.uproject` keep the old behavior.

Endpoints (all responses are JSON):

| Method | Path | Description |
| ------ | ---- | ----------- |
| `GET` | `/` | Lists the available endpoints. |
| `GET` | `/state` | Current debugger state and active debug sessions (including whether each is paused). |
| `GET` | `/configurations` | Launch configurations from every workspace folder. |
| `POST` | `/start` | Start a launch configuration. Body: `{ "name": string, "folder"?: string }`. |
| `POST` | `/stop` | Stop debug sessions. Body: `{ "sessionId"?: string }`; omit `sessionId` to stop all. |

For example, to start the `Debug Angelscript` configuration:

```sh
curl -X POST http://127.0.0.1:20500/start -d '{"name":"Debug Angelscript"}'
```

### Go to Symbol
The default visual studio code 'Go to Definition' (F12) is implemented for
angelscript symbols. A separate command is added to the right click menu
(default shortcut: Alt+G), named 'Go to Symbol'. This command functions
identically to 'Go to Definition' for angelscript symbols.

If you have the Unreal Editor open as well as Visual Studio proper showing
the C++ source code for unreal, the extension will try to use its
unreal editor connection to browse your Visual Studio to the right place,
similar to double clicking a C++ class or function in blueprints.

This uses the standard unreal source navigation system, which is only
implemented for classes and functions.

### More Language Features
This extension acts as a full language server for angelscript code. This includes
semantic highlighting, signature help, reference search, rename symbol and a number
of helpful code actions and quickfixes.

Some of these features require an active connection to the unreal editor.

### Semantic Symbol Colors
There are more types of semantic symbols generated by the extension than there
are colors specified by most color themes.

The default visual studio code color theme will display all variables in blue,
for example, regardless of whether the variable is a member, parameter or local.

You can add a snippet to your `.vscode/settings.json` inside your project folder
to add extra colors to make these differences more visible.

For example, to add extra colors to the default vscode dark theme:

```
    "editor.tokenColorCustomizations": {
		"[Default Dark+]": {
			"textMateRules": [
				{
					"scope": "support.type.component.angelscript",
					"settings": {
						"foreground": "#4ec962"
					}
				},
				{
					"scope": "support.type.actor.angelscript",
					"settings": {
						"foreground": "#2eb0c9"
					}
				},
				{
					"scope": "variable.parameter.angelscript",
					"settings": {
						"foreground": "#ffe5d9"
					}
				},
				{
					"scope": "variable.other.local.angelscript",
					"settings": {
						"foreground": "#e8ffed"
					}
				},
				{
					"scope": "variable.other.global.angelscript",
					"settings": {
						"foreground": "#b99cfe"
					}
				},
				{
					"scope": "variable.other.global.accessor.angelscript",
					"settings": {
						"foreground": "#b99cfe"
					}
				},
				{
					"scope": "entity.name.function.angelscript",
					"settings": {
						"foreground": "#b99cfe"
					}
				},
			]
		}
	}
```