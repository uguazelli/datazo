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
    profile: '45 employees · Austin, TX · in/mchen-sales',
    linkedin: 'https://linkedin.com/in/mchen-sales',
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
    profile: '28 employees · Chicago, IL · in/hannahbrooks',
    linkedin: 'https://linkedin.com/in/hannahbrooks',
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
    profile: '62 employees · Phoenix, AZ · in/dalvarez-ops',
    linkedin: 'https://linkedin.com/in/dalvarez-ops',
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
    profile: '54 employees · New York, NY · in/priyanair-revops',
    linkedin: 'https://linkedin.com/in/priyanair-revops',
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
    profile: '36 employees · Denver, CO · in/clairedonovan',
    linkedin: 'https://linkedin.com/in/clairedonovan',
  },
];

const PLAN_OPTIONS = [
  'Free 25-Lead Sample',
  '500 Leads - $350',
  '1,000 Leads - $500',
  'Weekly Retainer - $500/mo',
];

const PLAN_META = {
  'Free 25-Lead Sample': {
    buttonLabel: 'Send My 25 Free Leads',
    confirmTitle: 'Request received — your 25 free leads are queued.',
    note: '',
  },
  '500 Leads - $350': {
    buttonLabel: 'Request Trial Batch + 25 Free Leads',
    confirmTitle: 'Trial Batch requested — your 25 free sample leads are queued.',
    note: 'Trial Batch selected ($350 one-time) — we send 25 free verified leads first before any payment.',
  },
  '1,000 Leads - $500': {
    buttonLabel: 'Request Growth Batch + 25 Free Leads',
    confirmTitle: 'Growth Batch requested — your 25 free sample leads are queued.',
    note: 'Growth Batch selected ($500 one-time) — we send 25 free verified leads first before any payment.',
  },
  'Weekly Retainer - $500/mo': {
    buttonLabel: 'Request Weekly Pipeline + 25 Free Leads',
    confirmTitle: 'Weekly Pipeline requested — your 25 free sample leads are queued.',
    note: 'Weekly Pipeline selected ($500/mo) — we send 25 free verified leads first before starting your Monday drops.',
  },
};

const DRAFT_STORAGE_KEY = 'datazo_lead_draft_v1';
const MAX_NAME_LEN = 120;
const MAX_EMAIL_LEN = 254;
const MIN_ICP_LEN = 10;
const MAX_ICP_LEN = 4000;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

let activeFilter = 'all';
let selectedLeadId = SAMPLE_LEADS[0].id;
let copyResetTimer = null;
let downloadResetTimer = null;
let highlightTimer = null;
let lastSubmittedValues = null;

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
    'LinkedIn URL',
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
      lead.linkedin,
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

