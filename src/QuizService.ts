import { WebClientService } from "arrmatura-web/core";
import { arrayShuffle } from "ultimus";

type Answer = { id: string; isCorrect?: boolean };
type Question = { id: string; topics?: string[]; tags?: string[]; answers: Answer[] };
type AnswerStatus = "ok" | "fail";
/** A question as the session shows it: with its recorded status and failure tally. */
type RatedQuestion = Question & { status: AnswerStatus | null; failedCount: number };
/** A source link of a question: a book document (`doc`, by its path) or any other URL. */
type SourceLink = { type: string; ref: string };

export class QuizService extends WebClientService {
  declare quiz: Question[] | null;
  declare answerStatuses: Record<string, AnswerStatus>;
  declare failedCounts: Record<string, number>;
  declare shownAt: Record<string, number>;
  declare filteredQuiz: RatedQuestion[] | null;
  declare currentQuestion: RatedQuestion | null;
  quizIndex = 0;
  questionNumber = 0;
  attemptsCount = 0;
  selectedAnswerId: string | null = null;
  quizDone = false;

  constructor() {
    super();
    this.__defineStoredProperty("answerStatuses", (v) => v ?? {});
    this.__defineStoredProperty("failedCounts", (v) => v ?? {});
    this.__defineStoredProperty("shownAt", (v) => v ?? {});
    this.__defineStoredProperty("selectedTopic", (v) => v ?? "");
    this.__defineStoredProperty("selectedTag", (v) => v ?? "");

    this.__defineCalculatedProperties({
      "availableTopics(quiz)": (quiz: Question[] | null) => {
        const counts = new Map<string, number>();
        for (const q of quiz ?? []) {
          for (const t of q.topics?.filter(Boolean) ?? []) counts.set(t, (counts.get(t) ?? 0) + 1);
        }
        const total = quiz?.length ?? 0;
        return [{ id: "**", name: `All (${total})` }].concat(
          [...counts.keys()].sort().map((id) => ({ id, name: `${id} (${counts.get(id)})` })),
        );
      },
      "availableTags(quiz)": (quiz: Question[] | null) => {
        const counts = new Map<string, number>();
        for (const q of quiz ?? []) {
          for (const tag of q.tags?.filter(Boolean) ?? []) counts.set(tag, (counts.get(tag) ?? 0) + 1);
        }
        const total = quiz?.length ?? 0;
        return [{ id: "**", name: `All Tags (${total})` }].concat(
          [...counts.keys()].sort().map((id) => ({ id, name: `${id} (${counts.get(id)})` })),
        );
      },
      "filteredQuiz(quiz,selectedTopic,selectedTag,answerStatuses,failedCounts)": (
        quiz: Question[] | null,
        topic: string,
        tag: string,
        statuses: Record<string, AnswerStatus>,
        failedCounts: Record<string, number>,
      ): RatedQuestion[] => {
        const enrich = (q: Question) => ({
          ...q,
          status: statuses[q.id] ?? null,
          failedCount: failedCounts[q.id] ?? 0,
        });
        const all = quiz ?? [];
        const matched = all.filter((q) => (!topic || q.topics?.includes(topic)) && (!tag || q.tags?.includes(tag)));
        return matched.map(enrich);
      },
      "currentQuestion(quizIndex,filteredQuiz)": (idx: number, quiz: RatedQuestion[] | null) => quiz?.[idx] ?? null,
      "totalQuestions(filteredQuiz)": (quiz: RatedQuestion[] | null) => quiz?.length ?? 0,
      "quizScore(answerStatuses,filteredQuiz)": (
        statuses: Record<string, AnswerStatus>,
        quiz: RatedQuestion[] | null,
      ) => (quiz ?? []).filter((q) => statuses[q.id] === "ok").length,
      "answeredCount(answerStatuses,filteredQuiz)": (
        statuses: Record<string, AnswerStatus>,
        quiz: RatedQuestion[] | null,
      ) => (quiz ?? []).filter((q) => !!statuses[q.id]).length,
      "failedCount(answerStatuses,filteredQuiz)": (
        statuses: Record<string, AnswerStatus>,
        quiz: RatedQuestion[] | null,
      ) => (quiz ?? []).filter((q) => statuses[q.id] === "fail").length,
      "masteredPercent(quizScore,totalQuestions)": (score: number, total: number) =>
        total ? Math.round((score / total) * 100) : 0,
      "failedPercent(failedCount,totalQuestions)": (failed: number, total: number) =>
        total ? Math.round((failed / total) * 100) : 0,
      "accuracyPercent(quizScore,answeredCount)": (score: number, answeredCount: number) =>
        answeredCount ? Math.round((100 * score) / answeredCount) : 0,
      "filtersActive(selectedTopic,selectedTag)": (topic: string, tag: string) => topic || tag,
    });
  }

