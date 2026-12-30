const SAMPLE_LEADS = [
  {
    id: 1,
    name: 'Marcus Chen',
    email: 'm.chen@stackrelay.io',
    title: 'VP of Sales',
    company: 'StackRelay',
    domain: 'stackrelay.io',
    status: 'Verified',
    signal: 'Hiring 2 SDRs',
    category: 'hiring',
    signalClass: 'signal-hiring',
    smtp: 'SMTP 250 OK · Catch-all safe',
    source: 'Greenhouse job board · Detected 2d ago',
    profile: '45 employees · Austin, TX',
  },
  {
    id: 2,
    name: 'Hannah Brooks',
    email: 'hannah@northstarpaid.com',
    title: 'Founder & Managing Partner',
    company: 'Northstar Paid Media',
    domain: 'northstarpaid.com',
    status: 'Verified',
    signal: 'Uses HubSpot + Running Meta Ads',
    category: 'tech-ads',
    signalClass: 'signal-tech',
    smtp: 'SMTP 250 OK · MX verified',
    source: 'Meta Ad Library & DNS scan · Verified 1d ago',
    profile: '28 employees · Chicago, IL',
  },
  {
    id: 3,
    name: 'David Alvarez',
    email: 'dalvarez@apexcommercialhvac.com',
    title: 'Director of Operations',
    company: 'Apex Commercial HVAC',
    domain: 'apexcommercialhvac.com',
    status: 'Verified',
    signal: '38 Google Reviews / 3.9 Rating',
    category: 'reviews',
    signalClass: 'signal-reviews',
    smtp: 'SMTP 250 OK · Google Workspace',
    source: 'Google Maps profile · Checked 14h ago',
    profile: '62 employees · Phoenix, AZ',
  },
  {
    id: 4,
    name: 'Priya Nair',
    email: 'priya.nair@ledgerpulse.io',
    title: 'Head of Revenue Operations',
    company: 'LedgerPulse',
    domain: 'ledgerpulse.io',
    status: 'Verified',
    signal: 'Series A ($9M) · Hiring AE + RevOps',
    category: 'hiring',
    signalClass: 'signal-hiring',
    smtp: 'SMTP 250 OK · Catch-all safe',
    source: 'Ashby board & press wire · Detected 3d ago',
    profile: '54 employees · New York, NY',
  },
  {
    id: 5,
    name: 'Claire Donovan',
    email: 'claire@beacondigital.co',
    title: 'VP of Client Services',
    company: 'Beacon Digital Collective',
    domain: 'beacondigital.co',
    status: 'Verified',
    signal: 'Uses Klaviyo + 22 Active Google Ads',
    category: 'tech-ads',
    signalClass: 'signal-tech',
    smtp: 'SMTP 250 OK · Microsoft 365',
    source: 'Ads Transparency & tech stack · Verified 18h ago',
    profile: '36 employees · Denver, CO',
  },
];

const PLAN_OPTIONS = [
  'Free 25-Lead Sample',
  '500 Leads - $350',
  '1,000 Leads - $500',
  'Weekly Retainer - $500/mo',
];

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

let activeFilter = 'all';
let selectedLeadId = SAMPLE_LEADS[0].id;
let copyResetTimer = null;
let highlightTimer = null;

function getFilteredLeads() {
  if (activeFilter === 'all') {
    return SAMPLE_LEADS;
  }
  return SAMPLE_LEADS.filter((lead) => lead.category === activeFilter);
}

