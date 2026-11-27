import { describe, expect, test } from "bun:test";
import { WebClientService } from "arrmatura-web/core";
import { isDocHref } from "../../src/impl/isDocHref";
import { cmlOf, render, settle } from "./render";

/** Records where `@browser.goto` was sent. */
class BrowserStub extends WebClientService {
  static visited: string[] = [];
  goto(url: string) {
    BrowserStub.visited.push(url);
  }
}

const App = `<Component id="App">
  <BrowserStub Ref="browser" />
  <MDLink.Book href="{R.href}" text="link" host="" />
</Component>`;

const components = [cmlOf("markdown/MDLink.Book.xml"), BrowserStub, App];

/** Clicks the rendered link, and answers where `@browser` was sent and whether the browser follows the href itself. */
async function follow(href: string) {
  BrowserStub.visited = [];
  await render(components, { href, functions: { isDocHref } });
  const click = new MouseEvent("click", { bubbles: true, cancelable: true });
  document.querySelector("a")?.dispatchEvent(click);
  await settle();
  return { visited: BrowserStub.visited, native: !click.defaultPrevented };
}

describe("MDLink.Book", () => {
  test("a link to another document is shown in place", async () => {
    expect(await follow("../guide/setup.md")).toEqual({ visited: ["../guide/setup.md"], native: false });
  });

  test("a link to a file opens as the browser opens it, not as a document", async () => {
    expect(await follow("../files/x.pdf")).toEqual({ visited: [], native: true });
  });
});
