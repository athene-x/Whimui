import { Alert, AlertDescription } from '@/components/athene-x/alert';

export function ErrorAlert({ message }: { message: string | undefined }) {
  if (!message) return null;

  return (
    <Alert variant="destructive">
      <AlertDescription>{message}</AlertDescription>
    </Alert>
  );
}