function escapeCsvCell(value) {
  const stringValue = String(value ?? '');
  if (/[",\n\r]/.test(stringValue)) {
    return `"${stringValue.replaceAll('"', '""')}"`;
  }
  return stringValue;
}

function buildCsv(leads) {
  const headers = [
    'Contact Name',
    'Email',
    'Title',
    'Company',
    'Domain',
    'Email Status',
    'Buying Signal',
    'Signal Source',
    'Company Profile',
  ];
  const rows = leads.map((lead) =>
    [
      lead.name,
      lead.email,
      lead.title,
      lead.company,
      lead.domain,
      lead.status,
      lead.signal,
      lead.source,
      lead.profile,
    ]
      .map(escapeCsvCell)
      .join(',')
  );
  return [headers.join(','), ...rows].join('\n');
}

function createEl(tag, className, textContent) {
  const el = document.createElement(tag);
  if (className) {
    el.className = className;
  }
  if (textContent !== undefined) {
    el.textContent = textContent;
  }
  return el;
}

function updateInspector(lead) {
  const emailEl = document.getElementById('inspector-email');
  const smtpEl = document.getElementById('inspector-smtp');
  const sourceEl = document.getElementById('inspector-source');
  const companyEl = document.getElementById('inspector-company');

  if (!lead || !emailEl || !smtpEl || !sourceEl || !companyEl) {
    return;
  }

  emailEl.textContent = lead.email;
  smtpEl.textContent = lead.smtp;
  sourceEl.textContent = lead.source;
  companyEl.textContent = lead.profile;
}

function renderTable() {
  const tbody = document.getElementById('sample-table-body');
  const rowCountPill = document.getElementById('row-count-pill');
  if (!tbody) {
    return;
  }

  const leads = getFilteredLeads();

  if (!leads.some((lead) => lead.id === selectedLeadId)) {
    selectedLeadId = leads[0]?.id ?? null;
  }

  tbody.replaceChildren();

  leads.forEach((lead, index) => {
    const tr = document.createElement('tr');
    tr.className = 'lead-row';
    if (lead.id === selectedLeadId) {
      tr.classList.add('is-selected');
    }
    tr.dataset.leadId = String(lead.id);
    tr.dataset.category = lead.category;
    tr.tabIndex = 0;
    tr.setAttribute('aria-selected', lead.id === selectedLeadId ? 'true' : 'false');

    const indexTd = createEl('td', 'col-index mono', String(index + 1));

    const nameTd = createEl('td', 'col-name');
    nameTd.append(
      createEl('span', 'cell-primary', lead.name),
      createEl('span', 'cell-meta mono', lead.email)
    );

    const titleTd = createEl('td', 'col-title', lead.title);

    const companyTd = createEl('td', 'col-company');
    companyTd.append(
      createEl('span', 'cell-primary', lead.company),
      createEl('span', 'cell-meta mono', lead.domain)
    );

    const statusTd = createEl('td', 'col-status');
    const badge = createEl('span', 'status-badge');
    const dot = createEl('span', 'status-dot');
    dot.setAttribute('aria-hidden', 'true');
    badge.append(dot, document.createTextNode(lead.status));
    statusTd.append(badge);

    const signalTd = createEl('td', 'col-signal');
    signalTd.append(createEl('span', `signal-pill ${lead.signalClass}`, lead.signal));

    tr.append(indexTd, nameTd, titleTd, companyTd, statusTd, signalTd);

    const selectRow = () => {
      selectedLeadId = lead.id;
      tbody.querySelectorAll('.lead-row').forEach((row) => {
        const isCurrent = Number(row.dataset.leadId) === selectedLeadId;
        row.classList.toggle('is-selected', isCurrent);
        row.setAttribute('aria-selected', isCurrent ? 'true' : 'false');
      });
      updateInspector(lead);
    };

    tr.addEventListener('click', selectRow);
    tr.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        selectRow();
      }
    });

    tbody.append(tr);
  });

  if (rowCountPill) {
    const label = leads.length === 1 ? '1 sample row' : `${leads.length} sample rows`;
    rowCountPill.textContent = label;
  }

  const activeLead = leads.find((lead) => lead.id === selectedLeadId) ?? leads[0];
  updateInspector(activeLead);
}

function initSampleDataControls() {
  const filterButtons = document.querySelectorAll('.filter-tab');
  filterButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      activeFilter = btn.dataset.filter || 'all';
      filterButtons.forEach((other) => {
        const active = other === btn;
        other.classList.toggle('is-active', active);
        other.setAttribute('aria-selected', active ? 'true' : 'false');
      });
      renderTable();
    });
  });

  const copyBtn = document.getElementById('copy-csv-btn');
  const copyLabel = document.getElementById('copy-csv-label');
  if (copyBtn && copyLabel) {
    copyBtn.addEventListener('click', async () => {
      const csv = buildCsv(getFilteredLeads());
      try {
        if (navigator.clipboard && window.isSecureContext) {
          await navigator.clipboard.writeText(csv);
        } else {
          const temp = document.createElement('textarea');
          temp.value = csv;
          temp.setAttribute('readonly', '');
          temp.style.position = 'fixed';
          temp.style.opacity = '0';
          document.body.append(temp);
          temp.select();
          document.execCommand('copy');
          temp.remove();
        }

        copyBtn.classList.add('is-copied');
        copyLabel.textContent = 'Copied CSV';
        window.clearTimeout(copyResetTimer);
        copyResetTimer = window.setTimeout(() => {
          copyBtn.classList.remove('is-copied');
          copyLabel.textContent = 'Copy CSV';
        }, 2000);
      } catch (err) {
        console.error('Copy CSV failed:', err);
      }
    });
  }

  const downloadBtn = document.getElementById('download-csv-btn');
  if (downloadBtn) {
    downloadBtn.addEventListener('click', () => {
      const csv = buildCsv(getFilteredLeads());
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'datazo-sample-leads.csv';
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
  }

  renderTable();
}

function initMobileMenu() {
  const toggle = document.getElementById('mobile-menu-toggle');
  const menu = document.getElementById('mobile-nav');
  if (!toggle || !menu) {
    return;
  }

  const closeMenu = () => {
    toggle.setAttribute('aria-expanded', 'false');
    menu.hidden = true;
  };

  toggle.addEventListener('click', () => {
    const isExpanded = toggle.getAttribute('aria-expanded') === 'true';
    toggle.setAttribute('aria-expanded', isExpanded ? 'false' : 'true');
    menu.hidden = isExpanded;
  });

  menu.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', closeMenu);
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
      closeMenu();
      toggle.focus();
    }
  });
}

