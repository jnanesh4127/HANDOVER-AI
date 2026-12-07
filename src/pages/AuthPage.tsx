import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Mail, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { Button, Card, Input, Select } from '../components/ui/Primitives.tsx';
import { useAuth } from '../contexts/AuthContext.tsx';
import type { UserRole } from '../types/handover.ts';

export default function AuthPage() {
  const {
    firebaseUser,
    isAuthenticated,
    loginWithGoogle,
    loginWithEmail,
    registerWithEmail,
    sendResetEmail,
    resendVerification,
    enterDemoMode,
    logout,
  } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'login' | 'signup' | 'reset'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('Organization Admin');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const handleGoogle = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      await loginWithGoogle();
      toast.success('Signed in with Google');
      navigate('/app');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google sign-in failed.';
      setErrorMsg(msg);
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      if (mode === 'login') {
        await loginWithEmail(email, password);
        toast.success('Signed in');
        navigate('/app');
      } else if (mode === 'signup') {
        if (!name.trim()) {
          setErrorMsg('Please enter your full name.');
          setBusy(false);
          return;
        }
        await registerWithEmail(name.trim(), email, password, role);
        setInfoMsg('Account created. A verification email has been sent—please verify your inbox before accessing cloud data.');
      } else {
        await sendResetEmail(email);
        setInfoMsg('Password reset link sent to your email address.');
      }
    } catch (err) {
      const raw = err instanceof Error ? err.message : String(err);
      if (raw.includes('auth/operation-not-allowed')) {
        setErrorMsg(
          'Email/Password sign-in is not yet enabled in Firebase Console. Use "Continue with Google" or enable Email/Password under Firebase Console > Authentication > Sign-in method.',
        );
      } else {
        setErrorMsg(raw);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleDemo = (selectedRole: UserRole) => {
    enterDemoMode(selectedRole);
    toast.success('Interactive demo workspace ready');
    navigate('/app');
  };

  if (firebaseUser && !firebaseUser.emailVerified) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
        <Card className="max-w-md w-full p-8">
          <div className="w-11 h-11 rounded-lg bg-amber-50 text-[#F59E0B] flex items-center justify-center mb-4">
            <Mail className="w-5 h-5" />
          </div>
          <h1 className="text-xl font-bold text-[#111827] mb-2">Verify your email address</h1>
          <p className="text-sm text-[#64748B] mb-6">
            We sent a verification link to <span className="font-medium text-[#111827]">{firebaseUser.email}</span>.
            Email verification is required before reading or writing organizational Firestore records.
          </p>
          <div className="flex flex-col gap-3">
            <Button
              onClick={async () => {
                await firebaseUser.reload();
                if (firebaseUser.emailVerified) {
                  window.location.href = '/app';
                } else {
                  toast.info('Verification not detected yet. Check your inbox.');
                }
              }}
            >
              I have verified my email
            </Button>
            <Button
              variant="outline"
              onClick={async () => {
                await resendVerification();
                toast.success('Verification email resent');
              }}
            >
              Resend verification email
            </Button>
            <Button variant="ghost" onClick={() => void logout()}>
              Sign out
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      <header className="h-16 px-6 lg:px-12 border-b border-slate-200 bg-white flex items-center justify-between">
        <Link to="/" className="text-lg font-bold tracking-tight text-[#111827] flex items-center gap-2">
          <span>Handover</span>
          <span className="text-[#4338CA]">AI</span>
        </Link>
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#64748B] hover:text-[#111827]"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to overview
        </Link>
      </header>

      <main className="flex-1 flex items-center justify-center p-6">
        <div className="max-w-4xl w-full grid md:grid-cols-2 gap-8 items-stretch">
          <div className="bg-[#111827] text-white rounded-2xl p-8 flex flex-col justify-between">
            <div>
              <p className="text-xs font-medium text-indigo-300 mb-3">
                Universal Knowledge Continuity
              </p>
              <h1 className="text-2xl font-bold leading-snug mb-4 [text-wrap:balance]">
                Sign in to manage verified handovers, readiness scores, and approvals.
              </h1>
              <div className="space-y-3 text-sm text-slate-300 mt-6">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
                  <span>Organization-isolated Firestore access with role-based permissions</span>
                </div>
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
                  <span>Gemini AI document extraction, gap detection, and dependency risk analysis</span>
                </div>
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
                  <span>Human-in-the-loop successor acceptance and manager sign-off</span>
                </div>
              </div>
            </div>

            <div className="mt-8 pt-6 border-t border-slate-800">
              <div className="flex items-center gap-2 text-xs text-slate-400 mb-3">
                <ShieldCheck className="w-4 h-4 text-indigo-400" />
                <span>Hackathon & Evaluation Sandbox</span>
              </div>
              <p className="text-xs text-slate-300 mb-3">
                Explore the pre-populated Seshadripuram Technical Club handover immediately with LocalStorage persistence and live Gemini AI.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => handleDemo('Successor')}
                >
                  Open Interactive Demo
                </Button>
                {isAuthenticated && (
                  <Button size="sm" variant="outline" onClick={() => navigate('/app')}>
                    Resume Session
                  </Button>
                )}
              </div>
            </div>
          </div>

          <Card className="p-8">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg mb-6">
              {(['login', 'signup', 'reset'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => {
                    setMode(tab);
                    setErrorMsg(null);
                    setInfoMsg(null);
                  }}
                  className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    mode === tab
                      ? 'bg-white text-[#111827] shadow-xs'
                      : 'text-[#64748B] hover:text-[#111827]'
                  }`}
                >
                  {tab === 'login' ? 'Sign In' : tab === 'signup' ? 'Create Account' : 'Reset Password'}
                </button>
              ))}
            </div>

            <Button
              type="button"
              variant="outline"
              className="w-full h-10 mb-5"
              onClick={handleGoogle}
              disabled={busy}
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                />
              </svg>
              Continue with Google
            </Button>

            <div className="relative flex items-center justify-center mb-5">
              <div className="border-t border-slate-200 w-full" />
              <span className="bg-white px-3 text-xs text-[#64748B] shrink-0">or use email</span>
              <div className="border-t border-slate-200 w-full" />
            </div>

            {errorMsg && (
              <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#DC2626]">
                {errorMsg}
              </div>
            )}
            {infoMsg && (
              <div className="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-[#16A34A]">
                {infoMsg}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'signup' && (
                <div>
                  <label className="block text-xs font-medium text-[#111827] mb-1">Full Name</label>
                  <Input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Nisha Patel"
                    required
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#111827] mb-1">Work or Campus Email</label>
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@organization.org"
                  required
                />
              </div>

              {mode !== 'reset' && (
                <div>
                  <label className="block text-xs font-medium text-[#111827] mb-1">Password</label>
                  <Input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    minLength={6}
                    required
                  />
                </div>
              )}

              {mode === 'signup' && (
                <div>
                  <label className="block text-xs font-medium text-[#111827] mb-1">Primary Role</label>
                  <Select value={role} onChange={(e) => setRole(e.target.value as UserRole)}>
                    <option value="Organization Admin">Organization Admin</option>
                    <option value="Manager">Manager</option>
                    <option value="Outgoing Member">Outgoing Member</option>
                    <option value="Successor">Successor</option>
                  </Select>
                </div>
              )}

              <Button type="submit" className="w-full h-10" disabled={busy}>
                {busy
                  ? 'Please wait...'
                  : mode === 'login'
                    ? 'Sign In'
                    : mode === 'signup'
                      ? 'Create Account'
                      : 'Send Reset Link'}
              </Button>
            </form>
          </Card>
        </div>
      </main>
    </div>
  );
}
