import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Mail, RefreshCw, Unplug, ShieldCheck, AlertCircle, Upload } from 'lucide-react';
import { api } from '../api';
import { useToast } from '../context/ToastContext';
import { PageHeader, LoadingState, ErrorState, EmptyState, StatusBadge, ConfirmDialog } from '../components/ui';

export const ConnectedEmails: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [data, setData] = useState<{ oauth_configured: boolean; required_scope: string; accounts: any[] } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [syncingId, setSyncingId] = useState<number | null>(null);
  const [importingEml, setImportingEml] = useState(false);
  const [disconnectTarget, setDisconnectTarget] = useState<number | null>(null);
  const [disconnecting, setDisconnecting] = useState(false);

  const loadAccounts = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getEmailAccounts();
      setData(res);
    } catch (err: any) {
      setError(err.message || 'Failed to load connected email accounts.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (searchParams.get('connected') === '1') {
      showToast('Gmail account connected successfully.', 'success');
    } else if (searchParams.get('error')) {
      showToast(`OAuth error: ${searchParams.get('error')}`, 'error');
    }
    loadAccounts();
  }, []);

  const handleConnectGmail = async () => {
    try {
      const { auth_url } = await api.getGmailAuthUrl();
      window.location.href = auth_url;
    } catch (err: any) {
      showToast(err.message || 'Google OAuth is not configured.', 'error');
    }
  };

  const handleSync = async (id: number) => {
    setSyncingId(id);
    try {
      const res = await api.syncEmailAccount(id);
      showToast(
        `Scanned ${res.messages_scanned} messages, discovered ${res.websites_discovered} websites.`,
        'success'
      );
      await loadAccounts();
    } catch (err: any) {
      showToast(err.message || 'Synchronization failed.', 'error');
    } finally {
      setSyncingId(null);
    }
  };

  const handleToggleAutoSync = async (acc: any) => {
    try {
      await api.updateEmailSyncPreferences(acc.id, { auto_sync_enabled: !acc.auto_sync_enabled });
      showToast(`Auto-sync ${!acc.auto_sync_enabled ? 'enabled' : 'paused'}.`, 'success');
      await loadAccounts();
    } catch (err: any) {
      showToast(err.message || 'Failed to update sync preferences.', 'error');
    }
  };

  const handleEmlImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setImportingEml(true);
    try {
      const fd = new FormData();
      Array.from(files).forEach((f) => fd.append('files', f));
      const res = await api.importEmlFiles(fd);
      showToast(
        `Scanned ${res.emails_processed} email(s), discovered ${res.websites_discovered.length} website(s).`,
        'success'
      );
      if (res.websites_discovered.length > 0) {
        navigate('/footprint');
      }
    } catch (err: any) {
      showToast(err.message || 'Failed to import .eml files.', 'error');
    } finally {
      setImportingEml(false);
      e.target.value = '';
    }
  };

  const handleDisconnect = async () => {
    if (disconnectTarget == null) return;
    setDisconnecting(true);
    try {
      await api.disconnectEmailAccount(disconnectTarget);
      showToast('Account disconnected and OAuth tokens cleared.', 'success');
      setDisconnectTarget(null);
      await loadAccounts();
    } catch (err: any) {
      showToast(err.message || 'Failed to disconnect account.', 'error');
    } finally {
      setDisconnecting(false);
    }
  };

  if (loading) return <LoadingState rows={3} />;
  if (error || !data) return <ErrorState message={error || 'Unavailable'} onRetry={loadAccounts} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Connected emails"
        description="Authorize read-only Gmail access to discover website registrations and analyze sender activity."
        actions={
          <button
            type="button"
            onClick={handleConnectGmail}
            disabled={!data.oauth_configured}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[8px] bg-[#174D32] hover:bg-[#286343] disabled:opacity-50 text-white text-xs font-medium transition"
          >
            <Mail className="w-4 h-4" />
            Connect Gmail (OAuth 2.0)
          </button>
        }
      />

      {!data.oauth_configured && (
        <div className="bg-[#C58B35]/10 border border-[#C58B35]/30 rounded-[10px] p-4 flex items-start gap-3 text-xs text-[#202720] dark:text-[#F0EFE7]">
          <AlertCircle className="w-4 h-4 text-[#C58B35] shrink-0 mt-0.5" />
          <div>
            <p className="font-medium">Google OAuth credentials are not configured on the backend.</p>
            <p className="text-[#777F76] mt-0.5">
              Set <code>GOOGLE_CLIENT_ID</code> and <code>GOOGLE_CLIENT_SECRET</code> in <code>backend/.env</code> to enable live Gmail OAuth. You can still inspect ingested email metadata in Email Activity or add websites manually.
            </p>
          </div>
        </div>
      )}

      {/* Permission Disclosure */}
      <div className="bg-white dark:bg-[#181D19] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[10px] p-5 flex items-start gap-3">
        <ShieldCheck className="w-4 h-4 text-[#174D32] dark:text-[#A8B9A4] shrink-0 mt-0.5" />
        <div className="text-xs text-[#777F76] leading-relaxed">
          <span className="font-medium text-[#202720] dark:text-[#F0EFE7] block mb-0.5">
            Minimum Scope: {data.required_scope}
          </span>
          ConsentDrift requests read-only metadata access, never asks for your Gmail password, and encrypts OAuth tokens at rest.
        </div>
      </div>

      {/* Automatic .eml Batch Discovery */}
      <div className="bg-white dark:bg-[#181D19] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[10px] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-[#202720] dark:text-[#F0EFE7]">
            Automatic Website Discovery from Email Files (.eml)
          </p>
          <p className="text-xs text-[#777F76] mt-0.5">
            Upload exported emails without entering any website name—ConsentDrift automatically extracts senders, discovers registrations, and checks policy vs. external use.
          </p>
        </div>
        <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[8px] border border-[#E8E7DE] dark:border-[#2A322B] bg-[#F7F6F0] dark:bg-[#121613] hover:bg-[#EDE8D9] text-xs font-medium text-[#202720] dark:text-[#F0EFE7] cursor-pointer shrink-0 transition">
          <Upload className="w-3.5 h-3.5 text-[#174D32]" />
          {importingEml ? 'Scanning...' : 'Upload .eml Files'}
          <input type="file" accept=".eml" multiple onChange={handleEmlImport} className="hidden" disabled={importingEml} />
        </label>
      </div>

      {data.accounts.length === 0 ? (
        <EmptyState
          icon={Mail}
          title="No email accounts connected"
          description="Connect a Gmail account via OAuth 2.0 to synchronize authorized email headers and discover registered websites."
        />
      ) : (
        <div className="space-y-4">
          {data.accounts.map((acc) => (
            <div
              key={acc.id}
              className="bg-white dark:bg-[#181D19] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[10px] p-6 space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2.5">
                    <span className="text-base font-medium text-[#202720] dark:text-[#F0EFE7]">
                      {acc.email_address}
                    </span>
                    <StatusBadge status={acc.status} />
                  </div>
                  <p className="text-xs text-[#777F76] mt-1">
                    Provider: {acc.provider.toUpperCase()} · Last synced:{' '}
                    {acc.last_synced_at ? new Date(acc.last_synced_at).toLocaleString() : 'Never'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {acc.status === 'connected' && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleToggleAutoSync(acc)}
                        className="px-3 py-2 rounded-[8px] border border-[#E8E7DE] dark:border-[#2A322B] text-xs font-medium hover:bg-[#F7F6F0]"
                      >
                        Auto-Sync: {acc.auto_sync_enabled ? 'On' : 'Paused'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSync(acc.id)}
                        disabled={syncingId === acc.id}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[8px] bg-[#174D32] hover:bg-[#286343] text-white text-xs font-medium disabled:opacity-50 transition"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${syncingId === acc.id ? 'animate-spin' : ''}`} />
                        {syncingId === acc.id ? 'Syncing...' : 'Synchronize Now'}
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => setDisconnectTarget(acc.id)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[8px] border border-[#E8E7DE] dark:border-[#2A322B] text-xs font-medium text-[#BD5148] hover:bg-[#BD5148]/10 transition"
                  >
                    <Unplug className="w-3.5 h-3.5" />
                    Disconnect
                  </button>
                </div>
              </div>

              {acc.sync_logs?.length > 0 && (
                <div className="pt-3 border-t border-[#E8E7DE] dark:border-[#2A322B]">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#777F76] mb-2">
                    Recent Synchronization History
                  </p>
                  <div className="space-y-1.5 text-xs text-[#777F76]">
                    {acc.sync_logs.map((log: any) => (
                      <div key={log.id} className="flex justify-between">
                        <span>
                          {log.status} · {log.messages_scanned} messages scanned · {log.websites_discovered} websites discovered
                        </span>
                        <span>{new Date(log.started_at).toLocaleString()}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={disconnectTarget !== null}
        onClose={() => setDisconnectTarget(null)}
        onConfirm={handleDisconnect}
        title="Disconnect Email Account"
        description="This will revoke and delete the encrypted OAuth tokens stored for this account."
        confirmLabel="Disconnect"
        danger
        loading={disconnecting}
      />
    </div>
  );
};
