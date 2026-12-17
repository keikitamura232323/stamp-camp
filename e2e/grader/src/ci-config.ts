import ts from "typescript";

// CI の問題で、Playwright の設定ファイル（playwright.config.ts）から、CI での値を読む（docs/prep/08）。
// 設定は実行せず、構文木から読む。読むのは、リトライ・不安定なテストの扱い・トレースの3つだけ。

// 値が書かれていなければ undefined、書いてあるが読み取れなければ "unknown"
export type ConfigValue<T> = T | "unknown" | undefined;

export type PlaywrightCiConfig = {
  retries: ConfigValue<number>;
  failOnFlakyTests: ConfigValue<boolean>;
  trace: ConfigValue<string>;
};

type Evaluated = { known: true; value: unknown } | { known: false };

const UNKNOWN: Evaluated = { known: false };

// CI（環境変数 CI が入っている）のときの値を求める。process.env.CI を使った、よくある書き方だけを読む
function evaluate(node: ts.Expression): Evaluated {
  if (
    ts.isParenthesizedExpression(node) ||
    ts.isAsExpression(node) ||
    ts.isSatisfiesExpression(node)
  )
    return evaluate(node.expression);
  if (ts.isNumericLiteral(node)) return { known: true, value: Number(node.text) };
  if (ts.isStringLiteralLike(node)) return { known: true, value: node.text };
  if (node.kind === ts.SyntaxKind.TrueKeyword) return { known: true, value: true };
  if (node.kind === ts.SyntaxKind.FalseKeyword) return { known: true, value: false };
  if (ts.isIdentifier(node) && node.text === "undefined") return { known: true, value: undefined };
  if (ts.isPropertyAccessExpression(node) && node.getText() === "process.env.CI")
    return { known: true, value: "true" };
  if (ts.isPrefixUnaryExpression(node) && node.operator === ts.SyntaxKind.ExclamationToken) {
    const inner = evaluate(node.operand);
    return inner.known ? { known: true, value: !inner.value } : UNKNOWN;
  }
  if (ts.isConditionalExpression(node)) {
    const condition = evaluate(node.condition);
    if (!condition.known) return UNKNOWN;
    return evaluate(condition.value ? node.whenTrue : node.whenFalse);
  }
  return UNKNOWN;
}

function property(object: ts.ObjectLiteralExpression, name: string): ts.Expression | undefined {
  for (const p of object.properties) {
    if (
      ts.isPropertyAssignment(p) &&
      (ts.isIdentifier(p.name) || ts.isStringLiteral(p.name)) &&
      p.name.text === name
    )
      return p.initializer;
  }
  return undefined;
}

function read<T>(node: ts.Expression | undefined, is: (v: unknown) => v is T): ConfigValue<T> {
  if (node === undefined) return undefined;
  const result = evaluate(node);
  if (!result.known) return "unknown";
  if (result.value === undefined) return undefined;
  return is(result.value) ? result.value : "unknown";
}

const isNumber = (v: unknown): v is number => typeof v === "number";
const isBoolean = (v: unknown): v is boolean => typeof v === "boolean";
const isString = (v: unknown): v is string => typeof v === "string";

// export default defineConfig({ ... }) か export default { ... } の、外側のオブジェクト
function configObject(file: ts.SourceFile): ts.ObjectLiteralExpression | undefined {
  for (const statement of file.statements) {
    if (!ts.isExportAssignment(statement)) continue;
    let node: ts.Expression | undefined = statement.expression;
    if (ts.isCallExpression(node)) node = node.arguments[0];
    if (node !== undefined && ts.isObjectLiteralExpression(node)) return node;
  }
  return undefined;
}

export function readPlaywrightConfig(source: string): PlaywrightCiConfig {
  const file = ts.createSourceFile("playwright.config.ts", source, ts.ScriptTarget.Latest, true);
  const config = configObject(file);
  if (config === undefined) {
    return { retries: "unknown", failOnFlakyTests: "unknown", trace: "unknown" };
  }
  // trace は、文字列か { mode: "..." } の形で書ける
  const use = property(config, "use");
  let trace: ts.Expression | undefined;
  if (use !== undefined && ts.isObjectLiteralExpression(use)) {
    trace = property(use, "trace");
    if (trace !== undefined && ts.isObjectLiteralExpression(trace)) trace = property(trace, "mode");
  }
  return {
    retries: read(property(config, "retries"), isNumber),
    failOnFlakyTests: read(property(config, "failOnFlakyTests"), isBoolean),
    trace: read(trace, isString),
  };
}
