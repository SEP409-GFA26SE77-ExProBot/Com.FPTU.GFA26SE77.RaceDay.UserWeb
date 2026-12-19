import type { NextRequest } from "next/server";

const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;

// Only log known paths. Other routes can contain account numbers, email or file IDs.
function diagnosticPath(endpoint: string, request: NextRequest) {
  const event = "/api/v1/event";
  if (endpoint === event + "/distances") {
    const id = request.nextUrl.searchParams.get("eventId");
    return id && uuid.test(id) ? endpoint + "?eventId=" + id : endpoint;
  }
  if (endpoint.startsWith(event + "/") && uuid.test(endpoint.slice(event.length + 1))) return endpoint;
  if ([event, event + "/registrations/mine", event + "/notifications/me", "/api/v1/iam/me"].includes(endpoint)) {
    return endpoint;
  }
  return endpoint.split("/").slice(0, 3).join("/") + "/[redacted]";
}

function describe(error: unknown, depth = 0): Record<string, unknown> | undefined {
  if (!(error instanceof Error) || depth > 2) return;
  const code = "code" in error && typeof error.code === "string" && /^[A-Z0-9_]+$/.test(error.code)
    ? error.code : undefined;
  // Do not serialize exceptions, URLs, JWT parsing failures or upstream response text.
  const message = /^(fetch failed|terminated|other side closed|This operation was aborted|The operation was aborted due to timeout|aborted|socket hang up|read ECONNRESET|connect E[A-Z]+ [\da-f.:[\]]+|getaddrinfo E[A-Z]+ [\w.-]+)$/i.test(error.message)
    ? error.message : code ?? "[redacted]";
  return {
    name: error.name, message, code,
    cause: describe(error.cause, depth + 1),
    errors: error instanceof AggregateError ? error.errors.map((e) => describe(e, depth + 1)) : undefined,
  };
}

export function proxyDiagnostics(request: NextRequest, endpoint: string, origin: string) {
  const started = performance.now();
  const requestId = crypto.randomUUID();
  const info = {
    requestId, method: request.method, path: diagnosticPath(endpoint, request),
    origin: URL.canParse(origin) ? new URL(origin).origin : "[invalid]",
  };

  function log(stage: string, upstreamStatus: number | null, status: number, error?: unknown) {
    const entry = JSON.stringify({
      ...info, stage, upstreamStatus, status, aborted: request.signal.aborted,
      durationMs: Math.round(performance.now() - started), error: describe(error),
    });
    if (error && !request.signal.aborted) console.warn("[backend-proxy]", entry);
    else console.info("[backend-proxy]", entry);
  }

  // Keep backpressure and propagate read errors to the consumer. A streaming failure
  // after headers have been sent cannot be converted into a different HTTP status.
  function observe(body: ReadableStream<Uint8Array>, status: number) {
    const stream = new TransformStream<Uint8Array, Uint8Array>();
    void body.pipeTo(stream.writable).then(
      () => log("response-complete", status, status),
      (error) => log("response-stream", status, status, error)
    );
    return stream.readable;
  }

  return { requestId, log, observe };
}
