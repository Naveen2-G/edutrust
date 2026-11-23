import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { Card } from '../../components/common/Card';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';
import { Toast } from '../../components/common/Toast';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { Building2, Save, Lock } from 'lucide-react';

export const InstitutionProfile = () => {
  const [inst, setInst] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);

  const fetchProfile = async () => {
    try {
      setLoading(true);
      const res = await api.get('/institution');
      if (res.data.success) {
        setInst(res.data.data.institution);
      }
    } catch (err) {
      setToast({ type: 'error', message: 'Failed to load profile' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProfile();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      const res = await api.put('/institution', inst);
      if (res.data.success) {
        setToast({ type: 'success', message: 'Institution profile updated successfully!' });
      }
    } catch (err) {
      setToast({ type: 'error', message: err.response?.data?.message || 'Failed to update profile' });
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading institution profile..." />;
  if (!inst) return null;

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {toast && <Toast type={toast.type} message={toast.message} onClose={() => setToast(null)} />}

      <div className="border-b border-slate-800 pb-5">
        <h1 className="text-2xl font-black text-slate-100 tracking-tight">Institution Profile</h1>
        <p className="text-xs text-slate-400 mt-1">
          Manage contact details and institutional identity information
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card title="Core Identification" subtitle="System-generated unique identifier and code">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                Institution Code (Read Only)
              </label>
              <div className="flex items-center gap-2 p-2.5 rounded-lg bg-slate-950 border border-slate-800 text-brand-300 font-mono font-bold text-sm">
                <Lock className="w-4 h-4 text-slate-500" />
                <span>{inst.code}</span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                Database ID (Read Only)
              </label>
              <div className="flex items-center gap-2 p-2.5 rounded-lg bg-slate-950 border border-slate-800 text-slate-400 font-mono text-xs">
                <Lock className="w-4 h-4 text-slate-500" />
                <span>{inst._id}</span>
              </div>
            </div>
          </div>
        </Card>

        <Card title="General Details" subtitle="Update public contact and campus address details">
          <div className="space-y-4">
            <Input
              label="Institution Name"
              value={inst.name || ''}
              onChange={(e) => setInst({ ...inst, name: e.target.value })}
              required
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Official Contact Email"
                type="email"
                value={inst.email || ''}
                onChange={(e) => setInst({ ...inst, email: e.target.value })}
                required
              />
              <Input
                label="Contact Phone"
                value={inst.phone || ''}
                onChange={(e) => setInst({ ...inst, phone: e.target.value })}
              />
            </div>

            <Input
              label="Campus Address"
              value={inst.address || ''}
              onChange={(e) => setInst({ ...inst, address: e.target.value })}
            />

            <div className="grid grid-cols-3 gap-3">
              <Input
                label="City"
                value={inst.city || ''}
                onChange={(e) => setInst({ ...inst, city: e.target.value })}
              />
              <Input
                label="State / Province"
                value={inst.state || ''}
                onChange={(e) => setInst({ ...inst, state: e.target.value })}
              />
              <Input
                label="Country"
                value={inst.country || ''}
                onChange={(e) => setInst({ ...inst, country: e.target.value })}
              />
            </div>
          </div>
        </Card>

        <div className="flex justify-end">
          <Button type="submit" variant="primary" loading={saving} className="px-6">
            <Save className="w-4 h-4" />
            <span>Save Profile Changes</span>
          </Button>
        </div>
      </form>
    </div>
  );
};
