'use client';

import { useState } from 'react';
import { createClient } from '@/lib/supabase';
import { deleteJson } from '@/lib/httpClient';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';

/**
 * Shown instead of the app to a signed-in user of the study build whose
 * paper consent form has not been confirmed (or was withdrawn). It mounts
 * no data layer, so nothing on this device is sent before consent.
 */
export function ConsentPending({ failed }: { failed: boolean }) {
  const [asking, setAsking] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const leave = async () => {
    await createClient().auth.signOut().catch(() => undefined);
    // Full page load on purpose: the consent gate lives in the root layout.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign('/login');
  };
  const erase = async () => {
    setAsking(false);
    try {
      await deleteJson<{ deletedAt: string }>('/api/participant/self-delete');
      localStorage.clear();
      await leave();
    } catch {
      setMessage('削除できませんでした。時間をおいてもう一度お試しください。');
    }
  };

  return (
    <main data-testid="consent-pending" className="min-h-screen bg-[var(--background)] max-w-md mx-auto px-5 pt-16 pb-10 space-y-5">
      <h1 className="text-2xl font-black text-fg">{failed ? '同意の状態を確認できません' : '同意書の確認を待っています'}</h1>
      {failed ? (
        <p className="text-sm text-muted leading-relaxed">通信の問題で確認できませんでした。少し待ってから、もう一度読み込んでください。</p>
      ) : (
        <>
          <p className="text-sm text-muted leading-relaxed">このアプリは研究に使うため、研究者が同意書を確認した方だけが使えます。</p>
          <ol className="list-decimal pl-5 space-y-2 text-sm text-fg leading-relaxed">
            <li>研究者から受け取った説明文書を読む</li>
            <li>参加する場合は、同意書に署名して研究者に渡す（ログインに使ったメールアドレスも書く）</li>
            <li>研究者が確認したら、この画面を読み込み直す</li>
          </ol>
          <p className="text-sm text-muted leading-relaxed">参加は自由です。参加しない場合は、アカウントを削除できます。確認が終わるまで、食事や運動の記録は保存されません。</p>
        </>
      )}
      <Button size="lg" className="w-full" onClick={() => window.location.reload()}>もう一度確認する</Button>
      <div className="flex justify-between text-sm">
        <button type="button" onClick={() => void leave()} className="min-h-11 px-2 text-muted underline underline-offset-2 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]">ログアウト</button>
        <button type="button" onClick={() => setAsking(true)} className="min-h-11 px-2 text-danger underline underline-offset-2 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]">アカウントを削除</button>
      </div>
      {message && <p role="alert" className="text-sm text-danger">{message}</p>}
      <ConfirmDialog open={asking} title="アカウントを削除しますか" description="サーバーとこの端末のデータをすべて削除します。取り消せません。"
        confirmLabel="削除する" cancelLabel="やめる" variant="danger" onConfirm={() => void erase()} onCancel={() => setAsking(false)} />
    </main>
  );
}
