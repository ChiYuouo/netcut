import { FormEvent, useState } from 'react';
import { ArrowRight, Cloud, Info, Key, ShieldCheck, Zap } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { GlassButton, GlassCard, GlassInput } from '@/components/liquid-glass';
import { GLASS_CARD_DEFAULTS, GLASS_CARD_OPTICS, GLASS_INPUT_OPTICS } from '../components/glassTheme';
import { createNoteId } from '../utils/crypto';

const NOTE_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

export function HomeView() {
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const navigate = useNavigate();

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
    if (!trimmed) {
      navigate(`/${createNoteId()}`);
      return;
    }

    if (!NOTE_ID_PATTERN.test(trimmed)) {
      setError('名称仅支持 1-64 位英文字母、数字、下划线 (_) 和短横线 (-)');
      return;
    }

    navigate(`/${trimmed}`);
  }

  return (
    <main className="app-surface flex min-h-screen flex-col px-5 py-6">
      <header className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between">
        <div className="flex items-center gap-2.5">
          <Cloud className="size-6 fill-primary text-primary" />
          <span className="font-heading text-2xl font-bold tracking-normal text-slate-950">云端剪切板</span>
        </div>
      </header>

      <section className="flex flex-1 items-center justify-center py-10">
        <GlassCard
          blur={GLASS_CARD_DEFAULTS.blur}
          className="w-full max-w-md rounded-3xl p-8"
          optics={GLASS_CARD_OPTICS}
          tint={GLASS_CARD_DEFAULTS.tint}
        >
          <form className="flex flex-col gap-7" onSubmit={submit}>
            <div className="text-center">
              <h1 className="font-heading text-3xl font-bold tracking-normal text-slate-950">进入剪切板</h1>
              <p className="mt-2 text-sm leading-6 text-slate-600">输入唯一名称，跨设备保存和同步文本。</p>
            </div>

            <div className="grid gap-2.5">
              <GlassInput
                aria-invalid={Boolean(error)}
                aria-label="剪切板名称"
                autoComplete="off"
                className="w-full bg-white text-slate-900"
                clearLabel="清空名称"
                inputClassName="text-sm sm:text-[15px]"
                material="tinted"
                maxLength={64}
                onValueChange={(nextValue) => handleNameChange(nextValue)}
                optics={GLASS_INPUT_OPTICS}
                placeholder="输入名称，留空则自动生成"
                size="lg"
                start={<Key />}
                value={name}
              />
              {error ? (
                <p className="px-1 text-xs font-medium text-red-600" role="alert">
                  {error}
                </p>
              ) : null}
              <p className="flex items-center gap-1 px-1 text-xs text-slate-600">
                <Info className="size-3.5 shrink-0" />
                仅支持英文字母、数字、下划线和短横线（1-64 位），名称就是访问凭证。
              </p>
            </div>

            <GlassButton
              className="w-full bg-primary text-white"
              icon={<ArrowRight />}
              iconPosition="end"
              material="tinted"
              pull={false}
              size="lg"
              type="submit"
            >
              立即进入
            </GlassButton>

            <div className="flex items-center justify-center gap-4 text-sm text-slate-600">
              <span className="flex items-center gap-1">
                <ShieldCheck size={16} className="text-emerald-500" />
                本地加密
              </span>
              <span className="flex items-center gap-1">
                <Zap size={16} className="text-amber-500" />
                快速同步
              </span>
            </div>
          </form>
        </GlassCard>
      </section>
    </main>
  );
}
