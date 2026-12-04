import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { checkNuageUi, scanTsxPrimitives } from "./check-nuage-ui.mjs";

describe("scanTsxPrimitives", () => {
  it("allows @nuage/ui components and non-forbidden HTML elements", () => {
    const src = `
      import { Button, Modal, Table } from "@nuage/ui";
      export function Sample() {
        return (
          <div className="wrap">
            <Button>Click</Button>
            <Table />
            <video controls />
            <a href="/">Home</a>
          </div>
        );
      }
    `;
    expect(scanTsxPrimitives(src, "components/Sample.tsx")).toEqual([]);
  });

  it("detects all forbidden raw UI primitive tags with file and line numbers", () => {
    const src = [
      "export function Bad() {",
      "  return (",
      "    <div>",
      "      <button type='button'>A</button>",
      "      <input type='text' />",
      "      <select><option>1</option></select>",
      "      <textarea />",
      "      <table>",
      "        <thead>",
      "          <tr><th>H</th></tr>",
      "        </thead>",
      "        <tbody>",
      "          <tr><td>D</td></tr>",
      "        </tbody>",
      "      </table>",
      "    </div>",
      "  );",
      "}",
    ].join("\n");

    const hits = scanTsxPrimitives(src, "components/Bad.tsx");
    expect(hits.map((h) => [h.tag, h.line])).toEqual([
      ["button", 4],
      ["input", 5],
      ["select", 6],
      ["textarea", 7],
      ["table", 8],
      ["thead", 9],
      ["tr", 10],
      ["th", 10],
      ["tbody", 12],
      ["tr", 13],
      ["td", 13],
    ]);
    expect(hits[0].file).toBe("components/Bad.tsx");
  });

  it("ignores tag-like text in strings, template literals, comments, generics, and custom components", () => {
    const src = `
      // <button> in line comment
      /* <table><tr><td>block comment</td></tr></table> */
      const str1 = "<button>text</button>";
      const str2 = '<input type="text" />';
      const tpl = \`<select><textarea></textarea></select>\`;
      type Custom<button> = button;
      export function Safe<T extends string>() {
        return (
          <div>
            {"<table>"}
            {/* <button> in jsx comment */}
            <buttonGroup />
            <Button />
            <Table />
          </div>
        );
      }
    `;
    expect(scanTsxPrimitives(src, "components/Safe.tsx")).toEqual([]);
  });

  it("supports nuage-ui-ignore-primitive on standalone previous line and trailing line comment", () => {
    const src = `
      export function MarkdownTable({ rows }: { rows: string[] }) {
        return (
          <div>
            {/* nuage-ui-ignore-primitive */}
            <table>
              {/* nuage-ui-ignore-primitive */}
              <thead>
                <tr><th>bad without ignore</th></tr>
              </thead>
              {/* nuage-ui-ignore-primitive */}
              <tbody>
                {rows.map((r, i) => (
                  // nuage-ui-ignore-primitive
                  <tr key={i}><td>{r}</td></tr> // nuage-ui-ignore-primitive
                ))}
              </tbody>
            </table>
          </div>
        );
      }
    `;
    const hits = scanTsxPrimitives(src, "components/MarkdownTable.tsx");
    expect(hits.map((h) => [h.tag, h.line])).toEqual([
      ["tr", 9],
      ["th", 9],
    ]);
  });

  it("does not allow ignore directive inside a string literal or after code on the previous line", () => {
    const src = `
      export function Tricky() {
        const fake = "// nuage-ui-ignore-primitive";
        const x = 1; // nuage-ui-ignore-primitive
        return <button>Bad</button>;
      }
    `;
    const hits = scanTsxPrimitives(src, "components/Tricky.tsx");
    expect(hits.map((h) => [h.tag, h.line])).toEqual([["button", 5]]);
  });
});

describe("checkNuageUi", () => {
  const tempDirs: string[] = [];

  afterEach(() => {
    while (tempDirs.length > 0) {
      const dir = tempDirs.pop();
      if (dir) rmSync(dir, { recursive: true, force: true });
    }
  });

  it("scans app/ and components/ while excluding test, spec, and stories files", () => {
    const root = mkdtempSync(join(tmpdir(), "nuage-ui-check-"));
    tempDirs.push(root);

    mkdirSync(join(root, "app"), { recursive: true });
    mkdirSync(join(root, "components"), { recursive: true });
    mkdirSync(join(root, "lib"), { recursive: true });

    writeFileSync(join(root, "app", "page.tsx"), "export default function P() { return <div />; }");
    writeFileSync(
      join(root, "components", "Good.tsx"),
      "export function Good() { return <div />; }",
    );
    writeFileSync(
      join(root, "components", "Good.test.tsx"),
      "export function T() { return <button />; }",
    );
    writeFileSync(
      join(root, "components", "Good.stories.tsx"),
      "export function S() { return <input />; }",
    );
    writeFileSync(
      join(root, "components", "Bad.tsx"),
      "export function Bad() { return <button>X</button>; }",
    );
    writeFileSync(join(root, "lib", "helper.tsx"), "export function H() { return <button />; }");

    const result = checkNuageUi(root);
    expect(result.files).toEqual(["app/page.tsx", "components/Bad.tsx", "components/Good.tsx"]);
    expect(result.violations).toHaveLength(1);
    expect(result.violations[0]).toMatchObject({
      file: "components/Bad.tsx",
      line: 1,
      tag: "button",
    });
  });
});
