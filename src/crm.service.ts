import { Injectable } from '@nestjs/common';

// Test data that mimics database queries
// In production, this will be replaced with actual database calls via TypeORM/Prisma

export interface Tenant {
  id: string;
  name: string;
  domain: string;
  status: string;
  users_count: number;
  clients_count: number;
  prospects_count: number;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: string;
  scope: string;
  status: string;
  last_login: string;
}

export interface Client {
  id: string;
  name: string;
  email: string;
  phone: string;
  company: string;
  industry: string;
  status: string;
  lifetime_value: number;
  last_contact: string;
  assigned_to_user?: string;
}

export interface Prospect {
  id: string;
  name: string;
  email: string;
  phone: string;
  company: string;
  status: string;
  value: number;
  assigned_to_user: string;
}

export interface Stats {
  total_tenants: number;
  total_users: number;
  total_clients: number;
  total_prospects: number;
  active_clients: number;
  pipeline_value: number;
  avg_client_value: number;
  conversion_rate: number;
}

@Injectable()
export class CrmService {
  // Mock test data
  private tenants: Tenant[] = [
    {
      id: '550e8400-e29b-41d4-a716-446655440001',
      name: 'ACME Corporation',
      domain: 'acme.crm.app',
      status: 'active',
      users_count: 6,
      clients_count: 8,
      prospects_count: 5,
    },
    {
      id: '550e8400-e29b-41d4-a716-446655440002',
      name: 'Tech Startup Inc',
      domain: 'techstartup.crm.app',
      status: 'active',
      users_count: 2,
      clients_count: 0,
      prospects_count: 0,
    },
    {
      id: '550e8400-e29b-41d4-a716-446655440003',
      name: 'Finance LLC',
      domain: 'finance.crm.app',
      status: 'active',
      users_count: 0,
      clients_count: 0,
      prospects_count: 0,
    },
  ];

  private users: User[] = [
    {
      id: '550e8400-e29b-41d4-a716-446655440101',
      name: 'John Smith',
      email: 'john@acme.com',
      role: 'broker_admin',
      scope: 'tenant',
      status: 'active',
      last_login: new Date().toISOString(),
    },
    {
      id: '550e8400-e29b-41d4-a716-446655440102',
      name: 'Sarah Johnson',
      email: 'sarah@acme.com',
      role: 'desk_manager',
      scope: 'desk',
      status: 'active',
      last_login: new Date(Date.now() - 86400000).toISOString(),
    },
    {
      id: '550e8400-e29b-41d4-a716-446655440103',
      name: 'Mike Davis',
      email: 'mike@acme.com',
      role: 'sales_agent',
      scope: 'own',
      status: 'active',
      last_login: new Date(Date.now() - 7200000).toISOString(),
    },
    {
      id: '550e8400-e29b-41d4-a716-446655440104',
      name: 'Emily Wilson',
      email: 'emily@acme.com',
      role: 'sales_agent',
      scope: 'own',
      status: 'active',
      last_login: new Date(Date.now() - 1800000).toISOString(),
    },
    {
      id: '550e8400-e29b-41d4-a716-446655440105',
      name: 'David Brown',
      email: 'david@acme.com',
      role: 'sales_manager',
      scope: 'team',
      status: 'active',
      last_login: new Date(Date.now() - 14400000).toISOString(),
    },
    {
      id: '550e8400-e29b-41d4-a716-446655440106',
      name: 'Lisa Chen',
      email: 'compliance@acme.com',
      role: 'specialist_compliance',
      scope: 'tenant',
      status: 'active',
      last_login: new Date(Date.now() - 86400000).toISOString(),
    },
  ];

