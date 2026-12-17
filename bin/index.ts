#!/usr/bin/env bun

// `arrmatura-books <script> [args]` runs `scripts/<script>.ts` in the current directory: see arrmatura-support `runScripts`.

import { runScripts } from "arrmatura-support/runScripts";

runScripts(new URL("../scripts/", import.meta.url), "arrmatura-books");
