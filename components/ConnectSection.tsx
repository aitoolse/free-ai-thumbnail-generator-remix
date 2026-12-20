import React, { useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Loader2,
  Plug,
  Terminal,
} from 'lucide-react';

const LIVE_BASE_URL = 'https://ai-thumbnail-generator.aitoolse.com';
const MCP_ENDPOINT = `${LIVE_BASE_URL}/api/mcp`;
const REST_ENDPOINT = `${LIVE_BASE_URL}/api/v1/generate`;

const TEST_INPUT = {
  videoTitle: 'simple home cooking tips',
  overlayText: 'সহজ রান্না',
  aspectRatio: '16:9',
};

const EXAMPLE_JSON = JSON.stringify(
  {
    jsonrpc: '2.0',
    id: 1,
    method: 'tools/call',
    params: {
      name: 'generate_thumbnail',
      arguments: TEST_INPUT,
    },
  },
  null,
  2
);

interface TestResultState {
  source: 'mcp' | 'rest';
  ok: boolean;
  statusLabel: string;
  message: string;
  imageDataUrl?: string;
  deepLinkUrl?: string;
  specSummary?: string;
}

function isSafeImageDataUrl(url: unknown): url is string {
  return (
    typeof url === 'string' &&
    /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(url)
  );
}

function isSafeHttpUrl(url: unknown): url is string {
  if (typeof url !== 'string') return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function toLocalDeepLink(url: string): string {
  try {
    const parsed = new URL(url);
    return parsed.search ? `/?${parsed.search.slice(1)}` : '/';
  } catch {
    return '/';
  }
}

const ConnectSection: React.FC = () => {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [runningSource, setRunningSource] = useState<'mcp' | 'rest' | null>(null);
  const [testResult, setTestResult] = useState<TestResultState | null>(null);

  const handleCopy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 1800);
    } catch {
      // Clipboard unavailable in restricted contexts
    }
  };

  const runMcpTest = async () => {
    if (runningSource) return;
    setRunningSource('mcp');
    setTestResult(null);

    try {
      const response = await fetch('/api/mcp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method: 'tools/call',
          params: {
            name: 'generate_thumbnail',
            arguments: TEST_INPUT,
          },
        }),
      });

      const data = await response.json().catch(() => null);
      if (!data) {
        setTestResult({
          source: 'mcp',
          ok: false,
          statusLabel: `HTTP ${response.status}`,
          message: 'Received a non-JSON response from /api/mcp.',
        });
        return;
      }

      if (data.error) {
        setTestResult({
          source: 'mcp',
          ok: false,
          statusLabel: `HTTP ${response.status} · JSON-RPC ${data.error.code}`,
          message: String(data.error.message || 'MCP request failed.'),
        });
        return;
      }

      const result = data.result;
      const sc = result?.structuredContent;
      const spec = sc?.spec;
      const deepLinkUrl = isSafeHttpUrl(sc?.deepLinkUrl) ? sc.deepLinkUrl : undefined;
      const specSummary = spec
        ? `${spec.width}×${spec.height} (${spec.aspectRatio}) · Overlay (not baked in): ${spec.overlayText || 'none'}`
        : undefined;

      if (result?.isError || !sc?.ok) {
        const textMsg =
          sc?.error?.message ||
          result?.content?.[0]?.text ||
          'Upstream image generation failed.';
        setTestResult({
          source: 'mcp',
          ok: false,
          statusLabel: `HTTP ${response.status} · isError: true`,
          message: String(textMsg),
          deepLinkUrl,
          specSummary,
        });
        return;
      }

      setTestResult({
        source: 'mcp',
        ok: true,
        statusLabel: `HTTP ${response.status} · ${sc.mimeType || 'image'} · overlayBakedIn: false`,
        message:
          'Real AI background returned via MCP. Exact Bangla overlay is NOT baked into this image — open the deep link below to apply it on the canvas.',
        imageDataUrl: isSafeImageDataUrl(sc.imageDataUrl) ? sc.imageDataUrl : undefined,
        deepLinkUrl,
        specSummary,
      });
    } catch {
      setTestResult({
        source: 'mcp',
        ok: false,
        statusLabel: 'Network error',
        message: 'Could not reach /api/mcp. Please check connectivity and try again.',
      });
    } finally {
      setRunningSource(null);
    }
  };

  const runRestTest = async () => {
    if (runningSource) return;
    setRunningSource('rest');
    setTestResult(null);

    try {
      const response = await fetch('/api/v1/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(TEST_INPUT),
      });

      const data = await response.json().catch(() => null);
      if (!data) {
        setTestResult({
          source: 'rest',
          ok: false,
          statusLabel: `HTTP ${response.status}`,
          message: 'Received a non-JSON response from /api/v1/generate.',
        });
        return;
      }

      const spec = data.spec;
      const deepLinkUrl = isSafeHttpUrl(data.deepLinkUrl) ? data.deepLinkUrl : undefined;
      const specSummary = spec
        ? `${spec.width}×${spec.height} (${spec.aspectRatio}) · Overlay (not baked in): ${spec.overlayText || 'none'}`
        : undefined;

      if (!response.ok || !data.ok) {
        setTestResult({
          source: 'rest',
          ok: false,
          statusLabel: `HTTP ${response.status}${data.error?.code ? ` · ${data.error.code}` : ''}`,
          message: String(data.error?.message || 'REST generation request failed.'),
          deepLinkUrl,
          specSummary,
        });
        return;
      }

      setTestResult({
        source: 'rest',
        ok: true,
        statusLabel: `HTTP ${response.status} · ${data.mimeType || 'image'} · overlayBakedIn: false`,
        message:
          'Real AI background returned via REST. Exact Bangla overlay is NOT baked into this image — open the deep link below to apply it on the canvas.',
        imageDataUrl: isSafeImageDataUrl(data.imageDataUrl) ? data.imageDataUrl : undefined,
        deepLinkUrl,
        specSummary,
      });
    } catch {
      setTestResult({
        source: 'rest',
        ok: false,
        statusLabel: 'Network error',
        message: 'Could not reach /api/v1/generate. Please check connectivity and try again.',
      });
    } finally {
      setRunningSource(null);
    }
  };

  return (
    <section
      id="connect"
      aria-label="Connect — MCP & API"
      className="bg-white dark:bg-slate-950 border-t border-slate-100 dark:border-slate-800 py-10 transition-colors"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-white dark:bg-slate-900 p-5 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
            <div>
              <h2 className="text-base font-heading font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Plug className="w-4 h-4 text-brand" />
                Connect — MCP &amp; API
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Connect agents or apps via stateless MCP (JSON-RPC 2.0) or REST. Returned images are text-free AI backgrounds; exact overlay text (including Bangla) renders in the UI canvas via deep link.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
              <a
                href="/mcp.json"
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-brand transition-colors inline-flex items-center gap-1"
              >
                mcp.json <ExternalLink className="w-3 h-3" />
              </a>
              <a
                href="/openapi.json"
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-brand transition-colors inline-flex items-center gap-1"
              >
                openapi.json <ExternalLink className="w-3 h-3" />
              </a>
              <a
                href="/llms.txt"
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-brand transition-colors inline-flex items-center gap-1"
              >
                llms.txt <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wide">
                  MCP Endpoint (POST JSON-RPC 2.0)
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy('mcp', MCP_ENDPOINT)}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-brand hover:underline"
                >
                  {copiedKey === 'mcp' ? (
                    <>
                      <Check className="w-3.5 h-3.5" /> Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" /> Copy
                    </>
                  )}
                </button>
              </div>
              <code className="block text-xs text-slate-900 dark:text-slate-100 break-all font-mono">
                {MCP_ENDPOINT}
              </code>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Tools: <code>generate_thumbnail_spec</code> (30/10min) · <code>generate_thumbnail</code> (5/10min shared)
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wide">
                  REST Endpoint (POST JSON)
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy('rest', REST_ENDPOINT)}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-brand hover:underline"
                >
                  {copiedKey === 'rest' ? (
                    <>
                      <Check className="w-3.5 h-3.5" /> Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" /> Copy
                    </>
                  )}
                </button>
              </div>
              <code className="block text-xs text-slate-900 dark:text-slate-100 break-all font-mono">
                {REST_ENDPOINT}
              </code>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Limit: 5 requests/10min/IP (shared with MCP) · Body cap: 2MB
              </p>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1.5 uppercase tracking-wide">
                <Terminal className="w-3.5 h-3.5 text-brand" />
                Example MCP JSON-RPC request
              </span>
              <button
                type="button"
                onClick={() => handleCopy('example', EXAMPLE_JSON)}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-brand hover:underline"
              >
                {copiedKey === 'example' ? (
                  <>
                    <Check className="w-3.5 h-3.5" /> Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" /> Copy
                  </>
                )}
              </button>
            </div>
            <pre className="text-[11px] leading-relaxed text-slate-800 dark:text-slate-200 overflow-x-auto font-mono">
              {EXAMPLE_JSON}
            </pre>
          </div>

          <div className="space-y-3 pt-1">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={runningSource !== null}
                onClick={runMcpTest}
                className="px-4 py-2.5 rounded-xl bg-brand text-white text-xs font-bold hover:bg-brand-hover transition-colors disabled:opacity-60 disabled:cursor-not-allowed inline-flex items-center gap-2"
              >
                {runningSource === 'mcp' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Test MCP generation
              </button>
              <button
                type="button"
                disabled={runningSource !== null}
                onClick={runRestTest}
                className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 text-xs font-bold hover:border-brand transition-colors disabled:opacity-60 disabled:cursor-not-allowed inline-flex items-center gap-2"
              >
                {runningSource === 'rest' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Test REST generation
              </button>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Each test sends a real generation request (<code>videoTitle: &quot;simple home cooking tips&quot;</code>, <code>overlayText: &quot;সহজ রান্না&quot;</code>, <code>16:9</code>) and consumes one generation from your shared 5/10min quota. Overlay text is applied in the UI canvas — it is not baked into the returned image.
            </p>

            {testResult && (
              <div
                role={testResult.ok ? 'status' : 'alert'}
                className={`p-4 rounded-xl border text-xs space-y-3 ${
                  testResult.ok
                    ? 'bg-green-50 dark:bg-green-950/25 border-green-200 dark:border-green-800 text-green-900 dark:text-green-200'
                    : 'bg-red-50 dark:bg-red-950/25 border-red-200 dark:border-red-800 text-red-700 dark:text-red-300'
                }`}
              >
                <div className="flex items-start gap-2">
                  {testResult.ok ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-brand" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-500" />
                  )}
                  <div className="space-y-1">
                    <div className="font-bold">
                      {testResult.source === 'mcp' ? 'MCP' : 'REST'} · {testResult.statusLabel}
                    </div>
                    <p>{testResult.message}</p>
                    {testResult.specSummary && (
                      <p className="text-[11px] opacity-90">{testResult.specSummary}</p>
                    )}
                  </div>
                </div>

                {testResult.imageDataUrl && (
                  <div className="max-w-xs overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-900">
                    <img
                      src={testResult.imageDataUrl}
                      alt="Generated text-free AI thumbnail background"
                      className="w-full aspect-video object-cover block"
                    />
                  </div>
                )}

                {testResult.deepLinkUrl && (
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <a
                      href={toLocalDeepLink(testResult.deepLinkUrl)}
                      className="inline-flex items-center gap-1.5 font-bold text-brand hover:underline"
                    >
                      Open prefilled in this UI
                    </a>
                    <a
                      href={testResult.deepLinkUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] opacity-85 hover:underline break-all"
                    >
                      {testResult.deepLinkUrl} <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};

export default ConnectSection;
