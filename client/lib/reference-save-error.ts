export async function referenceSaveError(response: Response): Promise<Error> {
  const body = await response.json().catch(() => null) as { error?: string } | null;
  const message = body?.error ?? `Save failed (${response.status}).`;
  return new Error(response.status === 409
    ? `${message} Export your local draft before reloading.` : message);
}
