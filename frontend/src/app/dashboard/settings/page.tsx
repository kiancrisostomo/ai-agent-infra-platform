"use client";

import * as React from "react";
import { Settings, Shield, Key, Plus, Trash2, Check, Copy, Eye, ShieldAlert } from "lucide-react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useAuthStore } from "@/lib/stores/auth";
import { listApiKeys, createApiKey, revokeApiKey } from "@/lib/api/auth";
import { Modal } from "@/components/ui/modal";
import { Spinner } from "@/components/ui/spinner";
import { formatRelativeTime } from "@/lib/utils";

export default function SettingsPage() {
  const { user } = useAuthStore();
  const [keys, setKeys] = React.useState<any[]>([]);
  const [loading, setLoading] = React.useState(true);

  // Key creation state
  const [newKeyName, setNewKeyName] = React.useState("");
  const [createdKey, setCreatedKey] = React.useState<string | null>(null);
  const [showKeyModal, setShowKeyModal] = React.useState(false);
  const [creating, setCreating] = React.useState(false);
  const [copied, setCopied] = React.useState(false);

  const loadKeys = async () => {
    try {
      setLoading(true);
      const res = await listApiKeys();
      setKeys(res);
    } catch {} finally {
      setLoading(false);
    }
  };

  React.useEffect(() => {
    loadKeys();
  }, []);

  const handleCreateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKeyName.trim()) return;

    try {
      setCreating(true);
      const res: any = await createApiKey(newKeyName);
      setCreatedKey(res.plain_key);
      setShowKeyModal(true);
      setNewKeyName("");
      loadKeys(); // reload keys list
    } catch {
      alert("Failed to generate API Key.");
    } finally {
      setCreating(false);
    }
  };

  const handleRevokeKey = async (id: string) => {
    if (!confirm("Are you sure you want to revoke this API key? This action is irreversible.")) return;
    try {
      await revokeApiKey(id);
      setKeys((prev) => prev.filter((k) => k.id !== id));
    } catch {
      alert("Failed to revoke key.");
    }
  };

  const handleCopyCreatedKey = async () => {
    if (!createdKey) return;
    try {
      await navigator.clipboard.writeText(createdKey);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  return (
    <div className="space-y-6">
      {/* Header Info */}
      <div>
        <h2 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
          <Settings className="h-6 w-6 text-violet-400" />
          Developer Settings
        </h2>
        <p className="text-xs text-slate-400">Manage developer profiles, secure credentials, and programmatic API access keys.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Profile Card */}
        <Card className="border-white/5 bg-white/5 p-6 h-fit space-y-4">
          <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
            <Shield className="h-4 w-4 text-violet-400" />
            Developer Profile
          </h3>
          <Input label="Full Name" value={user?.full_name || ""} disabled />
          <Input label="Email Address" value={user?.email || ""} disabled />
        </Card>

        {/* API Credentials Card */}
        <div className="md:col-span-2 space-y-6">
          <Card className="border-white/5 bg-white/5 p-6 space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div>
                <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                  <Key className="h-4 w-4 text-violet-400" />
                  API Credentials
                </h3>
                <p className="text-xs text-slate-500 mt-1">Authenticate custom orchestration clients or background SDK integrations.</p>
              </div>

              {/* Generate form */}
              <form onSubmit={handleCreateKey} className="flex gap-2 w-full sm:w-auto">
                <Input
                  placeholder="Key name (e.g. Prod, Dev)"
                  value={newKeyName}
                  onChange={(e) => setNewKeyName(e.target.value)}
                  required
                  className="h-8.5 text-xs"
                />
                <Button type="submit" size="sm" isLoading={creating} className="h-8.5 shrink-0" leftIcon={<Plus className="h-3.5 w-3.5" />}>
                  Generate
                </Button>
              </form>
            </div>

            {/* Keys Database Table */}
            {loading ? (
              <div className="flex items-center justify-center py-6">
                <Spinner size="sm" />
              </div>
            ) : keys.length === 0 ? (
              <div className="text-center py-8 border border-dashed border-white/10 rounded-lg p-6 bg-white/5">
                <p className="text-xs text-slate-500">No developer API keys active. Generate one above.</p>
              </div>
            ) : (
              <div className="overflow-x-auto border border-white/5 rounded-lg">
                <table className="w-full text-left text-xs md:text-sm text-slate-300">
                  <thead className="bg-white/5 text-slate-400 font-bold uppercase tracking-wider text-[10px] border-b border-white/5">
                    <tr>
                      <th className="p-3">Name</th>
                      <th className="p-3">Expires At</th>
                      <th className="p-3">Created</th>
                      <th className="p-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {keys.map((k) => (
                      <tr key={k.id} className="hover:bg-white/5 transition-colors">
                        <td className="p-3 font-semibold text-white">{k.name}</td>
                        <td className="p-3 text-slate-400">{k.expires_at ? new Date(k.expires_at).toLocaleDateString() : "Never"}</td>
                        <td className="p-3 text-slate-400">{formatRelativeTime(k.created_at)}</td>
                        <td className="p-3 text-right">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleRevokeKey(k.id)}
                            className="h-7 w-7 text-slate-500 hover:text-red-400 hover:bg-red-500/10"
                            title="Revoke Access"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      </div>

      {/* API Key generated Modal */}
      <Modal
        isOpen={showKeyModal}
        onClose={() => setShowKeyModal(false)}
        title="API Key Generated Successfully"
        footer={
          <Button onClick={() => setShowKeyModal(false)}>
            Close and Dismiss
          </Button>
        }
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-lg border border-yellow-500/20 bg-yellow-500/10 p-3 text-xs text-yellow-400 leading-normal">
            <ShieldAlert className="h-5 w-5 shrink-0 mt-0.5" />
            <p>
              <strong>WARNING:</strong> Copy this key immediately. For security, we cannot show this token again after you close this modal.
            </p>
          </div>

          <div className="flex gap-2">
            <div className="flex-1 bg-[#08080C] p-3 rounded-lg font-mono text-xs md:text-sm text-cyan-400 border border-white/10 break-all select-all">
              {createdKey}
            </div>
            <Button size="icon" onClick={handleCopyCreatedKey} className="shrink-0 h-11 w-11">
              {copied ? <Check className="h-5 w-5 text-emerald-400" /> : <Copy className="h-5 w-5" />}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
