#!/usr/bin/env bun
/**
 * Assemble a content repo's markdown into one document and render it as an EPUB and a PDF.
 *
 * Node built-ins, and esbuild for the diagram page. Pandoc does the rendering. The
 * modules beside this one do the part pandoc cannot: put the files in reading order,
 * demote their headings so a folder reads as a chapter, turn cross-document links into intra-document anchors so
 * navigation still works when many files become one (impl/assemble.ts), and rasterize the
 * ```svg diagrams (impl/resolveDiagrams.ts) and the cover (impl/buildCover.ts), which neither
 * output format can draw.
 *
 * Run in the content repo, as its `npm run book`:
 *
 *     bun ../../libs/arrmatura-books/book/build.ts          # both formats
 *     bun ../../libs/arrmatura-books/book/build.ts --pdf    # one format
 *
 * The book takes its file name from package.json `name`: build/<name>.md, .epub, .pdf.
 */

import { spawnSync } from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { PANDOC_READER } from "./consts";
import {
  ATON_SYNTAX,
  BUILD,
  CODE_BREAKS,
  CONTENT,
  COVER_COLORS,
  DIAGRAMS,
  EPUB_CSS,
  HIGHLIGHT_THEME,
  type Metadata,
  ROOT,
  type Site,
  TABLE_RULES,
  TABLE_WIDTHS,
} from "./context";
import { duplicateAnchors } from "./duplicateAnchors";
import { errorMessage } from "./errorMessage";
import { assemble } from "./impl/assemble";
import { buildCover } from "./impl/buildCover";
import { collectDocuments } from "./impl/collectDocuments";
import { namesMissingFont } from "./impl/namesMissingFont";
import { resolveDiagrams } from "./impl/resolveDiagrams";
import type { Document } from "./types";

const USAGE = `usage: npm run book -- [--epub] [--pdf] [--markdown]

  --epub       build the EPUB only
  --pdf        build the PDF only
  --markdown   assemble build/<name>.md and stop`;

type Options = {
  epub: boolean;
  pdf: boolean;
  markdownOnly: boolean;
};

/**
 * How the content repo's docs become one document, and what its book adds to pandoc.
 *
 * The kit's defaults read a plain docs tree. A repo whose pages need more — app links,
 * app tokens, a part per scope — exports any of these from `book/content.ts`, and the
 * rest stay the kit's.
 */
export type ContentModel = {
  collectDocuments(site: Site): Document[];
  assemble(documents: Document[], site: Site): string;
  /** After the kit's arguments for that format: a repeated flag wins, a `-V header-includes=` adds. */
  pandocArgs(target: "epub" | "pdf"): string[];
};

async function loadContentModel(): Promise<ContentModel> {
  const own: Partial<ContentModel> = fs.existsSync(CONTENT) ? await import(pathToFileURL(CONTENT).href) : {};
  return {
    collectDocuments: own.collectDocuments ?? collectDocuments,
    assemble: own.assemble ?? assemble,
    pandocArgs: own.pandocArgs ?? (() => []),
  };
}

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

/** The flags. Exits with the usage on anything it does not know. */
function parseArgs(argv: string[]): Options | null {
  const options: Options = { epub: false, pdf: false, markdownOnly: false };
  for (const arg of argv) {
    if (arg === "--help" || arg === "-h") return null;
    else if (arg === "--epub") options.epub = true;
    else if (arg === "--pdf") options.pdf = true;
    else if (arg === "--markdown") options.markdownOnly = true;
    else fail(`unknown option ${arg}\n\n${USAGE}`);
  }
  return options;
}

