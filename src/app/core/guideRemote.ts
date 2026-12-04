/**
 * Client side of the optional server AI. Active only when the build defines
 * VITE_MORPH_GUIDE_ENDPOINT (a URL, never a secret). Without it, or when the server does not answer,
 * the guide stays in local mode and says so.
 */
import type { ContentMode, GuideRemoteReply } from '../../client';

const ENDPOINT: string | undefined = (import.meta.env.VITE_MORPH_GUIDE_ENDPOINT as string | undefined) || undefined;

export function remoteGuideConfigured(): boolean {
  return Boolean(ENDPOINT);
}

/** Asks the server whether the AI is available (GET). */
export async function probeRemoteGuide(): Promise<boolean> {
  if (!ENDPOINT) return false;
  try {
    const response = await fetch(ENDPOINT, { headers: { Accept: 'application/json' } });
    if (!response.ok) return false;
    const body = (await response.json()) as { available?: unknown };
    return body.available === true;
  } catch {
    return false;
  }
}

export async function askRemoteGuide(productId: string, mode: ContentMode, question: string): Promise<GuideRemoteReply | null> {
  if (!ENDPOINT) return null;
  try {
    const response = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ productId, mode, question }),
    });
    if (!response.ok) return null;
    const body = (await response.json()) as Partial<GuideRemoteReply>;
    if ((body.status !== 'answered' && body.status !== 'not-found') || typeof body.answer !== 'string' || !Array.isArray(body.facts)) return null;
    return body as GuideRemoteReply;
  } catch {
    return null;
  }
}
