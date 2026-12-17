import { useState } from 'react';
import type { Cv } from '../domain/types';
import { aiErrorMessageKey, bulletsToLines, checkAiInput, type AiErrorCode, type AiField } from '../domain/aiAssist';
import { AI_CONFIG } from '../ai/config';
import { AiError, hasAiConsent, improveText, setAiConsent } from '../ai/aiClient';
import { watchAdForAi } from '../ai/aiAds';
import { useStore } from '../store/StoreProvider';
import { Icon } from './Icon';
import { Callout, Dialog } from './ui';

type Step = 'consent' | 'working' | 'result' | 'error';

/**
 * Кнопка «Покращити з ШІ» і вікно з пропозицією. Надсилається лише текст цього поля.
 * Перед першим використанням показується згода; відповідь ШІ ніколи не підставляється сама.
 */
export function AiButton({
  cv,
  field,
  idPrefix,
  value,
  onChange,
}: {
  cv: Cv;
  field: Exclude<AiField, 'letter'>;
  idPrefix: string;
  value: string;
  onChange: (next: string) => void;
}) {
  const { t } = useStore();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<Step>('consent');
  const [result, setResult] = useState('');
  const [err, setErr] = useState<AiErrorCode | 'ad' | null>(null);

  if (!AI_CONFIG.enabled) return null;

  const run = async (adBonus = false) => {
    const bad = checkAiInput(value, AI_CONFIG);
    if (bad) {
      setErr(bad);
      setStep('error');
      return;
    }
    setStep('working');
    try {
      const out = await improveText(value.trim(), field, cv.lang, adBonus);
      setResult(field === 'bullets' ? bulletsToLines(out) : out);
      setStep('result');
    } catch (e) {
      setErr(e instanceof AiError ? e.code : 'network');
      setStep('error');
    }
  };

  /** Реклама за додаткові запити: після нагороди повторюємо запит із позначкою adBonus. */
  const watchAd = async () => {
    setStep('working');
    const r = await watchAdForAi();
    if (r === 'ok') return run(true);
    setErr(r === 'closed' ? 'limit_user' : 'ad');
    setStep('error');
  };

  const start = () => {
    setResult('');
    setErr(null);
    setOpen(true);
    if (hasAiConsent()) void run();
    else setStep('consent');
  };

  const close = () => setOpen(false);
  const report = `mailto:appvsdeveloper@gmail.com?subject=${encodeURIComponent('CV Maker: AI')}&body=${encodeURIComponent(result)}`;

  return (
    <>
      <button type="button" className="btn sm" id={`${idPrefix}_ai`} onClick={start}>
        <Icon name="plus" size={14} />
        {t('ai_btn')}
      </button>
      {open ? (
        <Dialog
          title={t('ai_title')}
          className="wide"
          titleId={`${idPrefix}_ai_title`}
          onClose={close}
          busy={step === 'working'}
          actions={
            step === 'consent' ? (
              <>
                <button type="button" className="btn" onClick={close}>
                  {t('ai_close')}
                </button>
                <button
                  type="button"
                  className="btn primary"
                  onClick={() => {
                    setAiConsent();
                    void run();
                  }}
                >
                  {t('ai_consent_ok')}
                </button>
              </>
            ) : step === 'result' ? (
              <>
                <button type="button" className="btn" onClick={() => void run()}>
                  {t('ai_retry')}
                </button>
                <button
                  type="button"
                  className="btn primary"
                  onClick={() => {
                    onChange(result);
                    close();
                  }}
                >
                  {t('ai_use')}
                </button>
              </>
            ) : step === 'error' ? (
              <>
                {err === 'limit_user' ? (
                  <button type="button" className="btn" onClick={() => void watchAd()}>
                    {t('ai_watch_ad')}
                  </button>
                ) : null}
                {err && err !== 'too_short' && err !== 'too_long' && err !== 'limit_user' && err !== 'limit_final' && err !== 'limit_ip' ? (
                  <button type="button" className="btn" onClick={() => void run()}>
                    {t('ai_retry')}
                  </button>
                ) : null}
                <button type="button" className="btn primary" onClick={close}>
                  {t('ai_close')}
                </button>
              </>
            ) : (
              <button type="button" className="btn" onClick={close} disabled>
                {t('ai_close')}
              </button>
            )
          }
        >
          {step === 'consent' ? <p className="hint">{t('ai_consent')}</p> : null}
          {step === 'working' ? (
            <p className="hint" role="status">
              {t('ai_working')}
            </p>
          ) : null}
          {step === 'result' ? (
            <>
              <h3>{t('ai_result')}</h3>
              <p style={{ whiteSpace: 'pre-wrap' }}>{result}</p>
              <p className="hint">{t('ai_check')}</p>
              <p className="hint">
                <a href={report}>{t('ai_report')}</a>
              </p>
            </>
          ) : null}
          {step === 'error' && err ? <Callout tone="warn">{t(err === 'ad' ? 'ai_err_ad' : aiErrorMessageKey(err))}</Callout> : null}
        </Dialog>
      ) : null}
    </>
  );
}
