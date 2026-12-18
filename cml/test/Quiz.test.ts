import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test";
import { QuizService } from "#src/QuizService.ts";
import { atomicCml, cmlOf, render, settle } from "./render";

const answers = [
  { id: "a", text: "Right", isCorrect: true },
  { id: "b", text: "Wrong", isCorrect: false },
];
const questions = ["q1", "q2", "q3"].map((id) => ({ id, question: id, topics: ["t"], tags: [], answers }));

const App = `<Component id="App"><Quiz name="test" data="{R.questions}" /></Component>`;

const components = [
  ...atomicCml(),
  cmlOf("components/Quiz.xml"),
  `<Component id="MarkdownView"><div class="md">{text}</div></Component>`,
  QuizService,
  App,
];

describe("Quiz", () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => localStorage.clear());

  test("mounting picks the first question once, so none is skipped", async () => {
    const next = spyOn(QuizService.prototype, "nextQuestion");
    await render(components, { questions });
    expect(next).toHaveBeenCalledTimes(1);
    next.mockRestore();
  });

  test("a question set that arrives late still gets its first question", async () => {
    const next = spyOn(QuizService.prototype, "nextQuestion");
    const later = new Promise((resolve) => setTimeout(() => resolve(questions), 20));
    await render(components, { questions: later });
    await settle();
    expect(next).toHaveBeenCalledTimes(1);
    expect(document.querySelector(".md")?.textContent).toMatch(/^q[123]$/);
    next.mockRestore();
  });

  test("the topic filter starts on all of the questions, with their count", async () => {
    await render(components, { questions });
    expect(document.querySelector(".dropdown-trigger")?.textContent?.trim()).toBe("All (3)");
  });

  test("an answer is a keyboard-reachable button", async () => {
    await render(components, { questions });
    const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>("button[type='button']"));
    const right = buttons.find((button) => button.textContent?.includes("Right"));
    expect(right).toBeDefined();
  });
});

describe("QuizService sessions", () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => localStorage.clear());

  /** The rendered quiz's service, caught as it picks its first question. */
  async function quizService(): Promise<QuizService> {
    let service: QuizService | undefined;
    const pick = QuizService.prototype.nextQuestion;
    const next = spyOn(QuizService.prototype, "nextQuestion").mockImplementation(function (this: QuizService) {
      service = this;
      pick.call(this);
    });
    await render(components, { questions });
    next.mockRestore();
    if (!service) throw new Error("no quiz service rendered");
    return service;
  }

  test("clearing the filters starts a new session and keeps the answers", async () => {
    const service = await quizService();
    service.selectAnswer("b");
    service.clearFilters();
    expect(service).toMatchObject({ questionNumber: 1, attemptsCount: 0, selectedAnswerId: null, quizDone: false });
    expect(Object.values(service.answerStatuses)).toEqual(["fail"]);
  });

  test("a restart starts a new session and forgets the answers", async () => {
    const service = await quizService();
    service.selectAnswer("b");
    service.restartQuiz();
    expect(service).toMatchObject({ questionNumber: 1, attemptsCount: 0, selectedAnswerId: null, quizDone: false });
    expect(service.answerStatuses).toEqual({});
    expect(service.failedCounts).toEqual({});
  });
});