/** Assemble, verify and render the book. Throws on anything that stops it. */
async function buildSite(site: Site, options: Options, content: ContentModel): Promise<void> {
  const documents = content.collectDocuments(site);

  // Before the assembled file is written, so that what verifyAnchors checks and what
  // pandoc reads are the same document. --markdown renders diagrams too: they are
  // the markdown's own content, and a cache hit costs nothing.
  const { markdown, diagrams, rendered } = await resolveDiagrams(content.assemble(documents, site));

  const source = path.join(site.build, `${site.name}.md`);
  fs.writeFileSync(source, markdown);
  const words = markdown.split(/\s+/).filter(Boolean).length;
  console.log(`assembled ${documents.length} documents, ${words.toLocaleString("en-US")} words -> ${source}`);
  if (diagrams) {
    console.log(`  ${diagrams} svg diagram(s): ${rendered} rendered, ${diagrams - rendered} cached -> ${DIAGRAMS}`);
  }

  for (const slug of duplicateAnchors(markdown))
    console.error(`  warning: heading slug '${slug}' occurs more than once`);

  const problems = verifyAnchors(source);
  for (const problem of problems) console.error(`  error: ${problem}`);
  if (problems.length) throw new Error(`${problems.length} structural problem(s); not rendering`);
  console.log("  structure verified: every heading and link target resolves");

  if (options.markdownOnly) return;

  // Both formats take the same cover, so it is rendered once, before either.
  const cover = await buildCover(site);

  const both = !(options.epub || options.pdf);
  if (options.epub || both) {
    const out = path.join(site.build, `${site.name}.epub`);
    render(site, source, "epub", out, cover, content.pandocArgs("epub"));
    console.log(`wrote ${out}`);
  }
  if (options.pdf || both) {
    const out = path.join(site.build, `${site.name}.pdf`);
    render(site, source, "pdf", out, cover, content.pandocArgs("pdf"));
    console.log(`wrote ${out}`);
  }
}

