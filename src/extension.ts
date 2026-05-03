import * as vscode from 'vscode';
import { execFile } from 'child_process';
import { promisify } from 'util';

const exec = promisify(execFile);

function getCLI(): string {
    return vscode.workspace.getConfiguration('nullapt').get<string>('cliPath') || 'nullapt';
}

function getRegistry(): string {
    return vscode.workspace.getConfiguration('nullapt').get<string>('registryUrl') || 'https://registry.nullapt.dev';
}

async function runCLI(args: string[]): Promise<string> {
    try {
        const { stdout } = await exec(getCLI(), args);
        return stdout.trim();
    } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        throw new Error(`nullapt CLI error: ${msg}`);
    }
}

export function activate(context: vscode.ExtensionContext) {
    context.subscriptions.push(
        vscode.commands.registerCommand('nullapt.listSkills', async () => {
            try {
                const out = await runCLI(['list']);
                const panel = vscode.window.createOutputChannel('nullapt: Installed Skills');
                panel.clear();
                panel.appendLine(out || '(no skills installed)');
                panel.show();
            } catch (e) {
                vscode.window.showErrorMessage(String(e));
            }
        }),

        vscode.commands.registerCommand('nullapt.installSkill', async () => {
            const name = await vscode.window.showInputBox({
                prompt: 'Skill name (e.g. nullapt/web-search or alice/cool-thing@1.0.0)',
                placeHolder: 'nullapt/web-search',
            });
            if (!name) return;
            await vscode.window.withProgress(
                { location: vscode.ProgressLocation.Notification, title: `Installing ${name}…` },
                async () => {
                    try {
                        await runCLI(['get', name, '--registry', getRegistry()]);
                        vscode.window.showInformationMessage(`nullapt: installed ${name}`);
                    } catch (e) {
                        vscode.window.showErrorMessage(String(e));
                    }
                }
            );
        }),

        vscode.commands.registerCommand('nullapt.removeSkill', async () => {
            const name = await vscode.window.showInputBox({ prompt: 'Skill name to remove' });
            if (!name) return;
            const confirm = await vscode.window.showWarningMessage(
                `Remove skill "${name}"?`, { modal: true }, 'Remove'
            );
            if (confirm !== 'Remove') return;
            try {
                await runCLI(['remove', name]);
                vscode.window.showInformationMessage(`nullapt: removed ${name}`);
            } catch (e) {
                vscode.window.showErrorMessage(String(e));
            }
        }),

        vscode.commands.registerCommand('nullapt.browseRegistry', () => {
            vscode.env.openExternal(vscode.Uri.parse('https://nullapt.dev'));
        }),

        vscode.commands.registerCommand('nullapt.verifyManifest', async (uri?: vscode.Uri) => {
            const target = uri?.fsPath ?? vscode.window.activeTextEditor?.document.fileName;
            if (!target) {
                vscode.window.showErrorMessage('Open a SKILL.json file first.');
                return;
            }
            try {
                const out = await runCLI(['verify', target]);
                vscode.window.showInformationMessage(`nullapt: ${out || 'signature valid'}`);
            } catch (e) {
                vscode.window.showErrorMessage(String(e));
            }
        }),

        vscode.commands.registerCommand('nullapt.publishSkill', async (uri?: vscode.Uri) => {
            const target = uri?.fsPath ?? vscode.window.activeTextEditor?.document.fileName;
            if (!target) {
                vscode.window.showErrorMessage('Open a SKILL.json file first.');
                return;
            }
            await vscode.window.withProgress(
                { location: vscode.ProgressLocation.Notification, title: 'Publishing skill…' },
                async () => {
                    try {
                        await runCLI(['publish', target, '--registry', getRegistry()]);
                        vscode.window.showInformationMessage('nullapt: skill published');
                    } catch (e) {
                        vscode.window.showErrorMessage(String(e));
                    }
                }
            );
        }),
    );
}

export function deactivate() {}
