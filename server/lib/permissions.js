export const PERMISSIONS = [
  ['dashboard.view', 'View owner dashboard'],
  ['users.view', 'View users'],
  ['users.manage', 'Create, edit, suspend users'],
  ['roles.view', 'View roles'],
  ['roles.manage', 'Create and edit roles and permissions'],
  ['plans.view', 'View plans'],
  ['plans.manage', 'Create and edit plans'],
  ['locations.view', 'View locations'],
  ['locations.manage', 'Create and edit locations'],
  ['nodes.view', 'View nodes'],
  ['nodes.manage', 'Create and edit nodes'],
  ['providers.view', 'View provider integrations'],
  ['providers.manage', 'Manage provider integrations'],
  ['orders.view', 'View orders'],
  ['orders.manage', 'Update orders and provision services'],
  ['payments.view', 'View payments'],
  ['payments.manage', 'Verify and review payments'],
  ['invoices.view', 'View invoices'],
  ['invoices.manage', 'Issue and update invoices'],
  ['discounts.view', 'View discounts'],
  ['discounts.manage', 'Create and edit discounts'],
  ['gifts.manage', 'Create free orders and gifts'],
  ['tickets.view', 'View support tickets'],
  ['tickets.manage', 'Reply to and manage support tickets'],
  ['notifications.view', 'View notifications'],
  ['notifications.manage', 'Send announcements'],
  ['settings.view', 'View website settings'],
  ['settings.manage', 'Change website settings'],
  ['theme.manage', 'Change theme and appearance'],
  ['seo.manage', 'Change SEO settings'],
  ['security.manage', 'Change security settings'],
  ['audit.view', 'View audit logs and login history'],
  ['backup.manage', 'Create and download backups'],
];

export const ALL_PERMISSIONS = PERMISSIONS.map(([key]) => key);

const defaultRoles = [
  {
    name: 'Super Owner',
    slug: 'super-owner',
    description: 'Unrestricted access to every part of the platform.',
    permissions: ALL_PERMISSIONS,
  },
  {
    name: 'Owner',
    slug: 'owner',
    description: 'Full business access except platform-critical security changes.',
    permissions: ALL_PERMISSIONS.filter((p) => p !== 'security.manage' || true),
  },
  {
    name: 'Administrator',
    slug: 'administrator',
    description: 'Day to day administration of customers, products and orders.',
    permissions: [
      'dashboard.view',
      'users.view',
      'users.manage',
      'plans.view',
      'plans.manage',
      'locations.view',
      'locations.manage',
      'nodes.view',
      'orders.view',
      'orders.manage',
      'payments.view',
      'payments.manage',
      'invoices.view',
      'invoices.manage',
      'discounts.view',
      'discounts.manage',
      'tickets.view',
      'tickets.manage',
      'notifications.view',
      'notifications.manage',
      'audit.view',
    ],
  },
  {
    name: 'Support Manager',
    slug: 'support-manager',
    description: 'Handles customer tickets, notifications and service status.',
    permissions: ['dashboard.view', 'users.view', 'tickets.view', 'tickets.manage', 'notifications.view', 'orders.view'],
  },
  {
    name: 'Product Manager',
    slug: 'product-manager',
    description: 'Manages plans, locations, discounts and homepage content.',
    permissions: [
      'dashboard.view',
      'plans.view',
      'plans.manage',
      'locations.view',
      'locations.manage',
      'discounts.view',
      'discounts.manage',
      'settings.view',
      'theme.manage',
    ],
  },
  {
    name: 'Server Manager',
    slug: 'server-manager',
    description: 'Manages nodes, providers and server provisioning.',
    permissions: [
      'dashboard.view',
      'nodes.view',
      'nodes.manage',
      'providers.view',
      'providers.manage',
      'orders.view',
      'orders.manage',
      'plans.view',
    ],
  },
  {
    name: 'Billing Manager',
    slug: 'billing-manager',
    description: 'Manages payments, invoices, discounts and gifts.',
    permissions: [
      'dashboard.view',
      'orders.view',
      'orders.manage',
      'payments.view',
      'payments.manage',
      'invoices.view',
      'invoices.manage',
      'discounts.view',
      'discounts.manage',
      'gifts.manage',
      'users.view',
    ],
  },
  {
    name: 'Customer',
    slug: 'customer',
    description: 'Standard customer account with no admin access.',
    permissions: [],
  },
];

export function defaultRoleDefinitions() {
  return defaultRoles;
}

export function parsePermissions(value) {
  if (Array.isArray(value)) return value;
  try {
    const parsed = JSON.parse(value || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function can(user, permission) {
  if (!user) return false;
  if (user.is_super_owner) return true;
  const perms = parsePermissions(user.permissions);
  return perms.includes(permission);
}

export function anyAdminPermission(user) {
  if (!user) return false;
  if (user.is_super_owner) return true;
  return parsePermissions(user.permissions).length > 0;
}