function initActiveNavObserver() {
  const navLinks = Array.from(document.querySelectorAll('[data-nav-link]'));
  const sections = navLinks
    .map((link) => document.getElementById(link.dataset.navLink))
    .filter(Boolean);

  if (!sections.length || !('IntersectionObserver' in window)) {
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      const visible = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => b.intersectionRatio - a.intersectionRatio);

      if (!visible.length) {
        return;
      }

      const activeId = visible[0].target.id;
      navLinks.forEach((link) => {
        link.classList.toggle('is-active', link.dataset.navLink === activeId);
      });
    },
    {
      rootMargin: '-25% 0px -55% 0px',
      threshold: [0.1, 0.35, 0.6],
    }
  );

  sections.forEach((section) => observer.observe(section));
}

function initPlanSelection() {
  const formSection = document.getElementById('request-sample');
  const form = document.getElementById('lead-form');
  const confirmation = document.getElementById('form-confirmation');
  const planSelect = document.getElementById('lead-plan');
  const nameInput = document.getElementById('lead-name');
  const mobileToggle = document.getElementById('mobile-menu-toggle');
  const mobileMenu = document.getElementById('mobile-nav');

  document.querySelectorAll('[data-select-plan]').forEach((trigger) => {
    trigger.addEventListener('click', () => {
      const desiredPlan = trigger.dataset.selectPlan;

      if (mobileToggle && mobileMenu && !mobileMenu.hidden) {
        mobileToggle.setAttribute('aria-expanded', 'false');
        mobileMenu.hidden = true;
      }

      if (form && confirmation && !confirmation.hidden) {
        confirmation.hidden = true;
        form.hidden = false;
      }

      if (planSelect && desiredPlan && PLAN_OPTIONS.includes(desiredPlan)) {
        planSelect.value = desiredPlan;
        planSelect.classList.remove('plan-highlight');
        void planSelect.offsetWidth;
        planSelect.classList.add('plan-highlight');
        window.clearTimeout(highlightTimer);
        highlightTimer = window.setTimeout(() => {
          planSelect.classList.remove('plan-highlight');
        }, 1600);
      }

      const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      formSection?.scrollIntoView({
        behavior: prefersReducedMotion ? 'auto' : 'smooth',
        block: 'start',
      });

      window.setTimeout(() => {
        nameInput?.focus({ preventScroll: true });
      }, prefersReducedMotion ? 0 : 420);
    });
  });
}

function setFieldError(fieldId, errorId, message) {
  const field = document.getElementById(fieldId);
  const errorEl = document.getElementById(errorId);
  if (!field || !errorEl) {
    return;
  }

  if (message) {
    field.setAttribute('aria-invalid', 'true');
    errorEl.textContent = message;
    errorEl.hidden = false;
  } else {
    field.removeAttribute('aria-invalid');
    errorEl.textContent = '';
    errorEl.hidden = true;
  }
}

function showFormBannerError(message) {
  const banner = document.getElementById('form-error');
  const textEl = document.getElementById('form-error-text');
  if (!banner || !textEl) {
    return;
  }

  textEl.replaceChildren(
    document.createTextNode(`${message} Or email us directly at `)
  );
  const mailLink = document.createElement('a');
  mailLink.href = 'mailto:hello@datazo.io';
  mailLink.textContent = 'hello@datazo.io';
  textEl.append(mailLink, document.createTextNode('.'));
  banner.hidden = false;
}

function hideFormBannerError() {
  const banner = document.getElementById('form-error');
  if (banner) {
    banner.hidden = true;
  }
}

function validateFormValues(values) {
  const errors = {};
  if (!values.name || values.name.length < 2) {
    errors.name = 'Please enter your name.';
  }
  if (!values.email || !EMAIL_REGEX.test(values.email)) {
    errors.email = 'Please enter a valid work email address.';
  }
  if (!PLAN_OPTIONS.includes(values.plan)) {
    errors.plan = 'Please choose a plan option.';
  }
  if (!values.icp || values.icp.length < 10) {
    errors.icp = 'Please add a brief description of your ideal customer and buying signals.';
  }
  return errors;
}

