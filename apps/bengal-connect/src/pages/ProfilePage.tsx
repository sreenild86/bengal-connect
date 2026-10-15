import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@project/components/lib/legacyAuth';
import {
  getMyProfile, saveMyProfile, getFormFields, getApprovedMemberNames,
  getCommunityRules,
} from 'zitejs/api';
import type { GetMyProfileOutputType, GetFormFieldsOutputType, GetApprovedMemberNamesOutputType } from 'zitejs/api';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Label } from '@project/components/ui/label';
import { Textarea } from '@project/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@project/components/ui/card';
import { Badge } from '@project/components/ui/badge';
import { Skeleton } from '@project/components/ui/skeleton';
import { CheckCircle2, AlertCircle, User, Camera, EyeOff } from 'lucide-react';
import { RoleTag, AdminTag } from '@/components/RoleTag';
import { toast } from 'sonner';
import { uploadFile } from 'zitejs/upload';
import { Switch } from '@project/components/ui/switch';

type Profile = GetMyProfileOutputType;
type FormField = GetFormFieldsOutputType['fields'][0];
type ApprovedMember = GetApprovedMemberNamesOutputType['members'][0];

// ── Shared section definitions (mirrors RegisterPage exactly) ─────────────────
const PERSONAL_KEYS  = ['fullName', 'email', 'phone', 'dateOfBirth'];
const ABOUT_KEYS     = ['aboutMe', 'profession', 'interests'];
// Wider set for the About You section — includes conditional custom fields alongside core about fields
const ABOUT_SECTION_KEYS = ['aboutMe', 'profession', 'typeYourProfession', 'interests'];
const LOCATION_KEYS  = ['hometown', 'neighborhoodInBengaluru'];
// Wider set for the Location section — includes conditional custom fields that live alongside core location fields
const LOCATION_SECTION_KEYS = ['areYouBengali', 'hometown', 'currentlyStayingInBengaluru', 'neighborhoodInBengaluru'];
const ALL_KNOWN_KEYS = [...PERSONAL_KEYS, ...ABOUT_KEYS, ...LOCATION_KEYS, 'gender', 'genderChangeUsed'];
const GENDER_OPTIONS = ['Male', 'Female', 'Non-binary / Third gender', 'Prefer not to say'] as const;

// Fields locked after registration
const LOCKED_KEYS = ['fullName', 'email', 'phone', 'dateOfBirth', 'hometown'];

// eslint-disable-next-line @typescript-eslint/no-unused-vars
const _DEAD_COMMUNITY_RULES = [
  "Go through the guidelines that are mentioned in the main groups and any other sub-groups before joining.",
  "Admin decisions are final and made for the well-being of the group.",
  "Please raise any complaints/suggestions/feedabck in respective complaint submission link and inform Admin instead of making any conflicts with anyone in the community",
  "Respect everyone — no bullying, hate speech, or personal attacks.",
  "No spam, random links, or self-promotion without Admin permission.",
  "Personal DMs are NOT allowed WITHOUT MUTUAL CONSENT IN THE GROUP. If someone keeps messaging you after you’ve said no, please inform the Admin with proof. The Admin will hear both sides fairly (gender equality applies) and take necessary action, including removal if required.",
  "No topic of discussion on ALCOHOL, no stickers or Emoji related to alcohol in main groups and sub-groups where all rules are mentioned.",
  "No topic of discussion on any political party AND DO NOT SHARE ANY STICKERS OR PICS RELATED WITH ANY POLITICAL LEADER.",
  "No business promotions or advertisements without Admin approval.",
  "Keep content appropriate and follow WhatsApp community guidelines.",
  "Stay on topic — avoid unnecessary off-topic flooding.",
  "Do not share anyone's personal information without their consent.",
  "No screenshots or forwarding group chats outside without permission.",
  "Please avoid unnecessary drama or conflicts in the group.",
  "Do not share fake news, rumors, or misleading information.",
  "Respect different opinions, cultures, and perspectives.",
  "English / Bangla only in the main group chat.",
  "Most importantly, have fun — but always respect boundaries.",
  "🚫 Any attempt to divide the community will not be tolerated. This includes:",
  "• Encouraging members to leave the community or its official groups.",
  "• Recruiting members into personal, private, or competing groups.",
  "• Creating factions, spreading rumours, or provoking conflicts within the community.",
  "• Using this platform to collect members for external groups or personal interests.",
  "Any member found engaging in such activities may be removed immediately and permanently banned from all community platforms without prior notice."
];

