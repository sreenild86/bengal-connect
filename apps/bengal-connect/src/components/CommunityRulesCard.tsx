import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@project/components/ui/card';

/** Reusable community rules display — used on RegisterPage (with checkbox) and ProfilePage (read-only) */
export function CommunityRulesDisplay({ rules }: { rules: string[] }) {
  return (
    <Card className="border-primary/20 overflow-hidden shadow-sm">
      <CardHeader className="bg-primary/5 border-b border-primary/20 pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <span className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-base">📋</span>
          BBB Community Rules & Guidelines
        </CardTitle>
        <CardDescription>Keep our community safe, respectful & welcoming for everyone</CardDescription>
      </CardHeader>
      <CardContent className="pt-4">
        <div className="space-y-2.5">
          {rules.map((rule, i) => (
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
  );
}

/** Registration version — scrollable list + acceptance checkbox */
export function CommunityRulesAgreement({
  rules, accepted, onToggle,
}: {
  rules: string[]; accepted: boolean; onToggle: () => void;
}) {
  return (
    <Card className="border-primary/30 overflow-hidden">
      <CardHeader className="pb-3 bg-primary/5 border-b border-primary/20">
        <CardTitle className="text-base flex items-center gap-2">
          <span className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-base">📋</span>
          BBB Community Rules & Guidelines
        </CardTitle>
        <CardDescription>Please read and accept our community rules before registering.</CardDescription>
      </CardHeader>
      <CardContent className="pt-4 space-y-4">
        <div className="rounded-lg border border-border bg-background max-h-52 overflow-y-auto px-4 py-3 space-y-2.5 scrollbar-thin">
          {rules.map((rule, i) => (
            <div key={i} className="flex items-start gap-2.5">
              <span className="w-5 h-5 rounded-full bg-primary/10 text-primary text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">{i + 1}</span>
              <p className="text-xs text-foreground/80 leading-relaxed">{rule}</p>
            </div>
          ))}
        </div>
        <label className="flex items-start gap-3 cursor-pointer group p-3 rounded-lg border border-border hover:bg-muted/30 transition-colors">
          <div
            onClick={onToggle}
            className={`w-5 h-5 rounded border-2 flex items-center justify-center shrink-0 mt-0.5 transition-colors cursor-pointer
              ${accepted ? 'border-primary bg-primary' : 'border-muted-foreground/40 group-hover:border-primary'}`}
          >
            {accepted && (
              <svg className="w-3 h-3 text-primary-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
              </svg>
            )}
          </div>
          <span className="text-sm leading-snug">
            I have read and agree to the <strong>BBB Community Rules & Guidelines</strong>
            <span className="text-destructive ml-1">*</span>
          </span>
        </label>
      </CardContent>
    </Card>
  );
}
