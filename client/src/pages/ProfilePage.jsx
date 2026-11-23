import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import { Card } from '../components/common/Card';
import { Input } from '../components/common/Input';
import { Button } from '../components/common/Button';
import { RoleBadge, StatusBadge } from '../components/common/Badge';
import { Toast } from '../components/common/Toast';
import { User, Lock, Save, Shield } from 'lucide-react';

export const ProfilePage = () => {
  const { user, updateUser } = useAuth();
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState(user?.phone || '');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const [updatingProfile, setUpdatingProfile] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);

  const [toast, setToast] = useState(null);

  if (!user) return null;

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    try {
      setUpdatingProfile(true);
      const res = await api.put('/auth/profile', { fullName, phone });
      if (res.data.success) {
        updateUser({ fullName, phone });
        setToast({ type: 'success', message: 'Profile updated successfully!' });
      }
    } catch (err) {
      setToast({ type: 'error', message: err.response?.data?.message || 'Failed to update profile' });
    } finally {
      setUpdatingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    try {
      setChangingPassword(true);
      const res = await api.put('/auth/change-password', { currentPassword, newPassword });
      if (res.data.success) {
        setToast({ type: 'success', message: 'Password changed successfully!' });
        setCurrentPassword('');
        setNewPassword('');
      }
    } catch (err) {
      setToast({ type: 'error', message: err.response?.data?.message || 'Password change failed' });
    } finally {
      setChangingPassword(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {toast && <Toast type={toast.type} message={toast.message} onClose={() => setToast(null)} />}

      <div className="border-b border-slate-800 pb-5">
        <h1 className="text-2xl font-black text-slate-100 tracking-tight">Account Settings</h1>
        <p className="text-xs text-slate-400 mt-1">Manage profile info and account credentials</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* User Card */}
        <Card className="md:col-span-1 text-center">
          <div className="w-20 h-20 mx-auto rounded-full bg-brand-600/20 text-brand-300 border-2 border-brand-500/30 flex items-center justify-center font-bold text-2xl mb-3 shadow-lg shadow-brand-500/10">
            {user.fullName ? user.fullName.charAt(0).toUpperCase() : 'U'}
          </div>
          <h3 className="text-base font-bold text-slate-100">{user.fullName}</h3>
          <p className="text-xs text-slate-400 mb-3">{user.email}</p>
          <div className="flex items-center justify-center gap-2 mb-4">
            <RoleBadge role={user.role} />
            <StatusBadge status={user.status} />
          </div>
          {user.institutionId && (
            <div className="pt-3 border-t border-slate-800 text-xs text-slate-400">
              <span className="block text-[10px] uppercase tracking-wider font-semibold text-slate-500">Institution Scope</span>
              <span className="font-semibold text-slate-200">{user.institutionId.name}</span>
            </div>
          )}
        </Card>

        {/* Update Forms */}
        <div className="md:col-span-2 space-y-6">
          <Card title="Personal Information" subtitle="Update permitted profile fields">
            <form onSubmit={handleUpdateProfile} className="space-y-4">
              <Input
                label="Full Name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
              <Input
                label="Email Address (Read Only)"
                value={user.email}
                disabled
                className="opacity-60 cursor-not-allowed"
              />
              <Input
                label="Phone Number"
                placeholder="+1-555-0199"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
              <div className="flex justify-end pt-2">
                <Button type="submit" variant="primary" loading={updatingProfile}>
                  <Save className="w-4 h-4" />
                  <span>Update Profile</span>
                </Button>
              </div>
            </form>
          </Card>

          <Card title="Change Password" subtitle="Update your login password">
            <form onSubmit={handleChangePassword} className="space-y-4">
              <Input
                label="Current Password"
                type="password"
                placeholder="••••••••"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
              />
              <Input
                label="New Password (min 8 chars)"
                type="password"
                placeholder="••••••••"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />
              <div className="flex justify-end pt-2">
                <Button type="submit" variant="secondary" loading={changingPassword}>
                  <Lock className="w-4 h-4" />
                  <span>Change Password</span>
                </Button>
              </div>
            </form>
          </Card>
        </div>
      </div>
    </div>
  );
};
