import { describe, expect, test } from "bun:test";
import { aliases } from "../impl/aliases";

describe("aliases", () => {
  test("a plural gives its singular", () => {
    expect(aliases("Goals")).toEqual(["Goals", "Goal"]);
    expect(aliases("Policies")).toEqual(["Policies", "Policy"]);
    expect(aliases("Weaknesses")).toEqual(["Weaknesses", "Weakness"]);
  });

  test("a singular gives its plural, a word ending in s included", () => {
    expect(aliases("Process")).toEqual(["Process", "Processes"]);
    expect(aliases("Bias")).toEqual(["Bias", "Biases"]);
    expect(aliases("Policy")).toEqual(["Policy", "Policies"]);
    expect(aliases("Day")).toEqual(["Day", "Days"]);
    expect(aliases("Team")).toEqual(["Team", "Teams"]);
  });
});
