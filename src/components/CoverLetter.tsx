import { useState } from 'react';
import type { Cv } from '../domain/types';
import { LETTER_GENDERS, LETTER_LIMITS, aiErrorMessageKey, appendSignature, buildCvDigest, canWriteLetter, letterNeedsGender, type AiErrorCode, type LetterGender } from '../domain/aiAssist';
import { AI_CONFIG } from '../ai/config';
import { watchAdForAi } from '../ai/aiAds';
import { AiError, hasLetterConsent, loadLetterGender, saveLetterGender, setLetterConsent, writeLetter } from '../ai/aiClient';
import { useStore } from '../store/StoreProvider';
import { Icon } from './Icon';
import { Area, Callout, Dialog, Field, Segmented } from './ui';

type Step = 'form' | 'consent' | 'working' | 'result' | 'error';

/**
 * Блок «Супровідний лист»: компанія й текст вакансії (необов'язково) → лист мовою документа.
 * Лист не зберігається в додатку: його можна відредагувати, скопіювати або надіслати через «Поділитися».
 * Імені, телефону й пошти модель не отримує; підпис додає сам додаток.
 */
export function CoverLetterBlock({ cv }: { cv: Cv }) {
  const { t } = useStore();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<Step>('form');
  const [company, setCompany] = useState('');
  const [job, setJob] = useState('');
  const [letter, setLetter] = useState('');
  const [err, setErr] = useState<AiErrorCode | 'ad' | null>(null);
  const [copied, setCopied] = useState(false);
  const [gender, setGender] = useState<LetterGender>(loadLetterGender);

  if (!AI_CONFIG.enabled) return null;
  const ready = canWriteLetter(cv);

  const run = async (adBonus = false) => {
    setStep('working');
    try {
      const out = await writeLetter(buildCvDigest(cv), job.trim(), company.trim(), cv.lang, letterNeedsGender(cv.lang) ? gender : 'n', adBonus);
      setLetter(appendSignature(out, cv.data.basics.name));
      setCopied(false);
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

  const generate = () => {
    if (job.trim().length > LETTER_LIMITS.maxJob) {
      setErr('too_long');
      setStep('error');
      return;
    }
    if (hasLetterConsent()) void run();
    else setStep('consent');
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(letter);
      setCopied(true);
    } catch {
      /* буфер недоступний: лишається кнопка «Поділитися» */
    }
  };

  const share = async () => {
    try {
      const { Share } = await import('@capacitor/share');
      await Share.share({ text: letter, dialogTitle: t('cl_title') });
    } catch {
      /* користувач закрив вікно «Поділитися» або воно недоступне в браузері */
    }
  };

  const report = `mailto:appvsdeveloper@gmail.com?subject=${encodeURIComponent('CV Maker: AI')}&body=${encodeURIComponent(letter)}`;
  const retryable = err !== null && err !== 'too_short' && err !== 'too_long' && err !== 'limit_user' && err !== 'limit_final' && err !== 'limit_ip' && err !== 'ad';

  return (
    <div className="cl-block">
      <p className="hint">{t('cl_hint')}</p>
      <button
        type="button"
        className="btn"
        id="cl_open"
        disabled={!ready}
        onClick={() => {
          setStep('form');
          setErr(null);
          setOpen(true);
        }}
      >
        <Icon name="plus" size={16} />
        {t('cl_btn')}
      </button>
      {!ready ? <p className="hint">{t('cl_need_cv')}</p> : null}
      {open ? (
        <Dialog
          title={t('cl_title')}
          className="wide"
          titleId="cl_title"
          onClose={() => setOpen(false)}
          busy={step === 'working'}
          actions={
            step === 'form' ? (
              <>
                <button type="button" className="btn" onClick={() => setOpen(false)}>
                  {t('ai_close')}
                </button>
                <button type="button" className="btn primary" onClick={generate}>
                  {t('cl_generate')}
                </button>
              </>
            ) : step === 'consent' ? (
              <>
                <button type="button" className="btn" onClick={() => setStep('form')}>
                  {t('ai_close')}
                </button>
                <button
                  type="button"
                  className="btn primary"
                  onClick={() => {
                    setLetterConsent();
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
                <button type="button" className="btn" onClick={() => void share()}>
                  {t('cl_share')}
                </button>
                <button type="button" className="btn primary" onClick={() => void copy()}>
                  {copied ? t('cl_copied') : t('cl_copy')}
                </button>
              </>
            ) : step === 'error' ? (
              <>
                {err === 'limit_user' ? (
                  <button type="button" className="btn" onClick={() => void watchAd()}>
                    {t('ai_watch_ad')}
                  </button>
                ) : null}
                {retryable ? (
                  <button type="button" className="btn" onClick={() => void run()}>
                    {t('ai_retry')}
                  </button>
                ) : null}
                <button type="button" className="btn primary" onClick={() => setStep('form')}>
                  {t('ai_close')}
                </button>
              </>
            ) : (
              <button type="button" className="btn" disabled>
                {t('ai_close')}
              </button>
            )
          }
        >
          {step === 'form' ? (
            <>
              <Field id="cl_company" label={t('cl_company')} value={company} maxLength={LETTER_LIMITS.maxCompany} onChange={setCompany} />
              <Area id="cl_job" label={t('cl_job')} rows={6} value={job} onChange={setJob} counter={{ text: `${job.length}/${LETTER_LIMITS.maxJob}`, ok: job.length <= LETTER_LIMITS.maxJob }} />
              <p className="hint">{t('cl_job_hint')}</p>
              {letterNeedsGender(cv.lang) ? (
                <>
                  <Segmented<LetterGender>
                    label={t('cl_gender')}
                    value={gender}
                    options={LETTER_GENDERS.map((g) => ({ value: g, label: t(`cl_gender_${g}` as const) }))}
                    onChange={(g) => {
                      setGender(g);
                      saveLetterGender(g);
                    }}
                  />
                  <p className="hint">{t('cl_gender_hint')}</p>
                </>
              ) : null}
            </>
          ) : null}
          {step === 'consent' ? <p className="hint">{t('cl_consent')}</p> : null}
          {step === 'working' ? (
            <p className="hint" role="status">
              {t('ai_working')}
            </p>
          ) : null}
          {step === 'result' ? (
            <>
              <Area id="cl_text" label={t('ai_result')} rows={14} value={letter} onChange={setLetter} />
              <p className="hint">{t('cl_edit_hint')}</p>
              <p className="hint">{t('ai_check')}</p>
              <p className="hint">
                <a href={report}>{t('ai_report')}</a>
              </p>
            </>
          ) : null}
          {step === 'error' && err ? <Callout tone="warn">{t(err === 'ad' ? 'ai_err_ad' : aiErrorMessageKey(err))}</Callout> : null}
        </Dialog>
      ) : null}
    </div>
  );
}
