import { createOtpWidgetCore, MSG91_ENVIRONMENTS, deriveSettings, resendOptions } from './msg91-otp-core.js';

export { MSG91_ENVIRONMENTS, deriveSettings, resendOptions };

/**
 * TOC Studios adapter around the MSG91 v2.0.0 core, with one documented local retry-state fix.
 * Credentials are fetched from the same-origin runtime config endpoint;
 * no tokenAuth value is stored in this source file.
 */
export async function createTocMsg91Otp({
  identifier = '',
  captchaContainer = null,
  requestVariables = null,
  onState = () => {},
  onSuccess = () => {},
  onFailure = () => {},
} = {}) {
  const response = await fetch('/api/auth/otp/config', {
    credentials: 'same-origin',
    cache: 'no-store',
    headers: { Accept: 'application/json' },
  });
  const config = await response.json().catch(() => ({}));
  if (!response.ok || !config.enabled || !config.widgetId || !config.tokenAuth) {
    throw new Error(config.error || 'MSG91 production widget is not configured on this deployment.');
  }
  if (config.environment !== 'production') {
    throw new Error('TOC Studios MSG91 widget must use the production environment.');
  }

  const core = createOtpWidgetCore({
    widgetId: config.widgetId,
    tokenAuth: config.tokenAuth,
    environment: 'production',
    identifier,
    requestVariables,
    captchaContainer,
    onChange: onState,
    onSuccess,
    onFailure,
  });

  await core.load();
  return Object.freeze({
    load: () => core.load(),
    send: value => core.send(value),
    verify: code => core.verify(code),
    retry: channel => core.retry(channel),
    close: () => core.close(),
    destroy: () => core.destroy(),
    getState: () => core.getState(),
    getWidgetData: () => core.getWidgetData(),
  });
}
