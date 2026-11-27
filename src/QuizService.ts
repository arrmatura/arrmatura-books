import { WebClientService } from "arrmatura-web/core";
import { arrayShuffle } from "ultimus";

type Answer = { id: string; isCorrect?: boolean };
type Question = { id: string; topics?: string[]; tags?: string[]; answers: Answer[] };
type AnswerStatus = "ok" | "fail";
type Statuses = Record<string, AnswerStatus>;
/** A question as the session shows it: with its recorded status and failure tally. */
type RatedQuestion = Question & { status: AnswerStatus | null; failedCount: number };
/** A dropdown option: `id` the filter value (`**` for all), `name` the label with its question count. */
type Option = { id: string; name: string };

/** A question is not shown again within this long, unless nothing else is left. */
const COOLDOWN_MS = 60 * 60_000;

/** The values of `field` across `quiz`, sorted, each with its question count, after an `All` entry. */
const optionsWithCounts = (quiz: Question[] | null, field: "topics" | "tags", allLabel: string): Option[] => {
  const counts = new Map<string, number>();
  for (const question of quiz ?? []) {
    for (const value of question[field]?.filter(Boolean) ?? []) counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  const all = { id: "**", name: `${allLabel} (${quiz?.length ?? 0})` };
  const values = [...counts.keys()].sort();
  return [all, ...values.map((id) => ({ id, name: `${id} (${counts.get(id)})` }))];
};

const availableTopics = (quiz: Question[] | null) => optionsWithCounts(quiz, "topics", "All");

const availableTags = (quiz: Question[] | null) => optionsWithCounts(quiz, "tags", "All Tags");

/** The questions matching `topic` and `tag` (empty matches all), each with its status and failure tally. */
const filterQuiz = (
  quiz: Question[] | null,
  topic: string,
  tag: string,
  statuses: Statuses,
  failedCounts: Record<string, number>,
): RatedQuestion[] =>
  (quiz ?? [])
    .filter((question) => (!topic || question.topics?.includes(topic)) && (!tag || question.tags?.includes(tag)))
    .map((question) => ({
      ...question,
      status: statuses[question.id] ?? null,
      failedCount: failedCounts[question.id] ?? 0,
    }));

const questionAt = (index: number, quiz: RatedQuestion[] | null) => quiz?.[index] ?? null;

const countOf = (quiz: RatedQuestion[] | null) => quiz?.length ?? 0;

const countWithStatus = (statuses: Statuses, quiz: RatedQuestion[] | null, status: AnswerStatus) =>
  (quiz ?? []).filter((question) => statuses[question.id] === status).length;

const quizScore = (statuses: Statuses, quiz: RatedQuestion[] | null) => countWithStatus(statuses, quiz, "ok");

const failedCount = (statuses: Statuses, quiz: RatedQuestion[] | null) => countWithStatus(statuses, quiz, "fail");

const answeredCount = (statuses: Statuses, quiz: RatedQuestion[] | null) =>
  (quiz ?? []).filter((question) => !!statuses[question.id]).length;

/** `part` as a whole percentage of `total`; 0 of nothing. */
const percentOf = (part: number, total: number) => (total ? Math.round((100 * part) / total) : 0);

const filtersActive = (topic: string, tag: string) => !!(topic || tag);

export class QuizService extends WebClientService {
  declare quiz: Question[] | null;
  declare answerStatuses: Statuses;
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
      "availableTopics(quiz)": availableTopics,
      "availableTags(quiz)": availableTags,
      "filteredQuiz(quiz,selectedTopic,selectedTag,answerStatuses,failedCounts)": filterQuiz,
      "currentQuestion(quizIndex,filteredQuiz)": questionAt,
      "totalQuestions(filteredQuiz)": countOf,
      "quizScore(answerStatuses,filteredQuiz)": quizScore,
      "answeredCount(answerStatuses,filteredQuiz)": answeredCount,
      "failedCount(answerStatuses,filteredQuiz)": failedCount,
      "masteredPercent(quizScore,totalQuestions)": percentOf,
      "failedPercent(failedCount,totalQuestions)": percentOf,
      "accuracyPercent(quizScore,answeredCount)": percentOf,
      "filtersActive(selectedTopic,selectedTag)": filtersActive,
    });
  }

  /**
   * Picks the session's first question, once the question set is on screen. A no-op once the
   * session shows one, so a remount after `restartQuiz` or `clearFilters` does not skip a question.
   */
  start() {
    if (!this.questionNumber) this.nextQuestion();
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
    const question = this.currentQuestion;
    if (!question) return;
    const correct = question.answers.find((answer) => answer.id === answerId)?.isCorrect ?? false;
    const statuses = this.answerStatuses;
    const failedCounts = this.failedCounts;
    this.up({
      selectedAnswerId: answerId,
      attemptsCount: this.attemptsCount + 1,
      answerStatuses: { ...statuses, [question.id]: correct ? "ok" : "fail" },
      failedCounts: correct ? failedCounts : { ...failedCounts, [question.id]: (failedCounts[question.id] ?? 0) + 1 },
    });
  }

  nextQuestion() {
    const quiz = this.filteredQuiz ?? [];
    const statuses = this.answerStatuses;

    if (quiz.length && quiz.every((question) => statuses[question.id] === "ok")) {
      this.up({ quizDone: true, selectedAnswerId: null });
      return;
    }

    const failed = quiz.filter((question) => statuses[question.id] === "fail");
    const unanswered = quiz.filter((question) => !statuses[question.id]);
    const ok = quiz.filter((question) => statuses[question.id] === "ok");
    const prioritized = [...arrayShuffle(failed), ...arrayShuffle(unanswered), ...arrayShuffle(ok)];

    const shownAt = this.shownAt;
    const now = Date.now();
    const isCool = (question: Question) => !shownAt[question.id] || now - shownAt[question.id] >= COOLDOWN_MS;

    const current = quiz[this.quizIndex];
    const pool = prioritized.filter((question) => question !== current);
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
}
