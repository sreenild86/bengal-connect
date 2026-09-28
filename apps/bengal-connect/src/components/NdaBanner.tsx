import { useEffect, useState } from 'react';
import { useAuth } from '@project/components/lib/legacyAuth';
import { getMyNda, signNda } from 'zitejs/api';
import type { GetMyNdaOutputType } from 'zitejs/api';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@project/components/ui/dialog';
import { Button } from '@project/components/ui/button';
import { Checkbox } from '@project/components/ui/checkbox';
import { toast } from 'sonner';
import { FileText, CheckCircle2, Clock, ShieldCheck, Loader2 } from 'lucide-react';
import { getCached, setCache } from '@/lib/sessionCache';

const NDA_CACHE_KEY = 'bbb_myNda';

export default function NdaBanner() {
  const { user, isLoading } = useAuth();
  const [nda, setNda] = useState<GetMyNdaOutputType | null>(null);
  const [showDialog, setShowDialog] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [signing, setSigning] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (isLoading || !user) return;

    // Check sessionStorage cache first
    const cached = getCached<GetMyNdaOutputType>(NDA_CACHE_KEY);
    if (cached) { setNda(cached); return; }

    const t = setTimeout(() => {
      getMyNda({}).then(data => {
        setNda(data);
        setCache(NDA_CACHE_KEY, data);
      }).catch(() => {});
    }, 1000);
    return () => clearTimeout(t);
  }, [user, isLoading]);

  if (!nda?.agreement || dismissed) return null;

  const { agreement, ndaContent } = nda;

  // Only show banner for Pending status
  if (agreement.status !== 'Pending') {
    // Show a subtle badge for Signed (awaiting approval)
    if (agreement.status === 'Signed') {
      return (
        <div className="bg-blue-50 border-b border-blue-200 px-4 py-2.5">
          <div className="container mx-auto max-w-5xl flex items-center gap-3">
            <Clock size={16} className="text-blue-600 shrink-0" />
            <p className="text-sm text-blue-800 flex-1">
              <span className="font-semibold">NDA signed ✓</span> — Awaiting Super Admin approval for data access.
            </p>
            <button onClick={() => setDismissed(true)} className="text-blue-600 hover:text-blue-800 text-xs shrink-0">Dismiss</button>
          </div>
        </div>
      );
    }
    if (agreement.status === 'Approved') {
      return (
        <div className="bg-emerald-50 border-b border-emerald-200 px-4 py-2.5">
          <div className="container mx-auto max-w-5xl flex items-center gap-3">
            <ShieldCheck size={16} className="text-emerald-600 shrink-0" />
            <p className="text-sm text-emerald-800 flex-1">
              <span className="font-semibold">NDA approved ✓</span> — You now have Public Data Access (PDA).
            </p>
            <button onClick={() => setDismissed(true)} className="text-emerald-600 hover:text-emerald-800 text-xs shrink-0">Dismiss</button>
          </div>
        </div>
      );
    }
    return null;
  }

  const handleSign = async () => {
    setSigning(true);
    try {
      await signNda({ agreementId: agreement.id });
      toast.success('NDA signed successfully! Awaiting Super Admin approval.');
      setShowDialog(false);
      // Clear cache and refresh NDA status
      sessionStorage.removeItem(NDA_CACHE_KEY);
      const updated = await getMyNda({});
      setNda(updated);
    } catch (e: any) { toast.error(e?.message ?? 'Failed to sign NDA'); }
    finally { setSigning(false); }
  };

  return (
    <>
      <div className="bg-amber-50 border-b border-amber-200 px-4 py-2.5">
        <div className="container mx-auto max-w-5xl flex items-center gap-3">
          <FileText size={16} className="text-amber-600 shrink-0" />
          <p className="text-sm text-amber-800 flex-1">
            <span className="font-semibold">Action Required:</span> You have a pending Non-Disclosure Agreement to review and sign.
          </p>
          <Button size="sm" onClick={() => setShowDialog(true)} className="shrink-0 text-xs h-7 gap-1">
            <FileText size={12} /> Review & Sign NDA
          </Button>
        </div>
      </div>

      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent className="max-w-2xl max-h-[85vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg">
              <FileText size={20} className="text-primary" /> Non-Disclosure Agreement
            </DialogTitle>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto pr-2">
            {/* NDA Content */}
            <div className="bg-muted/30 rounded-xl border border-border p-5 mb-4 whitespace-pre-wrap text-sm leading-relaxed text-foreground font-mono">
              {ndaContent || 'NDA content not available.'}
            </div>

            {/* Agreement Checkbox */}
            <div className="rounded-xl border border-primary/20 bg-primary/5 p-4">
              <label className="flex items-start gap-3 cursor-pointer">
                <Checkbox
                  checked={agreed}
                  onCheckedChange={v => setAgreed(!!v)}
                  className="mt-0.5"
                />
                <div>
                  <p className="text-sm font-medium text-foreground">
                    I have read, understood, and agree to the terms of this Non-Disclosure Agreement.
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    By checking this box and signing, I acknowledge that violation of this agreement may result in removal of my data access privileges.
                  </p>
                </div>
              </label>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-4 border-t border-border mt-4">
            <Button variant="outline" onClick={() => setShowDialog(false)}>
              Review Later
            </Button>
            <Button onClick={handleSign} disabled={!agreed || signing} className="gap-1.5">
              {signing ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
              {signing ? 'Signing…' : 'Sign NDA'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
