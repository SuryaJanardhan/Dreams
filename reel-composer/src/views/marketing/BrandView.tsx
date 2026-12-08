import React, { useEffect, useState } from 'react';
import { marketingApi, BrandData } from '../../services/marketingApi';
import {
  Sparkles,
  Save,
  Palette,
  Shield,
  Layers,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Sliders,
} from 'lucide-react';

export const BrandView: React.FC = () => {
  const [brand, setBrand] = useState<BrandData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchBrand = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await marketingApi.getBrand();
      setBrand(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBrand();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!brand) return;
    try {
      setSaving(true);
      setError(null);
      const updated = await marketingApi.updateBrand(brand);
      setBrand(updated);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err) {
      setError(`Failed to save brand: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setSaving(false);
    }
  };

  if (loading && !brand) {
    return (
      <div className="flex-1 flex items-center justify-center p-8 text-zinc-400 gap-3">
        <RefreshCw size={20} className="animate-spin text-indigo-400" />
        <span className="text-sm">Loading brand identity guidelines...</span>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto p-6 space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 p-5 rounded-xl bg-gradient-to-r from-zinc-900 via-zinc-900 to-indigo-950/40 border border-zinc-800">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-white tracking-tight">Brand Identity</h1>
            <span className="text-[10px] px-2 py-0.5 rounded bg-zinc-800 text-zinc-400 font-mono">
              Core Guidelines & Governance
            </span>
          </div>
          <p className="text-xs text-zinc-400 mt-1 max-w-xl">
            Configure positioning, target audience personas, approved pillars, forbidden topics, visual aesthetics, and agent autonomy levels.
          </p>
        </div>

        <button
          onClick={handleSave}
          disabled={saving}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-md shadow-indigo-600/20 transition-all disabled:opacity-50"
        >
          <Save size={14} className={saving ? 'animate-spin' : ''} />
          <span>{saving ? 'Saving Profile...' : 'Save Brand Profile'}</span>
        </button>
      </div>

      {saveSuccess && (
        <div className="p-3.5 rounded-lg bg-emerald-950/40 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
          <CheckCircle2 size={15} className="text-emerald-400" />
          <span>Brand guidelines and autonomy settings persisted successfully.</span>
        </div>
      )}

      {error && (
        <div className="p-3.5 rounded-lg bg-red-950/40 border border-red-500/30 text-red-300 text-xs flex items-center gap-2">
          <AlertCircle size={15} className="text-red-400" />
          <span>{error}</span>
        </div>
      )}

      {brand && (
        <form onSubmit={handleSave} className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
          {/* Brand Core Positioning */}
          <div className="p-5 rounded-xl bg-zinc-900/80 border border-zinc-800 space-y-4">
            <h2 className="text-sm font-semibold text-white">Brand Core & Positioning</h2>

            <div>
              <label className="block text-zinc-400 font-medium mb-1">Brand Name</label>
              <input
                type="text"
                value={brand.name}
                onChange={(e) => setBrand({ ...brand, name: e.target.value })}
                className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-zinc-400 font-medium mb-1">Tagline</label>
              <input
                type="text"
                value={brand.tagline}
                onChange={(e) => setBrand({ ...brand, tagline: e.target.value })}
                className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-zinc-400 font-medium mb-1">Description & Mission</label>
              <textarea
                value={brand.description}
                onChange={(e) => setBrand({ ...brand, description: e.target.value })}
                rows={3}
                className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-zinc-400 font-medium mb-1">Target Audience Persona</label>
              <textarea
                value={brand.targetAudience}
                onChange={(e) => setBrand({ ...brand, targetAudience: e.target.value })}
                rows={2}
                className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          {/* Autonomy & Content Guardrails */}
          <div className="p-5 rounded-xl bg-zinc-900/80 border border-zinc-800 space-y-4">
            <h2 className="text-sm font-semibold text-white">Autonomy & Editorial Guardrails</h2>

            <div>
              <label className="block text-zinc-400 font-medium mb-1">Agent Autonomy Level</label>
              <select
                value={brand.automationLevel}
                onChange={(e) => setBrand({ ...brand, automationLevel: e.target.value as 'manual' | 'assisted' | 'autonomous' })}
                className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-indigo-500"
              >
                <option value="manual">Manual (Operator approves every idea and script)</option>
                <option value="assisted">Assisted (Auto-ideate and script, operator approves publication)</option>
                <option value="autonomous">Autonomous (End-to-end auto-scheduling with QA gate)</option>
              </select>
            </div>

            <div>
              <label className="block text-zinc-400 font-medium mb-1">Preferred Reel Length</label>
              <select
                value={brand.preferredContentLength}
                onChange={(e) => setBrand({ ...brand, preferredContentLength: e.target.value as '15s' | '30s' | '60s' | 'mixed' })}
                className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-indigo-500"
              >
                <option value="15s">15 Seconds (Rapid hook & single insight)</option>
                <option value="30s">30 Seconds (Balanced short-form breakdown)</option>
                <option value="60s">60 Seconds (Comprehensive educational breakdown)</option>
                <option value="mixed">Mixed (Adaptive to topic complexity)</option>
              </select>
            </div>

            <div>
              <label className="block text-zinc-400 font-medium mb-1">
                Content Pillars (Comma-separated)
              </label>
              <input
                type="text"
                value={brand.contentPillars.join(', ')}
                onChange={(e) =>
                  setBrand({
                    ...brand,
                    contentPillars: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                  })
                }
                className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-zinc-400 font-medium mb-1">
                Topics To Avoid (Strict Guardrail)
              </label>
              <input
                type="text"
                value={brand.topicsToAvoid.join(', ')}
                onChange={(e) =>
                  setBrand({
                    ...brand,
                    topicsToAvoid: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                  })
                }
                className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>
        </form>
      )}
    </div>
  );
};
