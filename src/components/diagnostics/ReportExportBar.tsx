import { FileCode2, FileText, FileType2, Printer } from 'lucide-react';
import { sound } from '../../utils/sound';

interface ReportExportBarProps {
  onHtml: () => void;
  onDoc: () => void;
  onPdf: () => void;
  onTxt: () => void;
  compact?: boolean;
  label?: string;
}

export function ReportExportBar({
  onHtml,
  onDoc,
  onPdf,
  onTxt,
  compact = false,
  label = 'Сохранить отчёт в файл:',
}: ReportExportBarProps) {
  const btnCls = compact
    ? 'h-9 px-3 rounded-xl text-xs font-display font-bold inline-flex items-center gap-1.5 border transition cursor-pointer'
    : 'btn-tactile h-10 px-3.5 rounded-xl text-xs font-display font-bold inline-flex items-center gap-1.5 border transition cursor-pointer';

  return (
    <div className="rounded-2xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] p-3 sm:p-3.5 flex flex-wrap items-center justify-between gap-2.5">
      <span className="text-xs font-extrabold text-slate-600 dark:text-slate-300">
        {label}
      </span>
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => {
            sound.tap();
            onPdf();
          }}
          className={`${btnCls} bg-slate-900 dark:bg-white text-white dark:text-slate-950 border-slate-900 dark:border-white hover:opacity-90`}
        >
          <Printer className="w-3.5 h-3.5" />
          PDF / Печать
        </button>
        <button
          type="button"
          onClick={() => {
            sound.tap();
            onDoc();
          }}
          className={`${btnCls} bg-blue-600 text-white border-blue-700 hover:bg-blue-700`}
        >
          <FileType2 className="w-3.5 h-3.5" />
          Word (.doc)
        </button>
        <button
          type="button"
          onClick={() => {
            sound.tap();
            onHtml();
          }}
          className={`${btnCls} bg-emerald-600 text-white border-emerald-700 hover:bg-emerald-700`}
        >
          <FileCode2 className="w-3.5 h-3.5" />
          HTML-отчёт
        </button>
        <button
          type="button"
          onClick={() => {
            sound.tap();
            onTxt();
          }}
          className={`${btnCls} bg-[var(--surface-card)] text-slate-700 dark:text-slate-200 border-[var(--border-subtle)] hover:border-slate-400`}
        >
          <FileText className="w-3.5 h-3.5" />
          TXT
        </button>
      </div>
    </div>
  );
}
