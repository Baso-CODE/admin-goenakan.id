"use client";

import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { calendarYearWindow, clampCalendarDay, dateOnlyBounds, dateOnlyInBounds,
  formatLocalDateOnly, jumpCalendarYear, parseLocalDateOnly } from "@/lib/dateOnly";
import { format } from "date-fns";
import { enGB, id as idLocale } from "date-fns/locale";
import { CalendarIcon } from "lucide-react";
import { useEffect, useState, type ComponentProps } from "react";

type DateOnlyPickerProps = Omit<ComponentProps<typeof Button>, "value" | "onChange" | "onSelect" | "onClick" | "type" | "children" | "onBlur"> & {
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  min?: string;
  max?: string;
  today?: string;
  placeholder?: string;
  clearable?: boolean;
  required?: boolean;
  locale?: "en" | "id";
};

/** Controlled date-only string adapter for our existing shadcn Calendar.
 * Do not use new Date(value) or toISOString() to convert a selected calendar day.
 */
export function DateOnlyPicker({
  value, onChange, onBlur, min, max,
  today = formatLocalDateOnly(new Date()),
  placeholder, clearable = true, required = false, locale = "en",
  disabled = false, className, ...triggerProps
}: DateOnlyPickerProps) {
  const [open, setOpen] = useState(false);
  const selected = parseLocalDateOnly(value);
  const anchor = () => parseLocalDateOnly(clampCalendarDay(value, min, max, today)) ?? new Date();
  const [month, setMonth] = useState<Date>(anchor);
  const [yearText, setYearText] = useState(() => String(month.getFullYear()));
  const [yearError, setYearError] = useState(false);
  const bounds = dateOnlyBounds(min, max);
  const language = locale === "id" ? idLocale : enGB;
  const nav = calendarYearWindow(month, min, max);

  useEffect(() => {
    if (disabled) setOpen(false);
  }, [disabled]);

  const changeMonth = (next: Date) => {
    setMonth(next);
    setYearText(String(next.getFullYear()));
    setYearError(false);
  };

  const changeOpen = (next: boolean) => {
    if (next && disabled) return;
    if (next) changeMonth(anchor());
    else onBlur?.();
    setOpen(next);
  };

  const selectDay = (date: Date | undefined) => {
    const next = formatLocalDateOnly(date);
    // Clear is explicit, so clicking the selected day never accidentally clears it.
    if (!next || disabled || !dateOnlyInBounds(next, min, max)) return;
    onChange(next);
    setOpen(false);
    onBlur?.();
  };

  const clear = () => {
    if (!clearable || disabled) return;
    onChange("");
    setOpen(false);
    onBlur?.();
  };

  const jump = () => {
    const next = jumpCalendarYear(yearText, month, min, max);
    if (!next) {
      setYearError(true);
      return;
    }
    changeMonth(next);
  };

  return (
    <Popover open={open && !disabled} onOpenChange={changeOpen}>
      <PopoverTrigger asChild>
        <Button
          {...triggerProps}
          type="button"
          variant="outline"
          disabled={disabled}
          aria-required={required || undefined}
          onBlur={() => { if (!open) onBlur?.(); }}
          className={cn(
            "w-full min-w-0 justify-start gap-2 border-input bg-background px-3 font-normal text-foreground shadow-none hover:translate-y-0 hover:bg-accent",
            !selected && !value && "text-muted-foreground",
            className,
          )}
        >
          <CalendarIcon className="size-4 shrink-0" />
          <span className="min-w-0 truncate text-left">
            {selected ? format(selected, "dd MMM yyyy", { locale: language }) : value || placeholder || (locale === "id" ? "Pilih tanggal" : "Select date")}
          </span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" aria-label={locale === "id" ? "Pilih tanggal" : "Choose date"}
        className="w-auto max-w-[calc(100vw_-_1rem)] max-h-[var(--radix-popover-content-available-height)] overflow-y-auto p-0"
      >
        {bounds.valid ? (
          <>
            <Calendar
              mode="single"
              selected={selected}
              month={month}
              onMonthChange={changeMonth}
              onSelect={selectDay}
              today={parseLocalDateOnly(today)}
              disabled={(date) => !dateOnlyInBounds(formatLocalDateOnly(date), min, max)}
              startMonth={nav.startMonth}
              endMonth={nav.endMonth}
              captionLayout="dropdown"
              autoFocus
              locale={language}
              formatters={{ formatMonthDropdown: date => format(date, "MMM", { locale: language }) }}
              className="max-w-full [--cell-size:--spacing(8)]"
            />
            {nav.hasMoreYears && (
              <div className="space-y-1 border-t px-3 py-2">
                <div className="flex items-center gap-2">
                  <span className="shrink-0 text-xs text-muted-foreground">{locale === "id" ? "Lompat tahun" : "Jump to year"}</span>
                  <Input
                    type="text" inputMode="numeric" maxLength={4}
                    value={yearText} onChange={event => { setYearText(event.target.value); setYearError(false); }}
                    aria-label={locale === "id" ? "Tahun kalender" : "Calendar year"}
                    aria-invalid={yearError || undefined}
                    className="h-8 w-20 min-w-0"
                    onKeyDown={event => {
                      if (event.key === "Enter") { event.preventDefault(); event.stopPropagation(); jump(); }
                    }}
                  />
                  <Button type="button" variant="outline" size="sm" onClick={jump}>{locale === "id" ? "Buka" : "Go"}</Button>
                </div>
                {yearError && <p role="alert" className="text-xs text-destructive">{locale === "id" ? "Tahun di luar rentang yang diizinkan." : "Year is outside the allowed range."}</p>}
              </div>
            )}
          </>
        ) : (
          <p role="alert" className="p-3 text-sm text-destructive">{locale === "id" ? "Rentang tanggal tidak valid." : "Invalid date bounds."}</p>
        )}
        {clearable && value && (
          <div className="flex justify-end border-t p-2">
            <Button type="button" variant="ghost" size="sm" onClick={clear}>{locale === "id" ? "Hapus tanggal" : "Clear date"}</Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
