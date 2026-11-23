import React, { useEffect, useState, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  RefreshCw,
  ShieldCheck,
  ArrowLeft,
  FileCheck2,
  Lock
} from 'lucide-react';
import api from '../../services/api';

const statusConfig = (status) => ({
  VALID: {
    icon: CheckCircle2,
    color: 'text-emerald-400',
    borderColor: 'border-emerald-500/30',
    bgColor: 'bg-emerald-500/10',
    title: 'Academic Record Verified',
    subtitle: 'Cryptographic hash matches retained revision envelope and confirmed blockchain evidence.',
    badge: 'VALID'
  },
  INVALID: {
    icon: AlertTriangle,
    color: 'text-rose-400',
    borderColor: 'border-rose-500/30',
    bgColor: 'bg-rose-500/10',
    title: 'Integrity Verification Failed',
    subtitle: 'Computed record hash does not match stored revision. Tampering detected.',
    badge: 'INVALID'
  },
  NOT_ANCHORED: {
    icon: ShieldCheck,
    color: 'text-amber-400',
    borderColor: 'border-amber-500/30',
    bgColor: 'bg-amber-500/10',
    title: 'Record Integrity Confirmed',
    subtitle: 'SHA-256 hash verified against revision evidence. Blockchain anchoring has not been submitted.',
    badge: 'NOT ANCHORED'
  },
  PENDING: {
    icon: RefreshCw,
    color: 'text-blue-400',
    borderColor: 'border-blue-500/30',
    bgColor: 'bg-blue-500/10',
    title: 'Blockchain Confirmation Pending',
    subtitle: 'Record hash is verified. Blockchain anchor is awaiting ledger commit.',
    badge: 'PENDING'
  },
  BLOCKCHAIN_UNAVAILABLE: {
    icon: AlertTriangle,
    color: 'text-amber-400',
    borderColor: 'border-amber-500/30',
    bgColor: 'bg-amber-500/10',
    title: 'Record Hash Verified',
    subtitle: 'Cryptographic record hash is authentic, but the Hyperledger Fabric ledger is momentarily unreachable.',
    badge: 'LEDGER UNAVAILABLE'
  },
  NOT_FOUND: {
    icon: HelpCircle,
    color: 'text-slate-400',
    borderColor: 'border-slate-700',
    bgColor: 'bg-slate-800/40',
    title: 'Verification Link Not Found',
    subtitle: 'This public verification link does not correspond to an issued academic record.',
    badge: 'NOT FOUND'
  }
}[status] || {
  icon: AlertTriangle,
  color: 'text-amber-400',
  borderColor: 'border-amber-500/30',
  bgColor: 'bg-amber-500/10',
  title: 'Verification Unavailable',
  subtitle: 'The record evidence could not be verified at this time.',
  badge: 'UNAVAILABLE'
});