function showConfirmation(values, { isLocalPreview = false } = {}) {
  const form = document.getElementById('lead-form');
  const confirmation = document.getElementById('form-confirmation');
  const previewNote = document.getElementById('confirm-preview-note');

  if (!form || !confirmation) {
    return;
  }

  document.getElementById('confirm-email-inline').textContent = values.email;
  document.getElementById('confirm-name').textContent = values.name;
  document.getElementById('confirm-email').textContent = values.email;
  document.getElementById('confirm-plan').textContent = values.plan;
  document.getElementById('confirm-icp').textContent = values.icp;

  if (previewNote) {
    previewNote.hidden = !isLocalPreview;
  }

  form.hidden = true;
  confirmation.hidden = false;
}

function isLocalhostHost() {
  const host = window.location.hostname;
  return host === 'localhost' || host === '127.0.0.1' || host === '[::1]';
}

function initLeadForm() {
  const form = document.getElementById('lead-form');
  const confirmation = document.getElementById('form-confirmation');
  const resetBtn = document.getElementById('reset-form-btn');
  const submitBtn = document.getElementById('submit-btn');
  const submitLabel = document.getElementById('submit-btn-label');

  if (!form || !confirmation || !submitBtn || !submitLabel) {
    return;
  }

  const fieldErrorMap = {
    name: ['lead-name', 'lead-name-error'],
    email: ['lead-email', 'lead-email-error'],
    plan: ['lead-plan', 'lead-plan-error'],
    icp: ['lead-icp', 'lead-icp-error'],
  };

  const clearAllErrors = () => {
    Object.values(fieldErrorMap).forEach(([fieldId, errorId]) => {
      setFieldError(fieldId, errorId, '');
    });
    hideFormBannerError();
  };

  Object.entries(fieldErrorMap).forEach(([_, [fieldId, errorId]]) => {
    const input = document.getElementById(fieldId);
    input?.addEventListener('input', () => {
      if (input.getAttribute('aria-invalid') === 'true') {
        setFieldError(fieldId, errorId, '');
      }
      hideFormBannerError();
    });
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearAllErrors();

    const values = {
      name: document.getElementById('lead-name').value.trim(),
      email: document.getElementById('lead-email').value.trim(),
      plan: document.getElementById('lead-plan').value,
      icp: document.getElementById('lead-icp').value.trim(),
      company_website: document.getElementById('company-website').value.trim(),
    };

    const clientErrors = validateFormValues(values);
    const errorKeys = Object.keys(clientErrors);
    if (errorKeys.length > 0) {
      errorKeys.forEach((key) => {
        const [fieldId, errorId] = fieldErrorMap[key];
        setFieldError(fieldId, errorId, clientErrors[key]);
      });
      const [firstFieldId] = fieldErrorMap[errorKeys[0]];
      document.getElementById(firstFieldId)?.focus();
      return;
    }

    submitBtn.disabled = true;
    submitLabel.textContent = 'Submitting request…';

    try {
      const response = await fetch('/api/lead-request', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(values),
      });

      let payload = null;
      const contentType = response.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        payload = await response.json();
      }

      if (response.ok && payload?.ok) {
        showConfirmation(values);
        form.reset();
        return;
      }

      if (response.status === 400 && payload?.fieldErrors) {
        Object.entries(payload.fieldErrors).forEach(([key, msg]) => {
          if (fieldErrorMap[key]) {
            const [fieldId, errorId] = fieldErrorMap[key];
            setFieldError(fieldId, errorId, String(msg));
          }
        });
        const firstServerKey = Object.keys(payload.fieldErrors).find((key) => fieldErrorMap[key]);
        if (firstServerKey) {
          document.getElementById(fieldErrorMap[firstServerKey][0])?.focus();
        }
        return;
      }

      // On localhost static preview (no Cloudflare Worker running), python http.server returns 404/501
      if (isLocalhostHost() && (response.status === 404 || response.status === 501)) {
        console.info(
          'Datazo local static preview: /api/lead-request Worker endpoint is not running here, displaying preview confirmation state.'
        );
        showConfirmation(values, { isLocalPreview: true });
        form.reset();
        return;
      }

      showFormBannerError(
        payload?.error || 'We could not submit your request right now. Please try again.'
      );
    } catch {
      showFormBannerError(
        'A network error occurred while sending your request. Please try again.'
      );
    } finally {
      submitBtn.disabled = false;
      submitLabel.textContent = 'Send My 25 Free Leads';
    }
  });

  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      confirmation.hidden = true;
      form.hidden = false;
      clearAllErrors();
      document.getElementById('lead-name')?.focus();
    });
  }
}

initSampleDataControls();
initMobileMenu();
initActiveNavObserver();
initPlanSelection();
initLeadForm();
