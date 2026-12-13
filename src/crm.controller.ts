import { Controller, Get, Param } from '@nestjs/common';
import { CrmService } from './crm.service';

@Controller('')
export class CrmController {
  constructor(private readonly crmService: CrmService) {}

  // Tenants endpoints
  @Get('tenants')
  getTenants() {
    return {
      data: this.crmService.getTenants(),
      total: this.crmService.getTenants().length,
    };
  }

  @Get('tenants/:id')
  getTenantById(@Param('id') id: string) {
    const tenant = this.crmService.getTenantById(id);
    if (!tenant) {
      return { error: 'Tenant not found', status: 404 };
    }
    return { data: tenant };
  }

  // Users endpoints
  @Get('users')
  getUsers() {
    const users = this.crmService.getUsers();
    return {
      data: users,
      total: users.length,
      roles: {
        broker_admin: users.filter((u) => u.role === 'broker_admin').length,
        desk_manager: users.filter((u) => u.role === 'desk_manager').length,
        sales_agent: users.filter((u) => u.role === 'sales_agent').length,
        sales_manager: users.filter((u) => u.role === 'sales_manager').length,
        specialist_compliance: users.filter((u) => u.role === 'specialist_compliance').length,
      },
    };
  }

  @Get('users/:id')
  getUserById(@Param('id') id: string) {
    const users = this.crmService.getUsers();
    const user = users.find((u) => u.id === id);
    if (!user) {
      return { error: 'User not found', status: 404 };
    }
    return { data: user };
  }

  // Clients endpoints
  @Get('clients')
  getClients() {
    const clients = this.crmService.getClients();
    const totalValue = clients.reduce((sum, c) => sum + c.lifetime_value, 0);
    return {
      data: clients,
      total: clients.length,
      summary: {
        total_lifetime_value: totalValue,
        average_client_value: totalValue / (clients.length || 1),
        by_industry: this.groupByIndustry(clients),
        by_status: this.groupByStatus(clients),
      },
    };
  }

  @Get('clients/:id')
  getClientById(@Param('id') id: string) {
    const clients = this.crmService.getClients();
    const client = clients.find((c) => c.id === id);
    if (!client) {
      return { error: 'Client not found', status: 404 };
    }
    return { data: client };
  }

  // Prospects/Leads endpoints
  @Get('prospects')
  getProspects() {
    const prospects = this.crmService.getProspects();
    const totalValue = prospects.reduce((sum, p) => sum + p.value, 0);
    return {
      data: prospects,
      total: prospects.length,
      summary: {
        total_pipeline_value: totalValue,
        by_status: this.groupProspectsByStatus(prospects),
        by_value_range: this.groupProspectsByValue(prospects),
      },
    };
  }

  @Get('prospects/:id')
  getProspectById(@Param('id') id: string) {
    const prospects = this.crmService.getProspects();
    const prospect = prospects.find((p) => p.id === id);
    if (!prospect) {
      return { error: 'Prospect not found', status: 404 };
    }
    return { data: prospect };
  }

  // Statistics endpoints
  @Get('stats')
  getStats() {
    return {
      data: this.crmService.getStats(),
      timestamp: new Date().toISOString(),
    };
  }

  @Get('stats/revenue')
  getRevenueStats() {
    const clients = this.crmService.getClients();
    const prospects = this.crmService.getProspects();

    return {
      revenue: {
        total_client_value: clients.reduce((sum, c) => sum + c.lifetime_value, 0),
        total_pipeline_value: prospects.reduce((sum, p) => sum + p.value, 0),
        total_potential: clients.reduce((sum, c) => sum + c.lifetime_value, 0) +
                        prospects.reduce((sum, p) => sum + p.value, 0),
      },
      breakdown: {
        clients_by_industry: this.groupByIndustry(clients),
        prospects_by_stage: this.groupProspectsByStatus(prospects),
      },
      timestamp: new Date().toISOString(),
    };
  }

  @Get('stats/performance')
  getPerformanceStats() {
    const users = this.crmService.getUsers();
    const clients = this.crmService.getClients();

    return {
      performance: {
        total_users: users.length,
        active_users: users.filter((u) => u.status === 'active').length,
        total_clients: clients.length,
        clients_per_agent: (clients.length / users.filter((u) => u.role === 'sales_agent').length).toFixed(1),
      },
      by_agent: this.groupClientsByAgent(clients),
      timestamp: new Date().toISOString(),
    };
  }

  // Helper methods
  private groupByIndustry(clients: any[]) {
    const grouped = {};
    clients.forEach((c) => {
      grouped[c.industry] = (grouped[c.industry] || 0) + 1;
    });
    return grouped;
  }

  private groupByStatus(clients: any[]) {
    const grouped = {};
    clients.forEach((c) => {
      grouped[c.status] = (grouped[c.status] || 0) + 1;
    });
    return grouped;
  }

  private groupProspectsByStatus(prospects: any[]) {
    const grouped = {};
    prospects.forEach((p) => {
      grouped[p.status] = (grouped[p.status] || 0) + 1;
    });
    return grouped;
  }

  private groupProspectsByValue(prospects: any[]) {
    return {
      under_50k: prospects.filter((p) => p.value < 50000).length,
      '50k_to_100k': prospects.filter((p) => p.value >= 50000 && p.value < 100000).length,
      over_100k: prospects.filter((p) => p.value >= 100000).length,
    };
  }

  private groupClientsByAgent(clients: any[]) {
    const grouped = {};
    clients.forEach((c) => {
      const agent = c.assigned_to_user || 'Unassigned';
      if (!grouped[agent]) {
        grouped[agent] = { count: 0, total_value: 0 };
      }
      grouped[agent].count += 1;
      grouped[agent].total_value += c.lifetime_value;
    });
    return grouped;
  }
}
