import { useRef, useState } from 'react';
import type { ChangeEvent, FormEvent, ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, ArrowRight, Check, Loader2, Mail } from 'lucide-react';
import { RIDEGUIDE_FORM_URL, submitLead, visitContext } from '../../lib/leads';

/*
 * The RideGuide page's enquiry form. Only name, email and organization are required, to keep it quick;
 * the rest helps the team reply well. Sends to Google Sheets through Apps Script (lib/leads.ts), and
 * falls back to a pre-filled email if that fails, so an enquiry is never lost.
 */

const CONTACT_EMAIL = 'tech@ridescooty.com';
const BLUE = '#3b82f6';
const CTA = '#1d5fd1'; // RideGuide blue dark enough for white text
const INK = '#0a2540';

const ORG_TYPES = ['Transit agency', 'City or region', 'Campus', 'Business', 'Other'] as const;

type Fields = { name: string; email: string; organization: string; role: string; orgType: string; message: string; website: string };
type FieldName = keyof Fields;
type Status = 'idle' | 'sending' | 'sent' | 'failed';

const EMPTY: Fields = { name: '', email: '', organization: '', role: '', orgType: '', message: '', website: '' };
const REQUIRED: FieldName[] = ['name', 'email', 'organization'];
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const validate = (fields: Fields) => {
  const errors: Partial<Record<FieldName, string>> = {};
  if (!fields.name.trim()) errors.name = 'Please tell us your name.';
  if (!fields.email.trim()) errors.email = 'Please add your email so we can reply.';
  else if (!EMAIL_PATTERN.test(fields.email.trim())) errors.email = 'That email doesn’t look quite right.';
  if (!fields.organization.trim()) errors.organization = 'Please add your organization.';
  return errors;
};

