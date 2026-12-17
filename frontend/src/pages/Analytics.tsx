import React, { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  AreaChart,
  Area,
  CartesianGrid,
} from 'recharts';
import { BarChart3, FileCheck2, FileText, BellRing, FileEdit } from 'lucide-react';
import { api } from '../api';
import { AnalyticsData } from '../types';
import { PageHeader, LoadingState, ErrorState, EmptyState, StatCard } from '../components/ui';

export const Analytics: React.FC = () => {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAnalytics = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getAnalytics();
      setData(res);
    } catch (err: any) {
      setError(err.message || 'Failed to load analytics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAnalytics();
  }, []);

  if (loading) return <LoadingState rows={4} />;
  if (error || !data) return <ErrorState message={error || 'No analytics data'} onRetry={loadAnalytics} />;

  const pieData = [
    { name: 'Low Risk', value: data.risk_distribution.LOW, color: '#438A63' },
    { name: 'Medium Risk', value: data.risk_distribution.MEDIUM, color: '#C58B35' },
    { name: 'High Risk', value: data.risk_distribution.HIGH, color: '#BD5148' },
    { name: 'Insufficient', value: data.risk_distribution.INSUFFICIENT_EVIDENCE, color: '#8A8E88' },
  ].filter((d) => d.value > 0);

  const hasData = data.summary.total_applications > 0 || data.summary.total_evidence > 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Privacy insights"
        description="Understand patterns across your consent and evidence history."
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Consents" value={data.summary.total_applications} icon={FileCheck2} tone="blue" />
        <StatCard label="Evidence Items" value={data.summary.total_evidence} icon={FileText} tone="default" />
        <StatCard label="Alerts" value={data.summary.total_alerts} icon={BellRing} tone="amber" />
        <StatCard label="Drafts" value={data.summary.total_drafts} icon={FileEdit} tone="green" />
      </div>

      {!hasData ? (
        <EmptyState
          icon={BarChart3}
          title="No insights available yet"
          description="Submit consent baselines and evidence to populate your risk distribution and trend charts."
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Risk Distribution */}
          <div className="bg-white dark:bg-[#181D19] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[10px] p-6">
            <h2 className="text-sm font-medium mb-4">Risk Distribution</h2>
            {pieData.length === 0 ? (
              <p className="text-xs text-[#777F76] py-16 text-center">No analyses yet.</p>
            ) : (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={55}
                      outerRadius={85}
                      paddingAngle={3}
                    >
                      {pieData.map((entry, idx) => (
                        <Cell key={idx} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* Top Triggering Signals */}
          <div className="bg-white dark:bg-[#181D19] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[10px] p-6">
            <h2 className="text-sm font-medium mb-4">Detected Purpose Signals</h2>
            {data.top_signals.length === 0 ? (
              <p className="text-xs text-[#777F76] py-16 text-center">No secondary purpose signals detected yet.</p>
            ) : (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.top_signals} layout="vertical" margin={{ left: 20, right: 16 }}>
                    <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#777F76' }} />
                    <YAxis type="category" dataKey="signal" width={130} tick={{ fontSize: 11, fill: '#777F76' }} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#174D32" radius={[0, 6, 6, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* Alerts Trend */}
          <div className="lg:col-span-2 bg-white dark:bg-[#181D19] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[10px] p-6">
            <h2 className="text-sm font-medium mb-4">Alert Activity Over Time</h2>
            {data.alerts_over_time.length === 0 ? (
              <p className="text-xs text-[#777F76] py-12 text-center">No alerts over time recorded yet.</p>
            ) : (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.alerts_over_time} margin={{ top: 10, right: 16, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E8E7DE" />
                    <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#777F76' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#777F76' }} />
                    <Tooltip />
                    <Area type="monotone" dataKey="high" stroke="#BD5148" fill="#BD5148" fillOpacity={0.14} name="High Risk" />
                    <Area type="monotone" dataKey="medium" stroke="#C58B35" fill="#C58B35" fillOpacity={0.14} name="Medium Risk" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