async function main(argv: string[] = process.argv.slice(2)): Promise<number> {
  const options = parseArgs(argv);
  if (!options) {
    console.log(USAGE);
    return 0;
  }

  if (!options.markdownOnly && spawnSync("pandoc", ["--version"]).error) {
    fail("pandoc is not installed: brew install pandoc");
  }

  try {
    await buildSite(resolveSite(), options, await loadContentModel());
    return 0;
  } catch (error) {
    console.error(`  error: ${errorMessage(error)}`);
    return 1;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().then((code) => process.exit(code));
}

/** The book of the content repo at ROOT, its inputs checked. Throws naming what is missing. */
function resolveSite(): Site {
  const pkg = path.join(ROOT, "package.json");
  if (!fs.existsSync(pkg)) throw new Error(`no package.json in ${ROOT}: run from the content repo`);
  const { name, author, copyright, description, book } = JSON.parse(fs.readFileSync(pkg, "utf8"));
  const docs = path.join(ROOT, "docs");
  if (!fs.statSync(docs, { throwIfNoEntry: false })?.isDirectory()) throw new Error(`no docs/ folder in ${ROOT}`);
  if (!book?.title) throw new Error("missing package.json `book.title`: the book's own metadata lives under `book`");
  const { coverPhoto = "cover.png", coverColors, ...fields } = book;
  const metadata: Metadata = { author, rights: copyright, description, ...fields };
  fs.mkdirSync(BUILD, { recursive: true });
  return {
    name,
    src: ROOT,
    docs,
    build: BUILD,
    metadata,
    coverPhoto: path.join(ROOT, coverPhoto),
    coverColors: { ...COVER_COLORS, ...coverColors },
  };
}

/**
 * Check that pandoc sees every heading and link the assembled file declares.
 *
 * Markdown is ambiguous enough that a document can render with a zero exit code and
 * a quietly mangled structure — headings absorbed into a table, say. This renders to
 * HTML and compares what arrived against what was written.
 */
function verifyAnchors(markdownPath: string): string[] {
  const html = capture("pandoc", [markdownPath, "--from", PANDOC_READER, "--to", "html5", "--section-divs"]);
  const markdown = fs.readFileSync(markdownPath, "utf8");
  const declared = new Set([...markdown.matchAll(DECLARED_ID_RE)].map((match) => match[1]));
  const rendered = new Set([...html.matchAll(/id="([^"]+)"/g)].map((match) => match[1]));
  const linked = new Set([...html.matchAll(/href="#([^"]+)"/g)].map((match) => match[1]));
  const problems: string[] = [];
  for (const anchor of [...declared].filter((id) => !rendered.has(id)).sort()) {
    problems.push(`heading id '${anchor}' was declared but did not render`);
  }
  for (const anchor of [...linked].filter((id) => !rendered.has(id)).sort()) {
    problems.push(`link target '#${anchor}' matches no heading`);
  }
  return problems;
}

const DECLARED_ID_RE = /^#{1,6}\s.*\{#([^}\s]+)[^}]*\}\s*$/gm;

/**
 * Pandoc: the structural check on the assembled file, and the two renders.
 *
 * Every pandoc call runs with cwd ROOT, the content repo. The assembled markdown names
 * two kinds of image, both relative to ROOT, which is the --resource-path: the content
 * repo's own (rewriteLinks) and the generated diagrams in build/diagrams/.
 * LaTeX's \includegraphics of the cover is not resolved through it: xelatex runs in
 * pandoc's working directory, which is why the cover path is relative to ROOT.
 */

/** Run pandoc for one output format. `extra` goes after the kit's own arguments for that format. */
function render(
  site: Site,
  markdownPath: string,
  target: "epub" | "pdf",
  outPath: string,
  cover: string | null,
  extra: string[] = []
): void {
  // biome-ignore format: each flag beside its value
  const args = [
    markdownPath,
    "--from", PANDOC_READER,
    "--toc", "--toc-depth=2",
    "--resource-path", ROOT,
    "--metadata-file", metadataFile(site),
    "--output", outPath,
    // Before table-rules.lua, which turns each table into raw LaTeX.
    "--lua-filter", TABLE_WIDTHS,
    // ```aton fences in the site's colours: a "Name" head, the marks, brackets, other symbols, a // comment.
    "--syntax-definition", ATON_SYNTAX,
    "--syntax-highlighting", HIGHLIGHT_THEME,
  ];
  if (target === "pdf") {
    // biome-ignore format: each flag beside its value
    args.push(
      "--pdf-engine", "xelatex",
      // A reading book, not a paper: chapters open on a fresh page, the folder is
      // the chapter, and the measure is wide enough for four-column tables.
      "--top-level-division=chapter",
      "-V", "documentclass=book",
      "-V", "classoption=oneside",
      "-V", "papersize=a4",
      "-V", "geometry=top=2.5cm",
      "-V", "geometry=bottom=2.5cm",
      "-V", "geometry=left=2.8cm",
      "-V", "geometry=right=2.8cm",
      "-V", "fontsize=11pt",
      "-V", "linestretch=1.15",
      "-V", "colorlinks=true",
      "-V", "linkcolor=RoyalBlue",
      "-V", PDF_HEADER_INCLUDES,
      // table-rules.lua hands each table back as a raw block, so pandoc stops seeing
      // a table in the document and its template stops loading longtable and
      // booktabs. This says to load them anyway.
      "--lua-filter", TABLE_RULES, "--lua-filter", CODE_BREAKS,
      "-V", "tables=true",
      ...extra,
    );
    // A second -V of the same name: pandoc collects them, so this joins
    // PDF_HEADER_INCLUDES in the preamble rather than replacing it.
    if (cover) args.push("-V", pdfCoverInclude(cover));
    const fonts = ["-V", `mainfont=${PDF_MAIN_FONT}`, "-V", `monofont=${PDF_MONO_FONT}`];
    // stderr is captured to tell a missing font from any other failure, then passed on.
    const withFonts = spawnSync("pandoc", [...args, ...fonts], {
      cwd: ROOT,
      stdio: ["inherit", "inherit", "pipe"],
      encoding: "utf8",
      maxBuffer: Infinity,
    });
    process.stderr.write(withFonts.stderr ?? "");
    if (withFonts.error) throw withFonts.error;
    if (withFonts.status === 0) return;
    if (!namesMissingFont(withFonts.stderr)) throw new Error(`pandoc exited with status ${withFonts.status}`);
    console.error(
      `  warning: ${PDF_MAIN_FONT}/${PDF_MONO_FONT} unavailable, falling back to the TeX default; ` +
        "diagram characters will be missing"
    );
  } else {
    // --css REPLACES pandoc's default EPUB stylesheet rather than adding to it, which
    // would drop the book's baseline typography. So ask pandoc for its own default
    // and layer ours on top: two --css arguments are embedded and linked in order,
    // and this keeps the default in step with whatever pandoc is installed rather
    // than vendoring a copy that goes stale.
    const defaultCss = path.join(site.build, "epub-default.css");
    fs.writeFileSync(defaultCss, capture("pandoc", ["--print-default-data-file", "epub.css"]));
    args.push("--to", "epub3", "--split-level=1", "--css", defaultCss, "--css", EPUB_CSS, ...extra);
    if (cover) args.push("--epub-cover-image", cover);
  }
  run("pandoc", args);
}

const TABLE_PADDING = "\\renewcommand{\\arraystretch}{1.3}" + "\\setlength{\\extrarowheight}{2pt}";

// Long inline code is given breakpoints by book/code-breaks.lua, not here: a
// preamble redefinition of \texttt through seqsplit fails on the escapes pandoc
// writes for a caret or a brace.
//
// Comparison tables carry prose in four columns, so a step down inside a table keeps
// them on the measure without shrinking the body text.
//
// Those same four-column tables wrap one row to three or four lines, so rows need
// separating or they run together. Each gets a little vertical padding and a hairline
// above it, drawn at a quarter black so a long table reads as banded rather than as a
// grid. The rules themselves come from book/table-rules.lua, which is the only place
// they can come from — see that file. Padding is deliberately modest: at the 1.45
// arraystretch that reads best on its own, the book grows by twenty-two pages.
//
// Blockquotes in this book are asides: a rule of thumb, a caution, a line worth
// stopping on. Pandoc sets them as an indented paragraph, which at 11pt on a 15.4cm
// measure reads as body text that has drifted right. Each becomes a callout instead —
// warm paper, with an amber bar down the left edge, so it is visibly not the argument
// it interrupts.
//
// mdframed rather than framed's snugshade, on two counts: snugshade takes its colour
// from `shadecolor`, which pandoc's highlighting already owns for code blocks, and it
// draws no rule. mdframed's default style breaks across a page, which a long quote
// needs.
const PDF_CALLOUT =
  "\\usepackage{mdframed}" +
  "\\definecolor{bookcalloutback}{HTML}{FAF4E8}" +
  "\\definecolor{bookcalloutrule}{HTML}{EFAE16}" +
  "\\newmdenv[backgroundcolor=bookcalloutback,linecolor=bookcalloutrule," +
  "linewidth=3pt,topline=false,bottomline=false,rightline=false," +
  "innerleftmargin=12pt,innerrightmargin=12pt,innertopmargin=9pt," +
  "innerbottommargin=9pt,skipabove=0.9\\baselineskip,skipbelow=0.9\\baselineskip," +
  "leftmargin=0pt,rightmargin=0pt]{bookcallout}" +
  "\\renewenvironment{quote}{\\begin{bookcallout}}{\\end{bookcallout}}";

// Glossaries are definition lists, which LaTeX sets run-in: the term in bold at the
// left margin, its definition alongside, the rest of it hung underneath. That is how a
// printed glossary reads and it needs no help. What does need help is a definition
// holding a bulleted list — LaTeX gives a nested itemize a left margin of its own on
// top of the description's, so the bullets land a long way right of the definition they
// belong to and read as a separate block. The margin is narrowed for that nesting only,
// inside the description environment, so every other list in the book is untouched.
const PDF_DEFINITION_LIST =
  "\\usepackage{enumitem}" + "\\AtBeginEnvironment{description}{\\setlist[itemize]{leftmargin=1.2em}}";

// Maths symbols that neither PDF_MAIN_FONT nor PDF_MONO_FONT carries, set in a fallback
// font instead, so they print rather than drop. No one monospace font has them all, nor
// does one fallback: DejaVu Sans lacks ⨉ and 𝟙, STIX Two Math lacks ₖ and ₙ. Both ship
// with TeX Live, so they are there wherever xelatex is. A new symbol that drops shows in
// the build log as "Missing character": add it to the first font here that has it.
//
// XeTeX character classes rather than newunicodechar: that makes each symbol an
// active character, and unicode-math redefines the active n-ary ones (⋀ ⋁ ⋂ ⋃) as
// math operators, which then fail in text. A class switches the font around a run of
// these symbols, in text only, and leaves maths alone. 4095 is the boundary class; a
// symbol of one fallback right after one of the other switches straight across.
const PDF_FALLBACKS: [font: string, chars: string][] = [
  ["DejaVuSans.ttf", "⇒⊢⊤⊥⋀⋁⋂⋃∖∣⟹⟺ℝₖₙ➔"],
  ["STIXTwoMath-Regular.otf", "⨉𝟙"],
];

const hex = (char: string) => (char.codePointAt(0) ?? 0).toString(16).toUpperCase();

/** The preamble that sets each fallback's symbols in its font: `\\bookfallbackA`, `\\bookfallbackB`, …. */
function pdfFallbackFonts(): string {
  const name = (i: number) => `bookfallback${String.fromCharCode(65 + i)}`;
  const enter = (i: number) => `{\\begingroup\\${name(i)}}`;
  const fonts = PDF_FALLBACKS.map(([font, chars], i) => {
    const cls = `\\${name(i)}class`;
    // biome-ignore format: one preamble line per command
    return [
      `\\newfontfamily\\${name(i)}{${font}}`,
      `\\newXeTeXintercharclass${cls}`,
      ...[...chars].map((char) => `\\XeTeXcharclass"${hex(char)}=${cls}`),
      `\\XeTeXinterchartoks 0 ${cls}=${enter(i)}`,
      `\\XeTeXinterchartoks 4095 ${cls}=${enter(i)}`,
      `\\XeTeXinterchartoks ${cls} 0={\\endgroup}`,
      `\\XeTeXinterchartoks ${cls} 4095={\\endgroup}`,
    ].join("");
  });
  const crossings = PDF_FALLBACKS.flatMap((_, i) =>
    PDF_FALLBACKS.flatMap((_, j) =>
      i === j ? [] : [`\\XeTeXinterchartoks \\${name(i)}class \\${name(j)}class={\\endgroup\\begingroup\\${name(j)}}`]
    )
  );
  return ["\\XeTeXinterchartokenstate=1", ...fonts, ...crossings].join("");
}

// biome-ignore format: one preamble line per command
const PDF_HEADER_INCLUDES =
  "header-includes=" +
  "\\usepackage{etoolbox}" +
  "\\usepackage{colortbl}" +
  "\\AtBeginEnvironment{longtable}{\\small" + TABLE_PADDING + "}" +
  "\\AtBeginEnvironment{tabular}{\\small" + TABLE_PADDING + "}" +
  PDF_CALLOUT +
  PDF_DEFINITION_LIST +
  pdfFallbackFonts();

// The book uses box-drawing characters for diagrams and a few maths symbols in
// prose. TeX's default Latin Modern has none of them, so the PDF needs fonts that
// do. These two are present on macOS; if either is missing the PDF is built again
// without them, with glyphs dropped. Any other failure fails the build at once.
const PDF_MAIN_FONT = "Times New Roman";

const PDF_MONO_FONT = "Menlo";

/**
 * LaTeX that opens the PDF on a full-bleed cover page.
 *
 * AtBeginDocument rather than an --include-before-body file, because pandoc's
 * template puts \maketitle before the includes and the cover has to come first.
 * Margins are dropped for that one page so the photograph reaches the paper's edge,
 * and restored immediately after; the cover is A4-proportioned, so asking for both
 * the paper's width and its height does not stretch it.
 *
 * \maketitle is then emptied: the cover already carries the title, the subtitle and
 * the author, and pandoc's title page would otherwise repeat all three overleaf.
 */
function pdfCoverInclude(cover: string): string {
  return (
    "header-includes=" +
    "\\renewcommand{\\maketitle}{}" +
    "\\AtBeginDocument{" +
    "\\newgeometry{margin=0pt}" +
    "\\thispagestyle{empty}" +
    `\\noindent\\includegraphics[width=\\paperwidth,height=\\paperheight]{${cover}}` +
    "\\clearpage" +
    "\\restoregeometry}"
  );
}

/** Run a command to completion, inheriting the terminal. Throws on a nonzero exit. */
function run(command: string, args: string[]): void {
  const result = spawnSync(command, args, { cwd: ROOT, stdio: "inherit" });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${command} exited with status ${result.status}`);
}

/** Write the book's metadata where pandoc's --metadata-file reads it: JSON is YAML. */
function metadataFile(site: Site): string {
  const file = path.join(site.build, "metadata.json");
  fs.writeFileSync(file, JSON.stringify(site.metadata, null, 2));
  return file;
}

/**
 * Run a command and return its stdout. Throws on a nonzero exit. The buffer is
 * unbounded: verifyAnchors captures a whole book as HTML, past the 1 MB default.
 */
function capture(command: string, args: string[]): string {
  const result = spawnSync(command, args, { cwd: ROOT, encoding: "utf8", maxBuffer: Infinity });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${command} exited with status ${result.status}\n${result.stderr}`);
  return result.stdout;
}
