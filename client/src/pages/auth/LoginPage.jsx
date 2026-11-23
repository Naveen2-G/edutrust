import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';
import { Lock, Mail, AlertCircle, ShieldCheck, Building2, GraduationCap, BookOpen } from 'lucide-react';

export const LoginPage = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const { login } = useAuth();
  const demoRoles = [{ role: 'SUPER_ADMIN', label: 'Super Admin', description: 'View platform institutions and administration.', icon: ShieldCheck }, { role: 'INSTITUTION_ADMIN', label: 'Institution Admin', description: 'Manage demo academic structure and users.', icon: Building2 }, { role: 'FACULTY', label: 'Faculty', description: 'View assigned sections and academic activity.', icon: GraduationCap }, { role: 'STUDENT', label: 'Student', description: 'View enrollment, results, activity, and QR records.', icon: BookOpen }];
  const handleDemoLogin = async role => { setError(''); try { setLoading(true); const res = await api.post('/auth/demo-login', { role }); const user = res.data.data.user; localStorage.setItem('edutrust_token', res.data.token); localStorage.setItem('edutrust_user', JSON.stringify(user)); window.location.href = user.role === 'SUPER_ADMIN' ? '/super-admin/dashboard' : user.role === 'INSTITUTION_ADMIN' ? '/admin/dashboard' : user.role === 'FACULTY' ? '/faculty/dashboard' : '/student/dashboard'; } catch (err) { setError(err.response?.data?.message || 'Demo mode is unavailable.'); } finally { setLoading(false); } };

  const navigate = useNavigate();
  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!email || !password) { setError('Please fill in both email and password.'); return; }
    try {
      setLoading(true);
      const res = await login(email, password);
      const user = res.data.user;
      if (user.role === 'SUPER_ADMIN') navigate('/super-admin/dashboard');
      else if (user.role === 'INSTITUTION_ADMIN') navigate('/admin/dashboard');
      else if (user.role === 'FACULTY') navigate('/faculty/dashboard');
      else if (user.role === 'STUDENT') navigate('/student/dashboard');
    } catch (err) { setError(err.response?.data?.message || 'Login failed. Please check credentials.'); }
    finally { setLoading(false); }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col justify-center py-12 sm:px-6 lg:px-8 relative overflow-hidden">
      {/* Background Glow Accents */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-brand-600/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-10 right-10 w-80 h-80 bg-purple-600/10 rounded-full blur-3xl pointer-events-none" />

      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center z-10">
        <div className="mx-auto w-14 h-14 rounded-2xl bg-gradient-to-tr from-brand-600 to-indigo-500 flex items-center justify-center font-black text-white text-2xl shadow-xl shadow-brand-500/20 mb-4">
          ET
        </div>
        <h2 className="text-3xl font-extrabold text-slate-100 tracking-tight">EduTrust</h2>
        <p className="mt-1.5 text-xs text-slate-400 font-medium max-w-sm mx-auto">
          Multi-Institution Academic Management & Record Provenance System
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md z-10">
        <div className="glass-panel p-8 rounded-2xl shadow-2xl border border-slate-800">
          {error && (
            <div className="mb-5 flex items-center gap-3 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-medium">
              <AlertCircle className="w-5 h-5 shrink-0 text-rose-400" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleLoginSubmit} className="space-y-5">
            <Input
              label="Email Address"
              type="email"
              placeholder="user@institution.edu"
              icon={Mail}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />

            <Input
              label="Password"
              type="password"
              placeholder="••••••••"
              icon={Lock}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />

            <Button type="submit" variant="primary" className="w-full py-2.5 text-sm font-semibold" loading={loading}>
              Sign In to EduTrust
            </Button>
          </form>
          <div className="mt-8 border-t border-slate-800 pt-6">
            <div className="mb-3 text-center"><p className="text-sm font-bold text-slate-200">Quick Demo Login</p><p className="text-xs text-slate-500">Available only in controlled development demo mode</p></div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">{demoRoles.map(({ role, label, description, icon: Icon }) => <button key={role} type="button" onClick={() => handleDemoLogin(role)} disabled={loading} className="flex items-start gap-3 rounded-xl border border-slate-800 bg-slate-950/50 p-3 text-left transition hover:border-brand-500/40 hover:bg-slate-800/60 disabled:opacity-50"><Icon className="mt-0.5 h-5 w-5 shrink-0 text-brand-400" /><span><span className="block text-xs font-bold text-slate-200">{label}</span><span className="mt-1 block text-[11px] text-slate-500">{description}</span></span></button>)}</div>
          </div>
        </div>
      </div>
    </div>
  );
};
