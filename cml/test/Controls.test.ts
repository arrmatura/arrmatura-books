import { describe, expect, test } from "bun:test";
import { WebClientService } from "arrmatura-web/core";
import { cmlOf, render } from "./render";

/** The expand state `Controls` reads, set from `R.docs`. */
class DocsStub extends WebClientService {
  opened: Record<string, boolean> = {};
  expandedAll = false;
}

const App = `<Component id="App">
  <DocsStub Ref="docs" Props="{R.docs}" />
  <Controls />
</Component>`;

const components = [
  cmlOf("components/Controls.xml"),
  `<Component id="ShowTimeSpent"></Component>`,
  `<Component id="IBtn"><button type="button" title="{title}" disabled="{disabled}" click="{click}"></button></Component>`,
  DocsStub,
  App,
];

const button = (title: string) => document.querySelector<HTMLButtonElement>(`button[title='${title}']`);

describe("Controls", () => {
  test("nothing open: expand all is enabled, collapse all is not", async () => {
    await render(components, { docs: { expandedAll: false, opened: {} } });
    expect(button("Expand all")?.disabled).toBe(false);
    expect(button("Collapse all")?.disabled).toBe(true);
  });

  test("after expand all, collapse all is enabled", async () => {
    await render(components, { docs: { expandedAll: true, opened: {} } });
    expect(button("Expand all")?.disabled).toBe(true);
    expect(button("Collapse all")?.disabled).toBe(false);
  });

  test("a section opened by hand can be collapsed", async () => {
    await render(components, { docs: { expandedAll: false, opened: { intro: true } } });
    expect(button("Collapse all")?.disabled).toBe(false);
  });
});
