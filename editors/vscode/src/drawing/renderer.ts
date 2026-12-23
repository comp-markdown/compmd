// The drawing in VS Code ([a document drawn in the editor], decisions 2 to 8): the server's plan for the lines an editor
// shows (`compmd/drawing`), drawn by decorations. Text is hidden by CSS in a decoration's `textDecoration` (decision
// 8), drawn before a place by a `before` attachment, and styled by a theme colour per style. A mark gives way while
// the cursor is on one of its reveal lines. A plan is asked for when a document is shown, after an edit, on a
// scroll, when inlay hints are switched on or off, and when the server asks (`compmd/drawing/refresh`); it is drawn
// again when the cursor moves to another line.
//
// [a document drawn in the editor]: https://github.com/comp-markdown/compmd/blob/main/docs/editor-rendering.md

import * as vscode from "vscode";
import type { LanguageClient } from "vscode-languageclient/node";
import { colorOf, isHeading } from "./colors.ts";
import { decorationsOf, shownText, type Decoration } from "./decorations.ts";
import { INLAY_HINTS_SETTING, showsInlayHints } from "./inlay-hints.ts";
import { isCurrent, type Plan, type Span, type Spot } from "./plan.ts";

/** How many lines around an editor's are asked for, so a scroll of a few lines needs no new plan. */
const MARGIN = 100;

/** How long after an edit or a scroll the plan is asked for, so typing asks once. */
const DEBOUNCE_MS = 150;

/** The languages the server draws: CompMD, and Markdown, which it reads as the spec does. */
const DRAWN_LANGUAGES = new Set(["compmd", "markdown"]);

const position = ({ line, character }: Spot): vscode.Position => new vscode.Position(line, character);
const range = ({ start, end }: Span): vscode.Range => new vscode.Range(position(start), position(end));

export class Renderer implements vscode.Disposable {
  /** The last plan of each document, by its URI. */
  private readonly plans = new Map<string, Plan>();
  /** What each editor shows now, by its document's URI: the check reads it. */
  private readonly shown = new Map<string, Decoration[]>();
  /** The line each editor's cursor was on when it was drawn. */
  private readonly cursorLines = new WeakMap<vscode.TextEditor, number>();
  private readonly timers = new Map<string, ReturnType<typeof setTimeout>>();
  private readonly hidden = vscode.window.createTextEditorDecorationType({ textDecoration: "none; display: none;" });
  private readonly texts = vscode.window.createTextEditorDecorationType({ before: {} });
  /** A decoration type per style, and per whether it runs to the line's end. */
  private readonly styles = new Map<string, vscode.TextEditorDecorationType>();
  private readonly subscriptions: vscode.Disposable[];
  private readonly client: LanguageClient;

  constructor(client: LanguageClient) {
    this.client = client;
    this.subscriptions = [
      vscode.workspace.onDidChangeTextDocument((event) => this.requestLater(event.document)),
      vscode.window.onDidChangeTextEditorVisibleRanges((event) => this.requestLater(event.textEditor.document)),
      vscode.window.onDidChangeVisibleTextEditors((editors) => editors.forEach((editor) => this.request(editor.document))),
      vscode.window.onDidChangeTextEditorSelection((event) => this.drawIfMoved(event.textEditor)),
      vscode.workspace.onDidChangeConfiguration((event) => {
        if (event.affectsConfiguration(INLAY_HINTS_SETTING)) this.refresh();
      }),
    ];
  }

  /** Asks for the plans of every document an editor shows: when the client starts, and on the server's refresh. */
  refresh(): void {
    new Set(vscode.window.visibleTextEditors.map((editor) => editor.document)).forEach((document) => this.request(document));
  }

  /** What the editors of `document` show of its plan, for a check. */
  shownIn(document: vscode.TextDocument): readonly Decoration[] {
    return this.shown.get(document.uri.toString()) ?? [];
  }

  dispose(): void {
    this.subscriptions.forEach((subscription) => subscription.dispose());
    this.timers.forEach((timer) => clearTimeout(timer));
    [this.hidden, this.texts, ...this.styles.values()].forEach((type) => type.dispose());
  }