function announceSheetStatus(message) {
  const statusEl = document.getElementById('sheet-live-status');
  if (!statusEl) {
    return;
  }
  statusEl.textContent = '';
  window.setTimeout(() => {
    statusEl.textContent = message;
  }, 30);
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

function updateScrollFade() {
  const wrap = document.getElementById('table-scroll-wrap');
  const scroller = document.getElementById('table-scroll');
  if (!wrap || !scroller) {
    return;
  }
  const hasOverflow = scroller.scrollWidth - scroller.clientWidth > 4;
  const atRightEnd = scroller.scrollLeft + scroller.clientWidth >= scroller.scrollWidth - 4;
  wrap.classList.toggle('has-scroll-right', hasOverflow && !atRightEnd);
}

function updateInspector(lead) {
  const whoEl = document.getElementById('inspector-who');
  const emailEl = document.getElementById('inspector-email');
  const smtpEl = document.getElementById('inspector-smtp');
  const sourceEl = document.getElementById('inspector-source');
  const companyEl = document.getElementById('inspector-company');

  if (!lead || !emailEl || !smtpEl || !sourceEl || !companyEl) {
    return;
  }

  if (whoEl) {
    whoEl.replaceChildren(
      document.createTextNode('Inspecting: '),
      createEl('strong', '', lead.name),
      document.createTextNode(` · ${lead.company}`)
    );
  }
  emailEl.textContent = lead.email;
  emailEl.title = lead.email;
  smtpEl.textContent = lead.smtp;
  sourceEl.textContent = lead.source;
  companyEl.textContent = lead.profile;
}

function selectLeadById(leadId) {
  const tbody = document.getElementById('sample-table-body');
  if (!tbody) {
    return;
  }
  selectedLeadId = leadId;
  tbody.querySelectorAll('.lead-row').forEach((row) => {
    const isCurrent = Number(row.dataset.leadId) === selectedLeadId;
    row.classList.toggle('is-selected', isCurrent);
    const btn = row.querySelector('.row-select-btn');
    if (btn) {
      btn.setAttribute('aria-pressed', isCurrent ? 'true' : 'false');
    }
  });
  const activeLead = SAMPLE_LEADS.find((lead) => lead.id === selectedLeadId);
  updateInspector(activeLead);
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

    const indexTd = createEl('td', 'col-index mono', String(index + 1));

    const nameTd = createEl('td', 'col-name');
    const selectBtn = createEl('button', 'row-select-btn');
    selectBtn.type = 'button';
    selectBtn.setAttribute('aria-pressed', lead.id === selectedLeadId ? 'true' : 'false');
    selectBtn.setAttribute('aria-controls', 'inspector-bar');
    selectBtn.setAttribute('aria-label', `Inspect ${lead.name}`);
    selectBtn.append(
      createEl('span', 'cell-primary', lead.name),
      createEl('span', 'cell-meta mono', lead.email)
    );
    nameTd.append(selectBtn);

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
    tbody.append(tr);
  });

  if (rowCountPill) {
    const label = leads.length === 1 ? '1 sample row' : `${leads.length} sample rows`;
    rowCountPill.textContent = label;
  }

  const activeLead = leads.find((lead) => lead.id === selectedLeadId) ?? leads[0];
  updateInspector(activeLead);
  updateScrollFade();
}

function hydrateInitialRows() {
  const tbody = document.getElementById('sample-table-body');
  if (!tbody) {
    return;
  }
  tbody.addEventListener('click', (event) => {
    const row = event.target.closest('.lead-row');
    if (!row) {
      return;
    }
    const id = Number(row.dataset.leadId);
    if (Number.isFinite(id)) {
      selectLeadById(id);
    }
  });
}

function initSampleDataControls() {
  const filterButtons = document.querySelectorAll('.filter-tab');
  filterButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      activeFilter = btn.dataset.filter || 'all';
      filterButtons.forEach((other) => {
        const active = other === btn;
        other.classList.toggle('is-active', active);
        other.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      renderTable();
      const count = getFilteredLeads().length;
      announceSheetStatus(`Showing ${count} ${count === 1 ? 'row' : 'rows'}.`);
    });
  });

  const copyBtn = document.getElementById('copy-csv-btn');
  const copyLabel = document.getElementById('copy-csv-label');
  if (copyBtn && copyLabel) {
    copyBtn.addEventListener('click', async () => {
      const leads = getFilteredLeads();
      const csv = buildCsv(leads);
      let copied = false;

      try {
        if (navigator.clipboard && window.isSecureContext) {
          await navigator.clipboard.writeText(csv);
          copied = true;
        } else {
          const temp = document.createElement('textarea');
          temp.value = csv;
          temp.setAttribute('readonly', '');
          temp.style.position = 'fixed';
          temp.style.opacity = '0';
          document.body.append(temp);
          temp.select();
          copied = document.execCommand('copy') === true;
          temp.remove();
        }
      } catch (err) {
        console.error('Copy CSV failed:', err);
        copied = false;
      }

      window.clearTimeout(copyResetTimer);
      copyBtn.classList.remove('is-copied', 'is-error');

      if (copied) {
        copyBtn.classList.add('is-copied');
        copyLabel.textContent = 'Copied CSV';
        announceSheetStatus(`Copied ${leads.length} sample rows as CSV.`);
      } else {
        copyBtn.classList.add('is-error');
        copyLabel.textContent = 'Copy failed';
        announceSheetStatus('Unable to copy CSV. Use Download CSV instead.');
      }

      copyResetTimer = window.setTimeout(() => {
        copyBtn.classList.remove('is-copied', 'is-error');
        copyLabel.textContent = 'Copy CSV';
      }, 2000);
    });
  }

  const downloadBtn = document.getElementById('download-csv-btn');
  const downloadLabel = document.getElementById('download-csv-label');
  if (downloadBtn && downloadLabel) {
    downloadBtn.addEventListener('click', () => {
      const leads = getFilteredLeads();
      const csv = buildCsv(leads);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const filename =
        activeFilter === 'all' ? 'datazo-sample-leads.csv' : `datazo-sample-${activeFilter}.csv`;

      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);

      downloadBtn.classList.add('is-copied');
      downloadLabel.textContent = `Saved (${leads.length})`;
      announceSheetStatus(`Downloaded ${filename} with ${leads.length} rows.`);
      window.clearTimeout(downloadResetTimer);
      downloadResetTimer = window.setTimeout(() => {
        downloadBtn.classList.remove('is-copied');
        downloadLabel.textContent = 'Download CSV';
      }, 2000);
    });
  }

  const scroller = document.getElementById('table-scroll');
  if (scroller) {
    scroller.addEventListener('scroll', updateScrollFade, { passive: true });
    window.addEventListener('resize', updateScrollFade, { passive: true });
  }

  hydrateInitialRows();
  updateScrollFade();
}