/* ─── Condition evaluation ─── */
interface FieldCondition {
  fieldKey: string;
  operator: 'equals' | 'not_equals' | 'contains' | 'is_filled' | 'is_empty';
  value: string;
}

function evaluateCondition(
  condition: FieldCondition | null,
  strValues: Record<string, string>,
  arrValues: Record<string, string[]>,
): boolean {
  if (!condition) return true;
  const watchedStr = strValues[condition.fieldKey] ?? '';
  const watchedArr = arrValues[condition.fieldKey] ?? [];
  const watchedVal = watchedArr.length > 0 ? watchedArr.join(', ') : watchedStr;
  switch (condition.operator) {
    case 'equals':     return watchedVal === condition.value;
    case 'not_equals': return watchedVal !== condition.value;
    case 'contains':   return watchedVal.toLowerCase().includes(condition.value.toLowerCase());
    case 'is_filled':  return watchedVal.trim().length > 0;
    case 'is_empty':   return watchedVal.trim().length === 0;
    default:           return true;
  }
}

function parseCondition(raw?: string | null): FieldCondition | null {
  if (!raw) return null;
  try { return JSON.parse(raw) as FieldCondition; } catch { return null; }
}

function isFieldVisible(field: FormField, strValues: Record<string, string>, arrValues: Record<string, string[]>): boolean {
  return evaluateCondition(parseCondition((field as any).condition), strValues, arrValues);
}

function ProfileSkeleton() {
  return (
    <div className="container mx-auto px-4 py-10 max-w-2xl">
      <div className="mb-8 space-y-2">
        <Skeleton className="h-8 w-44" />
        <Skeleton className="h-4 w-72" />
      </div>
      <div className="space-y-4">
        <Skeleton className="h-20 rounded-xl" />
        <Skeleton className="h-52 rounded-xl" />
        <Skeleton className="h-48 rounded-xl" />
        <Skeleton className="h-36 rounded-xl" />
        <Skeleton className="h-10 rounded-xl" />
      </div>
    </div>
  );
}

/* ─── Field renderers ─── */