  private requestLater(document: vscode.TextDocument): void {
    const key = document.uri.toString();
    clearTimeout(this.timers.get(key));
    this.timers.set(key, setTimeout(() => this.request(document), DEBOUNCE_MS));
  }

  /** Asks for the plan of the lines `document`'s editors show, and draws it unless the document changed since. */
  private request(document: vscode.TextDocument): void {
    const editors = this.editorsOf(document);
    if (editors.length === 0 || !DRAWN_LANGUAGES.has(document.languageId)) return;
    const visible = editors.flatMap((editor) => editor.visibleRanges);
    const first = Math.max(0, Math.min(...visible.map((shown) => shown.start.line)) - MARGIN);
    const last = Math.min(document.lineCount, Math.max(...visible.map((shown) => shown.end.line)) + MARGIN);
    const version = document.version;
    const params = {
      textDocument: { uri: this.client.code2ProtocolConverter.asUri(document.uri), version },
      range: { start: { line: first, character: 0 }, end: { line: last, character: 0 } },
      inlayHints: showsInlayHints(vscode.workspace.getConfiguration(undefined, document).get<string>(INLAY_HINTS_SETTING)),
    };
    this.client.sendRequest<Plan | null>("compmd/drawing", params).then(
      (plan) => {
        if (plan === null || !isCurrent(plan, document.version)) return;
        this.plans.set(document.uri.toString(), plan);
        this.editorsOf(document).forEach((editor) => this.draw(editor));
      },
      () => undefined,
    );
  }

  private editorsOf(document: vscode.TextDocument): vscode.TextEditor[] {
    return vscode.window.visibleTextEditors.filter((editor) => editor.document === document);
  }

  private drawIfMoved(editor: vscode.TextEditor): void {
    if (this.cursorLines.get(editor) !== editor.selection.active.line) this.draw(editor);
  }

  /**
   * Draws `editor`'s document's last plan, as its cursor is now. Not one of an older version: after an edit the cursor
   * moves before the new plan comes, and VS Code has moved what is drawn with the edit already.
   */
  private draw(editor: vscode.TextEditor): void {
    const plan = this.plans.get(editor.document.uri.toString());
    if (plan === undefined || !isCurrent(plan, editor.document.version)) return;
    const cursorLine = editor.selection.active.line;
    this.cursorLines.set(editor, cursorLine);
    const decorations = decorationsOf(plan.marks, cursorLine);
    this.shown.set(editor.document.uri.toString(), decorations);
    const hidden: vscode.Range[] = [];
    const texts: vscode.DecorationOptions[] = [];
    const styled = new Map<string, vscode.Range[]>();
    for (const decoration of decorations) {
      if (decoration.kind === "hidden") hidden.push(range(decoration.range));
      else if (decoration.kind === "text") texts.push(this.textOptions(decoration));
      else {
        const key = this.styleType(decoration.style, decoration.wholeLine);
        styled.set(key, [...(styled.get(key) ?? []), range(decoration.range)]);
      }
    }
    editor.setDecorations(this.hidden, hidden);
    editor.setDecorations(this.texts, texts);
    // Every style's type, those with nothing to draw now emptied.
    this.styles.forEach((type, key) => editor.setDecorations(type, styled.get(key) ?? []));
  }

  private textOptions(decoration: Extract<Decoration, { kind: "text" }>): vscode.DecorationOptions {
    const color = colorOf(decoration.style);
    const at = position(decoration.at);
    return {
      range: new vscode.Range(at, at),
      renderOptions: {
        before: {
          contentText: shownText(decoration.text),
          color: color === undefined ? undefined : new vscode.ThemeColor(color),
          fontWeight: isHeading(decoration.style) ? "bold" : undefined,
        },
      },
    };
  }

  /** The key of `style`'s decoration type, made when it is first drawn. */
  private styleType(style: string, wholeLine: boolean): string {
    const key = `${style}${wholeLine ? " whole" : ""}`;
    if (!this.styles.has(key)) {
      const color = colorOf(style);
      this.styles.set(
        key,
        vscode.window.createTextEditorDecorationType({
          color: color === undefined ? undefined : new vscode.ThemeColor(color),
          fontWeight: isHeading(style) ? "bold" : undefined,
          isWholeLine: wholeLine,
        }),
      );
    }
    return key;
  }
}
