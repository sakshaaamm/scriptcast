// A readable message from a thrown value: Clerk API errors carry a list of messages,
// Supabase and fetch errors carry `message`.
export function messageFor(error: unknown): string {
  if (!error) return 'Something went wrong.';
  if (typeof error === 'string') return error;
  const value = error as {
    errors?: { longMessage?: string; message?: string }[];
    longMessage?: string;
    message?: string;
  };
  return (
    value.errors?.[0]?.longMessage ??
    value.errors?.[0]?.message ??
    value.longMessage ??
    value.message ??
    'Something went wrong.'
  );
}