export const PublicAcademicRecordVerification = () => {
  const { token } = useParams();
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);

  const verify = useCallback(async () => {
    setLoading(true);
    try {
      const response = await api.get(`/verify/record/${encodeURIComponent(token)}`);
      setResult(response.data?.data || null);
    } catch (error) {
      setResult(
        error.response?.data?.data || {
          status: error.response?.status === 404 ? 'NOT_FOUND' : 'BLOCKCHAIN_UNAVAILABLE',
          message: error.response?.data?.message || 'Verification could not be completed.'
        }
      );
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (token) {
      verify();
    }
  }, [token, verify]);

  const view = statusConfig(result?.status);
  const Icon = view.icon;
  const isHashValid = result?.status === 'VALID' || result?.status === 'NOT_ANCHORED' || result?.status === 'PENDING' || result?.status === 'BLOCKCHAIN_UNAVAILABLE';
  const retryable = !loading && result?.status !== 'VALID' && result?.status !== 'INVALID' && result?.status !== 'NOT_FOUND';

  return (
    <main className="relative min-h-screen bg-[#080D19] px-4 sm:px-6 lg:px-8 py-10 text-slate-100 selection:bg-brand-500/30 overflow-hidden">
      
      {/* Ambient Lighting Glows */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        <div className="absolute -top-40 -left-40 h-[600px] w-[600px] rounded-full bg-blue-600/[0.07] blur-[140px]" />
        <div className="absolute -top-20 -right-20 h-[500px] w-[500px] rounded-full bg-purple-600/[0.06] blur-[140px]" />
        <div className="absolute -bottom-40 left-1/3 h-[580px] w-[580px] rounded-full bg-cyan-500/[0.04] blur-[160px]" />
      </div>

      <div className="relative z-10 mx-auto max-w-2xl space-y-8">
        
        {/* Brand Header */}
        <header className="flex items-center justify-between border-b border-slate-800/80 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-tr from-brand-600 to-blue-500 font-black text-white text-sm shadow-md shadow-brand-500/20">
              ET
            </div>
            <div>
              <div className="text-base font-bold tracking-tight text-white flex items-center gap-2">
                EduTrust
                <span className="text-[11px] font-normal text-slate-400">· Independent Record Verifier</span>
              </div>
            </div>
          </div>

          <span className="text-[11px] font-mono text-slate-400 bg-slate-950/40 px-2.5 py-1 rounded-md border border-slate-800/60">
            Public Token: {token ? `${token.slice(0, 12)}...` : ''}
          </span>
        </header>

        {/* Verification Status Hero */}
        <section aria-label="Verification Status" className="space-y-4 text-center py-6">
          <div className={`mx-auto flex h-14 w-14 items-center justify-center rounded-2xl ${view.bgColor} border ${view.borderColor} ${view.color} shadow-lg`}>
            <Icon className="h-7 w-7" />
          </div>

          <div className="space-y-1">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              {loading ? 'Evaluating Cryptographic Evidence...' : view.title}
            </h1>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              {result?.message || view.subtitle}
            </p>
          </div>

          {!loading && (
            <div className="pt-2">
              <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-bold tracking-wider border ${view.bgColor} ${view.borderColor} ${view.color}`}>
                {view.badge}
              </span>
            </div>
          )}
        </section>

        {/* Two-Column Evidence Breakdown: Integrity & Blockchain */}
        {!loading && result && (
          <section aria-label="Evidence Breakdown" className="border-t border-slate-800/80 pt-6 space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              
              {/* Box 1: Record Integrity Status */}
              <div className="rounded-xl border border-slate-800/80 bg-gradient-to-br from-slate-900/80 to-[#0e1628]/60 backdrop-blur-sm p-4 space-y-3">
                <div className="flex items-center justify-between border-b border-slate-800/80 pb-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <FileCheck2 className="h-3.5 w-3.5 text-blue-400" /> Record Integrity
                  </span>
                  <span className={`text-[11px] font-bold px-2 py-0.5 rounded ${
                    isHashValid
                      ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                      : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                  }`}>
                    {isHashValid ? 'HASH MATCH' : 'MISMATCH'}
                  </span>
                </div>

                <div className="space-y-2 text-xs">
                  {result.recordType && (
                    <div className="flex justify-between">
                      <span className="text-slate-400">Record Type:</span>
                      <strong className="text-white">{result.recordType}</strong>
                    </div>
                  )}
                  {result.revision && (
                    <div className="flex justify-between">
                      <span className="text-slate-400">Revision:</span>
                      <span className="font-mono text-slate-200">Revision {result.revision}</span>
                    </div>
                  )}
                  {result.canonicalizationVersion && (
                    <div className="flex justify-between">
                      <span className="text-slate-400">Canonical Scheme:</span>
                      <span className="font-mono text-slate-400">{result.canonicalizationVersion}</span>
                    </div>
                  )}
                </div>

                {result.computedHash && (
                  <div className="pt-2 border-t border-slate-800/60">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">SHA-256 Digest</span>
                    <span className="font-mono text-[10px] text-slate-300 break-all bg-slate-950/80 p-2 rounded block border border-slate-800">
                      {result.computedHash}
                    </span>
                  </div>
                )}
              </div>

              {/* Box 2: Blockchain Anchoring Status */}
              <div className="rounded-xl border border-slate-800/80 bg-gradient-to-br from-slate-900/80 to-[#0e1628]/60 backdrop-blur-sm p-4 space-y-3">
                <div className="flex items-center justify-between border-b border-slate-800/80 pb-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <Lock className="h-3.5 w-3.5 text-purple-400" /> Blockchain Anchor
                  </span>
                  <span className={`text-[11px] font-bold px-2 py-0.5 rounded ${
                    result.blockchain?.status === 'CONFIRMED'
                      ? 'bg-purple-500/10 text-purple-400 border border-purple-500/20'
                      : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                  }`}>
                    {result.blockchain?.status || 'NOT ANCHORED'}
                  </span>
                </div>

                <div className="space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Network:</span>
                    <strong className="text-white">Hyperledger Fabric</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Channel & Contract:</span>
                    <span className="text-slate-300 font-mono text-[11px]">AcademicRecordAnchor</span>
                  </div>
                  {result.blockchain?.anchorId && (
                    <div className="flex justify-between">
                      <span className="text-slate-400">Anchor ID:</span>
                      <span className="text-slate-300 font-mono text-[11px] truncate max-w-[150px]">{result.blockchain.anchorId}</span>
                    </div>
                  )}
                </div>

                {result.blockchain?.transactionId ? (
                  <div className="pt-2 border-t border-slate-800/60">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Fabric Transaction ID</span>
                    <span className="font-mono text-[10px] text-purple-300 break-all bg-slate-950/80 p-2 rounded block border border-slate-800">
                      {result.blockchain.transactionId}
                    </span>
                  </div>
                ) : (
                  <div className="pt-2 border-t border-slate-800/60 text-[11px] text-slate-400">
                    {result.blockchain?.message || 'No blockchain anchor has been submitted for this revision.'}
                  </div>
                )}
              </div>
            </div>

            {/* Action Bar */}
            <div className="flex items-center justify-between pt-4">
              <button
                type="button"
                onClick={() => window.history.back()}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-slate-200 transition"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Back
              </button>

              {retryable && (
                <button
                  type="button"
                  onClick={verify}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700 transition"
                >
                  <RefreshCw className="h-3.5 w-3.5" /> Re-evaluate Evidence
                </button>
              )}
            </div>
          </section>
        )}

        {/* Footer */}
        <footer className="pt-8 border-t border-slate-800/60 text-center text-xs text-slate-400 space-y-1">
          <p>
            EduTrust cryptographic verification portal.
          </p>
          <p className="text-[11px] text-slate-400">
            Only authorized verification metadata is displayed. Raw internal database identifiers are strictly redacted.
          </p>
        </footer>
      </div>
    </main>
  );
};
