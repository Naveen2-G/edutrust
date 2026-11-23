import React, { useCallback, useEffect, useState } from 'react';
import { Button } from './Button';
import { verifyAcademicRecord } from '../../services/academicActivityService';

const labels = {
  HASH_COMPUTED: 'Record hash matches',
  HASH_MISMATCH: 'Record hash mismatch',
  HISTORICAL_REVISION_UNAVAILABLE: 'Historical revision unavailable',
  ANCHOR_CONFIRMED: 'Blockchain anchor confirmed',
  ANCHOR_MISSING: 'No blockchain anchor',
  ANCHOR_PENDING: 'Blockchain anchor pending',
  ANCHOR_MISMATCH: 'Blockchain anchor mismatch',
  BLOCKCHAIN_UNAVAILABLE: 'Blockchain unavailable'
};

export const IntegrityStatus = ({ recordType, recordId }) => {
  const [state, setState] = useState(null);
  const [loading, setLoading] = useState(false);
  const verify = useCallback(async () => {
    setLoading(true);
    try {
      const response = await verifyAcademicRecord(recordType, recordId);
      setState(response.data?.data || { result: 'VERIFICATION_ERROR' });
    } catch (error) {
      setState({ result: 'VERIFICATION_ERROR', message: error.response?.data?.message || error.message });
    } finally {
      setLoading(false);
    }
  }, [recordType, recordId]);
  useEffect(() => {
    verify();
    const timer = window.setInterval(verify, 30000);
    return () => window.clearInterval(timer);
  }, [verify]);
  return (
    <div className="mt-2 rounded border border-slate-800 bg-slate-950/30 p-2 text-xs">
      <Button variant="outline" onClick={verify} disabled={loading}>{loading ? 'Checking...' : 'Verify integrity'}</Button>
      {state && <div className="mt-2 space-y-1 text-slate-400">
        <div>Record: {labels[state.result] || labels[state.recordIntegrity?.status] || state.result || 'Verification error'}</div>
        {state.revision && <div>Revision {state.revision}</div>}
        {state.blockchain && <div>Blockchain: {labels[state.blockchain.status] || state.blockchain.status}</div>}
        {state.blockchain?.transactionId && <div className="break-all">Transaction: {state.blockchain.transactionId}</div>}
        {state.message && <div>{state.message}</div>}
      </div>}
    </div>
  );
};
