import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FileText,
  ScanSearch,
  BellRing,
  Plus,
  ArrowRight,
  Database,
  AlertTriangle,
} from 'lucide-react';
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } from 'recharts';
import { useToast } from '../context/ToastContext';
import { api } from '../api';
import { Alert, AnalyticsData, ConsentListItem } from '../types';
import { PageHeader, LoadingState, ErrorState, EmptyState, ActivityTimeline } from '../components/ui';
import { RiskBadge } from '../components/RiskBadge';

export const Dashboard: React.FC = () => {
  const { showToast } = useToast();

  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [consents, setConsents] = useState<ConsentListItem[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [websites, setWebsites] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [an, co, al, ws] = await Promise.all([
        api.getAnalytics(),
        api.getConsents(),
        api.getAlerts(),
        api.getWebsites().catch(() => ({ summary: {}, websites: [] })),
      ]);
      setAnalytics(an);
      setConsents(co);
      setAlerts(al);
      setWebsites(Array.isArray(ws) ? ws : ws?.websites ?? []);
    } catch (err: any) {
      setError(err.message || 'Failed to load dashboard overview.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSeedDemo = async () => {
    setSeeding(true);
    try {
      await api.seedDemo();
      showToast('Demo scenarios loaded.', 'success');
      await loadData();
    } catch (err: any) {
      showToast(err.message || 'Failed to load demo data.', 'error');
    } finally {
      setSeeding(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-12 w-64 bg-[#F0EFE7] dark:bg-[#1E241F] rounded-[8px] animate-pulse" />
        <LoadingState rows={4} />
      </div>
    );
  }

  if (error) {
    return <ErrorState message={error} onRetry={loadData} />;
  }

  const summary = analytics?.summary;
  const dist = analytics?.risk_distribution || {
    LOW: 0,
    MEDIUM: 0,
    HIGH: 0,
    INSUFFICIENT_EVIDENCE: 0,
  };

  const totalAnalyses =
    (summary as any)?.total_analyses ??
    dist.LOW + dist.MEDIUM + dist.HIGH + dist.INSUFFICIENT_EVIDENCE;

  const unresolvedAlerts =
    (summary as any)?.unresolved_alerts ??
    alerts.filter((a) => ['new', 'acknowledged', 'clarification_sent'].includes(a.status)).length;

  const riskSlices = [
    { name: 'High Risk', value: dist.HIGH, color: '#BD5148' },
    { name: 'Medium Risk', value: dist.MEDIUM, color: '#C58B35' },
    { name: 'Low Risk', value: dist.LOW, color: '#438A63' },
    { name: 'Insufficient', value: dist.INSUFFICIENT_EVIDENCE, color: '#8A8E88' },
  ];

  const pieData = riskSlices.filter((s) => s.value > 0);

  const recentActivity = ((analytics as any)?.recent_activity || []) as Array<{
    id: number;
    consent_id: number;
    risk: any;
    score: number;
    mode: string;
    created_at: string;
  }>;

  const timelineEvents = recentActivity.slice(0, 5).map((item) => {
    const consent = consents.find((c) => c.id === item.consent_id);
    return {
      id: `an-${item.id}`,
      type: 'evidence_submitted' as const,
      title: consent ? `${consent.service_name} (${consent.organisation})` : `Analysis #${item.id}`,
      description: `Completed ${item.mode} analysis · Risk score ${item.score}/100`,
      risk: item.risk,
      score: item.score,
      timestamp: item.created_at,
      link: `/analyses/${item.id}`,
    };
  });

  const todayLabel = new Date().toLocaleDateString(undefined, {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <div className="space-y-8">
      <PageHeader
        meta={`Reporting as of ${todayLabel}`}
        title="Your digital footprint"
        description="Understand where your information appears and how it may be used."
        actions={
          consents.length === 0 ? (
            <button
              type="button"
              onClick={handleSeedDemo}
              disabled={seeding}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[8px] border border-[#E8E7DE] dark:border-[#2A322B] bg-white dark:bg-[#181D19] hover:bg-[#F0EFE7] text-xs font-medium text-[#202720] dark:text-[#F0EFE7] transition"
            >
              <Database className="w-3.5 h-3.5" />
              {seeding ? 'Loading...' : 'Load Demo Data'}
            </button>
          ) : undefined
        }
      />

      {/* Editorial Top Statistics Strip */}
      <div className="bg-white dark:bg-[#181D19] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[10px] grid grid-cols-2 lg:grid-cols-6 divide-y lg:divide-y-0 lg:divide-x divide-[#E8E7DE] dark:divide-[#2A322B]">
        {[
          { label: 'Connected Emails', value: (summary as any)?.connected_emails ?? 0, sub: 'OAuth read-only' },
          { label: 'Websites Identified', value: (summary as any)?.websites_identified ?? 0, sub: 'Monitored domains' },
          { label: 'Confirmed', value: (summary as any)?.confirmed_registrations ?? 0, sub: 'Verified accounts' },
          { label: 'Policies Analyzed', value: (summary as any)?.policies_analyzed ?? 0, sub: 'Stored versions' },
          { label: 'Total Consents', value: summary?.total_applications ?? 0, sub: 'Baselines' },
          { label: 'Unresolved Alerts', value: unresolvedAlerts, sub: `${summary?.total_alerts ?? 0} total` },
        ].map((stat) => (
          <div key={stat.label} className="p-5 sm:p-6">
            <p className="text-xs font-medium text-[#777F76]">{stat.label}</p>
            <p className="mt-1.5 font-serif text-3xl text-[#202720] dark:text-[#F0EFE7]">
              {stat.value}
            </p>
            <p className="mt-1 text-[11px] text-[#777F76]">{stat.sub}</p>
          </div>
        ))}
      </div>

      {websites.some(
        (w) => w.usage_verdict === 'EXTERNAL_USE_DISCLOSED' || w.usage_verdict === 'POTENTIAL_EXTERNAL_USE'
      ) && (
        <div className="bg-[#FDF4F3] dark:bg-[#2B1B1A] border border-[#E5B8B4] dark:border-[#63312D] rounded-[10px] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-4 h-4 text-[#BD5148] shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-medium text-[#7A2721] dark:text-[#F6C8C4]">
                External Purpose Usage Detected
              </p>
              <p className="text-[11px] text-[#7A2721]/80 dark:text-[#F6C8C4]/80 mt-0.5">
                {websites
                  .filter((w) => w.usage_verdict === 'EXTERNAL_USE_DISCLOSED' || w.usage_verdict === 'POTENTIAL_EXTERNAL_USE')
                  .map((w) => w.domain)
                  .join(', ')}{' '}
                may use your email beyond core service delivery (marketing, third-party sharing, or external activity).
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Link
              to="/footprint"
              className="px-3 py-1.5 rounded-[8px] border border-[#E5B8B4] bg-white dark:bg-[#181D19] text-[11px] font-medium text-[#7A2721] dark:text-[#F6C8C4] hover:bg-[#F7F6F0]"
            >
              Inspect Footprint
            </Link>
            <Link
              to="/alerts"
              className="px-3 py-1.5 rounded-[8px] bg-[#BD5148] text-white text-[11px] font-medium hover:bg-[#A54139]"
            >
              Review Alerts
            </Link>
          </div>
        </div>
      )}

      {/* Section A: Purpose Drift Overview & Section B: Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-white dark:bg-[#181D19] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[10px] p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-medium text-[#202720] dark:text-[#F0EFE7]">
              Purpose Drift Overview
            </h2>
            <Link to="/analytics" className="text-xs text-[#174D32] dark:text-[#A8B9A4] hover:underline">
              View insights
            </Link>
          </div>

          {totalAnalyses === 0 ? (
            <p className="text-xs text-[#777F76] py-10 text-center">
              No analyses completed yet. Submit evidence to see risk distribution.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
              <div className="sm:col-span-5 h-44">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={42}
                      outerRadius={66}
                      paddingAngle={2}
                    >
                      {pieData.map((entry, idx) => (
                        <Cell key={idx} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="sm:col-span-7 space-y-3">
                {riskSlices.map((slice) => {
                  const pct = totalAnalyses > 0 ? Math.round((slice.value / totalAnalyses) * 100) : 0;
                  return (
                    <div key={slice.name} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[#202720] dark:text-[#F0EFE7] font-medium">
                          {slice.name}
                        </span>
                        <span className="text-[#777F76]">
                          {slice.value} ({pct}%)
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-[#F0EFE7] dark:bg-[#2A322B] overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${pct}%`, backgroundColor: slice.color }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-6 bg-white dark:bg-[#181D19] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[10px] p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-medium text-[#202720] dark:text-[#F0EFE7]">
              Recent Activity
            </h2>
            <Link to="/alerts" className="text-xs text-[#174D32] dark:text-[#A8B9A4] hover:underline">
              Alerts
            </Link>
          </div>
          {timelineEvents.length === 0 ? (
            <EmptyState
              icon={ScanSearch}
              title="No recent activity"
              description="Register a consent baseline or submit evidence to begin tracking."
            />
          ) : (
            <ActivityTimeline events={timelineEvents} />
          )}
        </div>
      </div>

      {/* Section C: Recent Analysis & Section D: Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-white dark:bg-[#181D19] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[10px] overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E8E7DE] dark:border-[#2A322B] flex items-center justify-between">
            <h2 className="text-sm font-medium text-[#202720] dark:text-[#F0EFE7]">
              Recent Analysis
            </h2>
            <Link to="/consents" className="text-xs text-[#174D32] dark:text-[#A8B9A4] hover:underline">
              All consents
            </Link>
          </div>
          {recentActivity.length === 0 ? (
            <p className="p-8 text-center text-xs text-[#777F76]">
              No analyses recorded yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E8E7DE] dark:border-[#2A322B] bg-[#F7F6F0] dark:bg-[#141915]">
                    <th className="px-5 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-[#777F76]">
                      Organization
                    </th>
                    <th className="px-5 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-[#777F76]">
                      Risk Level
                    </th>
                    <th className="px-5 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-[#777F76]">
                      Date
                    </th>
                    <th className="px-5 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-[#777F76] text-right">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8E7DE] dark:divide-[#2A322B] text-sm">
                  {recentActivity.slice(0, 5).map((item) => {
                    const consent = consents.find((c) => c.id === item.consent_id);
                    return (
                      <tr key={item.id} className="hover:bg-[#F7F6F0]/60 dark:hover:bg-[#1E241F]">
                        <td className="px-5 py-3">
                          <p className="font-medium text-[#202720] dark:text-[#F0EFE7]">
                            {consent?.organisation || `Consent #${item.consent_id}`}
                          </p>
                          <p className="text-xs text-[#777F76]">{consent?.service_name || ''}</p>
                        </td>
                        <td className="px-5 py-3">
                          <RiskBadge risk={item.risk} size="sm" />
                        </td>
                        <td className="px-5 py-3 text-xs text-[#777F76]">
                          {new Date(item.created_at).toLocaleDateString()}
                        </td>
                        <td className="px-5 py-3 text-right">
                          <Link
                            to={`/analyses/${item.id}`}
                            className="text-xs font-medium text-[#174D32] dark:text-[#A8B9A4] hover:underline"
                          >
                            View details
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="lg:col-span-4 bg-white dark:bg-[#181D19] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[10px] p-6 space-y-3">
          <h2 className="text-sm font-medium text-[#202720] dark:text-[#F0EFE7] mb-2">
            Quick Actions
          </h2>
          {[
            { label: 'Add Consent', to: '/consents/new', icon: Plus },
            { label: 'Submit Evidence', to: '/evidence/new', icon: FileText },
            { label: 'Run Analysis', to: '/evaluation', icon: ScanSearch },
            { label: 'Review Alerts', to: '/alerts', icon: BellRing },
          ].map((act) => (
            <Link
              key={act.to}
              to={act.to}
              className="flex items-center justify-between px-3.5 py-2.5 rounded-[8px] border border-[#E8E7DE] dark:border-[#2A322B] hover:bg-[#F7F6F0] dark:hover:bg-[#1E241F] text-xs font-medium text-[#202720] dark:text-[#F0EFE7] transition"
            >
              <span className="flex items-center gap-2.5">
                <act.icon className="w-4 h-4 text-[#174D32] dark:text-[#A8B9A4]" />
                {act.label}
              </span>
              <ArrowRight className="w-3.5 h-3.5 text-[#777F76]" />
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
};
