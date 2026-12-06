/* --------------------------------------------------------------------------------------------
 * Per-project discovery files, so several Unreal projects (each with its own VS Code window and
 * its own editor) can run on one machine without their ports colliding.
 *
 *   <Project>/Saved/Angelscript/DebugServer.json          written by the EDITOR (AngelscriptCode)
 *       { "port": <AS debug port>, "pid": <editor pid>, "project": <.uproject path> }
 *       Tells this window which port its own editor's Angelscript debug server bound.
 *
 *   <Project>/Saved/AngelscriptDebugger/server.json        written by THIS EXTENSION
 *       { "port": <REST port>, "pid": <ext host pid>, ... }
 *       Tells the project's Tools/editor.ps1 / editor.sh which VS Code window to drive.
 * ------------------------------------------------------------------------------------------ */
'use strict';

import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';

export const EDITOR_DISCOVERY_RELATIVE = path.join('Saved', 'Angelscript', 'DebugServer.json');
export const DEBUGGER_SERVER_DISCOVERY_RELATIVE = path.join('Saved', 'AngelscriptDebugger', 'server.json');

/** True if a process with this pid is alive (signal 0 only checks existence). */
export function isProcessAlive(pid: number): boolean {
    if (!Number.isInteger(pid) || pid <= 0) {
        return false;
    }
    try {
        process.kill(pid, 0);
        return true;
    } catch (e: any) {
        // EPERM means it exists but we may not signal it.
        return e && e.code === 'EPERM';
    }
}

/** Workspace folders that are Unreal project roots (contain a .uproject). */
export function getProjectRoots(): string[] {
    const roots: string[] = [];
    for (const folder of vscode.workspace.workspaceFolders ?? []) {
        if (folder.uri.scheme !== 'file') {
            continue;
        }
        const dir = folder.uri.fsPath;
        try {
            if (fs.readdirSync(dir).some(f => f.toLowerCase().endsWith('.uproject'))) {
                roots.push(dir);
            }
        } catch {
            // Unreadable folder: not a project root.
        }
    }
    return roots;
}

export interface EditorDiscovery {
    port: number;
    pid: number;
    project?: string;
    projectRoot: string;
}

/** The live editor discovery record for the first project root that has one, if any. */
export function readEditorDiscovery(): EditorDiscovery | undefined {
    for (const root of getProjectRoots()) {
        const file = path.join(root, EDITOR_DISCOVERY_RELATIVE);
        try {
            const data = JSON.parse(fs.readFileSync(file, 'utf8'));
            const port = Number(data.port);
            const pid = Number(data.pid);
            if (port > 0 && isProcessAlive(pid)) {
                return { port, pid, project: data.project, projectRoot: root };
            }
        } catch {
            // Missing or half-written file: try the next root.
        }
    }
    return undefined;
}

/** True if the user (or workspace) set UnrealAngelscript.unrealConnectionPort explicitly. */
export function isConnectionPortExplicit(): boolean {
    const inspected = vscode.workspace.getConfiguration("UnrealAngelscript").inspect<number>("unrealConnectionPort");
    return inspected !== undefined && (
        inspected.globalValue !== undefined ||
        inspected.workspaceValue !== undefined ||
        inspected.workspaceFolderValue !== undefined);
}

/**
 * The port the language server and debug adapter should connect to.
 *
 * - Explicit unrealConnectionPort setting: always that port (manual override).
 * - Workspace is an Unreal project: the port its OWN editor published, or 0 (do not connect)
 *   while that editor isn't running. Falling back to the default port here would attach this
 *   window to whichever other project's editor happens to own it.
 * - No project root in the workspace: the setting's (default) port, the legacy behavior.
 */
export function getEffectiveUnrealPort(): number {
    const configured = vscode.workspace.getConfiguration("UnrealAngelscript").get<number>("unrealConnectionPort", 27099);
    if (isConnectionPortExplicit()) {
        return configured;
    }
    if (getProjectRoots().length === 0) {
        return configured;
    }
    const discovery = readEditorDiscovery();
    return discovery ? discovery.port : 0;
}

/**
 * Calls onChange(port) whenever the effective Unreal port changes (and once at start).
 * Polls, because Saved/ is commonly excluded from file watching in Unreal workspaces.
 */
export function watchEffectiveUnrealPort(onChange: (port: number) => void, intervalMs = 2000): vscode.Disposable {
    let last: number | undefined = undefined;
    const check = () => {
        const port = getEffectiveUnrealPort();
        if (port !== last) {
            last = port;
            onChange(port);
        }
    };
    check();
    const timer = setInterval(check, intervalMs);
    const configSub = vscode.workspace.onDidChangeConfiguration(e => {
        if (e.affectsConfiguration("UnrealAngelscript.unrealConnectionPort")) {
            check();
        }
    });
    const foldersSub = vscode.workspace.onDidChangeWorkspaceFolders(() => check());
    return new vscode.Disposable(() => {
        clearInterval(timer);
        configSub.dispose();
        foldersSub.dispose();
    });
}
