import React, { useId, useState } from 'react';
import { ChartColumn, Table2 } from 'lucide-react';
import { Button, Card } from '../ui';

interface ChartCardProps {
  title: string;
  summary: string;
  isEmpty?: boolean;
  emptyHeightClass?: string;
  headerExtra?: React.ReactNode;
  children: React.ReactNode;
  tableContent: React.ReactNode;
  footerContent?: React.ReactNode;
  className?: string;
}

export function ChartCard({
  title,
  summary,
  isEmpty = false,
  emptyHeightClass = 'h-[240px]',
  headerExtra,
  children,
  tableContent,
  footerContent,
  className = '',
}: ChartCardProps) {
  const [showTable, setShowTable] = useState(false);
  const contentId = useId();

  return (
    <Card animateEntrance className={`p-4 sm:p-5 flex flex-col ${className}`}>
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-semibold text-[16px] sm:text-[17px] text-slate-900">{title}</h2>
          <p className="mt-0.5 text-[13px] text-slate-500">{summary}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {headerExtra}
          {!isEmpty && (
            <Button
              size="sm"
              variant="outline"
              aria-pressed={showTable}
              aria-controls={contentId}
              onClick={() => setShowTable((v) => !v)}
            >
              {showTable ? (
                <>
                  <ChartColumn className="w-4 h-4" />
                  <span>Grafik</span>
                </>
              ) : (
                <>
                  <Table2 className="w-4 h-4" />
                  <span>Tabel</span>
                </>
              )}
            </Button>
          )}
        </div>
      </div>

      <div id={contentId} className="mt-4 flex-1 flex flex-col">
        {isEmpty ? (
          <div className={`${emptyHeightClass} flex items-center justify-center text-[13px] text-slate-500`}>
            Belum ada transaksi selesai pada rentang ini.
          </div>
        ) : showTable ? (
          <div className="overflow-x-auto">{tableContent}</div>
        ) : (
          <div className="flex-1 flex flex-col">
            {children}
            {footerContent && <div className="mt-4">{footerContent}</div>}
          </div>
        )}
      </div>
    </Card>
  );
}
