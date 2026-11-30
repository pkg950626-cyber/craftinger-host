import db, { getSetting } from '../db.js';

export const ADAPTER_TYPES = [
  { id: 'manual', name: 'Manual / staff managed', description: 'No API calls. Staff provision and control services from the owner panel.' },
  { id: 'pterodactyl', name: 'Pterodactyl panel', description: 'Application API for provisioning, client API for power actions and resources.' },
  { id: 'generic_rest', name: 'Generic REST provider', description: 'Expects POST /servers, GET /servers/:id/resources and POST /servers/:id/power with a bearer token.' },
];

function parseConfig(value) {
  if (!value) return {};
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

async function request(url, options = {}, timeoutMs = 9000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    const text = await res.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }
    return { ok: res.ok, status: res.status, json, text: text.slice(0, 400) };
  } catch (err) {
    return { ok: false, status: 0, json: null, text: err.name === 'AbortError' ? 'Request timed out' : String(err.message || err) };
  } finally {
    clearTimeout(timer);
  }
}

function joinUrl(base, suffix) {
  return `${String(base || '').replace(/\/+$/, '')}${suffix}`;
}

const manualAdapter = {
  id: 'manual',
  async test() {
    return {
      ok: false,
      reachable: false,
      message: 'Manual nodes have no API to verify. Staff manage this node by hand.',
    };
  },
  async createServer() {
    return {
      ok: false,
      manual: true,
      message: 'No provider API is configured for this node. A staff member must provision the service manually.',
    };
  },
  async power() {
    return { ok: false, message: 'This node is staff-managed. A staff member must perform power actions.' };
  },
  async resources() {
    return { ok: false, message: 'Resource usage is only reported for nodes with a connected provider API.' };
  },
};

const pterodactylAdapter = {
  id: 'pterodactyl',
  async test(node, apiKey) {
    if (!node.api_endpoint) return { ok: false, reachable: false, message: 'Add the panel API endpoint first.' };
    if (!apiKey) return { ok: false, reachable: false, message: 'Add an application API key first.' };
    const res = await request(joinUrl(node.api_endpoint, '/api/application/nodes'), {
      headers: { Authorization: `Bearer ${apiKey}`, Accept: 'application/json' },
    });
    if (res.ok && res.json?.data) {
      return { ok: true, reachable: true, message: `Panel reachable, ${res.json.data.length} node(s) visible.`, data: { nodes: res.json.data.length } };
    }
    return { ok: false, reachable: res.status > 0, message: `Panel responded with HTTP ${res.status}. ${res.text}` };
  },
  async createServer(node, apiKey, { plan, user, order }) {
    const config = parseConfig(node.config);
    if (!node.api_endpoint || !apiKey) {
      return { ok: false, message: 'The Pterodactyl panel endpoint or application key is missing on this node.' };
    }
    if (!config.eggId || !config.nestId || !config.dockerImage || !config.startup || !config.allocationId || !config.pterodactylUserId) {
      return {
        ok: false,
        message:
          'Pterodactyl provisioning needs eggId, nestId, dockerImage, startup, allocationId and pterodactylUserId in the node provider config.',
      };
    }
    const body = {
      name: `${plan.name} — ${order.number}`,
      user: Number(config.pterodactylUserId),
      egg: Number(config.eggId),
      docker_image: config.dockerImage,
      startup: config.startup,
      environment: config.environment || {},
      limits: {
        memory: Number(plan.ram_mb || 1024),
        swap: 0,
        disk: Number(plan.storage_gb || 10) * 1024,
        io: 500,
        cpu: Math.round(Number(plan.cpu_cores || 1) * 100),
      },
      feature_limits: { databases: 0, allocations: Number(plan.ipv4_count || 1), backups: 0 },
      allocation: { default: Number(config.allocationId) },
      start_on_completion: true,
    };
    const res = await request(joinUrl(node.api_endpoint, '/api/application/servers'), {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(body),
    });
    if (res.ok && res.json?.attributes?.identifier) {
      return { ok: true, externalId: res.json.attributes.identifier, message: 'Server created on the Pterodactyl panel.' };
    }
    return { ok: false, message: `Pterodactyl rejected the request (HTTP ${res.status}). ${res.text}` };
  },
  async power(node, config, service, action) {
    const clientKey = config.clientApiKey;
    if (!clientKey) return { ok: false, message: 'Power actions need a Pterodactyl client API key in the node config.' };
    if (!service.external_id) return { ok: false, message: 'This service has no provider server identifier yet.' };
    const res = await request(joinUrl(node.api_endpoint, `/api/client/servers/${service.external_id}/power`), {
      method: 'POST',
      headers: { Authorization: `Bearer ${clientKey}`, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ signal: action === 'restart' ? 'restart' : action }),
    });
    if (res.status === 204 || res.ok) return { ok: true, message: `Provider accepted the ${action} signal.` };
    return { ok: false, message: `Provider rejected the ${action} signal (HTTP ${res.status}). ${res.text}` };
  },
  async resources(node, config, service) {
    const clientKey = config.clientApiKey;
    if (!clientKey) return { ok: false, message: 'Resource usage needs a Pterodactyl client API key in the node config.' };
    if (!service.external_id) return { ok: false, message: 'This service has no provider server identifier yet.' };
    const res = await request(joinUrl(node.api_endpoint, `/api/client/servers/${service.external_id}/resources`), {
      headers: { Authorization: `Bearer ${clientKey}`, Accept: 'application/json' },
    });
    if (res.ok && res.json?.attributes?.resources) {
      const r = res.json.attributes.resources;
      return {
        ok: true,
        usage: {
          state: res.json.attributes.current_state || 'unknown',
          memoryBytes: r.memory_bytes,
          cpuPercent: r.cpu_absolute,
          diskBytes: r.disk_bytes,
          uptimeMs: r.uptime,
          network: r.network || null,
        },
      };
    }
    return { ok: false, message: `Provider did not return resource data (HTTP ${res.status}). ${res.text}` };
  },
};

