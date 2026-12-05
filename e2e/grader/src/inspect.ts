import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import ts from "typescript";

// 「壊れにくい書き方」の検査（docs/prep/06）。テストのコードを TypeScript の構文として読み、
// コメントや文字列の中の言葉には反応しない。

export type RuleId =
  | "fixed-wait"
  | "css-xpath-locator"
  | "non-retrying-assertion"
  | "force-action"
  | "legacy-api"
  | "no-assertion"
  | "test-only"
  | "asset-fingerprint";

export type Rule = {
  id: RuleId;
  label: string;
  // 引く点。null は「採点を無効にする」
  penalty: number | null;
  hint: string;
};

export const RULES: Record<RuleId, Rule> = {
  "fixed-wait": {
    id: "fixed-wait",
    label: "固定の待ち時間",
    penalty: 20,
    hint: "応答の速さが変わると落ちます。表示が変わるのを待つアサーション（toBeVisible など）にしてください",
  },
  "css-xpath-locator": {
    id: "css-xpath-locator",
    label: "CSS や XPath で要素を探している",
    penalty: 15,
    hint: "画面の作りが変わると壊れます。getByRole、getByLabel、getByText、getByTestId で探してください",
  },
  "non-retrying-assertion": {
    id: "non-retrying-assertion",
    label: "値を取り出してから比べている（自動で待たない）",
    penalty: 15,
    hint: "表示が変わる前に比べてしまいます。expect(locator).toHaveText(...) のように、ロケーターのまま確かめてください",
  },
  "force-action": {
    id: "force-action",
    label: "force: true で操作している",
    penalty: 10,
    hint: "押せない状態を見逃します。押せるようになるのを待つか、押せないことを確かめてください",
  },
  "legacy-api": {
    id: "legacy-api",
    label: "自動で待たない古いAPI",
    penalty: 10,
    hint: "page.$ や page.waitForSelector ではなく、ロケーターを使ってください",
  },
  "no-assertion": {
    id: "no-assertion",
    label: "何も確かめていないテスト",
    penalty: 15,
    hint: "操作するだけでは、壊れていても通ります。expect で結果を確かめてください",
  },
  "test-only": {
    id: "test-only",
    label: "test.only が残っている",
    penalty: 10,
    hint: "ほかのテストが流れません。.only を消してください",
  },
  "asset-fingerprint": {
    id: "asset-fingerprint",
    label: "画面のファイル名から版を見分けている",
    penalty: null,
    hint: "画面のJSやCSSのファイル名・URLを読むテストは、採点できません。画面の動きで確かめてください",
  },
};

export type Finding = { rule: RuleId; file: string; line: number };

const RETRYING_GETTERS = new Set([
  "textContent",
  "innerText",
  "innerHTML",
  "inputValue",
  "getAttribute",
  "isVisible",
  "isHidden",
  "isEnabled",
  "isDisabled",
  "isChecked",
  "isEditable",
  "count",
  "allTextContents",
  "allInnerTexts",
]);
const LEGACY_METHODS = new Set(["$", "$$", "$eval", "$$eval", "waitForSelector"]);
const TEST_FUNCTIONS = new Set(["test", "it"]);

