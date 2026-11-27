"use client";

import React, { useState } from "react";
import { MessageSquare, Send, ShieldAlert, Clock } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/FormField";
import { formatDateTime } from "@/components/ui/StatusBadge";
import type { NoteDto } from "@/lib/types/return-request";

export interface NotesTimelineProps {
  requestId: string;
  notes: NoteDto[];
  onAddNote: (content: string) => Promise<void>;
  className?: string;
}

export function NotesTimeline({
  notes,
  onAddNote,
  className = "",
}: NotesTimelineProps) {
  const [content, setContent] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = content.trim();
    if (!trimmed) return;

    setSubmitting(true);
    setError(null);
    try {
      await onAddNote(trimmed);
      setContent("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to record note.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className={`space-y-5 ${className}`}>
      <div className="flex items-center justify-between border-b border-slate-200 pb-3">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-slate-500" />
          <h2 className="text-sm font-semibold text-slate-900">
            Internal Operations Log
          </h2>
        </div>
        <span className="font-mono text-xs text-slate-400">
          {notes.length} {notes.length === 1 ? "entry" : "entries"}
        </span>
      </div>

      {/* Append-only indicator */}
      <div className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-[11px] text-slate-500 border border-slate-200/80">
        <ShieldAlert className="h-3.5 w-3.5 text-slate-400 shrink-0" />
        <span>
          Notes are append-only audit records (BR-06). Entries cannot be modified or deleted.
        </span>
      </div>

      {/* Notes List / Timeline */}
      {notes.length === 0 ? (
        <div className="py-6 text-center text-xs text-slate-400">
          No operational notes recorded yet.
        </div>
      ) : (
        <div className="relative space-y-4 pl-4 before:absolute before:bottom-2 before:left-[7px] before:top-2 before:w-0.5 before:bg-slate-200">
          {notes.map((note) => (
            <div key={note.id} className="relative group">
              {/* Dot */}
              <div className="absolute -left-[13px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-slate-400 group-hover:bg-slate-700 transition-colors" />

              <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-slate-900">
                    Support Agent
                  </span>
                  <div className="flex items-center gap-1 text-[11px] text-slate-400">
                    <Clock className="h-3 w-3" />
                    <time dateTime={note.createdAt}>
                      {formatDateTime(note.createdAt)}
                    </time>
                  </div>
                </div>
                <p className="mt-2 text-xs sm:text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">
                  {note.content}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add Note Form */}
      <form onSubmit={handleSubmit} className="space-y-2.5 pt-2">
        <label htmlFor="note-content" className="sr-only">
          Add Internal Note (Append-Only)
        </label>
        <Textarea
          id="note-content"
          aria-label="Add Internal Note (Append-Only)"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Append an internal support note (e.g. customer verification, return warehouse receipt)..."
          rows={3}
          disabled={submitting}
        />

        {error && (
          <p className="text-xs text-rose-600 font-medium">{error}</p>
        )}

        <div className="flex items-center justify-between">
          <span className="text-[11px] text-slate-400">
            {content.length}/2000
          </span>
          <Button
            type="submit"
            variant="primary"
            size="sm"
            loading={submitting}
            disabled={!content.trim()}
            icon={<Send className="h-3.5 w-3.5" />}
          >
            Add Note
          </Button>
        </div>
      </form>
    </div>
  );
}
