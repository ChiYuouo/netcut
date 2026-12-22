import { FormEvent, useState } from 'react';
import { ArrowRight, History, Info, Key, LockKeyhole, ShieldCheck, X, Zap } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '@/components/ui/input-group';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { useNoteStore } from '../store/noteStore';
import { createNoteId } from '../utils/crypto';
import { navigateWithTransition } from '../utils/navigation';
import {
  clearRecentWorkspaces,
  readRecentWorkspaces,
  removeRecentWorkspace,
  type RecentWorkspace,
} from '../utils/recent';

const NOTE_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

export function HomeView() {
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [recent, setRecent] = useState<RecentWorkspace[]>(() => readRecentWorkspaces());
  const navigate = useNavigate();

  function openWorkspace(targetId: string) {
    useNoteStore.getState().ensureWorkspace(targetId);
    navigateWithTransition(navigate, `/${targetId}`);
  }

  function handleRemoveRecent(noteId: string) {
    setRecent(removeRecentWorkspace(noteId));
  }

  function handleClearRecent() {
    clearRecentWorkspaces();
    setRecent([]);
  }

  function handleNameChange(value: string) {
    setName(value);
    const trimmed = value.trim();
    if (!trimmed || NOTE_ID_PATTERN.test(trimmed)) {
      setError('');
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const trimmed = name.trim();
    if (trimmed && !NOTE_ID_PATTERN.test(trimmed)) {
      setError('名称仅支持 1-64 位英文字母、数字、下划线 (_) 和短横线 (-)');
      return;
    }

    const targetId = trimmed || createNoteId();
    openWorkspace(targetId);
  }

  return (
    <main className="flex min-h-screen flex-col bg-muted/30 px-5 py-6">
      <header className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between">
        <div className="flex items-center gap-2.5">
          <img
            alt="NetCut"
            className="size-8 shrink-0 rounded-lg object-contain shadow-xs"
            height={32}
            src="/logo.png"
            width={32}
          />
          <span className="font-heading text-2xl font-bold tracking-normal text-foreground">云端剪切板</span>
        </div>
      </header>

      <section className="flex flex-1 items-center justify-center py-10">
        <Card className="w-full max-w-md shadow-sm animate-in fade-in-0 slide-in-from-bottom-2 duration-300 motion-reduce:animate-none">
          <CardHeader className="text-center">
            <CardTitle className="font-heading text-2xl font-bold tracking-normal">进入剪切板</CardTitle>
            <CardDescription>输入唯一名称，跨设备保存和同步文本。</CardDescription>
          </CardHeader>
          <CardContent>
            <form className="flex flex-col gap-6" onSubmit={submit}>
              <div className="grid gap-2">
                <Label className="sr-only" htmlFor="home-note-id">
                  剪切板名称
                </Label>
                <InputGroup className="h-10">
                  <InputGroupAddon align="inline-start">
                    <Key />
                  </InputGroupAddon>
                  <InputGroupInput
                    aria-invalid={Boolean(error)}
                    aria-label="剪切板名称"
                    autoComplete="off"
                    id="home-note-id"
                    maxLength={64}
                    onChange={(event) => handleNameChange(event.target.value)}
                    placeholder="输入名称，留空则自动生成"
                    value={name}
                  />
                  {name ? (
                    <InputGroupAddon align="inline-end">
                      <InputGroupButton
                        aria-label="清空名称"
                        onClick={() => handleNameChange('')}
                        size="icon-xs"
                        variant="ghost"
                      >
                        <X />
                      </InputGroupButton>
                    </InputGroupAddon>
                  ) : null}
                </InputGroup>
                {error ? (
                  <p className="text-xs font-medium text-destructive" role="alert">
                    {error}
                  </p>
                ) : null}
                <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Info className="size-3.5 shrink-0" />
                  <span>仅支持英文字母、数字、下划线和短横线（1-64 位），名称就是访问凭证。</span>
                </p>
              </div>

              <Button className="w-full" size="lg" type="submit">
                立即进入
                <ArrowRight data-icon="inline-end" />
              </Button>

              <div className="flex items-center justify-center gap-2">
                <Badge className="gap-1.5 px-2.5 py-1" variant="secondary">
                  <ShieldCheck className="text-emerald-600" />
                  本地加密
                </Badge>
                <Badge className="gap-1.5 px-2.5 py-1" variant="secondary">
                  <Zap className="text-amber-500" />
                  快速同步
                </Badge>
              </div>
            </form>

            {recent.length > 0 ? (
              <div className="mt-6 space-y-3">
                <Separator />
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                    <History className="size-3.5" />
                    最近访问
                  </span>
                  <button
                    className="text-xs text-muted-foreground transition-colors hover:text-foreground"
                    onClick={handleClearRecent}
                    type="button"
                  >
                    清空
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {recent.map((item) => (
                    <div
                      className="group inline-flex max-w-full items-center rounded-md border bg-muted/40 transition-colors hover:bg-accent"
                      key={item.noteId}
                    >
                      <button
                        className="inline-flex min-w-0 items-center gap-1.5 py-1 pl-2.5 pr-1 text-left font-mono text-xs text-foreground"
                        onClick={() => openWorkspace(item.noteId)}
                        title={`打开 ${item.noteId}`}
                        type="button"
                      >
                        {item.passwordProtected ? (
                          <LockKeyhole className="size-3 shrink-0 text-emerald-600" />
                        ) : null}
                        <span className="max-w-36 truncate">{item.noteId}</span>
                      </button>
                      <button
                        aria-label={`移除最近访问 ${item.noteId}`}
                        className="inline-flex size-6 shrink-0 items-center justify-center rounded-r-md text-muted-foreground transition-colors hover:text-destructive"
                        onClick={() => handleRemoveRecent(item.noteId)}
                        type="button"
                      >
                        <X className="size-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </CardContent>
        </Card>
      </section>

      <footer className="mx-auto flex w-full max-w-6xl items-center justify-center gap-2 text-xs text-muted-foreground">
        <span>AGPL-3.0</span>
        <span aria-hidden="true">·</span>
        <a
          className="underline-offset-4 transition-colors hover:text-foreground hover:underline"
          href="https://github.com/ChiYuouo/netcut"
          rel="noopener noreferrer"
          target="_blank"
        >
          源码仓库
        </a>
      </footer>
    </main>
  );
}
