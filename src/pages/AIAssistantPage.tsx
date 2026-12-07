import React, { useMemo, useState } from 'react';
import { Bot, Languages, Mic, MicOff, Send, Volume2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button, Card, Input, Select } from '../components/ui/Primitives.tsx';
import { useWorkspace } from '../contexts/WorkspaceContext.tsx';
import { askAssistantWithAI } from '../services/apiClient.ts';

const SUGGESTED_QUESTIONS_EN = [
  'What are my responsibilities?',
  'What tasks are pending?',
  'What should I complete first?',
  'Which documents should I read?',
  'Who should I contact for approval?',
  'What are the critical dependencies?',
  'What problems occurred in the previous project?',
];

const SUGGESTED_QUESTIONS_KN = [
  'ನನ್ನ ಜವಾಬ್ದಾರಿಗಳು ಯಾವುವು?',
  'ಯಾವ ಕಾರ್ಯಗಳು ಬಾಕಿ ಇವೆ?',
  'ನಾನು ಮೊದಲು ಏನು ಪೂರ್ಣಗೊಳಿಸಬೇಕು?',
  'ಅನುಮೋದನೆಗಾಗಿ ನಾನು ಯಾರನ್ನು ಸಂಪರ್ಕಿಸಬೇಕು?',
];

export default function AIAssistantPage() {
  const {
    handovers,
    responsibilities,
    tasks,
    documents,
    dependencies,
    knowledgeGaps,
    chatMessages,
    selectedHandoverId,
    setSelectedHandoverId,
    saveChatMessage,
  } = useWorkspace();

  const [language, setLanguage] = useState<'en' | 'kn'>('en');
  const [question, setQuestion] = useState('');
  const [sending, setSending] = useState(false);
  const [listening, setListening] = useState(false);

  const activeHandover = useMemo(
    () => handovers.find((h) => h.handoverId === selectedHandoverId) || handovers[0] || null,
    [handovers, selectedHandoverId],
  );

  const history = useMemo(
    () => chatMessages.filter((m) => m.handoverId === activeHandover?.handoverId),
    [activeHandover?.handoverId, chatMessages],
  );

  const speechSupported =
    typeof window !== 'undefined' &&
    ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window);

  const ttsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  const handleVoiceInput = () => {
    if (!speechSupported) {
      toast.info('Speech recognition is not supported in this browser. Type your question below.');
      return;
    }
    const SpeechRec =
      (window as unknown as Record<string, new () => {
        lang: string;
        interimResults: boolean;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      }>).SpeechRecognition ||
      (window as unknown as Record<string, new () => {
        lang: string;
        interimResults: boolean;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      }>).webkitSpeechRecognition;

    const recognition = new SpeechRec();
    recognition.lang = language === 'kn' ? 'kn-IN' : 'en-US';
    recognition.interimResults = false;
    setListening(true);
    recognition.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript || '';
      setQuestion(transcript);
    };
    recognition.onerror = () => {
      setListening(false);
      toast.error('Microphone input failed or permission denied.');
    };
    recognition.onend = () => setListening(false);
    recognition.start();
  };

  const speakText = (text: string, lang: 'en' | 'kn') => {
    if (!ttsSupported) {
      toast.info('Text-to-speech is not supported in this browser.');
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = lang === 'kn' ? 'kn-IN' : 'en-US';
    window.speechSynthesis.speak(utter);
  };

  const handleAsk = async (qText?: string) => {
    const queryText = (qText ?? question).trim();
    if (!queryText || !activeHandover) return;

    setSending(true);
    try {
      const hResps = responsibilities.filter((r) => r.handoverId === activeHandover.handoverId);
      const hTasks = tasks.filter((t) => t.handoverId === activeHandover.handoverId);
      const hDocs = documents.filter((d) => d.handoverId === activeHandover.handoverId && d.verified);
      const hDeps = dependencies.filter((d) => d.handoverId === activeHandover.handoverId);
      const hGaps = knowledgeGaps.filter((g) => g.handoverId === activeHandover.handoverId);

      const response = await askAssistantWithAI({
        question: queryText,
        language,
        handoverContext: {
          handover: {
            title: activeHandover.title,
            department: activeHandover.department,
            description: activeHandover.description,
            outgoingName: activeHandover.outgoingName,
            outgoingContact: activeHandover.outgoingContact,
            successorName: activeHandover.successorName,
            managerName: activeHandover.managerName || 'Not yet specified',
            status: activeHandover.status,
          },
          responsibilities: hResps.map((r) => ({ title: r.title, description: r.description, priority: r.priority })),
          tasks: hTasks.map((t) => ({
            title: t.title,
            description: t.description,
            assignedTo: t.assignedTo,
            dueDate: t.dueDate,
            priority: t.priority,
            status: t.status,
          })),
          verifiedDocuments: hDocs.map((d) => ({
            fileName: d.fileName,
            summary: d.extractedSummary,
            content: d.extractedContent,
          })),
          dependencies: hDeps.map((d) => ({
            source: hTasks.find((t) => t.taskId === d.sourceTaskId)?.title || d.sourceTaskId,
            target: hTasks.find((t) => t.taskId === d.targetTaskId)?.title || d.targetTaskId,
            relationship: d.relationship,
            riskLevel: d.riskLevel,
            explanation: d.aiExplanation,
          })),
          knowledgeGaps: hGaps.map((g) => ({
            title: g.title,
            severity: g.severity,
            status: g.status,
            recommendation: g.recommendation,
          })),
        },
      });

      await saveChatMessage({
        handoverId: activeHandover.handoverId,
        organizationId: activeHandover.organizationId,
        language,
        question: queryText,
        answer: response.answer,
        sourceReferences: response.sourceReferences || [],
        grounded: response.grounded,
      });

      if (!qText) setQuestion('');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Assistant request failed');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#111827] tracking-tight">Multilingual AI Assistant</h1>
          <p className="text-xs text-[#64748B] mt-0.5">
            Source-grounded successor assistant in English and Kannada (ಕನ್ನಡ)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            className="w-64"
            value={activeHandover?.handoverId || ''}
            onChange={(e) => setSelectedHandoverId(e.target.value)}
          >
            {handovers.map((h) => (
              <option key={h.handoverId} value={h.handoverId}>
                {h.title}
              </option>
            ))}
          </Select>

          <div className="flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg">
            <button
              type="button"
              onClick={() => setLanguage('en')}
              className={`px-3 py-1 rounded-md text-xs font-medium cursor-pointer ${
                language === 'en' ? 'bg-[#4338CA] text-white' : 'text-[#64748B]'
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => setLanguage('kn')}
              className={`px-3 py-1 rounded-md text-xs font-medium cursor-pointer ${
                language === 'kn' ? 'bg-[#4338CA] text-white' : 'text-[#64748B]'
              }`}
            >
              ಕನ್ನಡ
            </button>
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-5 items-start">
        {/* Suggested Questions */}
        <Card className="lg:col-span-4 p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#111827]">
            <Languages className="w-4 h-4 text-[#4338CA]" />
            <span>Suggested Questions</span>
          </div>
          <div className="space-y-2">
            {(language === 'kn' ? SUGGESTED_QUESTIONS_KN : SUGGESTED_QUESTIONS_EN).map((q) => (
              <button
                key={q}
                type="button"
                disabled={sending}
                onClick={() => void handleAsk(q)}
                className="w-full text-left px-3 py-2.5 rounded-lg border border-slate-200 hover:border-[#4338CA] hover:bg-indigo-50/40 text-xs font-medium text-[#111827] transition-colors cursor-pointer"
              >
                {q}
              </button>
            ))}
          </div>
          <p className="text-[11px] text-[#64748B] leading-relaxed">
            Answers use only verified handover records and cite document sources. Missing facts are never fabricated.
          </p>
        </Card>

        {/* Chat Panel */}
        <Card className="lg:col-span-8 p-5 flex flex-col h-[560px]">
          <div className="flex-1 overflow-y-auto space-y-4 pr-1">
            {history.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center px-6">
                <div className="w-11 h-11 rounded-lg bg-indigo-50 text-[#4338CA] flex items-center justify-center mb-3">
                  <Bot className="w-5 h-5" />
                </div>
                <div className="text-sm font-semibold text-[#111827]">Ask about this handover</div>
                <p className="text-xs text-[#64748B] max-w-sm mt-1">
                  Select a suggested question or type in English or Kannada.
                </p>
              </div>
            ) : (
              history.map((msg) => (
                <div key={msg.messageId} className="space-y-2.5">
                  <div className="flex justify-end">
                    <div className="bg-[#4338CA] text-white rounded-xl px-4 py-2.5 text-xs max-w-lg">
                      {msg.question}
                    </div>
                  </div>
                  <div className="flex justify-start">
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-xs text-[#111827] max-w-2xl space-y-2">
                      <div className="leading-relaxed whitespace-pre-wrap">{msg.answer}</div>
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/70">
                        <div className="text-[11px] text-[#64748B]">
                          Sources:{' '}
                          {msg.sourceReferences?.length
                            ? msg.sourceReferences.join(' · ')
                            : 'Verified handover record'}
                        </div>
                        <button
                          type="button"
                          onClick={() => speakText(msg.answer, msg.language)}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-[#4338CA] hover:underline cursor-pointer"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                          Listen
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleAsk();
            }}
            className="pt-4 mt-4 border-t border-slate-200 flex items-center gap-2"
          >
            <Button
              type="button"
              variant="outline"
              onClick={handleVoiceInput}
              title={speechSupported ? 'Voice input' : 'Voice unsupported in this browser'}
            >
              {listening ? <MicOff className="w-4 h-4 text-[#DC2626]" /> : <Mic className="w-4 h-4" />}
            </Button>
            <Input
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder={
                language === 'kn'
                  ? 'ಕನ್ನಡ ಅಥವಾ ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿ ಪ್ರಶ್ನೆ ಕೇಳಿ...'
                  : 'Ask a question grounded in verified handover records...'
              }
            />
            <Button type="submit" disabled={sending || !question.trim()}>
              <Send className="w-4 h-4" />
              {sending ? 'Thinking...' : 'Ask'}
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
