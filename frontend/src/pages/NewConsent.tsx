import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, AlertCircle } from 'lucide-react';
import { api } from '../api';
import { useToast } from '../context/ToastContext';
import { PageHeader, FormInput, FormSelect } from '../components/ui';

const DATA_CATEGORIES = [
  { id: 'email', label: 'Email address' },
  { id: 'phone', label: 'Phone number' },
  { id: 'full_name', label: 'Full name' },
  { id: 'address', label: 'Physical address' },
  { id: 'location', label: 'Location' },
  { id: 'academic_records', label: 'Academic records' },
  { id: 'resume', label: 'Resume / CV' },
  { id: 'financial', label: 'Financial information' },
  { id: 'government_id', label: 'Government ID' },
  { id: 'other', label: 'Other personal info' },
];

export const NewConsent: React.FC = () => {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [organisation, setOrganisation] = useState('');
  const [serviceName, setServiceName] = useState('');
  const [originalPurpose, setOriginalPurpose] = useState('');
  const [originalConsentText, setOriginalConsentText] = useState('');
  const [dataCategories, setDataCategories] = useState<string[]>(['email']);
  const [sourceType, setSourceType] = useState<'official_text' | 'user_summary'>('official_text');
  const [consentDate, setConsentDate] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleCategory = (id: string) => {
    setDataCategories((prev) =>
      prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!organisation.trim() || !serviceName.trim() || !originalPurpose.trim()) {
      setError('Organization, service name, and original purpose are required.');
      return;
    }

    setLoading(true);
    try {
      const created = await api.createConsent({
        organisation: organisation.trim(),
        service_name: serviceName.trim(),
        original_purpose: originalPurpose.trim(),
        original_consent_text: originalConsentText.trim() || undefined,
        data_categories: dataCategories,
        source_type: sourceType,
        consent_date: consentDate || null,
      });
      showToast('Baseline consent record created.', 'success');
      navigate(`/consents/${created.id}`);
    } catch (err: any) {
      setError(err.message || 'Failed to create consent record.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <Link
        to="/consents"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#777F76] hover:text-[#202720] dark:hover:text-white transition"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Back to Your consents
      </Link>

      <PageHeader
        title="New consent baseline"
        description="Record the original purpose and personal data categories you agreed to."
      />

      <form
        onSubmit={handleSubmit}
        className="bg-white dark:bg-[#181D19] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[10px] p-6 space-y-5"
      >
        {error && (
          <div className="p-3 rounded-[8px] bg-[#BD5148]/10 border border-[#BD5148]/25 text-[#BD5148] text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormInput
            label="Organization Name"
            value={organisation}
            onChange={(e) => setOrganisation(e.target.value)}
            placeholder="e.g. Horizon University"
            required
          />
          <FormInput
            label="Service Name"
            value={serviceName}
            onChange={(e) => setServiceName(e.target.value)}
            placeholder="e.g. Scholarship Portal"
            required
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormSelect
            label="Source Type"
            value={sourceType}
            onChange={(e) => setSourceType(e.target.value as any)}
            options={[
              { value: 'official_text', label: 'Official Privacy Notice / Terms' },
              { value: 'user_summary', label: 'User Summary of Consent' },
            ]}
          />
          <FormInput
            label="Consent Date"
            type="date"
            value={consentDate}
            onChange={(e) => setConsentDate(e.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-[#202720] dark:text-[#F0EFE7]">
            Original Purpose
          </label>
          <textarea
            rows={3}
            required
            value={originalPurpose}
            onChange={(e) => setOriginalPurpose(e.target.value)}
            placeholder="e.g. Evaluate my scholarship application and notify me of selection status."
            className="w-full bg-white dark:bg-[#121613] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[8px] px-3.5 py-2 text-sm focus:outline-none focus:border-[#174D32]"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-[#202720] dark:text-[#F0EFE7]">
            Original Consent Text <span className="text-[#777F76] font-normal">(optional full snippet)</span>
          </label>
          <textarea
            rows={3}
            value={originalConsentText}
            onChange={(e) => setOriginalConsentText(e.target.value)}
            placeholder="Paste the exact consent paragraph if available..."
            className="w-full bg-white dark:bg-[#121613] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[8px] px-3.5 py-2 text-sm focus:outline-none focus:border-[#174D32]"
          />
        </div>

        <div className="space-y-2">
          <span className="block text-xs font-medium text-[#202720] dark:text-[#F0EFE7]">
            Personal Data Categories
          </span>
          <div className="flex flex-wrap gap-2">
            {DATA_CATEGORIES.map((cat) => {
              const selected = dataCategories.includes(cat.id);
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => toggleCategory(cat.id)}
                  className={`px-3 py-1.5 rounded-[8px] text-xs font-medium border transition ${
                    selected
                      ? 'bg-[#EDE8D9] dark:bg-[#174D32]/40 border-[#174D32] text-[#174D32] dark:text-[#A8B9A4]'
                      : 'bg-white dark:bg-[#181D19] border-[#E8E7DE] dark:border-[#2A322B] text-[#777F76] hover:bg-[#F7F6F0]'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="pt-3 border-t border-[#E8E7DE] dark:border-[#2A322B] flex items-center justify-end gap-3">
          <Link
            to="/consents"
            className="px-4 py-2 rounded-[8px] border border-[#E8E7DE] dark:border-[#2A322B] text-xs font-medium text-[#202720] dark:text-[#F0EFE7] hover:bg-[#F7F6F0]"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={loading}
            className="px-5 py-2 rounded-[8px] bg-[#174D32] hover:bg-[#286343] disabled:opacity-50 text-white text-xs font-medium transition"
          >
            {loading ? 'Saving...' : 'Save Consent Baseline'}
          </button>
        </div>
      </form>
    </div>
  );
};
