import React, { useEffect, useState } from 'react';
import { Building2, CheckCircle2, Plus, RotateCcw, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { Button, Card, Input, Select, Textarea } from '../components/ui/Primitives.tsx';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useWorkspace } from '../contexts/WorkspaceContext.tsx';
import { ORGANIZATION_TEMPLATES } from '../data/demoSeed.ts';
import { checkApiHealth } from '../services/apiClient.ts';
import type { DomainCategory, OrganizationType } from '../types/handover.ts';

export default function SettingsPage() {
  const { profile, isDemoMode } = useAuth();
  const { organizations, createOrganization, resetDemoWorkspace } = useWorkspace();

  const [name, setName] = useState('');
  const [type, setType] = useState<OrganizationType>('Company');
  const [domainCategory, setDomainCategory] = useState<DomainCategory>('Employee');
  const [description, setDescription] = useState('');
  const [depts, setDepts] = useState('Engineering, Product, Operations');
  const [creating, setCreating] = useState(false);

  const [health, setHealth] = useState<{
    geminiConfigured: boolean;
    firebaseConfigured: boolean;
  } | null>(null);

  useEffect(() => {
    void checkApiHealth()
      .then((res) => setHealth(res))
      .catch(() => setHealth(null));
  }, []);

  const handleCreateOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setCreating(true);
    try {
      await createOrganization({
        name: name.trim(),
        type,
        domainCategory,
        description: description.trim(),
        departments: depts
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(0, 25),
      });
      setName('');
      setDescription('');
      toast.success('Organization created');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create organization');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h1 className="text-2xl font-bold text-[#111827] tracking-tight">Settings &amp; Organizations</h1>
        <p className="text-xs text-[#64748B] mt-0.5">
          Manage universal organizations, configurable handover templates, and environment readiness
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Create Organization */}
        <Card className="lg:col-span-7 p-6 space-y-4">
          <h2 className="text-base font-semibold text-[#111827] flex items-center gap-2">
            <Building2 className="w-4 h-4 text-[#4338CA]" />
            Create New Organization
          </h2>
          <form onSubmit={handleCreateOrg} className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-[#111827] mb-1">Organization Name *</label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Seshadripuram IEEE Chapter"
                required
              />
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#111827] mb-1">Organization Type</label>
                <Select value={type} onChange={(e) => setType(e.target.value as OrganizationType)}>
                  <option value="Company">Company</option>
                  <option value="College">College</option>
                  <option value="Technical Club">Technical Club</option>
                  <option value="NGO">NGO</option>
                  <option value="Startup">Startup</option>
                  <option value="Government Department">Government Department</option>
                  <option value="Other">Other</option>
                </Select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#111827] mb-1">Analytics Domain</label>
                <Select
                  value={domainCategory}
                  onChange={(e) => setDomainCategory(e.target.value as DomainCategory)}
                >
                  <option value="Education">Education</option>
                  <option value="Employee">Employee</option>
                  <option value="Social Welfare">Social Welfare</option>
                  <option value="Organizations">Organizations</option>
                </Select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#111827] mb-1">Departments (comma separated)</label>
              <Input value={depts} onChange={(e) => setDepts(e.target.value)} />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#111827] mb-1">Description</label>
              <Textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Purpose and operational scope..."
              />
            </div>
            <Button type="submit" disabled={creating}>
              <Plus className="w-4 h-4" />
              {creating ? 'Creating...' : 'Create Organization'}
            </Button>
          </form>
        </Card>

        {/* Profile & Integration Status */}
        <div className="lg:col-span-5 space-y-4">
          <Card className="p-6 space-y-3">
            <h2 className="text-sm font-semibold text-[#111827] flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#4338CA]" />
              Account &amp; Workspace Status
            </h2>
            <div className="text-xs space-y-2">
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-[#64748B]">Signed in as</span>
                <span className="font-semibold text-[#111827]">{profile?.name}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-[#64748B]">Active Role</span>
                <span className="font-semibold text-[#4338CA]">{profile?.role}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-[#64748B]">Firebase Firestore</span>
                <span className="font-semibold text-[#16A34A]">
                  {health?.firebaseConfigured ? 'Provisioned' : 'Check Config'}
                </span>
              </div>
              <div className="flex justify-between py-1.5">
                <span className="text-[#64748B]">Gemini AI Backend</span>
                <span
                  className={`font-semibold ${
                    health?.geminiConfigured ? 'text-[#16A34A]' : 'text-[#D97706]'
                  }`}
                >
                  {health?.geminiConfigured ? 'Connected' : 'Set GEMINI_API_KEY in Secrets'}
                </span>
              </div>
            </div>
            {isDemoMode && (
              <Button
                variant="outline"
                size="sm"
                className="w-full"
                onClick={() => {
                  resetDemoWorkspace();
                  toast.success('Demo workspace restored to initial sample state');
                }}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Demo Workspace
              </Button>
            )}
          </Card>

          <Card className="p-5 space-y-2">
            <h3 className="text-sm font-semibold text-[#111827]">Your Organizations ({organizations.length})</h3>
            <div className="space-y-2 max-h-52 overflow-y-auto">
              {organizations.map((o) => (
                <div key={o.organizationId} className="p-2.5 rounded-lg bg-slate-50 border border-slate-100 text-xs">
                  <div className="font-semibold text-[#111827]">{o.name}</div>
                  <div className="text-[#64748B] mt-0.5">
                    {o.type} · {o.domainCategory} · {o.departments.join(', ')}
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>

      {/* Configurable Templates */}
      <Card className="p-6 space-y-4">
        <h2 className="text-base font-semibold text-[#111827]">Organization Handover Templates</h2>
        <div className="grid md:grid-cols-3 gap-4">
          {ORGANIZATION_TEMPLATES.map((tpl) => (
            <div key={tpl.templateId} className="p-4 rounded-xl border border-slate-200 space-y-2 text-xs">
              <div className="font-semibold text-[#4338CA]">{tpl.orgType}</div>
              <div className="text-sm font-semibold text-[#111827]">{tpl.name}</div>
              <p className="text-[#64748B]">{tpl.description}</p>
              <div className="pt-2 border-t border-slate-100 space-y-1">
                {tpl.requiredDocuments.map((docName) => (
                  <div key={docName} className="flex items-center gap-1.5 text-[#64748B]">
                    <CheckCircle2 className="w-3 h-3 text-[#16A34A]" />
                    <span>{docName}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