function RadioField({ field, value, onChange, disabled }: { field: FormField; value: string; onChange: (v: string) => void; disabled?: boolean }) {
  const opts = (field.options ?? '').split(',').map(o => o.trim()).filter(Boolean);
  return (
    <div className="flex flex-col gap-2.5">
      {opts.map(opt => (
        <label key={opt} className={`flex items-center gap-3 ${disabled ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer group'}`}>
          <div
            onClick={() => !disabled && onChange(opt)}
            className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors
              ${value === opt ? 'border-primary bg-primary' : 'border-muted-foreground/40'}
              ${!disabled ? 'cursor-pointer group-hover:border-primary' : ''}`}
          >
            {value === opt && <div className="w-1.5 h-1.5 rounded-full bg-primary-foreground" />}
          </div>
          <span className="text-sm">{opt}</span>
        </label>
      ))}
    </div>
  );
}

function PillsField({ field, value, onChange, disabled }: { field: FormField; value: string[]; onChange: (v: string[]) => void; disabled?: boolean }) {
  const opts = (field.options ?? '').split(',').map(o => o.trim()).filter(Boolean);
  const toggle = (opt: string) => {
    if (disabled) return;
    onChange(value.includes(opt) ? value.filter(x => x !== opt) : [...value, opt]);
  };
  return (
    <div className="flex flex-wrap gap-2">
      {opts.map(opt => (
        <button key={opt} type="button" onClick={() => toggle(opt)} disabled={disabled}
          className={`px-3 py-1.5 rounded-full text-sm border transition-colors
            ${value.includes(opt) ? 'bg-primary text-primary-foreground border-primary' : 'border-border text-muted-foreground hover:border-primary hover:text-primary'}
            ${disabled ? 'opacity-60 cursor-not-allowed' : ''}`}>
          {opt}
        </button>
      ))}
    </div>
  );
}

function MemberPickerField({ value, onChange, members, disabled }: { value: string[]; onChange: (v: string[]) => void; members: ApprovedMember[]; disabled?: boolean }) {
  const [search, setSearch] = useState('');
  const filtered = members.filter(m => m.fullName.toLowerCase().includes(search.toLowerCase()));
  const toggle = (name: string) => {
    if (disabled) return;
    onChange(value.includes(name) ? value.filter(v => v !== name) : [...value, name]);
  };
  return (
    <div className="space-y-2">
      <Input placeholder="Search members..." value={search} onChange={e => setSearch(e.target.value)} className="h-8 text-sm" disabled={disabled} />
      <div className="border rounded-lg max-h-40 overflow-y-auto divide-y divide-border">
        {!filtered.length
          ? <p className="text-xs text-muted-foreground text-center py-3">No members found</p>
          : filtered.map(m => (
            <label key={m.id} className={`flex items-center gap-2.5 px-3 py-2 transition-colors ${disabled ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer hover:bg-muted/40'}`}>
              <div
                onClick={() => toggle(m.fullName)}
                className={`w-4 h-4 rounded border-2 flex items-center justify-center shrink-0 transition-colors
                  ${value.includes(m.fullName) ? 'border-primary bg-primary' : 'border-muted-foreground/40'}
                  ${!disabled ? 'cursor-pointer' : ''}`}
              >
                {value.includes(m.fullName) && (
                  <svg className="w-2.5 h-2.5 text-primary-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                  </svg>
                )}
              </div>
              <span className="text-sm">{m.fullName}</span>
            </label>
          ))}
      </div>
      {value.length > 0 && <p className="text-xs text-muted-foreground">{value.length} selected: {value.join(', ')}</p>}
    </div>
  );
}

function FieldRenderer({
  field, strValue, arrValue, onStr, onArr, members, isLocked,
}: {
  field: FormField; strValue: string; arrValue: string[];
  onStr: (v: string) => void; onArr: (v: string[]) => void;
  members: ApprovedMember[]; isLocked: boolean;
}) {
  const label = (
    <Label className="text-sm font-medium">
      {field.fieldLabel}
      {field.required && <span className="text-destructive ml-1">*</span>}
      {isLocked && <span className="ml-2 text-xs text-muted-foreground font-normal">(set during registration)</span>}
    </Label>
  );

  let input: React.ReactNode;

  if (field.fieldType === 'Radio Select') {
    input = <RadioField field={field} value={strValue} onChange={onStr} disabled={isLocked} />;
  } else if (field.fieldType === 'Multi Select') {
    input = <PillsField field={field} value={arrValue} onChange={onArr} disabled={isLocked} />;
  } else if (field.fieldType === 'Dropdown Select') {
    const opts = (field.options ?? '').split(',').map(o => o.trim()).filter(Boolean);
    input = (
      <div className="flex flex-wrap gap-2">
        {opts.map(opt => (
          <button key={opt} type="button" onClick={() => !isLocked && onStr(strValue === opt ? '' : opt)} disabled={isLocked}
            className={`px-3 py-1.5 rounded-full text-sm border transition-colors
              ${strValue === opt ? 'bg-primary text-primary-foreground border-primary' : 'border-border text-muted-foreground hover:border-primary hover:text-primary'}
              ${isLocked ? 'opacity-60 cursor-not-allowed' : ''}`}>
            {opt}
          </button>
        ))}
      </div>
    );
  } else if (field.fieldType === 'Member Multi Select') {
    input = <MemberPickerField value={arrValue} onChange={onArr} members={members} disabled={isLocked} />;
  } else if (field.fieldType === 'Long Text') {
    input = (
      <Textarea rows={3} placeholder={field.placeholder ?? ''} value={strValue}
        onChange={e => onStr(e.target.value)} disabled={isLocked}
        className={isLocked ? 'bg-muted/40' : ''} />
    );
  } else {
    const inputType = field.fieldType === 'Email' ? 'email'
      : field.fieldType === 'Phone' ? 'tel'
      : field.fieldType === 'Date' ? 'date'
      : field.fieldType === 'Number' ? 'number'
      : 'text';
    input = (
      <Input type={inputType} placeholder={field.placeholder ?? ''} value={strValue}
        onChange={e => onStr(e.target.value)} disabled={isLocked}
        className={isLocked ? 'bg-muted/40' : ''} />
    );
  }

  return (
    <div className="space-y-2">
      {label}
      {input}
    </div>
  );
}

/* ─── Section card ─── */
function SectionCard({ title, description, fields, strValues, arrValues, onStr, onArr, members, lockedKeys }: {
  title: string; description?: string;
  fields: FormField[]; strValues: Record<string, string>; arrValues: Record<string, string[]>;
  onStr: (key: string, v: string) => void; onArr: (key: string, v: string[]) => void;
  members: ApprovedMember[]; lockedKeys: string[];
}) {
  const visibleFields = fields.filter(f => isFieldVisible(f, strValues, arrValues));
  if (!visibleFields.length) return null;
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent className="space-y-5">
        {visibleFields.map(field => {
          const key = field.fieldKey ?? field.id;
          const isLocked = lockedKeys.includes(key);
          const isConditional = !!(field as any).condition;
          return (
            <div key={field.id}
              className={isConditional ? 'pl-4 border-l-2 border-primary/30 bg-muted/20 rounded-r-lg py-3 pr-3 -ml-1' : ''}>
              <FieldRenderer
                field={field}
                strValue={strValues[key] ?? ''}
                arrValue={arrValues[key] ?? []}
                onStr={v => onStr(key, v)}
                onArr={v => onArr(key, v)}
                members={members}
                isLocked={isLocked}
              />
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}

export default function ProfilePage() {
  const { user, isLoading: authLoading, loginWithRedirect } = useAuth();
  const navigate = useNavigate();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [allFields, setAllFields] = useState<FormField[]>([]);
  const [approvedMembers, setApprovedMembers] = useState<ApprovedMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [photoUrl, setPhotoUrl] = useState('');
  const [nickname, setNickname] = useState('');
  const [profileHidden, setProfileHidden] = useState(false);
  const [gender, setGender] = useState<string>('');
  const [genderLocked, setGenderLocked] = useState(false);

  const [strValues, setStrValues] = useState<Record<string, string>>({});
  const [arrValues, setArrValues] = useState<Record<string, string[]>>({});
  const [communityRules, setCommunityRules] = useState<string[]>([]);

  const setStr = useCallback((key: string, v: string) => setStrValues(p => ({ ...p, [key]: v })), []);
  const setArr = useCallback((key: string, v: string[]) => setArrValues(p => ({ ...p, [key]: v })), []);

  useEffect(() => {
    if (!authLoading && !user) loginWithRedirect({ redirectUrl: window.location.href });
  }, [authLoading, user, loginWithRedirect]);

  useEffect(() => {
    getCommunityRules({}).then(res => setCommunityRules(res.rules)).catch(() => {});
  }, []);

  useEffect(() => {
    if (!user) return;

    Promise.all([
      getMyProfile({}),
      getFormFields({ formType: 'Member Registration' }),
    ]).then(([p, formRes]) => {
      if (!p.hasRegistered) { navigate('/register', { replace: true }); return; }

      setProfile(p);
      setAllFields(formRes.fields);
      setPhotoUrl(p.profilePhotoUrl ?? '');
      setNickname(p.nickname ?? '');
      setProfileHidden(p.profileHidden ?? false);
      setGender(p.gender ?? '');
      setGenderLocked(!!p.genderLocked);

      const initStr: Record<string, string> = {
        fullName: p.fullName ?? '',
        email: p.email ?? user.email,
        phone: p.phone ?? '',
        dateOfBirth: p.dateOfBirth ? p.dateOfBirth.split('T')[0] : '',
        hometown: p.hometown ?? '',
        neighborhoodInBengaluru: p.neighborhoodInBengaluru ?? '',
        profession: p.profession ?? '',
        aboutMe: p.aboutMe ?? '',
      };

      if (p.customFields) {
        Object.entries(p.customFields).forEach(([k, v]) => { initStr[k] = v; });
      }

      setStrValues(initStr);
      setArrValues({ interests: p.interests ?? [] });

      if (formRes.fields.some(f => f.fieldType === 'Member Multi Select')) {
        getApprovedMemberNames({}).then(r => setApprovedMembers(r.members)).catch(() => {});
      }

      setLoading(false);
    }).catch(() => {
      toast.error('Failed to load profile');
      setLoading(false);
    });
  }, [user, navigate]);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const { fileUrl } = await uploadFile({ data: file, filename: file.name });
      setPhotoUrl(fileUrl);
      toast.success('Photo uploaded!');
    } catch { toast.error('Upload failed'); }
    finally { setUploading(false); }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();

    const customFields: Record<string, string> = {};
    for (const field of allFields) {
      if (field.isCore) continue;
      if (!isFieldVisible(field, strValues, arrValues)) continue;
      const key = field.fieldKey ?? '';
      if (!key || ALL_KNOWN_KEYS.includes(key)) continue;
      const isMulti = field.fieldType === 'Multi Select' || field.fieldType === 'Member Multi Select';
      const val = isMulti ? (arrValues[key] ?? []).join(', ') : (strValues[key] ?? '');
      if (val) customFields[key] = val;
    }

    setSaving(true);
    try {
      const res = await saveMyProfile({
        fullName: (strValues['fullName'] ?? '').trim() || (profile?.fullName ?? ''),
        phone: strValues['phone'] || undefined,
        dateOfBirth: strValues['dateOfBirth'] || undefined,
        hometown: strValues['hometown'] || undefined,
        neighborhoodInBengaluru: (strValues['neighborhoodInBengaluru'] ?? '').trim() || undefined,
        profession: (strValues['profession'] ?? '').trim() || undefined,
        aboutMe: (strValues['aboutMe'] ?? '').trim() || undefined,
        interests: (arrValues['interests'] ?? []).length > 0 ? arrValues['interests'] : undefined,
        profilePhotoUrl: photoUrl || undefined,
        nickname: nickname.trim() || undefined,
        profileHidden,
        gender: (!genderLocked && gender && gender !== profile?.gender) ? gender as typeof GENDER_OPTIONS[number] : undefined,
        customFields: Object.keys(customFields).length > 0 ? customFields : undefined,
      });
      setProfile(prev => prev ? { ...prev, isProfileComplete: res.isProfileComplete } : prev);
      if (gender && !genderLocked && gender !== profile?.gender) { setGenderLocked(true); setProfile(prev => (prev ? { ...prev, gender } : prev) as typeof prev); }
      toast.success('Profile saved successfully!');
    } catch { toast.error('Failed to save profile'); }
    finally { setSaving(false); }
  };

  if (authLoading || loading) return <ProfileSkeleton />;
  if (!user) return <ProfileSkeleton />;

  // Partition fields into the 4 shared sections (by sortOrder within each group)
  const sorted = [...allFields].sort((a, b) => (a.sortOrder ?? 99) - (b.sortOrder ?? 99));
  const personalFields = sorted.filter(f => f.fieldKey && PERSONAL_KEYS.includes(f.fieldKey));
  const aboutFields    = sorted.filter(f => f.fieldKey && ABOUT_SECTION_KEYS.includes(f.fieldKey));
  const locationFields = sorted.filter(f => f.fieldKey && LOCATION_SECTION_KEYS.includes(f.fieldKey));
  const extraFields    = sorted.filter(f => !f.fieldKey || (!ALL_KNOWN_KEYS.includes(f.fieldKey) && !LOCATION_SECTION_KEYS.includes(f.fieldKey) && !ABOUT_SECTION_KEYS.includes(f.fieldKey)));

  const sectionProps = { strValues, arrValues, onStr: setStr, onArr: setArr, members: approvedMembers, lockedKeys: LOCKED_KEYS };

  return (
    <div className="container mx-auto px-4 py-10 max-w-2xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-1">My Profile</h1>
        <p className="text-muted-foreground">Manage your Bongo Buddies membership details</p>
      </div>

      <form onSubmit={handleSave} className="space-y-6">

        {/* Status Banner */}
        {profile && (
          <div className="space-y-3">
            <div className={`rounded-xl border ${profile.isProfileComplete ? 'bg-green-50 border-green-200 text-green-800' : 'bg-amber-50 border-amber-200 text-amber-800'}`}>
              <div className="flex items-center gap-3 p-4">
                {profile.isProfileComplete
                  ? <CheckCircle2 size={20} className="shrink-0" />
                  : <AlertCircle size={20} className="shrink-0" />}
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-sm">
                    {profile.isProfileComplete ? 'Profile Complete 🎉' : 'Profile Incomplete'}
                  </p>
                  <p className="text-xs opacity-80">
                    {profile.isProfileComplete
                      ? 'Your profile is complete. Welcome to the community!'
                      : 'Add your profession, neighbourhood, and interests to complete your profile.'}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
                  {profile.isAdmin && <AdminTag />}
                  {profile.customRoles?.map(r => <RoleTag key={r.name} label={r.name} color={r.color} />)}
                  {profile.status && <Badge variant="outline" className="text-xs">{profile.status}</Badge>}
                </div>
              </div>
              {profile.isProfileComplete && profile.status === 'Approved' && profile.joinedAs === 'Bongo Buddies Member 3.0' && (
                <div className="flex items-center gap-3 px-4 pb-4 pt-1 border-t border-green-200 mt-1">
                  <a href="https://chat.whatsapp.com/GlVgJx1Fa4R4Ff0LZWu4WW?s=cl&p=a&ilr=1&amv=3" target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 group">
                    <img
                      src="https://uploads.zite.com/orgid-525266/zite-uploads/7leyc5rnts/JOX5IBX7J1KntWJJ9U9rrOIH6Z3yzlUn_WhatsApp.svg.webp"
                      alt="WhatsApp" className="w-9 h-9 object-contain shrink-0"
                    />
                    <div>
                      <p className="text-sm font-semibold group-hover:underline">Join our WhatsApp Community</p>
                      <p className="text-xs opacity-70">Connect with fellow Bongo Buddies members</p>
                    </div>
                  </a>
                </div>
              )}
            </div>

            {/* BBB Community Guidelines — beautifully styled */}
            <div className="rounded-xl border border-border bg-card overflow-hidden shadow-sm">
              <div className="px-5 py-4 border-b border-border bg-primary/5 flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center text-lg shrink-0">
                  📋
                </div>
                <div>
                  <h3 className="font-semibold text-sm text-foreground">BBB Community Rules &amp; Guidelines</h3>
                  <p className="text-xs text-muted-foreground mt-0.5">Keep our community safe, respectful &amp; welcoming for everyone</p>
                </div>
              </div>
              <div className="px-5 py-4 space-y-3">
                {communityRules.map((rule, i) => (
                  <div key={i} className="flex items-start gap-3">
                    <span className="w-5 h-5 rounded-full bg-primary/10 text-primary text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                      {i + 1}
                    </span>
                    <p className="text-sm text-foreground/80 leading-relaxed">{rule}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Profile Photo */}
        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center gap-4 sm:gap-5">
              <div className="relative shrink-0">
                {photoUrl
                  ? <img src={photoUrl} alt="Profile" className="w-20 h-20 rounded-full object-cover border-2 border-border" />
                  : <div className="w-20 h-20 rounded-full bg-muted flex items-center justify-center border-2 border-border"><User size={32} className="text-muted-foreground" /></div>
                }
                <label htmlFor="photo-upload" className="absolute bottom-0 right-0 bg-primary text-primary-foreground rounded-full p-1 cursor-pointer hover:opacity-90 transition-opacity">
                  <Camera size={13} />
                  <input id="photo-upload" type="file" accept="image/*" className="sr-only" onChange={handlePhotoUpload} disabled={uploading} />
                </label>
              </div>
              <div className="min-w-0">
                <p className="text-sm font-medium">{uploading ? 'Uploading…' : 'Profile Photo'}</p>
                <p className="text-xs text-muted-foreground">Tap the camera icon to upload</p>
                <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* ── Sections (identical structure to RegisterPage) ── */}
        <SectionCard
          title="Personal Details"
          description="These fields are locked after registration."
          fields={personalFields}
          {...sectionProps}
        />

        {/* Nickname */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Nickname</CardTitle>
            <CardDescription>Your public display name. This is always visible even if you hide your profile.</CardDescription>
          </CardHeader>
          <CardContent>
            <Input
              placeholder="Enter a nickname…"
              value={nickname}
              onChange={e => setNickname(e.target.value)}
              maxLength={50}
            />
          </CardContent>
        </Card>

        {/* Hide Profile Toggle */}
        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-9 h-9 rounded-full bg-muted flex items-center justify-center shrink-0 mt-0.5">
                  <EyeOff size={16} className="text-muted-foreground" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-medium">Hide my profile from others</p>
                  <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
                    When enabled, other members will only see your nickname. Your full name, photo, hometown, and all other details will be hidden. Admins can still view your full profile.
                  </p>
                </div>
              </div>
              <Switch checked={profileHidden} onCheckedChange={setProfileHidden} />
            </div>
          </CardContent>
        </Card>

        {/* Gender — one-time editable */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Gender</CardTitle>
            <CardDescription>
              {genderLocked
                ? 'Your gender is locked. Please ask an Admin if it needs to be changed.'
                : profile?.gender
                  ? 'You can change this once. After that, only an Admin can change it.'
                  : 'Once set, only an Admin can change it.'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {GENDER_OPTIONS.map(opt => (
                <button key={opt} type="button"
                  disabled={genderLocked}
                  onClick={() => !genderLocked && setGender(gender === opt ? '' : opt)}
                  className={`px-4 py-2 rounded-full text-sm font-medium border transition-colors
                    ${gender === opt ? 'bg-primary text-primary-foreground border-primary' : 'border-border text-muted-foreground hover:border-primary hover:text-primary'}
                    ${genderLocked ? 'opacity-60 cursor-not-allowed' : ''}`}>
                  {opt}
                </button>
              ))}
            </div>
            {genderLocked && (
              <p className="text-xs text-muted-foreground mt-2">🔒 Contact an Admin to change your gender</p>
            )}
          </CardContent>
        </Card>

        <SectionCard
          title="About You"
          description="Tell the community about yourself and what you do."
          fields={aboutFields}
          {...sectionProps}
        />
        <SectionCard
          title="Location"
          description="Where are you from and where do you live now?"
          fields={locationFields}
          {...sectionProps}
        />
        {extraFields.length > 0 && (
          <SectionCard
            title="Additional Information"
            fields={extraFields}
            {...sectionProps}
          />
        )}

        {/* ── Community Membership (read-only, set at registration) ── */}
        {(profile?.inBbbWhatsApp || profile?.joinedAs) && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <span className="text-lg">💬</span> Community Membership
              </CardTitle>
              <CardDescription>These details were set during your registration and cannot be changed.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {profile.inBbbWhatsApp && (
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                    Already in BBB WhatsApp Community?
                  </Label>
                  <div>
                    <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium border
                      ${profile.inBbbWhatsApp === 'Yes'
                        ? 'bg-green-50 border-green-200 text-green-700'
                        : 'bg-muted border-border text-muted-foreground'}`}>
                      {profile.inBbbWhatsApp === 'Yes' ? '✓ Yes' : '✗ No'}
                    </span>
                  </div>
                </div>
              )}
              {profile.joinedAs && (
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                    Joined As
                    <span className="ml-2 text-xs font-normal normal-case">(set during registration)</span>
                  </Label>
                  <div>
                    <span className="inline-flex items-center px-3 py-1.5 rounded-full text-sm font-semibold bg-primary/10 text-primary border border-primary/20">
                      {profile.joinedAs}
                    </span>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        <Button type="submit" className="w-full" size="lg" disabled={saving}>
          {saving ? 'Saving…' : 'Save Profile'}
        </Button>
      </form>
    </div>
  );
}
