#!/usr/bin/env node
/**
 * frontend/app/ および frontend/components/ 配下の TSX ファイルにおいて、
 * @nuage/ui で代替すべき生 UI プリミティブ要素の直書きを禁止するチェッカ。
 *
 * - 検査対象: app/, components/ 配下の *.tsx（*.test.tsx, *.spec.tsx, *.stories.tsx は除外）
 * - 禁止要素: <button>, <input>, <select>, <textarea>, <table>, <thead>, <tbody>, <tr>, <th>, <td>
 * - 例外免除: 行末または単独直前行のコメント「nuage-ui-ignore-primitive」
 */
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import ts from "typescript";

export const FORBIDDEN_PRIMITIVES = new Set([
  "button",
  "input",
  "select",
  "textarea",
  "table",
  "thead",
  "tbody",
  "tr",
  "th",
  "td",
]);

const IGNORE_RE = /(?<![A-Za-z0-9_-])nuage-ui-ignore-primitive(?![A-Za-z0-9_-])/;
const EXCLUDED_FILE_RE = /\.(?:test|spec|stories)\.tsx$/i;
const TARGET_SUBDIRS = ["app", "components"];

const toPosix = (p) => p.split(path.sep).join("/");

function buildLineStarts(src) {
  const starts = [0];
  for (let i = 0; i < src.length; i += 1) {
    if (src[i] === "\n") starts.push(i + 1);
  }
  return starts;
}

function positionToLineCol(lineStarts, pos) {
  let lo = 0;
  let hi = lineStarts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (lineStarts[mid] <= pos) lo = mid;
    else hi = mid - 1;
  }
  return { line: lo + 1, column: pos - lineStarts[lo] + 1 };
}

/**
 * TypeScript AST の全終端トークンを走査し、コメント位置と「コメント以外のコードが含まれる行」を収集する。
 * JSX 内の `{/* ... *\/}` に含まれる `{` と `}` は単独コメント行判定では無視する。
 */
function collectCommentMetadata(sourceFile, src, lineStarts) {
  const commentIgnoreLines = new Set();
  const trailingIgnore = new Map();
  const nonCommentCodeLines = new Set();

  const recordCommentRanges = (ranges) => {
    if (!ranges) return;
    for (const range of ranges) {
      const commentText = src.slice(range.pos, range.end);
      if (!IGNORE_RE.test(commentText)) continue;
      const startLoc = positionToLineCol(lineStarts, range.pos);
      const endLoc = positionToLineCol(lineStarts, range.end);
      for (let line = startLoc.line; line <= endLoc.line; line += 1) {
        const lineStart = lineStarts[line - 1];
        const nextLineStart = line < lineStarts.length ? lineStarts[line] : src.length;
        const sliceStart = Math.max(range.pos, lineStart);
        const sliceEnd = Math.min(range.end, nextLineStart);
        if (IGNORE_RE.test(src.slice(sliceStart, sliceEnd))) {
          commentIgnoreLines.add(line);
          const prev = trailingIgnore.get(line) ?? Infinity;
          trailingIgnore.set(line, Math.min(prev, range.pos));
        }
      }
    }
  };

  const markNonCommentRange = (start, end) => {
    for (let i = start; i < end; i += 1) {
      if (!/\s/.test(src[i])) {
        const { line } = positionToLineCol(lineStarts, i);
        nonCommentCodeLines.add(line);
      }
    }
  };

  function walkTokens(node) {
    const children = node.getChildren(sourceFile);
    if (children.length === 0) {
      const fullStart = node.getFullStart();
      const start = node.getStart(sourceFile);
      const end = node.getEnd();

      recordCommentRanges(ts.getLeadingCommentRanges(src, fullStart));
      recordCommentRanges(ts.getTrailingCommentRanges(src, end));

      if (
        node.kind === ts.SyntaxKind.EndOfFileToken ||
        node.kind === ts.SyntaxKind.JsxTextAllWhiteSpaces
      ) {
        return;
      }

      const isEmptyJsxCommentBrace =
        node.parent &&
        ts.isJsxExpression(node.parent) &&
        !node.parent.expression &&
        (node.kind === ts.SyntaxKind.OpenBraceToken || node.kind === ts.SyntaxKind.CloseBraceToken);

      if (!isEmptyJsxCommentBrace && /\S/.test(src.slice(start, end))) {
        markNonCommentRange(start, end);
      }
      return;
    }

    for (const child of children) {
      walkTokens(child);
    }
  }

  walkTokens(sourceFile);
  return { commentIgnoreLines, trailingIgnore, nonCommentCodeLines };
}