function initMobileMenu() {
  const toggle = document.getElementById('mobile-menu-toggle');
  const menu = document.getElementById('mobile-nav');
  const header = document.getElementById('site-header');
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

  document.addEventListener('click', (event) => {
    if (toggle.getAttribute('aria-expanded') !== 'true') {
      return;
    }
    if (header && !header.contains(event.target)) {
      closeMenu();
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
      closeMenu();
      toggle.focus();
    }
  });

  const desktopQuery = window.matchMedia('(min-width: 768px)');
  const onMediaChange = (e) => {
    if (e.matches) {
      closeMenu();
    }
  };
  if (typeof desktopQuery.addEventListener === 'function') {
    desktopQuery.addEventListener('change', onMediaChange);
  }
}

function initActiveNavObserver() {
  const navLinks = Array.from(document.querySelectorAll('[data-nav-link]'));
  const navIds = new Set(navLinks.map((link) => link.dataset.navLink));
  const observedIds = ['top', 'sample-data', 'how-it-works', 'pricing', 'request-sample'];
  const sections = observedIds.map((id) => document.getElementById(id)).filter(Boolean);

  if (!sections.length || !('IntersectionObserver' in window)) {
    return;
  }

  const visibleRatios = new Map();

  const updateActive = () => {
    let bestId = null;
    let bestRatio = 0;

    for (const [id, ratio] of visibleRatios.entries()) {
      if (ratio > bestRatio) {
        bestRatio = ratio;
        bestId = id;
      }
    }

    const activeNavId = bestId && navIds.has(bestId) ? bestId : null;
    navLinks.forEach((link) => {
      const isCurrent = link.dataset.navLink === activeNavId;
      link.classList.toggle('is-active', isCurrent);
      if (isCurrent) {
        link.setAttribute('aria-current', 'location');
      } else {
        link.removeAttribute('aria-current');
      }
    });
  };

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          visibleRatios.set(entry.target.id, entry.intersectionRatio);
        } else {
          visibleRatios.delete(entry.target.id);
        }
      });
      updateActive();
    },
    {
      rootMargin: '-22% 0px -48% 0px',
      threshold: [0.05, 0.2, 0.4, 0.65],
    }
  );

  sections.forEach((section) => observer.observe(section));
}

function syncPlanUi(planValue) {
  const meta = PLAN_META[planValue] || PLAN_META['Free 25-Lead Sample'];
  const submitLabel = document.getElementById('submit-btn-label');
  const noteEl = document.getElementById('selected-plan-note');
  const submitBtn = document.getElementById('submit-btn');

  if (submitLabel && (!submitBtn || !submitBtn.disabled)) {
    submitLabel.textContent = meta.buttonLabel;
  }

  if (noteEl) {
    if (meta.note) {
      noteEl.textContent = meta.note;
      noteEl.hidden = false;
    } else {
      noteEl.textContent = '';
      noteEl.hidden = true;
    }
  }
}