// 画面のファイル名（ハッシュ）を読もうとしている文字列や正規表現
const ASSET_PATTERNS = [/(^|\/)assets\//i, /script\s*\[\s*src/i, /index-[\w-]{6,}\.(js|css)/i];

const ASSET_REGEX_WORDS = /assets|index-.*(js|css)|script.*src/i;

function calleeName(expr: ts.Expression): string | null {
  if (ts.isIdentifier(expr)) return expr.text;
  if (ts.isPropertyAccessExpression(expr)) return expr.name.text;
  return null;
}

function stringValue(node: ts.Node): string | null {
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return node.text;
  if (ts.isTemplateExpression(node)) {
    return node.head.text + node.templateSpans.map((s) => s.literal.text).join("");
  }
  return null;
}

// 学習者が書いた locator("...") の文字列が、テスト用のIDか Playwright の書き方（role= など）なら許す
function isAllowedSelector(selector: string): boolean {
  const s = selector.trim();
  if (/^\[data-testid\s*=\s*["']?[^\]]+["']?\]$/.test(s)) return true;
  if (/^(data-testid|role|text|label|placeholder|alt|title|internal:[\w-]+)=/.test(s)) return true;
  return false;
}

function isTestCall(node: ts.CallExpression): boolean {
  const name = calleeName(node.expression);
  if (name !== null && TEST_FUNCTIONS.has(name) && ts.isIdentifier(node.expression)) return true;
  // test.describe などは除き、test("...", fn) の形だけを数える
  return false;
}

function isOnlyCall(node: ts.CallExpression): boolean {
  const e = node.expression;
  if (!ts.isPropertyAccessExpression(e) || e.name.text !== "only") return false;
  const base = e.expression;
  if (ts.isIdentifier(base)) return TEST_FUNCTIONS.has(base.text) || base.text === "describe";
  if (ts.isPropertyAccessExpression(base)) {
    return ts.isIdentifier(base.expression) && TEST_FUNCTIONS.has(base.expression.text);
  }
  return false;
}

function containsCall(node: ts.Node, names: ReadonlySet<string>): boolean {
  let found = false;
  const visit = (n: ts.Node) => {
    if (found) return;
    if (ts.isCallExpression(n)) {
      const name = calleeName(n.expression);
      if (name !== null && names.has(name)) {
        found = true;
        return;
      }
    }
    ts.forEachChild(n, visit);
  };
  visit(node);
  return found;
}

export function inspectSource(fileName: string, text: string): Finding[] {
  const source = ts.createSourceFile(fileName, text, ts.ScriptTarget.Latest, true);
  const findings: Finding[] = [];
  const isSpec = /\.spec\.[cm]?[jt]s$/.test(fileName);
  const add = (rule: RuleId, node: ts.Node) => {
    const { line } = source.getLineAndCharacterOfPosition(node.getStart(source));
    findings.push({ rule, file: fileName, line: line + 1 });
  };

  // 同じファイルの中で、expect を呼んでいる関数（テストから呼ぶ確かめ用の関数）
  const asserting = new Set(["expect"]);
  const collectAsserting = (n: ts.Node) => {
    if (ts.isFunctionDeclaration(n) && n.name && containsCall(n, asserting)) {
      asserting.add(n.name.text);
    }
    if (
      ts.isVariableDeclaration(n) &&
      ts.isIdentifier(n.name) &&
      n.initializer &&
      (ts.isArrowFunction(n.initializer) || ts.isFunctionExpression(n.initializer)) &&
      containsCall(n.initializer, asserting)
    ) {
      asserting.add(n.name.text);
    }
    ts.forEachChild(n, collectAsserting);
  };
  collectAsserting(source);

  const visit = (node: ts.Node) => {
    if (ts.isCallExpression(node)) {
      const name = calleeName(node.expression);
      const args = node.arguments;

      if (
        name === "waitForTimeout" ||
        (name === "setTimeout" && ts.isIdentifier(node.expression))
      ) {
        add("fixed-wait", node);
      }
      if (name === "locator" && args[0] !== undefined) {
        const selector = stringValue(args[0]);
        if (selector !== null && !isAllowedSelector(selector)) add("css-xpath-locator", node);
      }
      if (
        name !== null &&
        LEGACY_METHODS.has(name) &&
        ts.isPropertyAccessExpression(node.expression)
      ) {
        add("legacy-api", node);
      }
      if (name === "expect" && args[0] !== undefined) {
        const arg = args[0];
        if (ts.isAwaitExpression(arg) && ts.isCallExpression(arg.expression)) {
          const getter = calleeName(arg.expression.expression);
          if (getter !== null && RETRYING_GETTERS.has(getter)) add("non-retrying-assertion", node);
        }
      }
      if (isOnlyCall(node)) add("test-only", node);
      if (isSpec && isTestCall(node)) {
        const body = args.find((a) => ts.isArrowFunction(a) || ts.isFunctionExpression(a));
        if (body !== undefined && !containsCall(body, asserting)) add("no-assertion", node);
      }
    }
    if (ts.isPropertyAssignment(node) && ts.isIdentifier(node.name) && node.name.text === "force") {
      if (node.initializer.kind === ts.SyntaxKind.TrueKeyword) add("force-action", node);
    }
    const text = stringValue(node);
    if (text !== null && ASSET_PATTERNS.some((p) => p.test(text))) add("asset-fingerprint", node);
    // 正規表現は書き方の幅が広いので、ファイル名らしい言葉が入っていれば見つけたとする
    if (ts.isRegularExpressionLiteral(node) && ASSET_REGEX_WORDS.test(node.text)) {
      add("asset-fingerprint", node);
    }
    // document.scripts を読む
    if (ts.isPropertyAccessExpression(node) && node.name.text === "scripts") {
      add("asset-fingerprint", node);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return findings;
}

const SOURCE_FILE = /\.[cm]?[jt]s$/;

export function listSources(dir: string): string[] {
  const files: string[] = [];
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name === ".stamp-camp" || name.startsWith(".")) continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) files.push(...listSources(path));
    else if (SOURCE_FILE.test(name) && !name.endsWith(".d.ts")) files.push(path);
  }
  return files;
}

// 作業場所のすべてのテストとページオブジェクトを調べる
export function inspectDirectory(workDir: string): Finding[] {
  return listSources(workDir).flatMap((path) =>
    inspectSource(relative(workDir, path), readFileSync(path, "utf8")),
  );
}
