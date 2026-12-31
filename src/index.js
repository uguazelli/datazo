const MAX_BODY_BYTES = 16 * 1024;

const ALLOWED_PLANS = new Set([
  'Free 25-Lead Sample',
  '500 Leads - $350',
  '1,000 Leads - $600',
  'Weekly Retainer - $500/mo',
]);

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const JSON_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
};

function jsonResponse(body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...JSON_HEADERS, ...extraHeaders },
  });
}

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

async function readBoundedText(request, maxBytes) {
  const declaredLength = request.headers.get('content-length');
  if (declaredLength !== null) {
    const parsedLength = Number(declaredLength);
    if (Number.isFinite(parsedLength) && parsedLength > maxBytes) {
      return { tooLarge: true, text: '' };
    }
  }

  if (!request.body) {
    return { tooLarge: false, text: '' };
  }

  const reader = request.body.getReader();
  const chunks = [];
  let totalBytes = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }
    totalBytes += value.byteLength;
    if (totalBytes > maxBytes) {
      await reader.cancel();
      return { tooLarge: true, text: '' };
    }
    chunks.push(value);
  }

  const combined = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }

  return {
    tooLarge: false,
    text: new TextDecoder().decode(combined),
  };
}

function validateLeadPayload(payload) {
  const name = typeof payload?.name === 'string' ? payload.name.trim() : '';
  const email = typeof payload?.email === 'string' ? payload.email.trim().toLowerCase() : '';
  const plan = typeof payload?.plan === 'string' ? payload.plan.trim() : '';
  const icp = typeof payload?.icp === 'string' ? payload.icp.trim() : '';
  const honeypot = typeof payload?.company_website === 'string' ? payload.company_website.trim() : '';
  const turnstileToken =
    typeof payload?.turnstileToken === 'string'
      ? payload.turnstileToken.trim()
      : typeof payload?.['cf-turnstile-response'] === 'string'
        ? payload['cf-turnstile-response'].trim()
        : '';

  const fieldErrors = {};

  if (!name || name.length < 2 || name.length > 120) {
    fieldErrors.name = 'Please enter your name (2–120 characters).';
  }
  if (!email || email.length > 254 || !EMAIL_REGEX.test(email)) {
    fieldErrors.email = 'Please enter a valid work email address.';
  }
  if (!ALLOWED_PLANS.has(plan)) {
    fieldErrors.plan = 'Please choose one of the available plan options.';
  }
  if (!icp || icp.length < 10 || icp.length > 4000) {
    fieldErrors.icp = 'Please describe your ideal customer and buying signals (10–4,000 characters).';
  }

  return {
    data: { name, email, plan, icp, honeypot, turnstileToken },
    fieldErrors,
  };
}

async function verifyTurnstile(secret, token, remoteIp) {
  if (!token) {
    return false;
  }

  const formData = new FormData();
  formData.append('secret', secret);
  formData.append('response', token);
  if (remoteIp) {
    formData.append('remoteip', remoteIp);
  }

  const verifyResponse = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    body: formData,
  });

  if (!verifyResponse.ok) {
    return false;
  }

  const result = await verifyResponse.json();
  return result?.success === true;
}

function buildLeadNotificationEmail({ name, email, plan, icp, requestId, timestamp, country }) {
  const locationLine = country ? `${country}` : 'Unknown';

  const text = [
    'New Datazo Lead Request',
    '-----------------------',
    `Request ID: ${requestId}`,
    `Submitted:  ${timestamp}`,
    `Country:    ${locationLine}`,
    '',
    `Name:       ${name}`,
    `Work Email: ${email}`,
    `Plan:       ${plan}`,
    '',
    'Ideal Customer & Buying Signals:',
    icp,
    '',
    'Reply directly to this email to respond to the prospect.',
  ].join('\n');

  const safeName = escapeHtml(name);
  const safeEmail = escapeHtml(email);
  const safePlan = escapeHtml(plan);
  const safeIcp = escapeHtml(icp).replaceAll('\n', '<br>');
  const safeId = escapeHtml(requestId);
  const safeTime = escapeHtml(timestamp);
  const safeCountry = escapeHtml(locationLine);

  const html = `<!DOCTYPE html>
<html lang="en">
<body style="margin:0;padding:24px;background:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
  <div style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;padding:28px;">
    <h1 style="margin:0 0 6px;font-size:18px;font-weight:600;color:#0f172a;">New Datazo Lead Request</h1>
    <p style="margin:0 0 20px;font-size:13px;color:#64748b;">Request ID: ${safeId} &middot; ${safeTime} &middot; ${safeCountry}</p>
    <table role="presentation" style="width:100%;border-collapse:collapse;margin-bottom:20px;">
      <tr>
        <td style="padding:8px 0;border-bottom:1px solid #f1f5f9;font-size:13px;color:#64748b;width:130px;">Name</td>
        <td style="padding:8px 0;border-bottom:1px solid #f1f5f9;font-size:14px;font-weight:500;color:#0f172a;">${safeName}</td>
      </tr>
      <tr>
        <td style="padding:8px 0;border-bottom:1px solid #f1f5f9;font-size:13px;color:#64748b;">Work Email</td>
        <td style="padding:8px 0;border-bottom:1px solid #f1f5f9;font-size:14px;color:#2563eb;"><a href="mailto:${safeEmail}" style="color:#2563eb;text-decoration:none;">${safeEmail}</a></td>
      </tr>
      <tr>
        <td style="padding:8px 0;border-bottom:1px solid #f1f5f9;font-size:13px;color:#64748b;">Plan Interest</td>
        <td style="padding:8px 0;border-bottom:1px solid #f1f5f9;font-size:14px;font-weight:500;color:#0f172a;">${safePlan}</td>
      </tr>
    </table>
    <p style="margin:0 0 8px;font-size:13px;font-weight:600;color:#475569;">Ideal Customer &amp; Buying Signals</p>
    <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:14px;font-size:14px;line-height:1.6;color:#0f172a;">${safeIcp}</div>
    <p style="margin:20px 0 0;font-size:12px;color:#64748b;">Reply directly to this email to reach ${safeName}.</p>
  </div>
</body>
</html>`;

  return { text, html };
}