  __init(): void {
    this.nextQuestion();
  }

  selectTopic(selectedTopic: string) {
    this.up({ selectedTopic: selectedTopic === "**" ? "" : selectedTopic });
    this.resetFilteredSession();
  }

  selectTag(selectedTag: string) {
    this.up({ selectedTag: selectedTag === "**" ? "" : selectedTag });
    this.resetFilteredSession();
  }

  clearFilters() {
    this.up({ selectedTopic: "", selectedTag: "" });
    this.resetFilteredSession();
  }

  resetFilteredSession() {
    this.up({
      quizIndex: 0,
      questionNumber: 0,
      attemptsCount: 0,
      selectedAnswerId: null,
      quizDone: false,
    });
    this.nextQuestion();
  }

  selectAnswer(answerId: string) {
    if (this.selectedAnswerId) return;
    const q = this.currentQuestion;
    if (!q) return;
    const correct = q.answers.find((answer) => answer.id === answerId)?.isCorrect ?? false;
    const statuses = this.answerStatuses;
    const failedCounts = this.failedCounts;
    this.up({
      selectedAnswerId: answerId,
      attemptsCount: this.attemptsCount + 1,
      answerStatuses: { ...statuses, [q.id]: correct ? "ok" : "fail" },
      failedCounts: correct ? failedCounts : { ...failedCounts, [q.id]: (failedCounts[q.id] ?? 0) + 1 },
    });
  }

  nextQuestion() {
    const quiz = this.filteredQuiz ?? [];
    const statuses = this.answerStatuses;

    if (quiz.length && quiz.every((q) => statuses[q.id] === "ok")) {
      this.up({ quizDone: true, selectedAnswerId: null });
      return;
    }

    const failed = quiz.filter((q) => statuses[q.id] === "fail");
    const unanswered = quiz.filter((q) => !statuses[q.id]);
    const ok = quiz.filter((q) => statuses[q.id] === "ok");
    const prioritized = [...arrayShuffle(failed), ...arrayShuffle(unanswered), ...arrayShuffle(ok)];

    const COOLDOWN_MS = 60 * 60_000;
    const shownAt = this.shownAt;
    const now = Date.now();
    const isCool = (q: Question) => !shownAt[q.id] || now - shownAt[q.id] >= COOLDOWN_MS;

    const current = quiz[this.quizIndex];
    const pool = prioritized.filter((q) => q !== current);
    const cooled = pool.filter(isCool);
    const candidates = cooled.length ? cooled : pool.length ? pool : prioritized;
    const next = candidates[0];
    if (!next) return;

    this.up({
      quizIndex: quiz.indexOf(next),
      questionNumber: this.questionNumber + 1,
      selectedAnswerId: null,
      shownAt: { ...shownAt, [next.id]: now },
    });
  }

  restartQuiz() {
    this.up({
      quizIndex: 0,
      questionNumber: 0,
      attemptsCount: 0,
      selectedAnswerId: null,
      quizDone: false,
      answerStatuses: {},
      failedCounts: {},
      shownAt: {},
    });
    this.nextQuestion();
  }

  openLink(src: SourceLink) {
    if (src.type === "doc") {
      // The book's doc is the url path; `@browser` routes on popstate, which pushState alone does not fire.
      window.history.pushState({}, "", `/${src.ref}`);
      window.dispatchEvent(new PopStateEvent("popstate"));
    } else {
      window.open(src.ref, "_blank", "noopener");
    }
  }
}