function saveDraft() {
  try {
    const draft = {
      name: document.getElementById('lead-name')?.value || '',
      email: document.getElementById('lead-email')?.value || '',
      plan: document.getElementById('lead-plan')?.value || 'Free 25-Lead Sample',
      icp: document.getElementById('lead-icp')?.value || '',
    };
    window.sessionStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
  } catch {
    // sessionStorage unavailable (e.g., strict privacy mode)
  }
}

function restoreDraft() {
  try {
    const raw = window.sessionStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) {
      return;
    }
    const draft = JSON.parse(raw);
    if (draft && typeof draft === 'object') {
      const nameEl = document.getElementById('lead-name');
      const emailEl = document.getElementById('lead-email');
      const planEl = document.getElementById('lead-plan');
      const icpEl = document.getElementById('lead-icp');
      if (nameEl && typeof draft.name === 'string') {
        nameEl.value = draft.name;
      }
      if (emailEl && typeof draft.email === 'string') {
        emailEl.value = draft.email;
      }
      if (planEl && typeof draft.plan === 'string' && PLAN_OPTIONS.includes(draft.plan)) {
        planEl.value = draft.plan;
      }
      if (icpEl && typeof draft.icp === 'string') {
        icpEl.value = draft.icp;
      }
    }
  } catch {
    // ignore corrupted draft
  }
}

function clearDraft() {
  try {
    window.sessionStorage.removeItem(DRAFT_STORAGE_KEY);
  } catch {
    // ignore
  }
}

function updateIcpCounter() {
  const icpEl = document.getElementById('lead-icp');
  const counterEl = document.getElementById('icp-char-hint');
  if (!icpEl || !counterEl) {
    return;
  }
  const len = icpEl.value.length;
  counterEl.textContent = `${len.toLocaleString()} / 4,000`;
  counterEl.classList.toggle('is-near-limit', len >= 3800);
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
        syncPlanUi(desiredPlan);
        saveDraft();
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

function validateSingleField(key, values) {
  if (key === 'name') {
    if (!values.name || values.name.length < 2) {
      return 'Please enter your name (at least 2 characters).';
    }
    if (values.name.length > MAX_NAME_LEN) {
      return `Please keep your name under ${MAX_NAME_LEN} characters.`;
    }
  }
  if (key === 'email') {
    if (!values.email) {
      return 'Please enter your work email address.';
    }
    if (values.email.length > MAX_EMAIL_LEN || !EMAIL_REGEX.test(values.email)) {
      return 'Enter a valid work email like name@company.com.';
    }
  }
  if (key === 'plan') {
    if (!PLAN_OPTIONS.includes(values.plan)) {
      return 'Please choose an available plan option.';
    }
  }
  if (key === 'icp') {
    if (!values.icp || values.icp.length < MIN_ICP_LEN) {
      return `Add at least ${MIN_ICP_LEN} characters describing your target titles, industry, or buying signals.`;
    }
    if (values.icp.length > MAX_ICP_LEN) {
      return `Please keep this description under ${MAX_ICP_LEN.toLocaleString()} characters.`;
    }
  }
  return '';
}

function validateFormValues(values) {
  const errors = {};
  ['name', 'email', 'plan', 'icp'].forEach((key) => {
    const msg = validateSingleField(key, values);
    if (msg) {
      errors[key] = msg;
    }
  });
  return errors;
}

function readFormValues() {
  return {
    name: document.getElementById('lead-name').value.trim(),
    email: document.getElementById('lead-email').value.trim(),
    plan: document.getElementById('lead-plan').value,
    icp: document.getElementById('lead-icp').value.trim(),
    company_website: document.getElementById('company-website').value.trim(),
  };
}

function showConfirmation(values, { isLocalPreview = false } = {}) {
  const form = document.getElementById('lead-form');
  const confirmation = document.getElementById('form-confirmation');
  const previewNote = document.getElementById('confirm-preview-note');
  const confirmTitle = document.getElementById('confirmation-title');

  if (!form || !confirmation) {
    return;
  }

  lastSubmittedValues = { ...values };
  const meta = PLAN_META[values.plan] || PLAN_META['Free 25-Lead Sample'];

  if (confirmTitle) {
    confirmTitle.textContent = meta.confirmTitle;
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
  confirmation.focus({ preventScroll: false });
}

function isLocalhostHost() {
  const host = window.location.hostname;
  return host === 'localhost' || host === '127.0.0.1' || host === '[::1]';
}

function initSignalChips() {
  const icpEl = document.getElementById('lead-icp');
  if (!icpEl) {
    return;
  }
  document.querySelectorAll('.signal-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      const phrase = chip.dataset.signalAppend;
      if (!phrase) {
        return;
      }
      const current = icpEl.value.trim();
      if (!current.toLowerCase().includes(phrase.toLowerCase())) {
        icpEl.value = current ? `${current}; ${phrase}` : `Signals: ${phrase}`;
      }
      updateIcpCounter();
      saveDraft();
      if (icpEl.getAttribute('aria-invalid') === 'true') {
        const msg = validateSingleField('icp', readFormValues());
        setFieldError('lead-icp', 'lead-icp-error', msg);
      }
      icpEl.focus();
    });
  });
}