  private clients: Client[] = [
    {
      id: '550e8400-e29b-41d4-a716-446655440501',
      name: 'Robert Johnson',
      email: 'robert@globaltech.com',
      phone: '+1-555-0101',
      company: 'Global Tech Corp',
      industry: 'Technology',
      status: 'active',
      lifetime_value: 250000,
      last_contact: new Date(Date.now() - 172800000).toISOString(),
      assigned_to_user: 'Mike Davis',
    },
    {
      id: '550e8400-e29b-41d4-a716-446655440502',
      name: 'Jennifer Lee',
      email: 'jennifer@financeplus.com',
      phone: '+1-555-0102',
      company: 'Finance Plus',
      industry: 'Finance',
      status: 'active',
      lifetime_value: 180000,
      last_contact: new Date(Date.now() - 604800000).toISOString(),
      assigned_to_user: 'Mike Davis',
    },
    {
      id: '550e8400-e29b-41d4-a716-446655440503',
      name: 'Michael Chen',
      email: 'michael@retailco.com',
      phone: '+1-555-0103',
      company: 'Retail Co',
      industry: 'Retail',
      status: 'active',
      lifetime_value: 150000,
      last_contact: new Date(Date.now() - 259200000).toISOString(),
      assigned_to_user: 'Emily Wilson',
    },
    {
      id: '550e8400-e29b-41d4-a716-446655440504',
      name: 'Susan Martinez',
      email: 'susan@mediaco.com',
      phone: '+1-555-0104',
      company: 'Media Co',
      industry: 'Media',
      status: 'active',
      lifetime_value: 95000,
      last_contact: new Date(Date.now() - 432000000).toISOString(),
      assigned_to_user: 'David Brown',
    },
    {
      id: '550e8400-e29b-41d4-a716-446655440505',
      name: 'James Wilson',
      email: 'james@healthcare.com',
      phone: '+1-555-0105',
      company: 'Healthcare Plus',
      industry: 'Healthcare',
      status: 'active',
      lifetime_value: 120000,
      last_contact: new Date(Date.now() - 345600000).toISOString(),
      assigned_to_user: 'David Brown',
    },
    {
      id: '550e8400-e29b-41d4-a716-446655440506',
      name: 'Linda Davis',
      email: 'linda@edutech.com',
      phone: '+1-555-0106',
      company: 'EduTech Solutions',
      industry: 'Education',
      status: 'active',
      lifetime_value: 75000,
      last_contact: new Date(Date.now() - 518400000).toISOString(),
      assigned_to_user: 'David Brown',
    },
    {
      id: '550e8400-e29b-41d4-a716-446655440507',
      name: 'Thomas Brown',
      email: 'thomas@manufacturing.com',
      phone: '+1-555-0107',
      company: 'Manufacturing Inc',
      industry: 'Manufacturing',
      status: 'active',
      lifetime_value: 300000,
      last_contact: new Date(Date.now() - 86400000).toISOString(),
      assigned_to_user: 'Mike Davis',
    },
    {
      id: '550e8400-e29b-41d4-a716-446655440508',
      name: 'Angela Garcia',
      email: 'angela@logistics.com',
      phone: '+1-555-0108',
      company: 'Logistics Corp',
      industry: 'Logistics',
      status: 'active',
      lifetime_value: 200000,
      last_contact: new Date(Date.now() - 172800000).toISOString(),
      assigned_to_user: 'Emily Wilson',
    },
  ];

  private prospects: Prospect[] = [
    {
      id: '550e8400-e29b-41d4-a716-446655440601',
      name: 'Christopher Kim',
      email: 'christopher@startup.com',
      phone: '+1-555-0201',
      company: 'AI Startup Inc',
      status: 'qualified',
      value: 50000,
      assigned_to_user: 'Mike Davis',
    },
    {
      id: '550e8400-e29b-41d4-a716-446655440602',
      name: 'Rachel Taylor',
      email: 'rachel@venture.com',
      phone: '+1-555-0202',
      company: 'Venture Solutions',
      status: 'proposal',
      value: 75000,
      assigned_to_user: 'Mike Davis',
    },
    {
      id: '550e8400-e29b-41d4-a716-446655440603',
      name: 'Kevin Anderson',
      email: 'kevin@consulting.com',
      phone: '+1-555-0203',
      company: 'Consulting Group',
      status: 'negotiation',
      value: 100000,
      assigned_to_user: 'Emily Wilson',
    },
    {
      id: '550e8400-e29b-41d4-a716-446655440604',
      name: 'Maria Gonzalez',
      email: 'maria@services.com',
      phone: '+1-555-0204',
      company: 'Business Services',
      status: 'new',
      value: 30000,
      assigned_to_user: 'David Brown',
    },
    {
      id: '550e8400-e29b-41d4-a716-446655440605',
      name: 'Daniel Harris',
      email: 'daniel@energy.com',
      phone: '+1-555-0205',
      company: 'Energy Solutions',
      status: 'qualified',
      value: 85000,
      assigned_to_user: 'David Brown',
    },
  ];

  getTenants(): Tenant[] {
    return this.tenants;
  }

  getTenantById(id: string): Tenant | undefined {
    return this.tenants.find((t) => t.id === id);
  }

  getUsers(tenantId?: string): User[] {
    if (tenantId) {
      // Filter users by tenant (in real implementation)
      return this.users.slice(0, 6); // ACME users
    }
    return this.users;
  }

  getClients(tenantId?: string): Client[] {
    return this.clients;
  }

  getProspects(tenantId?: string): Prospect[] {
    return this.prospects;
  }

  getStats(): Stats {
    const totalClients = this.clients.length;
    const totalProspects = this.prospects.length;
    const clientsValue = this.clients.reduce((sum, c) => sum + c.lifetime_value, 0);
    const prospectsValue = this.prospects.reduce((sum, p) => sum + p.value, 0);

    return {
      total_tenants: this.tenants.length,
      total_users: this.users.length,
      total_clients: totalClients,
      total_prospects: totalProspects,
      active_clients: this.clients.filter((c) => c.status === 'active').length,
      pipeline_value: prospectsValue,
      avg_client_value: clientsValue / (totalClients || 1),
      conversion_rate: totalClients / (totalClients + totalProspects) || 0,
    };
  }
}
