import { Button } from '@/components/ui/button';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { Pencil, Trash2 } from 'lucide-react';
import { format } from 'date-fns';

interface AdminTableProps {
  rows: Record<string, unknown>[];
  columns: string[];
  labels: Record<string, string>;
  onEdit: (row: Record<string, unknown>) => void;
  onDelete: (id: string) => void;
}

function formatCell(value: unknown, key: string): string {
  if (!value) return '—';
  if ((key === 'eventDate' || key === 'uploadedAt' || key === 'createdAt') && typeof value === 'string') {
    try { return format(new Date(value), 'MMM d, yyyy'); } catch { return String(value); }
  }
  return String(value);
}

export default function AdminTable({ rows, columns, labels, onEdit, onDelete }: AdminTableProps) {
  if (rows.length === 0) return <div className="text-muted-foreground text-sm py-8 text-center">No records yet.</div>;

  return (
    <div className="rounded-xl border overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-muted/50">
            <tr>
              {columns.map(col => <th key={col} className="text-left px-4 py-3 font-medium text-muted-foreground">{labels[col]}</th>)}
              <th className="text-right px-4 py-3 font-medium text-muted-foreground">Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={row.id as string} className={`border-t ${i % 2 === 0 ? '' : 'bg-muted/20'}`}>
                {columns.map(col => (
                  <td key={col} className="px-4 py-3">
                    {col === 'status' ? (
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium border ${row[col] === 'Published' ? 'bg-green-100 text-green-700 border-green-200' : 'bg-gray-100 text-gray-600 border-gray-200'}`}>
                        {String(row[col] ?? 'Draft')}
                      </span>
                    ) : (
                      <span className="text-foreground">{formatCell(row[col], col)}</span>
                    )}
                  </td>
                ))}
                <td className="px-4 py-3 text-right">
                  <div className="flex justify-end gap-2">
                    <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => onEdit(row)}><Pencil size={13} /></Button>
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive hover:text-destructive"><Trash2 size={13} /></Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Delete this record?</AlertDialogTitle>
                          <AlertDialogDescription>This action cannot be undone.</AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction onClick={() => onDelete(row.id as string)} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Delete</AlertDialogAction>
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
