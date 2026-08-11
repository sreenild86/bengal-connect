import { Button } from '@project/components/ui/button';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@project/components/ui/alert-dialog';
import { Pencil, Trash2, CheckCircle2, XCircle } from 'lucide-react';
import type { AdminGetSlidesOutputType } from 'zitejs/api';

type Slide = AdminGetSlidesOutputType['slides'][0];

interface Props {
  slides: Slide[];
  onEdit: (slide: Slide) => void;
  onDelete: (id: string) => void;
}

export default function SlidesAdminTable({ slides, onEdit, onDelete }: Props) {
  if (slides.length === 0) {
    return (
      <div className="rounded-xl border border-dashed p-8 text-center text-muted-foreground text-sm">
        No custom slides yet — the homepage is showing default images.<br />
        Add your own slides above to replace them.
      </div>
    );
  }

  return (
    <div className="rounded-xl border overflow-hidden bg-card">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-muted/60">
            <tr>
              <th className="text-left px-3 py-3 font-semibold text-foreground text-xs uppercase tracking-wide w-16">Preview</th>
              <th className="text-left px-3 py-3 font-semibold text-foreground text-xs uppercase tracking-wide">Label</th>
              <th className="text-left px-3 py-3 font-semibold text-foreground text-xs uppercase tracking-wide">Caption</th>
              <th className="text-left px-3 py-3 font-semibold text-foreground text-xs uppercase tracking-wide">Order</th>
              <th className="text-left px-3 py-3 font-semibold text-foreground text-xs uppercase tracking-wide">Active</th>
              <th className="text-right px-3 py-3 font-semibold text-foreground text-xs uppercase tracking-wide">Actions</th>
            </tr>
          </thead>
          <tbody>
            {slides.map((slide, i) => (
              <tr key={slide.id} className={`border-t border-border ${i % 2 === 0 ? 'bg-card' : 'bg-muted/20'}`}>
                <td className="px-3 py-2">
                  {slide.imageUrl ? (
                    <img src={slide.imageUrl} alt={slide.label} className="w-14 h-10 object-cover rounded-md border" onError={e => (e.currentTarget.style.display = 'none')} />
                  ) : <div className="w-14 h-10 rounded-md bg-muted flex items-center justify-center text-xs text-muted-foreground">No img</div>}
                </td>
                <td className="px-3 py-2 font-medium">{slide.label ?? '—'}</td>
                <td className="px-3 py-2 text-muted-foreground max-w-[200px] truncate">{slide.caption ?? '—'}</td>
                <td className="px-3 py-2 text-muted-foreground">{slide.sortOrder ?? '—'}</td>
                <td className="px-3 py-2">
                  {slide.active ? <CheckCircle2 size={16} className="text-green-500" /> : <XCircle size={16} className="text-muted-foreground" />}
                </td>
                <td className="px-3 py-2 text-right">
                  <div className="flex justify-end gap-2">
                    <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => onEdit(slide)}><Pencil size={13} /></Button>
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive hover:text-destructive"><Trash2 size={13} /></Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Delete this slide?</AlertDialogTitle>
                          <AlertDialogDescription>This will remove it from the homepage slideshow.</AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction onClick={() => onDelete(slide.id)} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Delete</AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
