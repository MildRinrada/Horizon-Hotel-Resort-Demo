"use client";

import Form from "next/form";

/**
 * GET form that re-submits itself when a choice changes, so the server prices the new basket (rule 29).
 * Without JavaScript the visible "Update total" button does the same.
 */
export function AutoSubmitForm({ action, children, className }: { action: string; children: React.ReactNode; className?: string }) {
  return (
    <Form action={action} scroll={false} replace className={className} onChange={(e) => e.currentTarget.requestSubmit()}>
      {children}
    </Form>
  );
}