const genericAdapter = {
  id: 'generic_rest',
  async test(node, apiKey) {
    if (!node.api_endpoint) return { ok: false, reachable: false, message: 'Add the provider API endpoint first.' };
    const res = await request(joinUrl(node.api_endpoint, '/health'), {
      headers: { Authorization: `Bearer ${apiKey || ''}`, Accept: 'application/json' },
    });
    if (res.ok) return { ok: true, reachable: true, message: `Provider reachable (HTTP ${res.status}).` };
    return { ok: false, reachable: res.status > 0, message: `Provider responded with HTTP ${res.status}. ${res.text}` };
  },
  async createServer(node, apiKey, { plan, order }) {
    if (!node.api_endpoint) return { ok: false, message: 'The provider API endpoint is missing on this node.' };
    const res = await request(joinUrl(node.api_endpoint, '/servers'), {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey || ''}`, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        reference: order.number,
        plan: plan.slug,
        ram_mb: plan.ram_mb,
        cpu_cores: plan.cpu_cores,
        storage_gb: plan.storage_gb,
      }),
    });
    if (res.ok && (res.json?.id || res.json?.server_id)) {
      return { ok: true, externalId: String(res.json.id || res.json.server_id), message: 'Provider accepted the provisioning request.' };
    }
    return { ok: false, message: `Provider rejected the request (HTTP ${res.status}). ${res.text}` };
  },
  async power(node, config, service, action) {
    if (!service.external_id) return { ok: false, message: 'This service has no provider server identifier yet.' };
    const res = await request(joinUrl(node.api_endpoint, `/servers/${service.external_id}/power`), {
      method: 'POST',
      headers: { Authorization: `Bearer ${config.apiKey || ''}`, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ action }),
    });
    if (res.ok) return { ok: true, message: `Provider accepted the ${action} request.` };
    return { ok: false, message: `Provider rejected the ${action} request (HTTP ${res.status}). ${res.text}` };
  },
  async resources(node, config, service) {
    if (!service.external_id) return { ok: false, message: 'This service has no provider server identifier yet.' };
    const res = await request(joinUrl(node.api_endpoint, `/servers/${service.external_id}/resources`), {
      headers: { Authorization: `Bearer ${config.apiKey || ''}`, Accept: 'application/json' },
    });
    if (res.ok && res.json) return { ok: true, usage: res.json };
    return { ok: false, message: `Provider did not return resource data (HTTP ${res.status}).` };
  },
};

export const ADAPTERS = { manual: manualAdapter, pterodactyl: pterodactylAdapter, generic_rest: genericAdapter };

export function adapterFor(node) {
  if (!node) return manualAdapter;
  return ADAPTERS[node.adapter] || manualAdapter;
}

export function nodeConfig(node) {
  return parseConfig(node?.config);
}

export function integrationStatus() {
  const integrations = getSetting('integrations', {}) || {};
  const google = integrations.google || {};
  return {
    google: Boolean(google.clientId && google.clientSecret),
    smtp: Boolean(integrations.smtp?.host && integrations.smtp?.user),
    stripe: Boolean(integrations.payments?.stripe?.secretKey && integrations.payments?.stripe?.enabled),
    paypal: Boolean(integrations.payments?.paypal?.clientId && integrations.payments?.paypal?.enabled),
  };
}

export function activeProviderNodes() {
  return db.prepare("SELECT COUNT(*) AS c FROM nodes WHERE active = 1 AND adapter != 'manual'").get().c;
}
