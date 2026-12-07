import React, { useMemo, useState } from 'react';
import { CheckCircle2, ShieldCheck, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { Button, Card, Select } from '../components/ui/Primitives.tsx';
import { useWorkspace } from '../contexts/WorkspaceContext.tsx';
import { SAMPLE_QUIZ_QUESTIONS } from '../data/demoSeed.ts';
import { generateQuizWithAI } from '../services/apiClient.ts';
import type { QuizQuestion } from '../types/handover.ts';
import { computeReadinessMetrics } from '../utils/completeness.ts';

export default function SuccessorReadinessPage() {
  const {
    handovers,
    responsibilities,
    tasks,
    documents,
    practiceResults,
    selectedHandoverId,
    setSelectedHandoverId,
    updateResponsibilityStatus,
    markDocumentReviewed,
    updateTask,
    updateHandover,
    savePracticeResult,
    submitApprovalAction,
  } = useWorkspace();

  const activeHandover = useMemo(
    () => handovers.find((h) => h.handoverId === selectedHandoverId) || handovers[0] || null,
    [handovers, selectedHandoverId],
  );

  const metrics = useMemo(() => {
    if (!activeHandover) return null;
    return computeReadinessMetrics(
      activeHandover,
      responsibilities,
      tasks,
      documents,
      practiceResults,
    );
  }, [activeHandover, documents, practiceResults, responsibilities, tasks]);

  const hResps = responsibilities.filter((r) => r.handoverId === activeHandover?.handoverId);
  const hDocs = documents.filter((d) => d.handoverId === activeHandover?.handoverId);
  const hTasks = tasks.filter((t) => t.handoverId === activeHandover?.handoverId);

  const [customQuizzes, setCustomQuizzes] = useState<Record<string, QuizQuestion[]>>({});
  const [generatingQuiz, setGeneratingQuiz] = useState(false);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedOpt, setSelectedOpt] = useState<number | null>(null);
  const [submittedAnswers, setSubmittedAnswers] = useState<Record<string, number>>({});
  const [feedback, setFeedback] = useState<{ correct: boolean; text: string; ref: string } | null>(null);

  const questions: QuizQuestion[] = useMemo(() => {
    if (!activeHandover) return [];
    if (customQuizzes[activeHandover.handoverId]) {
      return customQuizzes[activeHandover.handoverId];
    }
    if (SAMPLE_QUIZ_QUESTIONS[activeHandover.handoverId]) {
      return SAMPLE_QUIZ_QUESTIONS[activeHandover.handoverId];
    }
    // Grounded fallback quiz built strictly from the handover's real tasks/responsibilities/approver
    return [
      {
        id: 'auto-1',
        question: `Who is designated as the Manager / Final Approver for "${activeHandover.title}"?`,
        options: [
          activeHandover.managerName || 'Not yet defined in handover',
          activeHandover.outgoingName || 'Outgoing member',
          activeHandover.successorName || 'Successor',
          'External Vendor',
        ],
        correctIndex: 0,
        explanation: activeHandover.managerName
          ? `${activeHandover.managerName} is recorded as the final approver.`
          : 'No final approver is currently recorded in this handover.',
        sourceRef: 'Handover Stakeholders',
      },
      {
        id: 'auto-2',
        question: `How many core responsibilities are documented in this handover?`,
        options: [
          `${hResps.length} responsibilities`,
          `${hResps.length + 3} responsibilities`,
          'None documented',
          '12 responsibilities',
        ],
        correctIndex: 0,
        explanation: `There are currently ${hResps.length} verified responsibilities recorded.`,
        sourceRef: 'Responsibilities Registry',
      },
    ];
  }, [activeHandover, customQuizzes, hResps.length]);

  const currentQuestion = questions[currentIdx] || questions[0];

  const handleGenerateAIQuiz = async () => {
    if (!activeHandover) return;
    setGeneratingQuiz(true);
    try {
      const res = await generateQuizWithAI({
        handover: {
          title: activeHandover.title,
          outgoingName: activeHandover.outgoingName,
          successorName: activeHandover.successorName,
          managerName: activeHandover.managerName,
        },
        responsibilities: hResps,
        tasks: hTasks,
        documents: hDocs.map((d) => ({ fileName: d.fileName, content: d.extractedContent })),
      });
      if (res.questions?.length) {
        setCustomQuizzes((prev) => ({ ...prev, [activeHandover.handoverId]: res.questions }));
        setCurrentIdx(0);
        setSelectedOpt(null);
        setSubmittedAnswers({});
        setFeedback(null);
        toast.success('Generated new readiness quiz from verified handover content');
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Quiz generation failed');
    } finally {
      setGeneratingQuiz(false);
    }
  };

  const handleSubmitAnswer = async () => {
    if (!activeHandover || !currentQuestion || selectedOpt === null) return;
    const updatedAnswers = { ...submittedAnswers, [currentQuestion.id]: selectedOpt };
    setSubmittedAnswers(updatedAnswers);

    const isCorrect = selectedOpt === currentQuestion.correctIndex;
    setFeedback({
      correct: isCorrect,
      text: currentQuestion.explanation,
      ref: currentQuestion.sourceRef,
    });

    if (Object.keys(updatedAnswers).length === questions.length) {
      const correctCount = questions.filter((q) => updatedAnswers[q.id] === q.correctIndex).length;
      const pct = Math.round((correctCount / questions.length) * 100);
      await savePracticeResult({
        handoverId: activeHandover.handoverId,
        organizationId: activeHandover.organizationId,
        score: pct,
        totalQuestions: questions.length,
        answers: questions.map((q) => String(updatedAnswers[q.id] ?? -1)),
      });
      toast.success(`Quiz completed: ${pct}% (${correctCount}/${questions.length})`);
    }
  };

  const handleSuccessorAcceptance = async () => {
    if (!activeHandover || !metrics) return;
    if (!metrics.readyForAcceptance) {
      toast.error('Complete required reviews and score at least 60% on the readiness quiz first.');
      return;
    }
    await submitApprovalAction({
      handoverId: activeHandover.handoverId,
      stage: 'successor_acknowledged',
      decision: 'Acknowledged',
      comments: `Successor formally accepted responsibility (${metrics.score}% readiness score).`,
      newStatus: 'in_review',
    });
    toast.success('Successor acceptance recorded and routed for manager approval');
  };

  if (!activeHandover || !metrics) return null;

  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (metrics.score / 100) * circumference;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#111827] tracking-tight">Successor Readiness</h1>
          <p className="text-xs text-[#64748B] mt-0.5">
            {activeHandover.isSample ? 'Sample data · not a verified record' : `${activeHandover.title} · Readiness verification`}
          </p>
        </div>
        <Select
          className="sm:w-80"
          value={activeHandover.handoverId}
          onChange={(e) => {
            setSelectedHandoverId(e.target.value);
            setCurrentIdx(0);
            setSelectedOpt(null);
            setFeedback(null);
          }}
        >
          {handovers.map((h) => (
            <option key={h.handoverId} value={h.handoverId}>
              {h.title}
            </option>
          ))}
        </Select>
      </div>

      {/* Top 3 Cards */}
      <div className="grid lg:grid-cols-3 gap-5">
        {/* Gauge + Successor Acceptance */}
        <Card className="p-6 flex flex-col items-center text-center justify-between">
          <div className="relative w-36 h-36 flex items-center justify-center">
            <svg className="w-36 h-36 -rotate-90" viewBox="0 0 140 140">
              <circle cx="70" cy="70" r={radius} stroke="#E2E8F0" strokeWidth="14" fill="none" />
              <circle
                cx="70"
                cy="70"
                r={radius}
                stroke={metrics.score >= 75 ? '#16A34A' : '#4338CA'}
                strokeWidth="14"
                strokeLinecap="round"
                fill="none"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                className="transition-all duration-500"
              />
            </svg>
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="text-3xl font-bold text-[#111827] tabular-nums">{metrics.score}</span>
            </div>
          </div>

          <div className="mt-2">
            <div className="text-sm font-bold text-[#111827]">
              {activeHandover.successorAccepted
                ? 'Successor Accepted'
                : metrics.readyForAcceptance
                  ? 'Ready for Acceptance'
                  : 'Not yet ready'}
            </div>
            <p className="text-xs text-[#64748B] mt-1">
              Opening a document alone does not count.
            </p>
          </div>

          <div className="w-full mt-4 pt-4 border-t border-slate-100">
            <Button
              className="w-full"
              disabled={activeHandover.successorAccepted || !metrics.readyForAcceptance}
              onClick={() => void handleSuccessorAcceptance()}
            >
              <ShieldCheck className="w-4 h-4" />
              {activeHandover.successorAccepted ? 'Acceptance Recorded' : 'Accept Handover'}
            </Button>
          </div>
        </Card>

        {/* Interactive Requirements Checklist */}
        <Card className="p-6 space-y-3">
          <h2 className="text-sm font-semibold text-[#111827]">Requirements</h2>
          <div className="divide-y divide-slate-100 text-xs">
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-[#64748B]">Responsibilities reviewed</span>
              <span className={`font-semibold tabular-nums ${metrics.responsibilitiesReviewed === metrics.totalResponsibilities ? 'text-[#16A34A]' : 'text-[#D97706]'}`}>
                {metrics.responsibilitiesReviewed}/{metrics.totalResponsibilities}
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-[#64748B]">Documents reviewed</span>
              <span className={`font-semibold tabular-nums ${metrics.documentsReviewed === metrics.totalDocuments ? 'text-[#16A34A]' : 'text-[#D97706]'}`}>
                {metrics.documentsReviewed}/{metrics.totalDocuments}
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-[#64748B]">Pending tasks acknowledged</span>
              <span className={`font-semibold tabular-nums ${metrics.tasksAcknowledged === metrics.totalTasks ? 'text-[#16A34A]' : 'text-[#D97706]'}`}>
                {metrics.tasksAcknowledged}/{metrics.totalTasks}
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-[#64748B]">Dependencies understood</span>
              <button
                type="button"
                onClick={() =>
                  void updateHandover(
                    activeHandover.handoverId,
                    { dependenciesUnderstood: !metrics.dependenciesUnderstood },
                    'Updated dependency comprehension verification',
                  )
                }
                className={`font-semibold cursor-pointer hover:underline ${
                  metrics.dependenciesUnderstood ? 'text-[#16A34A]' : 'text-[#DC2626]'
                }`}
              >
                {metrics.dependenciesUnderstood ? 'Verified' : 'Mark verified'}
              </button>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-[#64748B]">Contacts identified</span>
              <span className="font-semibold tabular-nums text-[#D97706]">
                {metrics.contactsIdentified}/{metrics.expectedContacts}
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-[#64748B]">Quiz completed</span>
              <span className={`font-semibold ${metrics.quizCompleted ? 'text-[#16A34A]' : 'text-[#DC2626]'}`}>
                {metrics.quizCompleted ? `Passed (${metrics.bestQuizScore}%)` : 'Not done'}
              </span>
            </div>
          </div>
        </Card>

        {/* Recommended Next & Quick Verification */}
        <Card className="p-6 space-y-4">
          <h2 className="text-sm font-semibold text-[#111827]">Recommended next</h2>
          {metrics.recommendedNext.length === 0 ? (
            <div className="flex items-center gap-2 text-xs text-[#16A34A]">
              <CheckCircle2 className="w-4 h-4" />
              <span>All readiness milestones completed!</span>
            </div>
          ) : (
            <ol className="space-y-2 text-xs text-[#64748B] list-decimal list-inside">
              {metrics.recommendedNext.map((item) => (
                <li key={item} className="leading-relaxed text-[#111827]">
                  {item}
                </li>
              ))}
            </ol>
          )}

          <div className="pt-3 border-t border-slate-100 space-y-2">
            <div className="text-[11px] font-semibold text-[#64748B]">Quick Verification Actions</div>
            <div className="flex flex-wrap gap-1.5">
              {hDocs.filter((d) => !d.reviewedBySuccessor).slice(0, 2).map((d) => (
                <Button
                  key={d.documentId}
                  size="sm"
                  variant="outline"
                  onClick={() => void markDocumentReviewed(d.documentId)}
                >
                  Verify {d.fileName.slice(0, 18)}
                </Button>
              ))}
              {hTasks.filter((t) => !t.acknowledgedBySuccessor).slice(0, 2).map((t) => (
                <Button
                  key={t.taskId}
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    void updateTask(t.taskId, { acknowledgedBySuccessor: true }, `Successor acknowledged "${t.title}"`)
                  }
                >
                  Ack: {t.title.slice(0, 18)}
                </Button>
              ))}
              {hResps.filter((r) => r.status === 'Pending').slice(0, 2).map((r) => (
                <Button
                  key={r.responsibilityId}
                  size="sm"
                  variant="outline"
                  onClick={() => void updateResponsibilityStatus(r.responsibilityId, 'Acknowledged')}
                >
                  Ack: {r.title.slice(0, 18)}
                </Button>
              ))}
            </div>
          </div>
        </Card>
      </div>

      {/* Knowledge Quiz */}
      {currentQuestion && (
        <Card className="p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[#111827]">
                Knowledge quiz · Question {currentIdx + 1} of {questions.length}
              </h2>
              <p className="text-xs text-[#64748B]">From verified handover content</p>
            </div>
            <div className="flex items-center gap-2">
              <Button size="sm" variant="outline" onClick={() => void handleGenerateAIQuiz()} disabled={generatingQuiz}>
                <Sparkles className="w-3.5 h-3.5 text-[#4338CA]" />
                {generatingQuiz ? 'Generating...' : 'Regenerate Quiz with AI'}
              </Button>
            </div>
          </div>

          <div className="text-base font-medium text-[#111827]">{currentQuestion.question}</div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {currentQuestion.options.map((opt, idx) => {
              const chosen = selectedOpt === idx;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    setSelectedOpt(idx);
                    setFeedback(null);
                  }}
                  className={`p-3.5 rounded-xl border text-left text-xs font-medium transition-colors cursor-pointer ${
                    chosen
                      ? 'border-[#4338CA] bg-indigo-50/70 text-[#111827]'
                      : 'border-slate-200 bg-white text-[#111827] hover:border-slate-300'
                  }`}
                >
                  {opt}
                </button>
              );
            })}
          </div>

          {feedback && (
            <div
              className={`p-3.5 rounded-lg border text-xs ${
                feedback.correct
                  ? 'bg-emerald-50 border-emerald-200 text-[#16A34A]'
                  : 'bg-red-50 border-red-200 text-[#DC2626]'
              }`}
            >
              <div className="font-semibold mb-1">
                {feedback.correct ? 'Correct' : 'Needs Review'}
              </div>
              <div className="text-[#111827]">{feedback.text}</div>
              <div className="text-[11px] text-[#64748B] mt-1">Source: {feedback.ref}</div>
            </div>
          )}

          <div className="flex items-center justify-between pt-2">
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={currentIdx === 0}
                onClick={() => {
                  setCurrentIdx((i) => Math.max(0, i - 1));
                  setSelectedOpt(null);
                  setFeedback(null);
                }}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={currentIdx >= questions.length - 1}
                onClick={() => {
                  setCurrentIdx((i) => Math.min(questions.length - 1, i + 1));
                  setSelectedOpt(null);
                  setFeedback(null);
                }}
              >
                Next Question
              </Button>
            </div>
            <Button disabled={selectedOpt === null} onClick={() => void handleSubmitAnswer()}>
              Submit answer
            </Button>
          </div>
        </Card>
      )}
    </div>
  );
}