const mailtoFor = (fields: Fields) => {
  const lines = [
    `Name: ${fields.name}`,
    `Email: ${fields.email}`,
    `Organization: ${fields.organization}`,
    fields.role && `Role: ${fields.role}`,
    fields.orgType && `Organization type: ${fields.orgType}`,
    fields.message && `\n${fields.message}`,
  ].filter(Boolean);
  const subject = `RideGuide enquiry${fields.organization ? `: ${fields.organization}` : ''}`;
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join('\n'))}`;
};

const fieldClass = (invalid: boolean) =>
  `lead-field block w-full rounded-xl border bg-white px-4 py-3 text-[15px] text-[#0a2540] placeholder:text-[#8a94a3] transition-colors focus:border-[#3b82f6] ${
    invalid ? 'border-[#d92d20]' : 'border-[#d6dbe3] hover:border-[#aab4c3]'
  }`;

const Field = ({ id, label, optional, error, children }: { id: string; label: string; optional?: boolean; error?: string; children: ReactNode }) => (
  <div>
    <label htmlFor={id} className="mb-1.5 flex items-baseline justify-between text-[13px] font-bold" style={{ color: INK }}>
      {label}
      {optional && <span className="text-xs font-medium text-[#6b7686]">Optional</span>}
    </label>
    {children}
    {error && (
      <p id={`${id}-error`} className="mt-1.5 text-[13px] font-medium text-[#b42318]">
        {error}
      </p>
    )}
  </div>
);

export const RideGuideContactForm = () => {
  const [fields, setFields] = useState<Fields>(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<FieldName, string>>>({});
  const [status, setStatus] = useState<Status>('idle');
  const [failure, setFailure] = useState<'not-configured' | 'network' | 'rejected'>('network');
  const formRef = useRef<HTMLFormElement>(null);
  const sentTo = useRef({ name: '', email: '' });

  const update = (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const name = event.target.name as FieldName;
    setFields((current) => ({ ...current, [name]: event.target.value }));
    if (errors[name]) setErrors((current) => ({ ...current, [name]: undefined }));
  };

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (status === 'sending') return;
    const found = validate(fields);
    setErrors(found);
    const firstInvalid = REQUIRED.find((name) => found[name]);
    if (firstInvalid) {
      formRef.current?.querySelector<HTMLElement>(`[name="${firstInvalid}"]`)?.focus();
      return;
    }

    setStatus('sending');
    const trimmed = Object.fromEntries(Object.entries(fields).map(([key, value]) => [key, value.trim()])) as Fields;
    const result = await submitLead(RIDEGUIDE_FORM_URL, { ...trimmed, ...visitContext() });
    if (result.ok) {
      sentTo.current = { name: trimmed.name.split(/\s+/)[0], email: trimmed.email };
      setStatus('sent');
      setFields(EMPTY);
      // For a tag manager, if one is added later.
      (window as { dataLayer?: object[] }).dataLayer?.push({ event: 'rideguide_lead', orgType: trimmed.orgType || 'unspecified' });
    } else {
      if (result.reason === 'not-configured') console.warn('RideGuide form: VITE_RIDEGUIDE_FORM_URL is not set. See apps-script/README.md.');
      setFailure(result.reason);
      setStatus('failed');
    }
  };

  const describedBy = (name: FieldName) => (errors[name] ? `lead-${name}-error` : undefined);

  return (
    <div className="relative overflow-hidden rounded-3xl border border-white/80 border-t-4 bg-[#fffdf3] p-5 sm:p-8" style={{ borderTopColor: BLUE }}>
      <AnimatePresence mode="wait" initial={false}>
        {status === 'sent' ? (
          <motion.div
            key="sent"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="flex min-h-[420px] flex-col items-center justify-center text-center"
            role="status"
          >
            <motion.span
              initial={{ scale: 0.4, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 260, damping: 18, delay: 0.1 }}
              className="grid h-16 w-16 place-items-center rounded-full"
              style={{ background: BLUE }}
            >
              <Check className="h-8 w-8 text-white" strokeWidth={3} />
            </motion.span>
            <h3 className="mt-6 font-display text-2xl font-bold tracking-tight sm:text-3xl" style={{ color: INK }}>
              Thanks{sentTo.current.name ? `, ${sentTo.current.name}` : ''}. Your message is on its way.
            </h3>
            <p className="mt-3 max-w-sm text-[15px] leading-relaxed text-[#4a5567]">
              The SCOOTY team will reply to <span className="font-semibold" style={{ color: INK }}>{sentTo.current.email}</span>.
            </p>
            <button type="button" onClick={() => setStatus('idle')} className="mt-8 text-sm font-bold underline underline-offset-4" style={{ color: INK }}>
              Send another message
            </button>
          </motion.div>
        ) : (
          <motion.form key="form" ref={formRef} onSubmit={onSubmit} noValidate initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-5">
            <div className="grid gap-5 sm:grid-cols-2">
              <Field id="lead-name" label="Name" error={errors.name}>
                <input id="lead-name" name="name" type="text" autoComplete="name" value={fields.name} onChange={update} aria-required aria-invalid={!!errors.name} aria-describedby={describedBy('name')} className={fieldClass(!!errors.name)} placeholder="Your name" />
              </Field>
              <Field id="lead-email" label="Work email" error={errors.email}>
                <input id="lead-email" name="email" type="email" inputMode="email" autoComplete="email" value={fields.email} onChange={update} aria-required aria-invalid={!!errors.email} aria-describedby={describedBy('email')} className={fieldClass(!!errors.email)} placeholder="you@organization.ca" />
              </Field>
              <Field id="lead-organization" label="Organization" error={errors.organization}>
                <input id="lead-organization" name="organization" type="text" autoComplete="organization" value={fields.organization} onChange={update} aria-required aria-invalid={!!errors.organization} aria-describedby={describedBy('organization')} className={fieldClass(!!errors.organization)} placeholder="Agency, city, campus or company" />
              </Field>
              <Field id="lead-role" label="Role" optional>
                <input id="lead-role" name="role" type="text" autoComplete="organization-title" value={fields.role} onChange={update} className={fieldClass(false)} placeholder="Your title" />
              </Field>
            </div>

            <fieldset>
              <legend className="mb-2 flex w-full items-baseline justify-between text-[13px] font-bold" style={{ color: INK }}>
                I’m with a…
                <span className="text-xs font-medium text-[#6b7686]">Optional</span>
              </legend>
              <div className="flex flex-wrap gap-2">
                {ORG_TYPES.map((type) => (
                  <label key={type} className="cursor-pointer">
                    <input type="radio" name="orgType" value={type} checked={fields.orgType === type} onChange={update} className="peer sr-only" />
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#d6dbe3] bg-white px-4 py-2 text-sm font-semibold text-[#2b3a4f] transition-colors hover:border-[#aab4c3] peer-checked:border-[#0a2540] peer-checked:bg-[#0a2540] peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-[#3b82f6] peer-focus-visible:ring-offset-2">
                      {type}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            <Field id="lead-message" label="Message" optional>
              <textarea id="lead-message" name="message" rows={4} value={fields.message} onChange={update} className={`${fieldClass(false)} resize-y`} placeholder="What would you like RideGuide to help your riders with?" />
            </Field>

            {/* Honeypot: hidden from people and screen readers, so only a bot fills it in. */}
            <div aria-hidden className="absolute -left-[9999px] top-auto h-px w-px overflow-hidden">
              <label htmlFor="lead-website">Website</label>
              <input id="lead-website" name="website" type="text" tabIndex={-1} autoComplete="off" value={fields.website} onChange={update} />
            </div>

            <AnimatePresence>
              {status === 'failed' && (
                <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                  <div role="alert" className="flex gap-3 rounded-2xl border border-[#f4c7c3] bg-[#fef3f2] p-4 text-sm text-[#7a271a]">
                    <AlertCircle className="mt-0.5 h-5 w-5 flex-shrink-0 text-[#d92d20]" />
                    <div>
                      <p className="font-bold">
                        {failure === 'rejected' ? 'We couldn’t accept that message.' : 'We couldn’t send your message just now.'}
                      </p>
                      <p className="mt-1 leading-relaxed">
                        Please try again, or{' '}
                        <a href={mailtoFor(fields)} className="font-bold underline underline-offset-2">email it to {CONTACT_EMAIL}</a>{' '}
                        — we’ve filled in the details for you.
                      </p>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <button
              type="submit"
              disabled={status === 'sending'}
              className="group inline-flex h-14 w-full items-center justify-center gap-2 rounded-full px-6 text-base font-bold text-white transition-[filter,transform] hover:brightness-110 active:scale-[0.99] disabled:cursor-wait disabled:opacity-80"
              style={{ background: CTA }}
            >
              {status === 'sending' ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" />
                  Sending…
                </>
              ) : (
                <>
                  Start the conversation
                  <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-0.5" />
                </>
              )}
            </button>

            <p className="flex items-center justify-center gap-2 text-center text-[13px] text-[#4a5567]">
              <Mail className="h-4 w-4" />
              Prefer email?{' '}
              <a href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent('RideGuide enquiry')}`} className="font-bold underline underline-offset-2" style={{ color: INK }}>
                {CONTACT_EMAIL}
              </a>
            </p>
          </motion.form>
        )}
      </AnimatePresence>
    </div>
  );
};
