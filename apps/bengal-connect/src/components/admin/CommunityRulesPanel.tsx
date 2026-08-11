import { useState, useEffect, useCallback } from 'react';
import { getCommunityRules, saveCommunityRules } from 'zitejs/api';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@project/components/ui/card';
import { Button } from '@project/components/ui/button';
import { Textarea } from '@project/components/ui/textarea';
import { Skeleton } from '@project/components/ui/skeleton';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@project/components/ui/alert-dialog';
import { Plus, Trash2, GripVertical, Save, RotateCcw, Eye, Edit3, ArrowUp, ArrowDown } from 'lucide-react';
import { toast } from 'sonner';
import { format } from 'date-fns';

export default function CommunityRulesPanel() {
  const [rules, setRules] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<string | undefined>();
  const [originalRules, setOriginalRules] = useState<string[]>([]);
  const [deleteIdx, setDeleteIdx] = useState<number | null>(null);
  const [mode, setMode] = useState<'edit' | 'preview'>('edit');

  const fetchRules = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getCommunityRules({});
      setRules(res.rules);
      setOriginalRules(res.rules);
      setUpdatedAt(res.updatedAt);
    } catch {
      toast.error('Failed to load community rules');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchRules(); }, [fetchRules]);

  const hasChanges = JSON.stringify(rules) !== JSON.stringify(originalRules);

  const handleSave = async () => {
    const filtered = rules.filter(r => r.trim());
    if (!filtered.length) { toast.error('At least one rule is required'); return; }
    setSaving(true);
    try {
      const res = await saveCommunityRules({ rules: filtered });
      setRules(filtered);
      setOriginalRules(filtered);
      setUpdatedAt(res.updatedAt);
      toast.success('Community rules saved successfully!');
    } catch (e: any) {
      toast.error(e?.message ?? 'Failed to save rules');
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    setRules([...originalRules]);
  };

  const addRule = () => {
    setRules(prev => [...prev, '']);
    // Scroll to bottom after render
    setTimeout(() => {
      document.getElementById(`rule-${rules.length}`)?.focus();
    }, 100);
  };

  const updateRule = (idx: number, value: string) => {
    setRules(prev => prev.map((r, i) => i === idx ? value : r));
  };

  const removeRule = (idx: number) => {
    setRules(prev => prev.filter((_, i) => i !== idx));
    setDeleteIdx(null);
  };

  const moveRule = (idx: number, dir: -1 | 1) => {
    const newIdx = idx + dir;
    if (newIdx < 0 || newIdx >= rules.length) return;
    setRules(prev => {
      const copy = [...prev];
      [copy[idx], copy[newIdx]] = [copy[newIdx], copy[idx]];
      return copy;
    });
  };

  if (loading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-40 rounded-xl" />
        <Skeleton className="h-40 rounded-xl" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold flex items-center gap-2">📋 Community Rules & Guidelines</h2>
          <p className="text-sm text-muted-foreground">
            Edit the rules displayed on Registration, Profile, and the public Guidelines page.
            {updatedAt && (
              <span className="ml-2 text-xs">
                Last updated: {(() => { try { return format(new Date(updatedAt), 'MMM d, yyyy h:mm a'); } catch { return '—'; } })()}
              </span>
            )}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            size="sm" variant="outline"
            onClick={() => setMode(mode === 'edit' ? 'preview' : 'edit')}
            className="gap-1.5 text-xs h-8"
          >
            {mode === 'edit' ? <><Eye size={12} /> Preview</> : <><Edit3 size={12} /> Edit</>}
          </Button>
          {hasChanges && (
            <Button size="sm" variant="outline" onClick={handleReset} className="gap-1.5 text-xs h-8">
              <RotateCcw size={12} /> Reset
            </Button>
          )}
          <Button size="sm" onClick={handleSave} disabled={saving || !hasChanges} className="gap-1.5 text-xs h-8">
            <Save size={12} /> {saving ? 'Saving…' : 'Save Rules'}
          </Button>
        </div>
      </div>

      {/* Preview mode */}
      {mode === 'preview' ? (
        <Card className="border-primary/30 overflow-hidden">
          <CardHeader className="pb-3 bg-primary/5 border-b border-primary/20">
            <CardTitle className="text-base flex items-center gap-2">
              <span className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-base">📋</span>
              BBB Community Rules & Guidelines
            </CardTitle>
            <CardDescription>Preview — this is how the rules will appear to users.</CardDescription>
          </CardHeader>
          <CardContent className="pt-4">
            <div className="space-y-2.5">
              {rules.filter(r => r.trim()).map((rule, i) => (
                <div key={i} className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-primary/10 text-primary text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                    {i + 1}
                  </span>
                  <p className="text-sm text-foreground/80 leading-relaxed">{rule}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      ) : (
        /* Edit mode */
        <div className="space-y-2">
          {rules.map((rule, idx) => (
            <div key={idx} className="flex items-start gap-2 group">
              {/* Number */}
              <div className="w-7 h-7 rounded-full bg-primary/10 text-primary text-xs font-bold flex items-center justify-center shrink-0 mt-1.5">
                {idx + 1}
              </div>

              {/* Text area */}
              <Textarea
                id={`rule-${idx}`}
                value={rule}
                onChange={e => updateRule(idx, e.target.value)}
                rows={2}
                className="flex-1 text-sm resize-none min-h-[52px]"
                placeholder="Enter rule text…"
              />

              {/* Controls */}
              <div className="flex flex-col gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                <Button
                  size="icon" variant="ghost"
                  className="h-6 w-6" onClick={() => moveRule(idx, -1)}
                  disabled={idx === 0}
                >
                  <ArrowUp size={12} />
                </Button>
                <Button
                  size="icon" variant="ghost"
                  className="h-6 w-6" onClick={() => moveRule(idx, 1)}
                  disabled={idx === rules.length - 1}
                >
                  <ArrowDown size={12} />
                </Button>
                <Button
                  size="icon" variant="ghost"
                  className="h-6 w-6 text-destructive hover:text-destructive"
                  onClick={() => setDeleteIdx(idx)}
                >
                  <Trash2 size={12} />
                </Button>
              </div>
            </div>
          ))}

          {/* Add rule */}
          <Button variant="outline" onClick={addRule} className="w-full gap-1.5 text-sm border-dashed mt-2">
            <Plus size={14} /> Add Rule
          </Button>
        </div>
      )}

      {/* Unsaved changes indicator */}
      {hasChanges && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 flex items-center gap-2 text-sm text-amber-800">
          <span>⚠️</span>
          <span>You have unsaved changes. Click <strong>Save Rules</strong> to apply them across all pages.</span>
        </div>
      )}

      {/* Delete confirmation */}
      <AlertDialog open={deleteIdx !== null} onOpenChange={open => { if (!open) setDeleteIdx(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-destructive">
              <Trash2 size={16} /> Delete Rule #{(deleteIdx ?? 0) + 1}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              {deleteIdx !== null && rules[deleteIdx] && (
                <span className="block mt-2 text-sm italic border-l-2 border-border pl-3">
                  "{rules[deleteIdx].slice(0, 120)}{rules[deleteIdx].length > 120 ? '…' : ''}"
                </span>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteIdx !== null && removeRule(deleteIdx)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete Rule
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