function buildLeadConfirmationEmail({ name, plan, icp, requestId }) {
  const safeName = escapeHtml(name);
  const safePlan = escapeHtml(plan);
  const safeIcp = escapeHtml(icp).replaceAll('\n', '<br>');
  const safeId = escapeHtml(requestId);

  const text = [
    `Hi ${name},`,
    '',
    'We received your Datazo lead request and your 25 free verified leads are queued.',
    'Expect your Google Sheet and CSV within 24 hours.',
    '',
    `Plan Interest: ${plan}`,
    `Request ID: ${requestId}`,
    '',
    'Your criteria:',
    icp,
    '',
    'Simply reply to this email if you want to add job titles, geographies, or a suppression list.',
    '',
    '— Datazo (https://datazo.io)',
  ].join('\n');

  const html = `<!DOCTYPE html>
<html lang="en">
<body style="margin:0;padding:24px;background:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
  <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;padding:28px;">
    <h1 style="margin:0 0 12px;font-size:18px;font-weight:600;color:#0f172a;">Your 25 free leads are queued</h1>
    <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#475569;">Hi ${safeName}, we received your request for <strong>${safePlan}</strong>. We'll deliver 25 verified, signal-enriched leads as a Google Sheet and CSV within 24 hours.</p>
    <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:14px;font-size:13px;line-height:1.55;color:#0f172a;">${safeIcp}</div>
    <p style="margin:18px 0 0;font-size:13px;line-height:1.55;color:#64748b;">Reply to this email anytime to share extra filters or a suppression list. Reference ID: ${safeId}.</p>
  </div>
</body>
</html>`;

  return { text, html };
}

