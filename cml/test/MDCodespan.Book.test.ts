import { describe, expect, test } from "bun:test";
import { glossaryDefinition } from "../../src/glossaryDefinition";
import type { Glossary } from "../../src/types";
import { atomicCml, cmlOf, render, settle } from "./render";

const glossary: Glossary = { Set: { labels: ["Sets"], definition: "a collection" } };

const App = `<Component id="App"><MDCodespan.Book text="{R.text}" /></Component>`;

const components = [
  ...atomicCml(),
  cmlOf("markdown/MDCodespan.Book.xml"),
  `<Component id="MDCodespan"><code>{text}</code></Component>`,
  `<Component id="MarkdownView"><div class="md">{text}</div></Component>`,
  App,
];

/** Renders the span of `text`, clicks it, and answers what shows: the span and the popover's text. */
async function show(text: string, resources: Record<string, unknown> = { glossary }) {
  await render(components, { text, ...resources, functions: { glossaryDefinition } });
  document.querySelector("code")?.click();
  await settle();
  return {
    code: document.querySelector("code")?.textContent,
    trigger: !!document.querySelector("[role=button]"),
    popover: document.querySelector(".md")?.textContent,
  };
}

describe("MDCodespan.Book", () => {
  test("a term's label opens the term's definition on click", async () => {
    expect(await show("Sets")).toEqual({ code: "Sets", trigger: true, popover: "a collection" });
  });

  test("a span that is no term renders as a plain code span", async () => {
    expect(await show("x + 1")).toEqual({ code: "x + 1", trigger: false, popover: undefined });
  });

  test("a book with no glossary renders every span plain", async () => {
    expect(await show("Set", {})).toEqual({ code: "Set", trigger: false, popover: undefined });
  });
});
