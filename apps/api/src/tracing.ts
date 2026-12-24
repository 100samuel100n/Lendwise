/**
 * OpenTelemetry bootstrap (loaded first: `node -r ./dist/tracing.js dist/main.js`).
 * Exports traces to any OTLP-compatible backend. Request bodies and headers are never captured as span attributes.
 */
import { NodeSDK } from '@opentelemetry/sdk-node';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-http';
import { getNodeAutoInstrumentations } from '@opentelemetry/auto-instrumentations-node';

if (process.env.OTEL_EXPORTER_OTLP_ENDPOINT) {
  const sdk = new NodeSDK({
    serviceName: process.env.OTEL_SERVICE_NAME ?? 'lending-api',
    traceExporter: new OTLPTraceExporter({ url: `${process.env.OTEL_EXPORTER_OTLP_ENDPOINT.replace(/\/$/, '')}/v1/traces` }),
    instrumentations: [getNodeAutoInstrumentations({ '@opentelemetry/instrumentation-fs': { enabled: false }, '@opentelemetry/instrumentation-http': { ignoreIncomingRequestHook: (r) => (r.url ?? '').startsWith('/health') } })],
  });
  sdk.start();
  process.on('SIGTERM', () => sdk.shutdown().finally(() => process.exit(0)));
}
if (process.env.SENTRY_DSN) {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const Sentry = require('@sentry/node');
  Sentry.init({
    dsn: process.env.SENTRY_DSN, environment: process.env.APP_ENV, tracesSampleRate: 0.05, sendDefaultPii: false,
    beforeSend(event: any) { // strip anything that could carry personal / financial data
      if (event.request) { delete event.request.data; delete event.request.cookies; if (event.request.headers) { delete event.request.headers.cookie; delete event.request.headers.authorization; } }
      if (event.user) event.user = { id: event.user.id };
      return event;
    },
  });
}
