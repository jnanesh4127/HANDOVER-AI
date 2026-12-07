import React, { useMemo, useState } from 'react';
import { CheckCircle2, FileText, Sparkles, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { Button, Card, Select, Textarea } from '../components/ui/Primitives.tsx';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useWorkspace } from '../contexts/WorkspaceContext.tsx';
import { extractDocumentWithAI } from '../services/apiClient.ts';
import type { ExtractedKnowledge } from '../types/handover.ts';

export default function KnowledgeCenterPage() {
  const {
    handovers,
    documents,
    selectedHandoverId,
    setSelectedHandoverId,
    addDocumentRecord,
    addTask,
    markDocumentReviewed,
  } = useWorkspace();
  const { profile } = useAuth();

  const activeHandover = useMemo(
    () => handovers.find((h) => h.handoverId === selectedHandoverId) || handovers[0] || null,
    [handovers, selectedHandoverId],
  );

  const handoverDocs = useMemo(
    () => documents.filter((d) => d.handoverId === activeHandover?.handoverId),
    [activeHandover?.handoverId, documents],
  );

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [pastedText, setPastedText] = useState('');
  const [extracting, setExtracting] = useState(false);
  const [pendingExtraction, setPendingExtraction] = useState<{
    fileName: string;
    fileType: string;
    extraction: ExtractedKnowledge;
  } | null>(null);

  const handleExtract = async () => {
    if (!selectedFile && !pastedText.trim()) {
      toast.error('Upload a document or paste handover notes first.');
      return;
    }
    setExtracting(true);
    try {
      const res = await extractDocumentWithAI({
        file: selectedFile || undefined,
        textContent: pastedText.trim() || undefined,
        fileName: selectedFile?.name || 'Operational_Notes.txt',
      });
      setPendingExtraction(res);
      toast.success('Extraction ready for human verification');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Extraction failed');
    } finally {
      setExtracting(false);
    }
  };

  const handleVerifyAndSave = async () => {
    if (!pendingExtraction || !activeHandover) return;
    await addDocumentRecord(
      {
        handoverId: activeHandover.handoverId,
        organizationId: activeHandover.organizationId,
        fileName: pendingExtraction.fileName,
        fileType: pendingExtraction.fileType,
        storagePath: `uploads/${activeHandover.handoverId}/${pendingExtraction.fileName}`,
        uploadedBy: profile?.name || 'Member',
        extractedContent: `${pendingExtraction.extraction.summary}\n\n${pendingExtraction.extraction.extractedTextPreview}`,
        extractedSummary: pendingExtraction.extraction.summary,
        verified: true,
        reviewedBySuccessor: false,
      },
      selectedFile || undefined,
    );

    for (const task of pendingExtraction.extraction.pendingActivities.slice(0, 5)) {
      await addTask({
        handoverId: activeHandover.handoverId,
        organizationId: activeHandover.organizationId,
        title: task.title,
        description: `${task.description} (Source: ${task.sourceRef})`,
        assignedTo: task.assignedTo || 'Unassigned',
        dueDate: task.dueDate || '',
        priority: ['High', 'Medium', 'Low'].includes(task.priority) ? task.priority : 'Medium',
        status: 'Not Started',
        dependencies: [],
      });
    }

    setPendingExtraction(null);
    setSelectedFile(null);
    setPastedText('');
    toast.success('Verified document and extracted tasks saved to handover');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#111827] tracking-tight">Knowledge Center</h1>
          <p className="text-xs text-[#64748B] mt-0.5">
            AI Knowledge Extraction Engine with source-grounded human verification
          </p>
        </div>
        <Select
          className="sm:w-80"
          value={activeHandover?.handoverId || ''}
          onChange={(e) => setSelectedHandoverId(e.target.value)}
        >
          {handovers.map((h) => (
            <option key={h.handoverId} value={h.handoverId}>
              {h.title}
            </option>
          ))}
        </Select>
      </div>

      {/* Extraction Input */}
      <Card className="p-6 space-y-4">
        <h2 className="text-sm font-semibold text-[#111827]">Upload Document or Paste Operational Notes</h2>
        <div className="grid md:grid-cols-2 gap-4">
          <label className="flex flex-col items-center justify-center p-6 rounded-xl border-2 border-dashed border-slate-200 hover:border-[#4338CA] bg-slate-50/50 cursor-pointer transition-colors">
            <Upload className="w-6 h-6 text-[#4338CA] mb-2" />
            <span className="text-xs font-semibold text-[#111827]">
              {selectedFile ? selectedFile.name : 'Choose PDF, DOCX, TXT, CSV, or Image'}
            </span>
            <span className="text-[11px] text-[#64748B] mt-1">Max 10MB · Treated safely as untrusted source data</span>
            <input
              type="file"
              className="hidden"
              accept=".pdf,.docx,.txt,.csv,.png,.jpg,.jpeg,.webp"
              onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
            />
          </label>

          <Textarea
            rows={5}
            value={pastedText}
            onChange={(e) => setPastedText(e.target.value)}
            placeholder="Or paste meeting notes, vendor emails, runbook steps, or operational procedures here..."
          />
        </div>
        <div className="flex justify-end">
          <Button onClick={() => void handleExtract()} disabled={extracting}>
            <Sparkles className="w-4 h-4" />
            {extracting ? 'Extracting with Gemini AI...' : 'Extract Structured Knowledge'}
          </Button>
        </div>
      </Card>

      {/* Human Verification Staging */}
      {pendingExtraction && (
        <Card className="p-6 border-[#4338CA] space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <p className="text-xs font-semibold text-[#4338CA]">Human Verification Required Before Saving</p>
              <h2 className="text-lg font-bold text-[#111827]">{pendingExtraction.fileName}</h2>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setPendingExtraction(null)}>
                Discard
              </Button>
              <Button onClick={() => void handleVerifyAndSave()}>
                <CheckCircle2 className="w-4 h-4" />
                Verify &amp; Save to Handover
              </Button>
            </div>
          </div>

          <div className="text-sm text-[#111827] bg-slate-50 p-4 rounded-lg border border-slate-200">
            <div className="text-xs font-semibold text-[#64748B] mb-1">Structured Knowledge Summary</div>
            {pendingExtraction.extraction.summary}
          </div>

          <div className="grid md:grid-cols-2 gap-4 text-xs">
            <div className="p-4 rounded-lg border border-slate-200 space-y-2">
              <div className="font-semibold text-[#111827]">
                Extracted Responsibilities ({pendingExtraction.extraction.responsibilities.length})
              </div>
              {pendingExtraction.extraction.responsibilities.map((r, i) => (
                <div key={i} className="py-1.5 border-b border-slate-100 last:border-0">
                  <div className="font-medium text-[#111827]">{r.title}</div>
                  <div className="text-[#64748B]">{r.description} · Ref: {r.sourceRef}</div>
                </div>
              ))}
            </div>

            <div className="p-4 rounded-lg border border-slate-200 space-y-2">
              <div className="font-semibold text-[#111827]">
                Pending Activities ({pendingExtraction.extraction.pendingActivities.length})
              </div>
              {pendingExtraction.extraction.pendingActivities.map((t, i) => (
                <div key={i} className="py-1.5 border-b border-slate-100 last:border-0">
                  <div className="font-medium text-[#111827]">{t.title}</div>
                  <div className="text-[#64748B]">
                    Owner: {t.assignedTo || 'Unspecified'} · Priority: {t.priority} · Ref: {t.sourceRef}
                  </div>
                </div>
              ))}
            </div>

            <div className="p-4 rounded-lg border border-slate-200 space-y-2">
              <div className="font-semibold text-[#111827]">
                Important Decisions &amp; Procedures
              </div>
              {pendingExtraction.extraction.importantDecisions.map((d, i) => (
                <div key={i} className="py-1.5 border-b border-slate-100 last:border-0">
                  <div className="font-medium text-[#111827]">{d.title}</div>
                  <div className="text-[#64748B]">{d.decision} · Ref: {d.sourceRef}</div>
                </div>
              ))}
            </div>

            <div className="p-4 rounded-lg border border-slate-200 space-y-2">
              <div className="font-semibold text-[#111827]">
                Potential Risks &amp; Contacts
              </div>
              {pendingExtraction.extraction.potentialRisks.map((risk, i) => (
                <div key={i} className="py-1.5 border-b border-slate-100 last:border-0">
                  <div className="font-medium text-[#DC2626]">{risk.title} ({risk.severity})</div>
                  <div className="text-[#64748B]">{risk.explanation} · Ref: {risk.sourceRef}</div>
                </div>
              ))}
              {pendingExtraction.extraction.contacts.map((c, i) => (
                <div key={i} className="py-1 text-[#64748B]">
                  Contact: <span className="font-medium text-[#111827]">{c.name}</span> ({c.role}) · {c.contact || 'No details'}
                </div>
              ))}
            </div>
          </div>
        </Card>
      )}

      {/* Verified Documents Library */}
      <div className="space-y-3">
        <h2 className="text-sm font-semibold text-[#111827]">
          Verified Handover Documents ({handoverDocs.length})
        </h2>
        <div className="grid md:grid-cols-2 gap-4">
          {handoverDocs.map((docItem) => (
            <Card key={docItem.documentId} className="p-4 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-indigo-50 text-[#4338CA] flex items-center justify-center shrink-0">
                    <FileText className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#111827] truncate">{docItem.fileName}</div>
                    <div className="text-[11px] text-[#64748B]">
                      Uploaded by {docItem.uploadedBy} · {docItem.verified ? 'Verified' : 'Pending'}
                    </div>
                  </div>
                </div>
                <Button
                  size="sm"
                  variant={docItem.reviewedBySuccessor ? 'outline' : 'secondary'}
                  onClick={() => void markDocumentReviewed(docItem.documentId)}
                >
                  {docItem.reviewedBySuccessor ? 'Reviewed' : 'Mark Reviewed'}
                </Button>
              </div>
              <p className="text-xs text-[#64748B] leading-relaxed">
                {docItem.extractedSummary || docItem.extractedContent}
              </p>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