/**
 * 単一の TSX ソースコードから禁止された生 UI プリミティブ要素を検出する。
 */
export function scanTsxPrimitives(src, file) {
  const lineStarts = buildLineStarts(src);
  const sourceFile = ts.createSourceFile(
    file,
    src,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const { commentIgnoreLines, trailingIgnore, nonCommentCodeLines } = collectCommentMetadata(
    sourceFile,
    src,
    lineStarts,
  );
  const hits = [];

  function visit(node) {
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      if (ts.isIdentifier(node.tagName) && FORBIDDEN_PRIMITIVES.has(node.tagName.text)) {
        const start = node.getStart(sourceFile);
        const { line, column } = positionToLineCol(lineStarts, start);
        const ignoredByTrailing = start < (trailingIgnore.get(line) ?? -1);
        const ignoredByPrevLine =
          commentIgnoreLines.has(line - 1) && !nonCommentCodeLines.has(line - 1);

        if (!ignoredByTrailing && !ignoredByPrevLine) {
          hits.push({
            file,
            line,
            column,
            tag: node.tagName.text,
            message: `Forbidden raw HTML UI primitive "<${node.tagName.text}>". Use @nuage/ui components instead.`,
          });
        }
      }
    }
    ts.forEachChild(node, visit);
  }

  visit(sourceFile);
  hits.sort((a, b) => a.line - b.line || a.column - b.column);
  return hits;
}

/**
 * frontendDir 配下の app/ および components/ から検査対象 TSX ファイルを収集する。
 */
export function collectTargetTsxFiles(frontendDir) {
  const root = path.resolve(frontendDir);
  const results = [];

  function walk(dir) {
    if (!fs.existsSync(dir)) return;
    const entries = fs
      .readdirSync(dir, { withFileTypes: true })
      .sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      if (entry.isSymbolicLink()) continue;
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (
        entry.isFile() &&
        entry.name.endsWith(".tsx") &&
        !EXCLUDED_FILE_RE.test(entry.name)
      ) {
        results.push(fullPath);
      }
    }
  }

  for (const subdir of TARGET_SUBDIRS) {
    walk(path.join(root, subdir));
  }

  return results;
}

/**
 * 指定された frontend ディレクトリ全体を検査する。
 */
export function checkNuageUi(frontendDir = path.resolve(import.meta.dirname, "..")) {
  const root = path.resolve(frontendDir);
  const files = collectTargetTsxFiles(root);
  const violations = [];

  for (const fullPath of files) {
    const rel = toPosix(path.relative(root, fullPath));
    const src = fs.readFileSync(fullPath, "utf8");
    violations.push(...scanTsxPrimitives(src, rel));
  }

  return {
    files: files.map((f) => toPosix(path.relative(root, f))),
    violations,
  };
}

if (
  process.argv[1] &&
  fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))
) {
  try {
    const targetDir = process.argv[2] || path.resolve(import.meta.dirname, "..");
    const { files, violations } = checkNuageUi(targetDir);
    for (const v of violations) {
      console.error(`${v.file}:${v.line}:${v.column} [nuage-ui/no-raw-primitive] ${v.message}`);
    }
    if (violations.length > 0) {
      process.exit(1);
    }
    console.log(`OK: all ${files.length} files comply with @nuage/ui primitive rules.`);
  } catch (err) {
    console.error(`ERROR: ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  }
}
