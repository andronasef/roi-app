import { useState } from 'react';
import { Copy, KeyRound, Trash2 } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from '@/components/ui/toaster';
import { useApiKeys, useCreateApiKey, useRevokeApiKey, type ApiKey } from '@/lib/admin-api';
import { useI18n } from '@/lib/i18n';
import { EmptyState, ErrorBanner, SkeletonRows } from '@/pages/CatalogPage';

/** Session admins create, list and revoke API keys for scripts (the plaintext key is shown once). */
export function ApiKeysPage() {
  const { t, formatTimestamp } = useI18n();
  const keys = useApiKeys();
  const create = useCreateApiKey();
  const revoke = useRevokeApiKey();
  const [name, setName] = useState('');
  const [created, setCreated] = useState<{ key: string; name: string } | null>(null);
  const [toRevoke, setToRevoke] = useState<ApiKey | null>(null);

  const fail = (error: unknown) => toast.error(error instanceof Error ? error.message : t.errors.networkFailure);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return;
    try {
      const result = await create.mutateAsync(name.trim());
      setCreated({ key: result.key, name: result.apiKey.name });
      setName('');
      toast.success(t.apiKeys.toastCreated);
    } catch (error) {
      fail(error);
    }
  };

  const copy = async () => {
    if (!created) return;
    try {
      await navigator.clipboard.writeText(created.key);
      toast.success(t.apiKeys.copied);
    } catch (error) {
      fail(error);
    }
  };

  const confirmRevoke = async () => {
    const key = toRevoke;
    setToRevoke(null);
    if (!key) return;
    try {
      await revoke.mutateAsync(key.id);
      toast.success(t.apiKeys.toastRevoked);
    } catch (error) {
      fail(error);
    }
  };

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold">{t.apiKeys.title}</h2>
      <p className="max-w-3xl text-sm text-muted-foreground">
        {t.apiKeys.intro} <span dir="ltr">{t.apiKeys.docsHint}</span>
      </p>

      <form onSubmit={(e) => void submit(e)} className="flex flex-wrap items-end gap-3">
        <div className="w-72 space-y-1">
          <Label htmlFor="api-key-name">{t.apiKeys.nameLabel}</Label>
          <Input
            id="api-key-name"
            dir="auto"
            maxLength={64}
            placeholder={t.apiKeys.namePlaceholder}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <Button type="submit" loading={create.isPending} disabled={!name.trim()}>
          <KeyRound aria-hidden="true" />
          {t.apiKeys.create}
        </Button>
      </form>

      {created ? (
        <Card role="status" data-testid="created-api-key" className="border-warning-border">
          <CardHeader>
            <CardTitle>
              {t.apiKeys.createdTitle}: <span dir="auto">{created.name}</span>
            </CardTitle>
            <CardDescription className="font-bold text-warning-foreground">{t.apiKeys.onceWarning}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <code dir="ltr" data-testid="api-key-plaintext" className="block break-all rounded-lg bg-secondary p-3 text-start font-mono text-sm">
              {created.key}
            </code>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" onClick={() => void copy()}>
                <Copy aria-hidden="true" />
                {t.apiKeys.copy}
              </Button>
              <Button type="button" onClick={() => setCreated(null)}>
                {t.apiKeys.done}
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {keys.isError ? (
        <ErrorBanner onRetry={() => void keys.refetch()} />
      ) : keys.isLoading ? (
        <SkeletonRows rows={3} />
      ) : keys.data?.length ? (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t.apiKeys.name}</TableHead>
              <TableHead>{t.apiKeys.prefix}</TableHead>
              <TableHead className="hidden md:table-cell">{t.apiKeys.createdBy}</TableHead>
              <TableHead className="hidden md:table-cell">{t.apiKeys.createdAt}</TableHead>
              <TableHead>{t.apiKeys.lastUsed}</TableHead>
              <TableHead>{t.apiKeys.status}</TableHead>
              <TableHead>{t.catalog.actions}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {keys.data.map((key) => (
              <TableRow key={key.id} data-testid="api-key-row">
                <TableCell dir="auto" className="font-bold">{key.name}</TableCell>
                <TableCell dir="ltr" className="font-mono text-sm">{key.keyPrefix}…</TableCell>
                <TableCell dir="ltr" className="hidden text-sm md:table-cell">{key.createdByEmail}</TableCell>
                <TableCell className="hidden text-sm md:table-cell">{formatTimestamp(key.createdAt)}</TableCell>
                <TableCell className="text-sm">
                  {key.lastUsedAt ? formatTimestamp(key.lastUsedAt) : t.apiKeys.never}
                </TableCell>
                <TableCell>
                  {key.revokedAt ? (
                    <Badge variant="warning">
                      {t.apiKeys.revoked} · {formatTimestamp(key.revokedAt)}
                    </Badge>
                  ) : (
                    <Badge variant="accent">{t.apiKeys.active}</Badge>
                  )}
                </TableCell>
                <TableCell>
                  {key.revokedAt ? null : (
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={t.apiKeys.revoke}
                      disabled={revoke.isPending}
                      onClick={() => setToRevoke(key)}
                    >
                      <Trash2 />
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ) : (
        <EmptyState heading={t.apiKeys.emptyHeading} body={t.apiKeys.emptyBody} />
      )}

      <AlertDialog open={toRevoke !== null} onOpenChange={(open) => !open && setToRevoke(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t.apiKeys.revokeConfirm.title}</AlertDialogTitle>
            <AlertDialogDescription>
              <span dir="auto">{toRevoke?.name}</span> — {t.apiKeys.revokeConfirm.body}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t.apiKeys.revokeConfirm.cancel}</AlertDialogCancel>
            <AlertDialogAction onClick={() => void confirmRevoke()}>{t.apiKeys.revokeConfirm.confirm}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