async function handleLeadRequest(request, env, ctx) {
  if (request.method !== 'POST') {
    return jsonResponse(
      { ok: false, error: 'Method not allowed. Use POST.' },
      405,
      { Allow: 'POST' }
    );
  }

  let rawBody;
  try {
    const bodyResult = await readBoundedText(request, MAX_BODY_BYTES);
    if (bodyResult.tooLarge) {
      return jsonResponse({ ok: false, error: 'Request payload is too large.' }, 413);
    }
    rawBody = bodyResult.text;
  } catch (error) {
    console.error(
      JSON.stringify({
        event: 'lead_request_body_error',
        error: error instanceof Error ? error.message : String(error),
      })
    );
    return jsonResponse({ ok: false, error: 'Could not read request body.' }, 400);
  }

  let payload;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return jsonResponse({ ok: false, error: 'Invalid JSON request body.' }, 400);
  }

  const { data, fieldErrors } = validateLeadPayload(payload);
  const requestId = crypto.randomUUID();

  // Silent success on honeypot submissions to deter automated spam without tipping off bots
  if (data.honeypot.length > 0) {
    console.log(JSON.stringify({ event: 'honeypot_triggered', requestId }));
    return jsonResponse({ ok: true, id: requestId }, 200);
  }

  if (Object.keys(fieldErrors).length > 0) {
    return jsonResponse(
      {
        ok: false,
        error: 'Please check the highlighted fields and try again.',
        fieldErrors,
      },
      400
    );
  }

  // Optional Cloudflare Turnstile enforcement when secret is provisioned
  if (env.TURNSTILE_SECRET_KEY) {
    const remoteIp = request.headers.get('CF-Connecting-IP') || '';
    try {
      const turnstileValid = await verifyTurnstile(
        env.TURNSTILE_SECRET_KEY,
        data.turnstileToken,
        remoteIp
      );
      if (!turnstileValid) {
        console.log(JSON.stringify({ event: 'turnstile_rejected', requestId }));
        return jsonResponse(
          { ok: false, error: 'Verification check failed. Please refresh and try again.' },
          403
        );
      }
    } catch (error) {
      console.error(
        JSON.stringify({
          event: 'turnstile_verify_error',
          requestId,
          error: error instanceof Error ? error.message : String(error),
        })
      );
      return jsonResponse(
        { ok: false, error: 'Verification service is temporarily unavailable.' },
        503
      );
    }
  }

  const toEmail = env.LEAD_TO_EMAIL || 'hello@datazo.io';
  const fromEmail = env.LEAD_FROM_EMAIL || 'leads@datazo.io';
  const fromName = env.LEAD_FROM_NAME || 'Datazo Lead Intake';
  const timestamp = new Date().toISOString();
  const country = request.cf?.country || '';

  const { text, html } = buildLeadNotificationEmail({
    name: data.name,
    email: data.email,
    plan: data.plan,
    icp: data.icp,
    requestId,
    timestamp,
    country,
  });

  if (!env.EMAIL || typeof env.EMAIL.send !== 'function') {
    console.error(JSON.stringify({ event: 'email_binding_missing', requestId }));
    return jsonResponse(
      { ok: false, error: 'Email delivery is not configured yet.' },
      503
    );
  }

  try {
    const sendResult = await env.EMAIL.send({
      to: toEmail,
      from: { email: fromEmail, name: fromName },
      replyTo: { email: data.email, name: data.name },
      subject: `[Datazo Lead] ${data.plan} — ${data.name}`,
      text,
      html,
    });

    console.log(
      JSON.stringify({
        event: 'lead_request_sent',
        requestId,
        plan: data.plan,
        country: country || null,
        messageId: sendResult?.messageId ?? null,
      })
    );

    if (env.SEND_CONFIRMATION_TO_LEAD === 'true') {
      const confirmation = buildLeadConfirmationEmail({
        name: data.name,
        plan: data.plan,
        icp: data.icp,
        requestId,
      });

      const autoReplyTask = env.EMAIL.send({
        to: { email: data.email, name: data.name },
        from: { email: fromEmail, name: 'Datazo' },
        replyTo: { email: 'hello@datazo.io', name: 'Datazo' },
        subject: 'We received your Datazo lead request',
        text: confirmation.text,
        html: confirmation.html,
      }).catch((err) => {
        console.error(
          JSON.stringify({
            event: 'lead_confirmation_failed',
            requestId,
            code: err && typeof err === 'object' && 'code' in err ? err.code : undefined,
            error: err instanceof Error ? err.message : String(err),
          })
        );
      });

      if (ctx && typeof ctx.waitUntil === 'function') {
        ctx.waitUntil(autoReplyTask);
      } else {
        await autoReplyTask;
      }
    }

    return jsonResponse(
      {
        ok: true,
        id: requestId,
        messageId: sendResult?.messageId ?? null,
      },
      200
    );
  } catch (error) {
    if (error instanceof TypeError) {
      console.error(
        JSON.stringify({
          event: 'lead_email_type_error',
          requestId,
          error: error.message,
        })
      );
      return jsonResponse({ ok: false, error: 'Invalid email message configuration.' }, 400);
    }

    const code = error instanceof Error && 'code' in error ? error.code : undefined;
    const message = error instanceof Error ? error.message : String(error);

    console.error(
      JSON.stringify({
        event: 'lead_email_send_failed',
        requestId,
        code,
        error: message,
      })
    );

    if (code === 'E_SENDER_DOMAIN_NOT_AVAILABLE') {
      return jsonResponse(
        {
          ok: false,
          error: 'Email delivery is not yet enabled on datazo.io. Please email us directly.',
        },
        503
      );
    }

    if (code === 'E_RATE_LIMIT_EXCEEDED' || code === 'E_DAILY_LIMIT_EXCEEDED') {
      return jsonResponse(
        {
          ok: false,
          error: 'Too many requests right now. Please wait a moment and try again.',
        },
        429
      );
    }

    return jsonResponse(
      {
        ok: false,
        error: 'We could not deliver your request right now. Please try again shortly.',
      },
      500
    );
  }
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (url.pathname === '/api/lead-request') {
      return handleLeadRequest(request, env, ctx);
    }

    if (url.pathname.startsWith('/api/')) {
      return jsonResponse({ ok: false, error: 'Not found.' }, 404);
    }

    return env.ASSETS.fetch(request);
  },
};