function initLeadForm() {
  const form = document.getElementById('lead-form');
  const confirmation = document.getElementById('form-confirmation');
  const resetBtn = document.getElementById('reset-form-btn');
  const editBtn = document.getElementById('edit-request-btn');
  const submitBtn = document.getElementById('submit-btn');
  const submitLabel = document.getElementById('submit-btn-label');
  const planSelect = document.getElementById('lead-plan');

  if (!form || !confirmation || !submitBtn || !submitLabel || !planSelect) {
    return;
  }

  restoreDraft();
  syncPlanUi(planSelect.value);
  updateIcpCounter();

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

  Object.entries(fieldErrorMap).forEach(([key, [fieldId, errorId]]) => {
    const input = document.getElementById(fieldId);
    if (!input) {
      return;
    }

    input.addEventListener('input', () => {
      if (key === 'icp') {
        updateIcpCounter();
      }
      saveDraft();
      if (input.getAttribute('aria-invalid') === 'true') {
        const msg = validateSingleField(key, readFormValues());
        setFieldError(fieldId, errorId, msg);
      }
      hideFormBannerError();
    });

    input.addEventListener('blur', () => {
      if (input.value.trim().length > 0 || input.getAttribute('aria-invalid') === 'true') {
        const msg = validateSingleField(key, readFormValues());
        setFieldError(fieldId, errorId, msg);
      }
    });
  });

  planSelect.addEventListener('change', () => {
    syncPlanUi(planSelect.value);
    saveDraft();
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearAllErrors();

    const values = readFormValues();
    const clientErrors = validateFormValues(values);
    const errorKeys = Object.keys(clientErrors);
    if (errorKeys.length > 0) {
      errorKeys.forEach((key) => {
        const [fieldId, errorId] = fieldErrorMap[key];
        setFieldError(fieldId, errorId, clientErrors[key]);
      });
      document.getElementById(fieldErrorMap[errorKeys[0]][0])?.focus();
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
        clearDraft();
        showConfirmation(values);
        form.reset();
        syncPlanUi(planSelect.value);
        updateIcpCounter();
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
        clearDraft();
        console.info(
          'Datazo local static preview: /api/lead-request Worker endpoint is not running here, displaying preview confirmation state.'
        );
        showConfirmation(values, { isLocalPreview: true });
        form.reset();
        syncPlanUi(planSelect.value);
        updateIcpCounter();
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
      syncPlanUi(planSelect.value);
    }
  });

  if (editBtn) {
    editBtn.addEventListener('click', () => {
      if (lastSubmittedValues) {
        document.getElementById('lead-name').value = lastSubmittedValues.name;
        document.getElementById('lead-email').value = lastSubmittedValues.email;
        planSelect.value = lastSubmittedValues.plan;
        document.getElementById('lead-icp').value = lastSubmittedValues.icp;
        syncPlanUi(planSelect.value);
        updateIcpCounter();
        saveDraft();
      }
      confirmation.hidden = true;
      form.hidden = false;
      clearAllErrors();
      document.getElementById('lead-name')?.focus();
    });
  }

  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      confirmation.hidden = true;
      form.hidden = false;
      form.reset();
      clearDraft();
      syncPlanUi(planSelect.value);
      updateIcpCounter();
      clearAllErrors();
      document.getElementById('lead-name')?.focus();
    });
  }
}

initSampleDataControls();
initMobileMenu();
initActiveNavObserver();
initPlanSelection();
initSignalChips();
initLeadForm();
